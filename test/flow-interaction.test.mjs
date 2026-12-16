import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
test('flow highlights new incoming and observed exit, not every initial row or disappearing rows',()=>{
 const source=readFileSync(new URL('../public/insights.mjs',import.meta.url),'utf8');
 const start=source.indexOf('let flowCurrent,');
 const end=source.indexOf('function pulseFlow',start);
 assert.ok(end>start);
 const ctx={a:{id:'a',state:'Incoming'},b:{id:'b',state:'Incoming'}};
 runInNewContext(source.slice(start,end),ctx);
 const check=(expr,expected)=>assert.equal(runInNewContext('JSON.stringify(observeFlow('+expr+').map(x=>x.id+":"+x.state))',ctx),JSON.stringify(expected));
 check('[a]',[]);
 check('[a,b]',['b:Incoming']);
 check('[{...b,state:"Completed"}]',['b:Completed']);
 check('[]',[]);
 check('[{...b,state:"Completed"}]',[]);
});

test('live view expires completed jobs after 15 minutes without removing other states',()=>{
 const source=readFileSync(new URL('../public/insights.mjs',import.meta.url),'utf8');
 const start=source.indexOf('const COMPLETED_VISIBLE_MS');
 const end=source.indexOf('function observeFlow',start);
 const ctx={rows:[
  {id:'recent',state:'Completed',ended:1000001},
  {id:'boundary',state:'Completed',ended:1000000},
  {id:'expired',state:'Completed',ended:999999},
  {id:'old-open',state:'Needs attention',ended:null},
  {id:'refund',state:'Discarded',ended:12},
 ]};
 runInNewContext(source.slice(start,end),ctx);
 assert.equal(runInNewContext('recentFlowRows(rows,1900000).map(x=>x.id).join()',ctx),'recent,boundary,old-open,refund');
 assert.equal(ctx.rows.length,5);
});
