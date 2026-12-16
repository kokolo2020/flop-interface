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
