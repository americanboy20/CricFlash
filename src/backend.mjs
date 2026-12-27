const urls={
 fast:'https://www.cricbuzz.com/api/mcenter/livescore/151668',
 one:'https://www.cricbuzz.com/api/mcenter/balls-map/151668/1',
 two:'https://www.cricbuzz.com/api/mcenter/balls-map/151668/2',
 card:'https://www.bcci.tv/api/bff/feed/v1/matches/a22a8c66-5014-4f14-9ce8-dd38bb7f6c5a/scorecard'
};
function normalize(k,r){
 if(k==='card'){
   const {generatedAt,match,innings}=r.data;
   if(match.id!='237267'||!innings?.length)throw Error('match');
   return {time:Date.parse(generatedAt),status:match.status,result:match.resultString,teams:innings.slice(0,2).map(i=>({
     score:i.score,overs:i.overs,rate:i.runRate,extras:i.extras,
     players:[...i.battingRows,...i.didNotBat].map(p=>({id:p.playerId,name:p.playerName,out:p.dismissalString,r:p.runs,b:p.balls,f:p.fours,s:p.sixes,sr:p.strikeRate,on:p.isAtCrease,strike:p.isStriker})),
     bowl:i.bowlingRows.map(p=>({name:p.playerName,o:p.overs,m:p.maidens,r:p.runsConceded,w:p.wickets,e:p.economyRate}))
   }))};
 }
 if(k==='fast'){
   const m=r.miniscore,d=m.matchScoreDetails;
   if(d.matchId!=151668||!d.inningsScoreList?.length)throw Error('match');
   return {time:Number(m.responseLastUpdated||r.responseLastUpdated)*1000,state:d.state,status:m.status,idx:m.inningsId-1,scores:d.inningsScoreList.map(i=>({n:i.inningsId-1,r:i.score,w:i.wickets,o:i.overs})),current:[m.batsmanStriker,m.batsmanNonStriker].filter(p=>p?.id).map(p=>({id:p.id,name:p.name,r:p.runs,b:p.balls,f:p.fours,s:p.sixes,sr:p.strikeRate})),active:[m.batsmanStriker,m.batsmanNonStriker].map(p=>p?.id||0),bowler:m.bowlerStriker?.id,target:m.target,rr:m.requiredRunRate,stand:m.partnerShip};
 }
 const d=r.scoreDetails;
 if(!d||!r.balls?.length||r.balls[0].inningsId!=(k==='one'?1:2))throw Error('innings');
 return {time:Math.max(...r.balls.map(b=>b.timestamp)),r:d.runs,w:d.wickets,o:d.overs,rate:d.runRate,
 bats:r.batters.map(p=>({id:p.batId,name:p.batName,r:p.runs,b:p.balls,f:p.fours,s:p.sixes,sr:p.strikeRate})),
 bowl:r.bowlers.map(p=>({id:p.bowlerId,name:p.bowlName,o:p.overs,m:p.maidens,r:p.runs,w:p.wickets,e:p.economy})),
 balls:r.balls.sort((a,b)=>a.timestamp-b.timestamp).map(b=>[String(b.overNum),b.ballLabel,b.totalRuns,b.batsmanStrikerId,b.bowlerStrikerId,b.timestamp,String(b.event).includes('WICKET')?1:0])};
}
const memo={};
async function feed(k){
 let entry=memo[k];
 if(entry&&entry.until>Date.now())return entry.value;
 let task=(async()=>{
  const res=await fetch(urls[k],{headers:{accept:'application/json'},signal:AbortSignal.timeout(22000)});
  if(!res.ok)throw Error('feed');
  const data=normalize(k,await res.json());
  return {...data,checked:Date.parse(res.headers.get('date'))||Date.now()};
 })();
 const value=await task;
 memo[k]={value,until:Date.now()+({card:30000,fast:1500,one:2000,two:2000})[k]};
 return value;
}
