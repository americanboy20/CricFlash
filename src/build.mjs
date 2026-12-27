import fs from 'node:fs';
const read=f=>fs.readFileSync('src/'+f,'utf8');
const backend=read('backend.mjs');
const {feed}=await import('data:text/javascript;base64,'+Buffer.from(backend+'\nexport {feed}').toString('base64'));
let snap=fs.existsSync('src/data.json')?JSON.parse(read('data.json')):{};
if(!process.argv.includes('--offline')){
 await Promise.all(['one','fast','card'].map(async k=>{try{snap[k]=await feed(k)}catch{console.log(k,'unavailable')}}));
 if(snap.fast?.idx>0||snap.card?.teams[1]?.score)try{snap.two=await feed('two')}catch{}
 console.log(snap.fast?.scores,snap.card?.result,snap.one?.balls.length,snap.two?.balls.length)
 fs.writeFileSync('src/data.json',JSON.stringify(snap));
}
let page=read('index.html').replace('/*STYLE*/',()=>read('style.css')).replace('/*CODE*/',()=>read('app.js')).replace('/*DATA*/',()=>JSON.stringify(snap).replaceAll('<','\\u003c'));
for(const a of ['in.png','lk.png','inter','barlow'])page=page.replaceAll('@@'+a,fs.readFileSync('src/'+a).toString('base64'));
fs.writeFileSync('worker/index.js',backend+'\nconst page='+JSON.stringify(page)+';\n'+read('serve.mjs'));
