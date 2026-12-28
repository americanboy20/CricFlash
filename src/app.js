const $=id=>document.getElementById(id), esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const paths={reload:'M20 11a8 8 0 1 0-2 6M20 4v7h-7',pin:'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0M14 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',bat:'M3 16 14 5l5 5L8 21zM17 7l5-5M6 13l5 5',ball:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M6 4q10 5 10 17M9 3q10 5 10 16',live:'M2 12h5l3-9 4 18 3-9h5',chart:'M4 20V11m7 9V4m7 16V8',card:'M3 4h18v16H3zM3 10h18M3 15h18M14 10v10',list:'M3 6h1m5 0h12M3 12h1m5 0h12M3 18h1m5 0h12',close:'M5 5l14 14M19 5 5 19',bell:'M18 9a6 6 0 1 0-12 0c0 6-3 6-3 8h18c0-2-3-2-3-8M10 21h4',clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2'};
const icon=n=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[n]+'"/></svg>';
const html=(id,s)=>{if($(id)._html!==s){$(id).innerHTML=s;$(id)._html=s}};
const get=k=>{try{return JSON.parse(localStorage.getItem('cf27'+k))}catch{}},save=(k,v)=>{try{localStorage.setItem('cf27'+k,JSON.stringify(v))}catch{}};
let en=get('en')===true,tab=0,selected=-1,over=-1,filter='all',alerts=false,audioCtx,toastTimer;
const t=(hi,eng)=>en?eng:hi, key=i=>'inn'+i;
const digits=o=>Math.round(Number(o||0)*10)%10+Math.floor(Number(o||0))*6;
const format=o=>Math.floor(digits(o)/6)+'.'+digits(o)%6;
const names={IND:'भारत',SL:'श्रीलंका',ZIM:'ज़िम्बाब्वे',AUS:'ऑस्ट्रेलिया',NZ:'न्यूज़ीलैंड',ENG:'इंग्लैंड',RSA:'दक्षिण अफ्रीका',PAK:'पाकिस्तान',BAN:'बांग्लादेश',AFG:'अफ़ग़ानिस्तान',WI:'वेस्टइंडीज़'};
const flags={IND:'🇮🇳',SL:'🇱🇰',ZIM:'🇿🇼',AUS:'🇦🇺',NZ:'🇳🇿',ENG:'🏴󠁧󠁢󠁥󠁮󠁧󠁿',RSA:'🇿🇦',PAK:'🇵🇰',BAN:'🇧🇩',AFG:'🇦🇫'};
const full=team=>t(names[team.code]||team.name,team.name);
const city=f=>t(f.hi||f.city,f.city);
const desc=f=>f.bcci?t(['','पहला','दूसरा','तीसरा','चौथा','पाँचवाँ'][+f.desc[0]]+' '+({Test:'टेस्ट',ODI:'वनडे',T20I:'टी20'}[f.format]||f.format),f.desc):f.desc;
const pair=f=>f.teams.map(x=>x.code).join(' vs ');
const date=(ms,options)=>new Date(ms).toLocaleString(t('hi-IN','en-IN'),{timeZone:'Asia/Kolkata',...options});
const day=ms=>date(ms,{day:'numeric',month:'short',year:'numeric'});
const clock=ms=>date(ms,{hour:'numeric',minute:'2-digit',hour12:true})+' IST';
const category=(f,now=Date.now())=>f.complete||now>f.end+3600000?'past':now<f.start?'upcoming':'today';
const sorted=list=>[...list].sort((a,b)=>a.start-b.start);
function defaultMatch(list,now=Date.now()){
 const ordered=sorted(list), available=ordered.filter(f=>category(f,now)!=='past');
 return available.find(f=>f.teams.some(x=>x.code==='IND'))||available[0]||ordered.at(-1);
}
let matches=seed.fixtures, match=defaultMatch(matches), data={}, timer, controller, changedAt=0;
let lastOK=0, failed=false, pending=false, listState='loading', group='upcoming', navigation=0;
const finish=()=>/^(complete[d]?|result|abandoned|finished|cancelled|no result)$/i.test(data.fast?.state);
const liveIdx=()=>data.fast?.idx??0, inning=()=>selected===-1?liveIdx():selected;
const batting=i=>data.fast?.scores[i]?.code;
const bowling=i=>match.teams.find(team=>team.code!==batting(i))?.code;
const roster=i=>data.card?.teams[i]?.players||[];
function info(i){
 const line=data.fast?.scores[i];
 if(!line)return null;
 const b=digits(line.o);
 return {...line,o:format(line.o),b,rate:b?(line.r*6/b).toFixed(2):'0.00',lag:!data[key(i)]};
}
const norm=n=>(n||'').toLowerCase().replace(/[^a-z]/g,'').replace('chamindu','chamidu').replace('ratnayake','rathnayake').replace('chakravarthy','chakaravarthy');
const find=(xs,n)=>xs?.find(p=>norm(p.name)===norm(n));
function players(i,bowl=false){
 const m=data[key(i)],c=data.card?.teams[i],fast=data.fast;
 const rows=(bowl?m?.bowl:m?.bats) || (bowl?c?.bowl:c?.players.filter(p=>p.r!=null)) || [];
 return rows.map(p=>{
  const q=bowl?null:find(roster(i),p.name);
  const active=i===liveIdx()&&!finish()&&fresh();
  const on=active&&(bowl?fast.bowler===p.id:fast.active?.includes(p.id)||q?.on);
  return {...p,id:m?p.id:null,image:q?.image,out:q?.out,role:bowl,on,
    strike:active&&!bowl&&(fast.active?.[0]===p.id||q?.strike)};
 });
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
function fresh(now=Date.now()){
 const stamp=data.fast?.time;
 return !!(stamp && data.checked && lastOK && !failed && !finish() && !match.complete && now>=match.start &&
   now<=match.end+3600000 && now>=stamp && now-stamp<140000 && now>=data.checked && now-data.checked<45000 && now-lastOK<45000 &&
   (!changedAt||now-changedAt<140000) && /^(in progress|live)$/i.test(data.fast.state));
}
const dot=b=>'<button class="bubble '+b.type+'" data-ball="'+b.i+':'+b.index+'" aria-label="'+esc(b.num+' '+b.text)+'">'+esc(b.label)+'</button>';
function links(){
 const link=(url,name)=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+name+'</a>';
 const slug=match.teams.map(x=>x.name.toLowerCase().replaceAll(' ','-')).join('-vs-');
 return (match.bcci?link('https://www.bcci.tv/matches/'+match.bcci+'/'+slug+'/'+(Date.now()<match.start?'match-details':'scorecard'),'BCCI')+' · ':'')+
   link('https://www.cricbuzz.com/live-cricket-scores/'+match.id,'Cricbuzz');
}
function translatedStatus(value){
 if(en)return value;
 return value.replace(/^(.+) (?:win|won) by (\d+) runs?$/i,'$1 $2 रन से जीता')
   .replace(/^(.+) (?:win|won) by (\d+) (wkts?|wickets?)$/i,'$1 $2 विकेट से जीता')
   .replace(/^(.+) need (\d+) runs?$/i,'$1 को $2 रन चाहिए')
   .replace(/Day (\d+): Lunch Break/i,'दिन $1 · लंच ब्रेक')
   .replace(/Day (\d+): Stumps/i,'दिन $1 का खेल समाप्त')
   .replace(/Innings Break/i,'पारी का ब्रेक')
   .replace(/India\b/g,'भारत');
}
function board(){
 const i=liveIdx(),x=info(i),done=finish(),f=data.fast,live=fresh(),future=Date.now()<match.start;
 const stale=!!x&&!live&&!done;
 const badge=done?t('समाप्त','FINAL'):future?t('आगामी मैच','UPCOMING'):live?t('लाइव','LIVE'):
   stale?t('पुराना स्कोर','OLD SCORE'):pending?t('जाँच जारी है','CHECKING'):t('स्कोर उपलब्ध नहीं','NO SCORE');
 const updated=f?.time||data.checked;
 html('connection',icon('clock')+(updated?(f?.time?t('स्कोर ','Score '):t('जाँच ','Checked '))+day(updated)+' · '+clock(updated):clock(match.start)));
 const warning=stale?t('यह लाइव स्कोर नहीं है। आखिरी उपलब्ध स्कोर दिख रहा है।','Updates paused. Showing the last available score.'):
   failed&&!x&&!future?t('स्कोर की पुष्टि नहीं हो सकी। स्रोत पर देखें।','Could not verify the score. Check the source.'):
   done&&!lastOK?t('सहेजा हुआ अंतिम स्कोर','Saved final score'):'';
 html('network',warning?warning+' · '+links():'');
 const status=future?date(match.start,{weekday:'long'})+' · '+day(match.start)+' · '+clock(match.start):
   translatedStatus(f?.status||'')||t('स्रोत से स्कोर का इंतज़ार है','Waiting for a score from the source');
 $('board').parentElement.classList.toggle('preview',!x);
 html('board','<div class="badge '+(live?'live':stale?'old':'')+'">'+badge+'</div><div class="teams">'+match.teams.map(team=>{
   const scores=(f?.scores||[]).filter(s=>s.code===team.code);
   const flag=flags[team.code]||'';
   const value=scores.map(s=>s.r+'/'+s.w+(s.declared?'d':'')).join(' & ');
   return '<div><div class="names">'+esc(full(team))+'</div><div class="score '+(scores.length>1?'multi':'')+'">'+
     (x?value||'—':'<span class="emoji">'+flag+'</span>'+esc(team.code))+'</div><div class="overs">'+
     (x?(scores.length?scores.map(s=>format(s.o)).join(' & ')+t(' ओवर',' overs'):t('बल्लेबाज़ी बाकी','Yet to bat')):'')+'</div></div>';
 }).join('<span class="versus">VS</span>')+'</div><div class="status">'+esc(status)+'</div>');
 document.title=pair(match)+' · '+match.desc+' | CricFlash';
 if(!x){
   html('recent','<div class="strip venue">'+icon('pin')+esc(match.venue||city(match))+'</div>');return;
 }
 const ds=deliveries(i),recent=ds.filter(b=>b.over===ds.at(-1)?.over);
 const stat=(k,v)=>'<div class="stat"><span>'+k+'</span><b>'+v+'</b></div>';
 const rows=players(i);
 html('recent','<div class="strip">'+stat(t('रन रेट','CRR'),x.rate)+
   (f.target&&!done?stat(t('लक्ष्य','Target'),f.target):'')+
   (rows.length?stat(t('चौके','Fours'),rows.reduce((n,p)=>n+(+p.f||0),0))+stat(t('छक्के','Sixes'),rows.reduce((n,p)=>n+(+p.s||0),0)):'')+
   (recent.length?'<div class="balls"><span class="muted">'+t('ओवर ','Over ')+(recent[0].over+1)+'</span>'+recent.map(dot).join('')+'</div>':'')+'</div>');
}
function matchRow(f){
 return '<button class="fixture" data-match="'+f.id+'" aria-pressed="'+(match.id===f.id)+'"><span><b>'+esc(pair(f))+'</b><small>'+
   esc([desc(f),city(f)].filter(Boolean).join(' · '))+'</small></span><span>'+day(f.start)+'<small>'+clock(f.start)+'</small></span></button>';
}
function lineup(){
 const upcoming=sorted(matches.filter(f=>category(f)==='upcoming'&&f.id!==match.id));
 const related=upcoming.filter(f=>f.series===match.series);
 const list=related.length?related:upcoming;
 return '<section class="panel lineup"><div class="head"><h2>'+icon('clock')+
   (related.length?t('सीरीज़ के बाकी मैच','More in this series'):t('आगामी मैच','Upcoming matches'))+
   '</h2><button class="link" data-open>'+t('सभी मैच','All matches')+' →</button></div>'+
   (list.slice(0,5).map(matchRow).join('')||'<div class="empty">'+t('मैच चुनें या Cricbuzz लिंक डालें','Choose a match or enter a Cricbuzz link')+'</div>')+'</section>';
}
function results(){
 const q=$('query').value.trim().toLowerCase();
 const list=sorted(matches.filter(f=>q?[pair(f),...f.teams.flatMap(x=>[x.name,full(x)]),f.venue,city(f),f.desc,desc(f),f.series,f.id].join(' ').toLowerCase().includes(q):category(f)===group));
 if(group==='past'&&!q)list.reverse();
 html('groups',[['today',t('जारी','In play')],['upcoming',t('आगामी','Upcoming')],['past',t('पुराने','Past')]].map(([k,label])=>'<button data-group="'+k+'" class="'+(!q&&k===group?'chosen':'')+'">'+label+'</button>').join(''));
 html('results',list.map(matchRow).join('')||'<div class="empty">'+t('मैच नहीं मिला। Cricbuzz लिंक या ID डालें।','No matches. Try a Cricbuzz link or ID.')+'</div>');
}
function picker(){
 group=category(match);
 dialog(t('मैच चुनें','Choose match'),'<form id="search"><input type="search" id="query" autocomplete="off" aria-label="'+t('मैच खोजें','Search matches')+'" placeholder="'+t('टीम, शहर, Cricbuzz लिंक या ID','Team, city, Cricbuzz URL or ID')+'"><button class="link">'+t('खोलें','Open')+'</button></form><div class="filters" id="groups"></div><div id="results"></div>');
 results();
}
function person(p,more){
 const pic=/^https:\/\/h4jcotsb7wdf7blj\.public\.blob\.vercel-storage\.com\/player\/[0-9/]+\.png$/.test(p.image)?'<img loading="lazy" alt="" src="'+esc(p.image)+'" onerror="this.remove()">':'';
 return '<button class="player" data-player="'+(p.role?'o':'b')+':'+esc(p.id||0)+'" '+(!p.id?'disabled':'')+'><span class="avatar">'+esc(p.name.split(' ').map(s=>s[0]).slice(0,2).join(''))+pic+'</span><span>'+esc(p.name)+(p.strike?' <b class="lit">*</b>':'')+(more&&p.out?'<small>'+esc(p.out==='not out'?t('नाबाद','Not out'):p.out)+'</small>':'')+'</span></button>';
}
function table(i,bowl,compact){
 let rows=players(i,bowl),c=data.card?.teams[i];
 if(compact){
   const active=rows.filter(p=>p.on);
   rows=active.length?active:rows.slice(-2);
 }
 let heading=bowl?t('गेंदबाज़ी','Bowling'):t('बल्लेबाज़ी','Batting');
 let s='<section class="panel"><div class="head"><h2>'+icon(bowl?'ball':'bat')+heading+'</h2>'+(compact?'<button class="link" data-tab="1">'+t('पूरा स्कोरकार्ड','Full scorecard')+'</button>':'<span class="hint">'+esc(bowl?bowling(i):batting(i))+'</span>')+'</div>';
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
 const high=Math.max(8,...Array.from(buckets,v=>v?.r||0));
 return '<section class="panel"><div class="head"><h2>'+icon('chart')+t('हर ओवर के रन','Runs per over')+'</h2><span class="hint">'+t('लाल बिंदु = विकेट','Red dot = wicket')+'</span></div><div class="bars">'+buckets.map((v,j)=>'<button data-over="'+j+'" class="'+(v.w?'wicket':'')+'" style="height:'+Math.max(3,v.r*84/high)+'%" aria-label="Over '+(j+1)+', '+v.r+' runs"><i>'+v.r+'</i><span>'+(j+1)+'</span></button>').join('')+'</div></section>'
}
function render(){
 const i=inning(),ds=deliveries(i),x=info(i);
 document.documentElement.lang=en?'en':'hi';$('language').textContent=t('EN','हिं');$('language').ariaLabel=t('Switch to English','हिन्दी में देखें');
 $('alert').ariaLabel=t('चौके, छक्के और विकेट की आवाज़','Boundary and wicket sound');$('alert').setAttribute('aria-pressed',alerts);$('alert').className=alerts?'on':'';html('alert',icon('bell'));
 $('reload').ariaLabel=t('फिर से जाँचें','Refresh');
 $('alert').hidden=!info(liveIdx());
 $('choose').textContent=t('मैच चुनें','Choose match')+'  ▾';
 html('listing',listState==='loading'?t('मैच खोज रहे हैं…','Loading fixtures…'):listState==='failed'||listState==='partial'?t('सूची अधूरी हो सकती है','Limited schedule'):matches.length+t(' मैच',' matches'));
 html('details','<b>'+esc(desc(match))+'</b> · '+day(match.start)+' '+icon('pin')+esc(city(match)));
 html('source',esc(data.source?t('स्कोर स्रोत · ','Score source · ')+data.source:match.series)+(data.source&&data[key(inning())]?t(' · गेंदें Cricbuzz से',' · Balls via Cricbuzz'):''));
 html('links',links());
 board();
 if(!info(liveIdx())){html('tabs','');html('view',lineup());return}
 html('tabs',[t('मैच','Overview'),t('स्कोरकार्ड','Scorecard'),t('हर गेंद','Ball by ball')].map((n,j)=>'<button aria-pressed="'+(tab===j)+'" data-tab="'+j+'" class="'+(tab===j?'chosen':'')+'">'+icon(['live','card','list'][j])+n+'</button>').join(''));
 let out='';
 if(tab)out+='<div class="toolbar"><div class="filters">'+data.fast.scores.map(({code:n},j)=>'<button data-team="'+j+'" class="'+(i===j?'chosen':'')+'">'+esc(n)+' · '+(j+1)+(info(j)?' '+info(j).r+'/'+info(j).w:'')+'</button>').join('')+'</div>'+(tab===2?'<select id="overs" aria-label="Over"><option value="-1">'+t('सभी ओवर','All overs')+'</option>'+[...new Set(ds.map(b=>b.over))].reverse().map(j=>'<option value="'+j+'" '+(j===over?'selected':'')+'>'+t('ओवर ','Over ')+(j+1)+'</option>').join('')+'</select>':'')+'</div>';
 if(x?.lag)out+='<div class="notice">'+t('इस पारी की गेंदों का सत्यापित ब्योरा अभी उपलब्ध नहीं है।','Verified ball details unavailable for this innings.')+'</div>';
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
    return '<section class="panel"><div class="summary"><b>'+t('ओवर ','Over ')+(j+1)+'</b><span>'+group.reduce((n,b)=>n+b.runs,0)+t(' रन',' runs')+' · '+batting(i)+' '+end.r+'/'+end.w+'</span></div>'+show.filter(b=>b.over===j).map(feedRow).join('')+'</section>'
  }).join('')||'<div class="empty">'+(x?t('इस फ़िल्टर में कोई गेंद नहीं मिली','No matching deliveries'):t('पारी शुरू नहीं हुई है','Innings yet to start'))+'</div>')+'</div>';
 }
 if(document.activeElement?.id!=='overs')html('view',out);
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
 if('close'in d){navigation++;$('modal').close();return}
 if(b.id==='choose'||'open'in d){picker();return}
 if('group'in d){group=d.group;$('query').value='';results();return}
 if('match'in d){openId(d.match);return}
 if(b.closest('form'))return;
 if('ball'in d){
  const [i,j]=d.ball.split(':').map(Number),a=deliveries(i)[j];if(!a)return;
  const p=players(i).find(x=>x.id===a.bat);
  dialog(batting(i)+' · '+a.num+' · '+a.text,'<div class="summary"><span>'+esc(a.pitcher)+t(' से ',' to ')+esc(a.hitter)+'</span><b>'+a.r+'/'+a.w+'</b></div>'+(a.wk&&p?.out?'<div class="foot">'+esc(p.out)+'</div>':'')+'<div class="foot">'+t('इस ओवर की गेंदें','Deliveries this over')+'</div><div class="balls" style="padding:0 10px 20px">'+deliveries(i).filter(v=>v.over===a.over).map(v=>dot(v).replace('class="bubble',''+(v.index===j?'style="outline:2px solid white;outline-offset:2px" ':'')+'class="bubble')).join('')+'</div>');return;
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
 if(('team'in d||'tab'in d)&&!data[key(inning())])sync();
 if('over'in d||b.classList.contains('link'))$('tabs').scrollIntoView({behavior:'smooth'});
});
document.addEventListener('change',e=>{if(e.target.id==='overs'){over=+e.target.value;e.target.blur();render()}});
document.addEventListener('input',e=>{if(e.target.id==='query'){navigation++;results()}});
document.addEventListener('cancel',()=>{navigation++},true);
document.addEventListener('submit',async e=>{
 if(e.target.id!=='search')return;
 e.preventDefault();
 const q=$('query').value.trim();
 const id=q.match(/^(?:https?:\/\/(?:www\.|m\.)?cricbuzz\.com\/(?:live-cricket-scores|live-cricket-scorecard|cricket-match-facts)\/)?([1-9]\d{0,8})(?:\/.*)?$/i)?.[1];
 if(id)await openId(id);
 else $('results').querySelector('button')?.click();
});
async function fetchJSON(url,signal=AbortSignal.timeout(20000)){
 const res=await fetch(url,{signal,cache:'no-store'});
 if(!res.ok)throw Error('Unavailable');
 return res.json();
}
async function openId(id){
 const turn=++navigation;
 let f=matches.find(item=>item.id===id);
 if(!f){
   try {
     html($('results')?'results':'listing',t('मैच खोज रहे हैं…','Looking up match…'));
     f=await fetchJSON('/match/'+id);
     if(turn!==navigation)return;
     if(f.id!==id)throw Error();
     matches=[...matches,f];
   }catch{
     if(turn===navigation){
       const msg=t('इस ID के मैच की पुष्टि नहीं हुई।','Could not verify this match ID.');
       if($('results'))html('results','<div class="empty">'+msg+'</div>');else notify(msg);
     }
     return;
   }
 }
 choose(f);
}
function choose(f){
 navigation++;controller?.abort();clearTimeout(timer);
 $('modal').close();$('modal').replaceChildren();$('reload').classList.remove('spinning');
 match=f;tab=0;selected=over=-1;filter='all';lastOK=changedAt=0;failed=pending=false;
 const stored=get('match:'+match.id);
 data=match.id===seed.archive.id?seed.archive:{};
 if(match.start<=Date.now()&&stored?.id===match.id&&stored.fast?.scores?.length&&
    stored.checked>(data.checked||0)&&(!data.fast||/complete/i.test(stored.fast.state)))data=stored;
 history.replaceState(null,'','?match='+match.id);
 render();sync();
}
function accept(v){
 if(v.id!==match.id||!v.fast?.scores?.length||!v.checked)return false;
 if(finish()&&!/complete|result|finished|abandon|cancel/i.test(v.fast.state))return false;
 if(data.fast?.time && v.fast.time && v.fast.time<data.fast.time && !/complete/i.test(v.fast.state))return false;
 for(const line of v.fast.scores){
   const k=key(line.n);
   if(!v[k]&&data[k]&&JSON.stringify(line)===JSON.stringify(data.fast.scores[line.n]))v[k]=data[k];
 }
 const prev=data[key(v.fast.idx)]?.time, ds=v[key(v.fast.idx)];
 if(!changedAt||JSON.stringify(data.fast?.scores)!==JSON.stringify(v.fast.scores))changedAt=Date.now();
 data=v;lastOK=Date.now();failed=false;
 if(finish())match.complete=true;
 if(alerts&&prev&&ds?.time>prev&&fresh()){
   const b=deliveries(liveIdx()).at(-1);
   if(b&&(b.four||b.six||b.wk)){ping(b.wk);notify(b.num+' · '+b.text+' · '+b.hitter)}
 }
 save('match:'+match.id,v);
 return true;
}
async function sync(manual=false){
 clearTimeout(timer);
 if(document.hidden&&!manual)return;
 const before=match.start-Date.now();
 if(before>0){
   render();timer=setTimeout(sync,Math.min(before+100,60000));
   if(manual){loadMatches();notify(t('मैच अभी शुरू नहीं हुआ','Match has not started'))}
   return;
 }
 controller?.abort();
 const current=controller=new AbortController();
 const timeout=setTimeout(()=>current.abort(),27000);
 pending=true;
 if(manual)$('reload').classList.add('spinning');
 board();
 try{
   const params=new URLSearchParams();
   if(selected>=0)params.set('innings',selected);
   if(!match.teams[0].id)params.set('lookup','1');
   const path='/score/'+match.id+(params.size?'?'+params:'');
   const value=await fetchJSON(path,current.signal);
   if(controller!==current)return;
   if(!accept(value))throw Error('Invalid score');
 }catch{if(controller===current)failed=true}
 finally{
   clearTimeout(timeout);
   if(controller===current){
     pending=false;$('reload').classList.remove('spinning');render();
     if(manual)notify(failed?t('नया स्कोर नहीं मिला','No new score available'):t('स्कोर जाँच लिया','Score checked'));
     if(!finish()&&category(match)!=='past')timer=setTimeout(sync,failed?30000:12000);
   }
 }
}
async function loadMatches(){
 try{
   const list=await fetchJSON('/matches');
   matches=list.matches;
   if(!requested&&navigation===1&&category(match)==='past'&&matches.some(f=>category(f)!=='past'))choose(defaultMatch(matches));
   if(!matches.some(f=>f.id===match.id))matches.push(match);
   listState=list.partial?'partial':'ok';
 }catch{listState='failed'}
 render();
 if($('modal').open&&$('query'))results();
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden){sync();loadMatches()}});
window.addEventListener('online',()=>{sync();loadMatches()});
window.addEventListener('offline',()=>{failed=true;board()});
function stadium(){
 const el=document.querySelector('canvas'),w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;
 const px=Math.min(2,window.devicePixelRatio||1);el.width=w*px;el.height=h*px;
 const c=el.getContext('2d');c.scale(px,px);let n=12345;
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
function start(){
requested=new URLSearchParams(location.search).get('match');
choose(matches.find(f=>f.id===requested)||match);
stadium();new ResizeObserver(stadium).observe(document.querySelector('canvas'));
if(requested && requested!==match.id && /^[1-9]\d{0,8}$/.test(requested))openId(requested);
loadMatches();
setInterval(()=>{if(!document.hidden)loadMatches()},180000);
setInterval(()=>{if(!document.hidden&&data.fast&&!finish())board()},5000);
}
let requested;
start();
