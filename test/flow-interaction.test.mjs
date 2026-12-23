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

test('live view keeps the latest twenty regardless of job age or state',()=>{
 const source=readFileSync(new URL('../public/insights.mjs',import.meta.url),'utf8');
 const start=source.indexOf('const FLOW_VISIBLE_LIMIT');
 const end=source.indexOf('function observeFlow',start);
 const rows=Array.from({length:25},(_,i)=>({id:i,state:['Completed','Discarded','Incoming'][i%3],opened:i+1,ended:i%3===2?null:i+1}));
 const ctx={rows};runInNewContext(source.slice(start,end),ctx);
 assert.equal(runInNewContext('recentFlowRows(rows).length',ctx),20);
 assert.equal(runInNewContext('recentFlowRows(rows).map(x=>x.id).join()',ctx),Array.from({length:20},(_,i)=>24-i).join());
 assert.equal(ctx.rows.length,25);
});
test('cumulative job counters never depend on the twenty visible rows',()=>{
 const source=readFileSync(new URL('../public/insights.mjs',import.meta.url),'utf8');
 const start=source.indexOf('const FLOW_VISIBLE_LIMIT');
 const end=source.indexOf('function observeFlow',start);
 const ctx={snapshot:{jobSince:1,totals:{incoming:100,completed:70,discarded:25,needsAttention:5}},rows:[{state:'Completed'}]};
 runInNewContext(source.slice(start,end),ctx);
 for(const [lane,value] of [['Incoming','100'],['Completed','70'],['Discarded','25'],['Needs attention','5']])
  assert.equal(runInNewContext('flowLaneCount('+JSON.stringify(lane)+',rows,snapshot)',ctx),value);
 assert.equal(runInNewContext("flowLaneCount('Discarded',[],{jobSince:1,totals:{discarded:0}})",ctx),'0');
 assert.equal(runInNewContext("flowLaneCount('Discarded',[],{jobSince:1,totals:null})",ctx),'Unavailable');
});

test('slot average uses observed time and resets at 07:00 Bangkok',()=>{
 const source=readFileSync(new URL('../public/insights.mjs',import.meta.url),'utf8');
 const start=source.indexOf('const SLOT_DAY_MS');
 const end=source.indexOf('function renderSlots',start);
 const snapshot={updated_at:'2026-12-16T07:10:00+07:00',slots:{
  active:0,total:32,window_start:'2026-12-16T07:00:00+07:00',observed_seconds:300,active_slot_seconds:4200
 }};
 const ctx={H:3600000,statusDate:Date.parse,snapshot};
 runInNewContext(source.slice(start,end),ctx);
 assert.equal(runInNewContext('readSlots(snapshot,Date.parse("2026-12-16T07:11:00+07:00")).avg',ctx),14);
 assert.equal(runInNewContext('readSlots(snapshot,Date.parse("2026-12-16T07:11:00+07:00")).coverage',ctx),50);
 assert.equal(runInNewContext('readSlots(snapshot,Date.parse("2026-12-16T07:11:00+07:00")).active',ctx),0);
 assert.equal(runInNewContext('readSlots(snapshot,Date.parse("2026-12-16T07:36:00+07:00"))',ctx),null);
 snapshot.updated_at='2026-12-17T07:02:00+07:00';
 assert.equal(runInNewContext('readSlots(snapshot,Date.parse("2026-12-17T07:03:00+07:00")).avg',ctx),null);
});

test('network rates keep independently advancing series and do not infer zero',()=>{
 const source=readFileSync(new URL('../public/insights.mjs',import.meta.url),'utf8');
 const start=source.indexOf('const NETWORK_STEP='),end=source.indexOf('let networkPoints=',start);
 const ctx={};runInNewContext(source.slice(start,end),ctx);
 const a={at:100000,observed:99000,opened:100,settled:80,timedout:15};
 const b={at:160000,observed:155000,opened:118,settled:92,timedout:17};
 const run=(next,expected)=>{ctx.points=[a,next];assert.deepEqual(JSON.parse(runInNewContext('JSON.stringify(networkIntervals(points)[0])',ctx)),expected);};
 run(b,{at:160000,opened:18,settled:12,timedout:2});
 run({...b,at:400000},null);
 run({...b,opened:a.opened,observed:a.observed},{at:160000,opened:null,settled:12,timedout:2});
 run({...b,timedout:14},{at:160000,opened:18,settled:12,timedout:null});
 run({...b,opened:null},{at:160000,opened:null,settled:12,timedout:2});
 run({...a,at:160000},{at:160000,opened:null,settled:null,timedout:null});
});

