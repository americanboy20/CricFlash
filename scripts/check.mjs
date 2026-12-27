import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const seed=JSON.parse(fs.readFileSync('src/data.json'));
const app=fs.readFileSync('src/app.js','utf8').split('render();stadium();')[0]
const ctx={seed,window:{addEventListener(){}},document:{addEventListener(){}},console};
vm.runInNewContext(app+`
const all=deliveries(0);console.log('Verified deliveries, runs, wickets',all.length,all.at(-1).r,all.at(-1).w);
if(all.at(-1).r!==data.one.r||all.at(-1).w!==data.one.w||all[0].num!=='0.1')throw Error('ball list inconsistent');
if(!all.some(x=>x.extra&&x.six)||!all.some(x=>x.wk))throw Error('missing events');
if(!table(0,false,false).includes('Tilak')||!table(0,true,false).includes('Malinga')||!table(1,false,false).includes('Nissanka'))throw Error('scorecard');
if(!graph(all).includes('Over 1, 13 runs'))throw Error('graph');
`,ctx)
const worker=(await import('../worker/index.js')).default;
const doc=await(await worker.fetch(new Request('https://example.org/'))).text();
assert.ok(doc.includes('CricFlash'))
new vm.Script(doc.match(/<script>([\s\S]+)<\/script>/)[1])
