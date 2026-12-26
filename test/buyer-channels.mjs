import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
test('buyer channel evidence has exact ten scoped rows and no invented source metrics',async()=>{
 const d=JSON.parse(await read('public/buyer-channels.json'));
 assert.equal(d.schemaVersion,1);assert.equal(d.network,'testnet');
 const ids=['hayes','firstset','trackingport','flopmesh','agenthub','nodrix','frcr','official','github','koko'];
 assert.deepEqual(d.channels.map(x=>x.id),ids);
 const counts=Object.fromEntries(['recorded','requested','pending','posted','live'].map(k=>[k,d.channels.filter(x=>x.state===k).length]));
 assert.deepEqual(counts,{recorded:2,requested:4,pending:2,posted:1,live:1});
 for(const row of d.channels){assert.equal(row.attribution,'unknown');assert.ok(Number.isFinite(Date.parse(row.recordedAt)));assert.ok(Object.values(row.metrics).every(x=>x===null));assert.ok(row.links.every(x=>new URL(x.url).protocol==='https:'))}
 assert.equal(d.channels.find(x=>x.id==='koko').candidateCount,0);
});
test('read-only mobile UI links back into dashboard and compiles',async()=>{
 const h=await read('public/buyer-channels.html');const script=h.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
 assert.doesNotThrow(()=>new Function(script));assert.match(h,/Unknown \/ unattributed/);assert.match(h,/No provider-origin correlation/);assert.match(h,/viewport/);
 assert.doesNotMatch(script,/setInterval|method:\s*['"]POST/);
 for(const path of ['worker.mjs','public/miners.html','public/race.html','server.mjs']) assert.match(await read(path),/buyer-channels\.html/);
});