test('region highlights exclude unknown and zero, handle ties, and reject incomplete data',()=>{
 const source=readFileSync(new URL('../public/insights.mjs',import.meta.url),'utf8');
 const start=source.indexOf('function regionLeaders('),end=source.indexOf('const hosts=section',start);
 const ctx={sample:{total:100,mapped:40,regions:[{region:'Unknown',settled:60},{region:'Asia',settled:15},{region:'Oceania',settled:0},{region:'Europe',settled:15},{region:'North America',settled:10}]}};
 runInNewContext(source.slice(start,end),ctx);
 assert.deepEqual(JSON.parse(runInNewContext('JSON.stringify(regionLeaders(sample).ranks)',ctx)),{Asia:1,Europe:1,'North America':2});
 assert.equal(runInNewContext('regionLeaders(sample).unknown.settled',ctx),60);
 ctx.sample.regions[1].settled=null;
 assert.equal(runInNewContext('regionLeaders(sample)',ctx),null);
});

test('map drill-down searches all miners and isolates unplaced entries',()=>{
 const source=readFileSync(new URL('../public/insights.mjs',import.meta.url),'utf8');
 const start=source.indexOf('function visibleGeoRows('),end=source.indexOf('function renderGeoDirectory(',start);
 const directory=[
  {name:'Min 1',pool:'Pool A',address:'ABC8',region:'Europe',location:'France'},
  {name:'Min 2',pool:'Pool B',address:'XYZ7',region:null,location:null},
  {name:'Min 3',pool:'Pool B',address:'XYZ9',region:'Asia',location:'Japan'}
 ];
 const ctx={directory};runInNewContext(source.slice(start,end),ctx);
 const get=(region,q)=>runInNewContext('visibleGeoRows(directory,'+JSON.stringify(region)+','+JSON.stringify(q)+').map(x=>x.address).join()',ctx);
 assert.equal(get('All',''),'ABC8,XYZ7,XYZ9');
 assert.equal(get('Unknown',''),'XYZ7');
 assert.equal(get('Europe','pool b'),'');
 assert.equal(get('All','  JaPaN  '),'XYZ9');
 assert.equal(get('All','abc8'),'ABC8');
});

test('net reporting uses exact same-cutoff total paid fees, including negative and unavailable net',()=>{
 const source=readFileSync(new URL('../public/insights.mjs',import.meta.url),'utf8');
 const start=source.indexOf('function netReportingTotals('),end=source.indexOf('function renderNetCards(',start);
 const ctx={since:1000,fees:{since:1000,at:2000,windows:[{key:'1h',from:1000,paid:'900000000000000000'},{key:'Canada',from:1000,paid:'2500000000000000000'}]}};
 runInNewContext(source.slice(start,end),ctx);
 const run=expr=>JSON.parse(runInNewContext('JSON.stringify('+expr+')',ctx));
 assert.deepEqual(run('netReportingTotals(51,since,fees)'),{paid:2.5,net:48.5});
 assert.deepEqual(run('netReportingTotals(1,since,fees)'),{paid:2.5,net:-1.5});
 assert.deepEqual(run('netReportingTotals(0,since,{...fees,windows:[{key:"Canada",from:since,paid:"0"}]})'),{paid:0,net:0});
 assert.deepEqual(run('netReportingTotals(51,since,{...fees,windows:[{key:"Canada",from:since,paid:null}]})'),{paid:null,net:null});
 assert.deepEqual(run('netReportingTotals(51,since,{...fees,since:999})'),{paid:null,net:null});
 assert.deepEqual(run('netReportingTotals(51,since,null)'),{paid:null,net:null});
});

test('dashboard removes expired bonus and duplicate fee cards while keeping total and net',()=>{
 const source=readFileSync(new URL('../public/insights.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(source,/bonus-countdown|First miner block bonus|const fees=section/);
 assert.match(source,/Total fees paid · FLOP/);
 assert.match(source,/Net FLOP since reset/);
 assert.match(source,/feeSnapshot=next/);
 assert.match(source,/drawCompletedHistory\(p,j\);flowMap=map\(p\)/);
});
