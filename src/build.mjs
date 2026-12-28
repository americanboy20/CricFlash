import fs from 'node:fs';
const read = f=>fs.readFileSync('src/'+f,'utf8');
const fixtures = JSON.parse(read('fixtures.json'));
const archive = JSON.parse(read('data.json'));
const seed = JSON.stringify({fixtures,archive}).replaceAll('<','\\u003c');
let page = read('index.html').replace('/*STYLE*/',()=>read('style.css'))
  .replace('/*CODE*/',()=>read('app.js')).replace('/*DATA*/',()=>seed);
for (const a of ['in.png','lk.png','inter','barlow']) {
  page=page.replaceAll('@@'+a,fs.readFileSync('src/'+a).toString('base64'));
}
fs.writeFileSync('worker/index.js',[
  'const pinned='+JSON.stringify(fixtures)+';',read('catalog.mjs'),read('backend.mjs'),
  'const page='+JSON.stringify(page)+';',read('serve.mjs')
].join('\n'));
