import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../worker/index.js';

const read = file=>fs.readFileSync('src/'+file,'utf8');
const fixtures = JSON.parse(read('fixtures.json'));
const archive = JSON.parse(read('data.json'));
const run = code=>vm.runInContext(code,ctx);
const ctx = vm.createContext({seed:{fixtures,archive}, document:{addEventListener(){}},
  window:{addEventListener(){}},console, localStorage:{setItem(){}}});
run(read('app.js').replace(/\nstart\(\);\s*$/,''));
const backend = vm.createContext({});
vm.runInContext(read('catalog.mjs')+read('backend.mjs'),backend);
const request = path=>worker.fetch(new Request('https://test.invalid'+path));
const now = Date.now();
const f = {...fixtures[0],start:now-600000,end:now+600000,complete:false};
const line = {inningsId:1,batTeamId:5,score:8,wickets:0,overs:1};
const raw = {miniscore:{matchScoreDetails:{matchId:+f.id,inningsScoreList:[line],state:'In Progress'},
  inningsId:1,timestamp:now-6000,responseLastUpdated:Math.floor(now/1000)}};

test('Official schedule, next match, rollover and Indian time',()=>{
  assert.equal(new Set(fixtures.map(x=>x.id)).size,9);
  assert.equal(new Set(fixtures.map(x=>x.bcci)).size,9);
  assert.equal(run("defaultMatch(matches,Date.parse('2026-12-28T00:00Z')).id"),'151679');
  assert.equal(run("defaultMatch(matches,Date.parse('2027-01-04T00:00Z')).id"),'151690');
  assert.match(run('en=true; clock(matches[1].start)'),/2:00\s*pm IST/i);
  assert.equal(run('en=false; desc(matches[1])'),'पहला वनडे');
  assert.equal(run('full(matches[1].teams[1])'),'ज़िम्बाब्वे');
  assert.equal(run('en=true; full(matches[1].teams[1])'),'Zimbabwe');
});

test('Saved Pune final, every delivery, scorecards, wickets and chart',()=>{
  run('match=matches[0];data=seed.archive;en=true');
  assert.equal(run('finish()'),true);
  for(const [i,r,w] of [[0,259,6],[1,242,10]]){
    const all=run('deliveries('+i+')');
    assert.equal(all[0].num,'0.1');
    assert.equal(all.at(-1).r,r);
    assert.equal(all.at(-1).w,w);
    assert.ok(all.some(b=>b.wk));
  }
  assert.ok(run('deliveries(0).some(b=>b.extra&&b.six)'));
  assert.match(run('table(0,false,false)'),/Tilak/);
  assert.match(run('table(0,true,false)'),/Malinga/);
  assert.match(run('table(1,false,false)'),/Nissanka/);
  assert.match(run('graph(deliveries(0))'),/Over 1, 13 runs/);
});

test('Reject a wrong match, wrong side, future timestamp and invalid wickets',()=>{
  for(const change of [
    m=>m.matchScoreDetails.matchId++,
    m=>m.matchScoreDetails.inningsScoreList[0].batTeamId=99,
    m=>m.timestamp=now+120000,
    m=>m.matchScoreDetails.inningsScoreList[0].wickets=11]){
    const bad=structuredClone(raw);change(bad.miniscore);
    assert.throws(()=>backend.fastScore(f,bad));
  }
  const fast=backend.fastScore(f,raw);
  assert.equal(fast.scores[0].code,'SL');
  assert.equal(fast.time,now-6000);
});

test('Four innings, including follow-on, are ordered by innings ID',()=>{
  const multi=structuredClone(raw);
  multi.miniscore.inningsId=4;
  multi.miniscore.matchScoreDetails.inningsScoreList=[5,2,2,5].map((batTeamId,i)=>({...line,batTeamId,inningsId:i+1})).reverse();
  const fast=backend.fastScore(f,multi);
  assert.equal(fast.idx,3);
  assert.equal(fast.scores.map(s=>s.code).join(), 'SL,IND,IND,SL');
});

