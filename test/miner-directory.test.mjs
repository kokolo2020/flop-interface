import {test} from 'node:test';
import assert from 'node:assert/strict';
import {publicMinerDirectory} from '../miner-directory.mjs';
import {gpuFamily,filterRows,success,compareFamily} from '../public/miners.mjs';
const at=Date.parse('2026-12-23T08:30:00Z');
const payload={network:'flop-testnet',genesis:'0x918abd58fb16306b30ef3886514cfaebffecb4de43e82b6f8ec4795c43cfd800',updatedAt:new Date(at).toISOString(),statsThroughBlock:1861484,statsWindowHours:21.99,totalCount:3,miners:[
 {miner:'5'+'A'.repeat(47),name:'H100 one',gpu:'1x NVIDIA H100 SXM',modelFamily:'Qwen3-14B',ready:true,settled6h:548,timedOut6h:74,settled24h:1600,endpoint:'https://private.example',key:'never included'},
 {miner:'5'+'B'.repeat(47),name:'H100 two',gpu:'H100',modelFamily:'Qwen3-14B',ready:false,settled6h:100,timedOut6h:1},
 {miner:'5'+'C'.repeat(47),name:'A100',gpu:'NVIDIA A100-SXM4',modelFamily:'Qwen3-14B',ready:true,settled6h:364,timedOut6h:117},
]};
test('public directory is fresh, network-pinned, sanitized and usable by GPU filters',()=>{
 const x=publicMinerDirectory(payload,at),rows=x.rows;
 assert.equal(rows.length,3);assert.equal(x.statsHours,21.99);assert.ok(!('endpoint' in rows[0])&&!('key' in rows[0]));
 assert.equal(gpuFamily('1x NVIDIA H100 SXM'),'H100');assert.equal(gpuFamily('1x NVIDIA GeForce RTX 5090 (32 GB)'),'RTX 5090');
 assert.deepEqual(filterRows(rows,{gpu:'H100',ready:'ready'}).map(r=>r.name),['H100 one']);
 assert.deepEqual(filterRows(rows,{query:'A100',model:'Qwen3-14B'}).map(r=>r.name),['A100']);
 assert.equal(compareFamily(rows,'H100').median,548);assert.equal(compareFamily(rows,'RTX 5090').median,null);
 assert.ok(Math.abs(success(rows[0])-88.10289389067524)<1e-5);
});
test('stale and wrong chain snapshots are refused, missing counts remain unavailable',()=>{
 assert.throws(()=>publicMinerDirectory(payload,at+1800001));
 assert.throws(()=>publicMinerDirectory({...payload,genesis:'wrong'},at));
 assert.equal(publicMinerDirectory({...payload,statsWindowHours:2},at).rows[0].settled6h,null);
 assert.equal(success({settled6h:0,discarded6h:0}),null);
 assert.equal(success({settled6h:2,discarded6h:null}),null);
});
test('dashboard exposes the directory as a read-only sanitized API',async t=>{
 const {createDashboardHandler,config}=await import('../netlify/functions/dashboard.mjs');
 const current={...payload,updatedAt:new Date().toISOString()};
 t.mock.method(globalThis,'fetch',async url=>{assert.equal(url,'https://hayesfloptribe.com/api/miners?ready=0');return Response.json(current);});
 const handler=createDashboardHandler({FLOP_MINER_ADDRESS:'5'+'Z'.repeat(47),FLOP_STORAGE_SUFFIX:'0'.repeat(96)});
 assert.ok(config.path.includes('/api/miner-directory'));
 const resp=await handler(new Request('https://monitor.example/api/miner-directory'));
 assert.equal(resp.status,200);
 assert.equal((await resp.json()).rows.length,3);
 assert.equal((await handler(new Request('https://monitor.example/api/miner-directory',{method:'POST'}))).status,405);
 assert.match(await handler(new Request('https://monitor.example/')).then(r=>r.text()),/href="\/miners.html"/);
});
