function check(condition) {
  if (!condition) throw Error('Unverified score');
}
const number = n => Number.isSafeInteger(n) && n >= 0;
const isFinal = s => /^(complete[d]?|finished|abandoned|cancelled|no result|result)$/i.test(s);

function scoreLine(f,n,team,r,w,o,declared) {
  check(number(n) && n < 12 && team >= 0 && number(r) && number(w) && w <= 10 &&
        typeof o === 'number' && /^\d{1,4}(\.[0-6])?$/.test(String(o)));
  return {n,code:f.teams[team].code,r,w,o,declared:!!declared};
}

function fastScore(f,raw) {
  const m = raw.miniscore, d = m.matchScoreDetails;
  check(String(d.matchId) === f.id && !d.isMatchNotCovered);
  const scores = d.inningsScoreList.map(i=>{
    const team = f.teams.findIndex(t=>t.id ? t.id===i.batTeamId : t.code===i.batTeamName);
    return scoreLine(f,i.inningsId-1,team,i.score,i.wickets,i.overs,i.isDeclared);
  }).sort((a,b)=>a.n-b.n);
  check(scores.length && scores.every((s,i)=>s.n===i));
  const idx = scores.length-1;
  check(isFinal(d.state) || m.inningsId===idx+1);
  // responseLastUpdated advances even on a score that has been frozen for hours.
  const time = Number(m.timestamp);
  check(Number.isSafeInteger(time) && time >= f.start-3600000 && time <= Date.now()+60000);
  return {time,state:clean(d.state),status:clean(m.status),idx,scores,
    active:[m.batsmanStriker?.id,m.batsmanNonStriker?.id],bowler:m.bowlerStriker?.id,
    target:number(m.target)?m.target:null};
}

function boardScore(f,raw) {
  const {match:m,innings,generatedAt} = raw.data;
  check(f.bcci && m.gid===f.bcci && m.id===f.boardId && Date.parse(m.startDateTimeUtc)===f.start &&
    f.teams.every(t=>m.teams.some(x=>x.id===t.board && x.name===t.name)));
  const teams = [], scores = [];
  for (const i of innings) {
    if (!i.score) continue;
    const parts = /^(\d+)(?:\/(\d+))?d?$/.exec(i.score);
    const team = f.teams.findIndex(t=>t.board===i.teamId);
    check(parts && i.inningsNumber===scores.length+1);
    scores.push(scoreLine(f,scores.length,team,+parts[1],+(parts[2]??10),Number(i.overs),i.isDeclared));
    teams.push({overs:i.overs,players:[...i.battingRows,...i.didNotBat].map(p=>({
      id:p.playerId,name:clean(p.playerName),out:clean(p.dismissalString),r:p.runs,b:p.balls,
      f:p.fours,s:p.sixes,sr:p.strikeRate,on:p.isAtCrease,strike:p.isStriker,image:p.playerImageUrl
    })),bowl:i.bowlingRows.map(p=>({name:clean(p.playerName),o:p.overs,m:p.maidens,
      r:p.runsConceded,w:p.wickets,e:p.economyRate}))});
  }
  check(scores.length && Number.isFinite(Date.parse(generatedAt)));
  return {time:Date.parse(m.endDateTimeUtc)||null,generated:Date.parse(generatedAt),
    state:clean(m.status),status:clean(m.resultString),idx:scores.length-1,scores,teams};
}

function ballMap(f,line,raw) {
  const d = raw.scoreDetails;
  check((raw.matchId==null || String(raw.matchId)===f.id) && raw.balls.length &&
    d.runs===line.r && d.wickets===line.w && Number(d.overs)===line.o);
  const balls = raw.balls.sort((a,b)=>a.timestamp-b.timestamp).map(b=>{
    check(b.inningsId===line.n+1 && (b.matchId==null || String(b.matchId)===f.id) &&
      b.timestamp >= f.start-3600000 && b.timestamp <= Date.now()+60000 &&
      number(b.totalRuns) && /^\d{1,4}\.\d{1,2}$/.test(String(b.overNum)));
    return [String(b.overNum),clean(b.ballLabel),b.totalRuns,b.batsmanStrikerId,
      b.bowlerStrikerId,b.timestamp,/wicket/i.test(b.event)?1:0];
  });
  check(balls.reduce((s,b)=>s+b[2],0)===line.r);
  check(balls.reduce((s,b)=>s+(b[6]||b[1]==='W'?1:0),0)===line.w);
  return {time:balls.at(-1)[5],o:line.o,r:line.r,w:line.w,balls,
    bats:raw.batters.map(p=>({id:p.batId,name:clean(p.batName),r:p.runs,b:p.balls,f:p.fours,s:p.sixes,sr:p.strikeRate})),
    bowl:raw.bowlers.map(p=>({id:p.bowlerId,name:clean(p.bowlName),o:p.overs,m:p.maidens,r:p.runs,w:p.wickets,e:p.economy}))};
}

const memo = new Map();
function cached(key,ms,load) {
  const old = memo.get(key);
  if (old?.until > Date.now()) return old.task;
  if (memo.size >= 256) memo.delete(memo.keys().next().value);
  const task = load().catch(error=>{
    if (memo.get(key)?.task===task) memo.delete(key);
    throw error;
  });
  memo.set(key,{task,until:Date.now()+ms});
  return task;
}

async function score(f,innings) {
  const fastTask = cached(f.id+'/fast',8000,async()=>fastScore(f,
    await readSource(origin+'/api/mcenter/livescore/'+f.id)));
  const cardTask = f.bcci && cached(f.id+'/card',30000,async()=>boardScore(f,
    await readSource('https://www.bcci.tv/api/bff/feed/v1/matches/'+f.bcci+'/scorecard')));
  const [fast,card] = await Promise.all([fastTask.catch(()=>null),cardTask?cardTask.catch(()=>null):null]);
  check(fast || card);
  const same = fast && card && JSON.stringify(fast.scores)===JSON.stringify(card.scores);
  const official = card && (!fast || isFinal(card.state));
  const main = official ? card : fast;
  const {teams,...summary} = main;
  const useCard = official || same;
  const source = same ? 'BCCI + Cricbuzz' : official ? 'BCCI' : 'Cricbuzz';
  const result = {id:f.id,source,fast:summary,checked:Date.now(),card:useCard?{teams:card.teams}:null};
  if (same && !summary.time) summary.time=fast.time;
  const line = main.scores[innings ?? main.idx];
  if (line && fast && JSON.stringify(fast.scores[line.n])===JSON.stringify(line)) {
    const key = [f.id,line.n,line.r,line.w,line.o].join('/');
    try {
      result['inn'+line.n] = await cached(key,60000,async()=>ballMap(f,line,
        await readSource(origin+'/api/mcenter/balls-map/'+f.id+'/'+(line.n+1))));
    } catch { /* Keep the verified summary if ball data is absent or out of sync. */ }
  }
  return result;
}
