const $=id=>document.getElementById(id), esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const paths={reload:'M20 11a8 8 0 1 0-2 6M20 4v7h-7',pin:'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0M14 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',bat:'M3 16 14 5l5 5L8 21zM17 7l5-5M6 13l5 5',ball:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M6 4q10 5 10 17M9 3q10 5 10 16',live:'M2 12h5l3-9 4 18 3-9h5',chart:'M4 20V11m7 9V4m7 16V8',card:'M3 4h18v16H3zM3 10h18M3 15h18M14 10v10',list:'M3 6h1m5 0h12M3 12h1m5 0h12M3 18h1m5 0h12',close:'M5 5l14 14M19 5 5 19',bell:'M18 9a6 6 0 1 0-12 0c0 6-3 6-3 8h18c0-2-3-2-3-8M10 21h4',clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2'};
const icon=n=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[n]+'"/></svg>';
const html=(id,s)=>{if($(id)._html!==s){$(id).innerHTML=s;$(id)._html=s}};
const get=k=>{try{return JSON.parse(localStorage.getItem('cf27'+k))}catch{}},save=(k,v)=>{try{localStorage.setItem('cf27'+k,JSON.stringify(v))}catch{}};
let en=get('en')||false,tab=0,selected=-1,over=-1,filter='all',alerts=false,audioCtx,toastTimer,lastOK=0,lastCheck=0,lastBall=0,failed=0,lastFetch={},busy={},timer;
const t=(hi,eng)=>en?eng:hi,teams=['IND','SL'],full=i=>i?t('श्रीलंका','Sri Lanka'):t('भारत','India'),key=i=>i?'two':'one',digits=o=>Math.round(Number(o||0)*10)%10+Math.floor(Number(o||0))*6,format=o=>Math.floor(digits(o)/6)+'.'+digits(o)%6;
const data={...seed};for(const k of ['one','two','fast','card']){let v=get(k);if(v?.time>(data[k]?.time||0))data[k]=v}
const img=['data:image/png;base64,@@in.png','data:image/png;base64,@@lk.png'];
const norm=n=>(n||'').toLowerCase().replace(/[^a-z]/g,'').replace('chamindu','chamidu').replace('ratnayake','rathnayake').replace('chakravarthy','chakaravarthy');
const find=(xs,n)=>xs?.find(p=>norm(p.name)===norm(n));
const roster=i=>data.card?.teams[i]?.players||seed.card.teams[i].players;
const finish=()=>/complete|result|abandon|finished|post.match/i.test(data.fast?.state+' '+data.card?.status)||/won by|match tied|no result/i.test(data.fast?.status+' '+data.card?.result);
const liveIdx=()=>data.two||data.fast?.idx===1||data.card?.teams[1]?.score?1:0;
const inning=()=>selected===-1?liveIdx():selected;
function info(i){
 const m=data[key(i)],c=data.card?.teams[i],fast=data.fast?.scores.find(x=>x.n===i);
 const list=[m&&{...m,src:'map'},fast&&{...fast,src:'fast'},c?.score&&{r:+c.score.split('/')[0],w:+(c.score.split('/')[1]||10),o:c.overs,src:'card'}].filter(Boolean);
 const best=list.sort((a,b)=>digits(b.o)-digits(a.o)||b.r-a.r||b.w-a.w)[0];
 if(!best)return null;
 const {r,w,o}=best,b=digits(o);return{r,w,o:format(o),b,rate:b?(r*6/b).toFixed(2):'0.00',lag:!m||b>digits(m.o)||r>m.r||w>m.w}
}
function players(i,bowl=false){
 const m=data[key(i)],c=data.card?.teams[i],pool=roster(bowl?1-i:i);
 const cardAhead=digits(c?.overs)>digits(m?.o)||!m;
 let rows=bowl?(cardAhead?c?.bowl:m.bowl):(cardAhead?c?.players.filter(p=>p.r!=null):m.bats);
 if(!bowl&&data.fast?.idx===i&&digits(data.fast?.scores.find(x=>x.n===i)?.o)>=Math.max(digits(m?.o),digits(c?.overs))){
  rows=[...(rows||[])];
  for(const v of data.fast?.current||[]){const j=rows.findIndex(p=>norm(p.name)===norm(v.name));if(j<0)rows.push(v);else if(v.b>=rows[j].b)rows[j]=v}
 }
 return (rows||[]).map(p=>{
  const q=find(pool,p.name),a=find(bowl?m?.bowl:m?.bats,p.name)||(!bowl&&find(data.fast?.current,p.name));
  const sync=digits(data.fast?.scores.find(x=>x.n===i)?.o)>=digits(m?.o)&&i===data.fast?.idx;
  const strike=!bowl&&(sync?data.fast.active[0]===a?.id:q?.strike);
  const on=bowl?(sync?data.fast.bowler===a?.id:a?.id===m?.balls.at(-1)[4]):(sync?data.fast.active.includes(a?.id):q?.on);
  return {...p,id:a?.id,pid:q?.id,team:bowl?1-i:i,out:q?.out==='not out'&&!on&&i===liveIdx()&&!finish()?null:q?.out,role:bowl,on:on&&!finish()&&i===liveIdx(),strike:strike&&!finish()&&i===liveIdx()};
 })
}
function deliveries(i){
 const m=data[key(i)];let r=0,w=0;
 return (m?.balls||[]).map(([num,label,runs,bat,bowl,ts,wicket],index)=>{
  const wk=wicket||label==='W',six=/^(6|N6)$/i.test(label),four=/^(4|N4)$/i.test(label),extra=/[a-z]/i.test(label)&&label!=='W';
  r+=runs;w+=wk?1:0;
  const type=wk?'out':extra?'extra':six?'six':four?'four':'';
  let text=wk?t('विकेट','Wicket'):six?t('छक्का','Six'):four?t('चौका','Four'):!runs?t('डॉट बॉल','Dot ball'):runs+t(' रन',runs===1?' run':' runs');
  if(extra)text=(/^wd|^w\d/i.test(label)?t('वाइड','Wide'):/^n/i.test(label)?t('नो-बॉल','No ball'):/^l/i.test(label)?t('लेग बाई','Leg bye'):/^b/i.test(label)?t('बाई','Bye'):label)+' · '+runs+t(' रन',' runs');
  if(wk&&runs)text+=' + '+runs;
  return {i,index,num,label,runs,bat,bowl,ts,wk,six,four,extra,type,text,r,w,over:Math.floor(+num),hitter:m.bats.find(p=>p.id===bat)?.name||'—',pitcher:m.bowl.find(p=>p.id===bowl)?.name||'—'};
 })
}
const stamp=x=>new Date(x).toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
const fresh=()=>lastOK&&Date.now()-lastOK<14000&&Date.now()-lastCheck<24000&&Date.now()-Math.max(data.fast?.time||0,data.card?.time||0,data[key(liveIdx())]?.time||0)<140000;
const dot=b=>'<button class="bubble '+b.type+'" data-ball="'+b.i+':'+b.index+'" aria-label="'+b.num+' '+esc(b.text)+'">'+esc(b.label)+'</button>';
function board(){
 const i=liveIdx(),x=info(i),done=finish(),m=data[key(i)],f=data.fast,c=data.card;
 let status=done?(/won|tied|no result/i.test(f?.status)?f.status:c.result):i?(c?.result&&/DLS|rain|reduced/i.test(c.result)?c.result:''):x.b>=120||x.w===10?t('श्रीलंका का लक्ष्य ','Target for Sri Lanka · ')+(x.r+1):t('भारत ने टॉस जीतकर बल्लेबाज़ी चुनी','India won the toss and chose to bat');
 const left=Math.max(0,120-x.b),need=i?Math.max(0,(f?.target||info(0).r+1)-x.r):0;
 if(i&&!done&&!status)status=en?'Sri Lanka need '+need+' off '+left+' balls':'श्रीलंका को '+left+' गेंदों में '+need+' रन चाहिए';
 if(!done&&/rain|interrupt|delay|stopped/i.test(f?.status))status=f.status;
 const live=fresh();
 const badge=done?t('समाप्त','FINAL'):live?t('लाइव','LIVE'):lastOK||failed?t('आखिरी स्कोर','LAST SCORE'):t('जुड़ रहा है…','CONNECTING');
 const time=(live&&lastCheck)||Math.max(f?.time||0,c?.time||0,m?.time||0);
 html('connection',icon('clock')+(done?'':live?t('जाँच ','Checked '):t('अपडेट ','Updated '))+stamp(time)+' IST');
 html('network',!live&&!done&&(failed||lastOK)?t('ताज़ा स्कोर मिलने में देरी है। ','Score updates are delayed. ')+'<a href="https://www.cricbuzz.com/live-cricket-scores/151668/ind-vs-sl-3rd-t20i-sri-lanka-tour-of-india-2026" target="_blank" rel="noopener">'+t('Cricbuzz पर देखें','Check Cricbuzz')+'</a>':'');
 html('board','<div class="badge '+(!done&&live?'live':'')+'">'+badge+'</div><div class="teams">'+[0,1].map(j=>{
 const y=info(j);return '<div><div class="names"><img class="flag" src="'+img[j]+'" alt="">'+full(j)+'</div><div class="score '+(!y?'wait':'')+'">'+(y?y.r+'/'+y.w:'—')+'</div><div class="overs">'+(y?y.o+t(' ओवर',' overs'):t('बल्लेबाज़ी बाकी','Yet to bat'))+'</div></div>'
 }).join('<span class="versus">VS</span>')+'</div><div class="status">'+esc(status)+'</div>');
 const ds=deliveries(i),recent=ds.filter(b=>b.over===ds.at(-1)?.over);
 const stat=(k,v)=>'<div class="stat"><span>'+k+'</span><b>'+v+'</b></div>';
 html('recent','<div class="strip">'+stat(t('रन रेट','CRR'),x.rate)+(i&&!done&&left?stat(t('ज़रूरी रेट','RRR'),(6*need/left).toFixed(2)):stat(t('चौके','Fours'),players(i).reduce((n,p)=>n+p.f,0)))+stat(t('छक्के','Sixes'),players(i).reduce((n,p)=>n+p.s,0))+'<div class="balls"><span class="muted">'+(recent.length?t('ओवर ','Over ')+(recent[0].over+1):t('गेंदों का इंतज़ार','Awaiting balls'))+'</span>'+recent.map(dot).join('')+'</div></div>');
 document.title='IND '+info(0).r+'/'+info(0).w+' · SL '+(info(1)?info(1).r+'/'+info(1).w:'')+' | CricFlash';
}
function person(p,more){
 const pic=p.pid?'<img loading="lazy" alt="" src="https://h4jcotsb7wdf7blj.public.blob.vercel-storage.com/player/9061/'+(p.team?8:6)+'/'+esc(p.pid)+'.png" onerror="this.remove()">':'';
 return '<button class="player" data-player="'+(p.role?'o':'b')+':'+esc(p.id||0)+'" '+(!p.id?'disabled':'')+'><span class="avatar">'+esc(p.name.split(' ').map(s=>s[0]).slice(0,2).join(''))+pic+'</span><span>'+esc(p.name)+(p.strike?' <b class="lit">*</b>':'')+(more&&p.out?'<small>'+esc(p.out==='not out'?t('नाबाद','Not out'):p.out)+'</small>':'')+'</span></button>';
}
function table(i,bowl,compact){
 let rows=players(i,bowl),m=data[key(i)],c=data.card?.teams[i];
 if(compact){
   const active=rows.filter(p=>p.on);
   rows=active.length?active:bowl?rows.filter(p=>p.id===m?.balls.at(-1)[4]):rows.slice(-2);
 }
 let heading=bowl?t('गेंदबाज़ी','Bowling'):t('बल्लेबाज़ी','Batting');
 let s='<section class="panel"><div class="head"><h2>'+icon(bowl?'ball':'bat')+heading+'</h2>'+(compact?'<button class="link" data-tab="1">'+t('पूरा स्कोरकार्ड','Full scorecard')+'</button>':'<span class="hint">'+teams[bowl?1-i:i]+'</span>')+'</div>';
 const labels=bowl?[t('गेंदबाज़','Bowler'),'O','M','R','W','ECO']:[t('बल्लेबाज़','Batter'),'R','B','4s','6s','SR'];
 if(rows.length)s+='<table class="table"><thead><tr>'+labels.map(l=>'<th>'+l+'</th>').join('')+'</tr></thead><tbody>'+rows.map(p=>'<tr><td>'+person(p,!compact&&!bowl)+'</td>'+(bowl?[format(p.o),p.m,p.r,p.w,(+p.e).toFixed(2)]:[p.r,p.b,p.f,p.s,(+p.sr).toFixed(2)]).map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
 if(!compact&&!bowl){
  const rest=roster(i).filter(p=>!find(rows,p.name)),x=info(i);
  if(rows.length&&x)s+='<div class="foot row"><span>'+t('अतिरिक्त','Extras')+' <b>'+(x.lag&&digits(c?.overs)<x.b?'…':Math.max(0,x.r-rows.reduce((a,p)=>a+p.r,0)))+'</b></span><b>'+t('कुल ','Total ')+x.r+'/'+x.w+' ('+x.o+')</b></div>';
  if(rest.length)s+='<div class="foot"><b>'+(rows.length?t('बल्लेबाज़ी नहीं की','Did not bat'):t('प्लेइंग XI','Playing XI'))+'</b><br>'+rest.map(p=>esc(p.name)).join(', ')+'</div>';
 }else if(!rows.length)s+='<div class="empty">'+t('आँकड़ों का इंतज़ार','Waiting for figures')+'</div>';
 return s+'</section>';
}
const feedRow=b=>'<button class="feedrow" data-ball="'+b.i+':'+b.index+'"><time>'+esc(b.num)+'</time><span class="bubble '+b.type+'">'+esc(b.label)+'</span><div><strong>'+esc(b.text)+'</strong><small>'+esc(b.pitcher)+t(' से ',' to ')+esc(b.hitter)+'</small></div></button>';
function graph(ds){
 const buckets=[];for(const b of ds){let item=buckets[b.over]??={r:0,w:0};item.r+=b.runs;item.w+=b.wk?1:0}
 const high=Math.max(8,...buckets.map(v=>v.r));
 return '<section class="panel"><div class="head"><h2>'+icon('chart')+t('हर ओवर के रन','Runs per over')+'</h2><span class="hint">'+t('लाल बिंदु = विकेट','Red dot = wicket')+'</span></div><div class="bars">'+buckets.map((v,j)=>'<button data-over="'+j+'" class="'+(v.w?'wicket':'')+'" style="height:'+Math.max(3,v.r*84/high)+'%" aria-label="Over '+(j+1)+', '+v.r+' runs"><i>'+v.r+'</i><span>'+(j+1)+'</span></button>').join('')+'</div></section>'
}
function render(){
 const i=inning(),ds=deliveries(i),x=info(i),m=data[key(i)];
 document.documentElement.lang=en?'en':'hi';$('language').textContent=t('EN','हिं');$('language').ariaLabel=t('Switch to English','हिन्दी में देखें');
 $('alert').ariaLabel=t('चौके, छक्के और विकेट की आवाज़','Boundary and wicket sound');$('alert').setAttribute('aria-pressed',alerts);$('alert').className=alerts?'on':'';html('alert',icon('bell'));
 html('details','<b>'+t('तीसरा T20I','3rd T20I')+'</b> · '+t('27 दिसम्बर','27 Dec')+' '+icon('pin')+t('पुणे','Pune'));
 board();
 html('tabs',[t('मैच','Overview'),t('स्कोरकार्ड','Scorecard'),t('हर गेंद','Ball by ball')].map((n,j)=>'<button aria-pressed="'+(tab===j)+'" data-tab="'+j+'" class="'+(tab===j?'chosen':'')+'">'+icon(['live','card','list'][j])+n+'</button>').join(''));
 let out='';
 if(tab)out+='<div class="toolbar"><div class="filters">'+teams.map((n,j)=>'<button data-team="'+j+'" class="'+(i===j?'chosen':'')+'">'+n+(info(j)?' '+info(j).r+'/'+info(j).w:'')+'</button>').join('')+'</div>'+(tab===2?'<select id="overs" aria-label="Over"><option value="-1">'+t('सभी ओवर','All overs')+'</option>'+[...new Set(ds.map(b=>b.over))].reverse().map(j=>'<option value="'+j+'" '+(j===over?'selected':'')+'>'+t('ओवर ','Over ')+(j+1)+'</option>').join('')+'</select>':'')+'</div>';
 if(x?.lag)out+='<div class="notice">'+t('गेंदों का ब्योरा ','Ball details through ')+(m?format(m.o):'—')+t(' ओवर तक है। अपडेट जारी है।',' overs. Updating…')+'</div>';
 if(!tab){
  out+='<div class="grid"><div class="stack">'+table(i,false,true)+table(i,true,true)+(ds.length?graph(ds):'')+'</div><section class="panel"><div class="head"><h2>'+icon('live')+t('ताज़ा गेंदें','Latest balls')+'</h2><button class="link" data-tab="2">'+t('सभी देखें','View all')+'</button></div>'+(ds.slice(-6).reverse().map(feedRow).join('')||'<div class="empty">'+t('गेंदों का इंतज़ार','Awaiting deliveries')+'</div>')+'</section></div>';
 }else if(tab===1){
  out+='<div class="stack">'+table(i,false,false)+(x?table(i,true,false):'')+'</div>';
 }else{
  const options=[['all',t('सभी','All')],['four',t('चौके','Fours')],['six',t('छक्के','Sixes')],['wk',t('विकेट','Wickets')],['extra',t('एक्स्ट्रा','Extras')]];
  out+='<div class="toolbar"><div class="filters">'+options.map(([k,n])=>'<button class="'+(k===filter?'chosen':'')+'" data-filter="'+k+'">'+n+'</button>').join('')+'</div></div>';
  const show=ds.filter(b=>(over===-1||b.over===over)&&(filter==='all'||b[filter])).reverse();
  out+='<div class="stack timeline">'+([...new Set(show.map(b=>b.over))].map(j=>{
    const group=ds.filter(b=>b.over===j),end=group.at(-1);
    return '<section class="panel"><div class="summary"><b>'+t('ओवर ','Over ')+(j+1)+'</b><span>'+group.reduce((n,b)=>n+b.runs,0)+t(' रन',' runs')+' · '+teams[i]+' '+end.r+'/'+end.w+'</span></div>'+show.filter(b=>b.over===j).map(feedRow).join('')+'</section>'
  }).join('')||'<div class="empty">'+(x?t('इस फ़िल्टर में कोई गेंद नहीं मिली','No matching deliveries'):t('पारी शुरू नहीं हुई है','Innings yet to start'))+'</div>')+'</div>';
 }
 if(document.activeElement?.id!=='overs')html('view',out);
 html('source',t('27 दिसम्बर 2026 · महाराष्ट्र क्रिकेट एसोसिएशन स्टेडियम, पुणे','27 Dec 2026 · Maharashtra Cricket Association Stadium, Pune'));
}
function notify(msg){$('toast').textContent=msg;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').textContent='',2600)}
function ping(wk=false){
 if(!audioCtx)return;
 const ctx=audioCtx,o=ctx.createOscillator(),g=ctx.createGain(),s=ctx.currentTime;
 o.frequency.setValueAtTime(wk?540:780,s);o.frequency.exponentialRampToValueAtTime(wk?180:1240,s+.18);
 g.gain.setValueAtTime(.075,s);g.gain.exponentialRampToValueAtTime(.0001,s+.35);o.connect(g);g.connect(ctx.destination);o.start();o.stop(s+.36);
}
function dialog(title,inside){
 $('modal').innerHTML='<div class="head"><h2>'+esc(title)+'</h2><button class="close" aria-label="Close" data-close>'+icon('close')+'</button></div>'+inside;
 if(!$('modal').open)$('modal').showModal();$('modal').scrollTop=0
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b){if(e.target===$('modal')&&e.target.getBoundingClientRect().top>e.clientY)$('modal').close();return}
 const d=b.dataset;
 if('close'in d){$('modal').close();return}
 if('ball'in d){
  const [i,j]=d.ball.split(':').map(Number),a=deliveries(i)[j];if(!a)return;
  const p=players(i).find(x=>x.id===a.bat);
  dialog(teams[i]+' · '+a.num+' · '+a.text,'<div class="summary"><span>'+esc(a.pitcher)+t(' से ',' to ')+esc(a.hitter)+'</span><b>'+a.r+'/'+a.w+'</b></div>'+(a.wk&&p?.out?'<div class="foot">'+esc(p.out)+'</div>':'')+'<div class="foot">'+t('इस ओवर की गेंदें','Deliveries this over')+'</div><div class="balls" style="padding:0 10px 20px">'+deliveries(i).filter(v=>v.over===a.over).map(v=>dot(v).replace('class="bubble',''+(v.index===j?'style="outline:2px solid white;outline-offset:2px" ':'')+'class="bubble')).join('')+'</div>');return;
 }
 if('player'in d){
  const [role,id]=d.player.split(':'),i=inning(),bowl=role==='o',p=players(i,bowl).find(v=>v.id===+id);if(!p)return;
  const a=deliveries(i).filter(v=>(bowl?v.bowl:v.bat)===+id);
  dialog(p.name,'<div class="summary">'+(bowl?p.w+'/'+p.r+' · '+format(p.o)+t(' ओवर',' overs'):p.r+' ('+p.b+') · '+p.f+' × 4 · '+p.s+' × 6')+'</div>'+a.reverse().map(feedRow).join(''));return;
 }
 if(b.id==='alert'){
  if(!alerts){try{audioCtx??=new AudioContext();audioCtx.resume();ping()}catch{notify(t('इस डिवाइस पर आवाज़ नहीं चल सकी','Audio unavailable'));return}}
  alerts=!alerts;notify(alerts?t('ऐप खुला रखने पर चौके, छक्के और विकेट की आवाज़ आएगी','Boundary and wicket sounds on while open'):t('आवाज़ बंद','Sound off'))
 }else if(b.id==='language'){en=!en;save('en',en)}
 else if(b.id==='reload'){sync(true);return}
 else if('tab'in d){tab=+d.tab;selected=-1;over=-1;filter='all'}
 else if('team'in d){selected=+d.team;over=-1;filter='all'}
 else if('filter'in d)filter=d.filter;
 else if('over'in d){over=+d.over;tab=2;selected=-1;filter='all'}
 render();
 if('over'in d||b.classList.contains('link'))$('tabs').scrollIntoView({behavior:'smooth'});
});
document.addEventListener('change',e=>{if(e.target.id==='overs'){over=+e.target.value;e.target.blur();render()}});
async function request(k){
 if(busy[k])return busy[k];
 lastFetch[k]=Date.now();
 busy[k]=(async()=>{
 try{
   const ctl=new AbortController(),timeout=setTimeout(()=>ctl.abort(),24500);
   const r=await fetch('/score/'+k,{signal:ctl.signal,cache:'no-store'});clearTimeout(timeout);
   if(!r.ok)throw Error('missing');
   const v=await r.json();if(!v.checked||!v.time)throw Error('bad time');
   const prev=data[k],idx=liveIdx();
   if(k==='fast'||k===key(idx)||k==='card'&&v.time>=(data.fast?.time||0)){lastOK=Date.now();lastCheck=Math.max(lastCheck,v.checked);failed=0}
   const changed=!prev||v.time>=prev.time&&JSON.stringify({...prev,checked:0,time:0})!==JSON.stringify({...v,checked:0,time:0});
   if(!prev||v.time>=prev.time){data[k]=v;if(changed)save(k,v)}
   if(v.balls&&v.time>lastBall){
    const b=deliveries(k==='one'?0:1).at(-1);
    if(alerts&&lastBall&&Date.now()-b.ts<90000&&(b.four||b.six||b.wk)){ping(b.wk);notify(b.num+' · '+b.text+' · '+b.hitter)}
    lastBall=v.time;
   }
   if(changed)render();else board();
   if(k==='fast'&&(info(liveIdx())?.lag||liveIdx()!==idx))request(key(liveIdx()));
   return true;
 }catch{if(k==='fast')failed++;board();return false}finally{delete busy[k]}
 })();
 return busy[k];
}
function sync(manual=false){
 clearTimeout(timer);
 if(document.hidden&&!manual)return;
 const now=Date.now(),i=liveIdx(),done=finish();
 let calls=[];
 function schedule(k,interval){if(manual||!lastFetch[k]||(!done&&now-lastFetch[k]>=interval)||(done&&info(i)?.lag&&now-lastFetch[k]>=30000))calls.push(request(k))}
 schedule('fast',failed>=3?5500:2100);schedule('card',30000);
 schedule(key(i),info(i)?.lag?2200:8500);
 if(i&&(!data.one||info(0)?.lag||manual||!lastFetch.one))schedule('one',15000);
 if(manual){$('reload').classList.add('spinning');Promise.all(calls).then(r=>{$('reload').classList.remove('spinning');notify(r.some(Boolean)?t('स्कोर जाँच लिया','Score checked'):t('कनेक्शन नहीं मिला। आखिरी स्कोर दिख रहा है।','Offline. Showing last score.'))})}
 board();timer=setTimeout(sync,done?30000:1100);
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden){lastFetch={};sync()}});
window.addEventListener('online',()=>{lastFetch={};sync()});
function stadium(){
 const el=document.querySelector('canvas'),w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;
 const px=Math.min(2,window.devicePixelRatio||1);el.width=w*px;el.height=h*px;
 const c=el.getContext('2d');c.scale(px,px);let n=151668;
 function rand(){n=n*16807%2147483647;return n/2147483647}
 function glow(x,y,r,rgb,a){let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+rgb+','+a+')');g.addColorStop(1,'rgba('+rgb+',0)');c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)}
 c.fillStyle='#071831';c.fillRect(0,0,w,h);glow(w*.18,h*.69,w*.52,'16,91,183',.85);glow(w*.93,h*.73,w*.46,'58,83,159',.83);
 const y=x=>h*(.75-.28*Math.pow((x-w*.5)/(w*.5),2));
 for(let z=0;z<4;z++){
  const dy=z*h*.091;
  c.fillStyle=['#102443','#091930','#0b1b31','#0e2441'][z];c.beginPath();c.moveTo(0,h);
  for(let x=0;x<=w;x+=2)c.lineTo(x,y(x)+dy);c.lineTo(w,h);c.fill();
  for(let j=0;j<w*2.6;j++){const x=rand()*w;c.globalAlpha=rand()*.8;c.fillStyle=['#94c3f1','#4d78c8','#ffffff','#ffbf84'][~~(rand()*4)];c.fillRect(x,y(x)+dy+rand()*h*.08,rand()*1.8+.5,1.2)}
  c.globalAlpha=.65;for(let x=0;x<w;x++){c.fillStyle=z===1?'#61aef6':'#5480c3';c.fillRect(x,y(x)+dy,1,1.5);if(x%8===0&&z===0){c.fillStyle='#d3f1ff';c.fillRect(x,y(x)-2,4,2)}}c.globalAlpha=1
 }
 for(let side of [0,1]){
  c.save();if(side){c.translate(w,0);c.scale(-1,1)}
  const a=w<600?.55:1,x=w*.073,b=h*.227;
  c.fillStyle='#21375b';c.fillRect(x-4,b,8,y(x)-b);
  glow(x,b,180*a,'87,166,255',.75);glow(x,b,85*a,'165,219,255',.94);
  c.save();c.translate(x,b);c.scale(a,a);c.rotate(-.23);c.shadowColor='#e0faff';c.shadowBlur=8;c.fillStyle='white';
  for(let u=-5;u<=5;u++)for(let v=0;v<4;v++){c.fillRect(u*7-2,v*6-10,5,4)}
  c.restore();glow(x,b,42*a,'217,239,255',.72);c.restore()
 }
 const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#04112000');g.addColorStop(.45,'#050e2044');g.addColorStop(1,'#061122e8');c.fillStyle=g;c.fillRect(0,0,w,h);
 glow(w*.5,h*.68,w*.44,'5,17,35',.76);
}
render();stadium();new ResizeObserver(stadium).observe(document.querySelector('canvas'));sync();