test('BCCI identity and date must agree with the pinned fixture',()=>{
  const match={gid:f.bcci,id:f.boardId,startDateTimeUtc:new Date(f.start).toISOString(),
    teams:f.teams.map(t=>({id:t.board,name:t.name})),status:'live'};
  const data={match,generatedAt:new Date().toISOString(),innings:[
    {inningsNumber:1,teamId:'8',score:'8/0',overs:'1',battingRows:[],didNotBat:[],bowlingRows:[]}
  ]};
  assert.equal(backend.boardScore(f,{data}).scores[0].code,'SL');
  for (const change of [{gid:'wrong'},{id:'wrong'},{startDateTimeUtc:'2025-01-01'}]){
    assert.throws(()=>backend.boardScore(f,{data:{...data,match:{...match,...change}}}));
  }
});

test('No mismatched ball map, innings or totals',()=>{
  const score={n:0,r:1,w:0,o:0.1};
  const map={scoreDetails:{runs:1,wickets:0,overs:0.1},batters:[],bowlers:[],
    balls:[{inningsId:1,overNum:0.1,totalRuns:1,timestamp:now-1000,ballLabel:'1'}]};
  assert.equal(backend.ballMap(f,score,map).r,1);
  assert.throws(()=>backend.ballMap(f,{...score,n:1},map));
  assert.throws(()=>backend.ballMap(f,{...score,r:2},map));
  assert.throws(()=>backend.ballMap(f,score,{...map,matchId:'other'}));
});

test('Cached, failed, late, future and frozen responses cannot be LIVE',()=>{
  ctx.fixture=f;ctx.reply={id:f.id,checked:now,fast:backend.fastScore(f,raw)};
  run('match=fixture;data=reply;lastOK=0;failed=false');
  assert.equal(run('fresh()'),false);
  assert.equal(run('accept({...reply,id:"999"})'),false);
  assert.equal(run('accept(reply);fresh()'),true);
  for (const state of ['failed=true','lastOK-=46000','changedAt=Date.now()-150000',
    'data.fast.time-=141000','data.fast.time+=60000','data.checked-=50000']){
    assert.equal(run('lastOK=Date.now();failed=false;changedAt=0;data=JSON.parse(JSON.stringify(reply));'+state+';fresh()'),false);
  }
});

test('Catalog reads both schedule arrays and match objects, deduplicates and skips invalid IDs',()=>{
  const m={matchId:12,team1:{teamName:'Alpha',teamSName:'A',teamId:3},
    team2:{teamName:'Beta',teamSName:'B',teamId:7},startDate:now,endDate:now+1000};
  const rows=[{matchInfo:m},{matchInfo:[m,{...m,matchId:13},{...m,matchId:'../'}]}];
  const html='<script>self.__next_f.push([1,'+JSON.stringify('11:'+JSON.stringify(rows))+'])</script>';
  assert.equal(backend.parseList(html).map(x=>x.id).join(),'12,13');
  assert.throws(()=>backend.parseFacts(html,'12'));
});

test('Worker serves runnable UI and rejects old, arbitrary and invalid score paths',async()=>{
  const doc=await (await request('/')).text();
  assert.match(doc,/CricFlash/);
  new vm.Script(doc.match(/<script>([\s\S]+)<\/script>/)[1]);
  for(const path of ['/score/fast','/score/0','/score/https://evil.test','/score/1/2','/match/xyz']){
    assert.equal((await request(path)).status,404);
  }
  assert.equal((await request('/score/151668?innings=-1')).status,400);
});

test('Unavailable sources give a partial catalog and explicit 503 without cross-match fallback',async t=>{
  t.mock.method(globalThis,'fetch',async()=>{throw Error('offline')});
  const result=await (await request('/matches')).json();
  assert.equal(result.partial,true);
  assert.equal(result.matches.length,fixtures.length);
  assert.equal((await request('/score/151668')).status,503);
  assert.equal((await request('/score/999')).status,404);
});
