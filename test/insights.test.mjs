import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dayStart,summarizeChannels,jobFlow,brokerSource,HOUR} from '../extras-data.mjs';
test('Bangkok midnight resets at 17:00 UTC',()=>{
 assert.equal(dayStart(Date.parse('2026-12-16T17:04Z')),Date.parse('2026-12-16T17:00Z'));
 assert.equal(dayStart(Date.parse('2026-12-16T16:59Z')),Date.parse('2026-12-15T17:00Z'));
});
test('clock buckets separate opening and settlement, and omit the current partial hour',()=>{
 const at=Date.parse('2026-12-16T14:20Z');
 const row={channelId:'test',agent:'agent',status:'settled',observationHead:'finalized',openedAt:at-2*HOUR,openedBlock:100,minerPaid:'1000000000000000000',settlement:{timestamp:at-HOUR,blockNumber:101}};
 const open={...row,status:'open',channelId:'open',openedAt:at-60000,settlement:undefined};
 const notFinal={...row,observationHead:'best',channelId:'not-final'};
 const j=summarizeChannels([row,open,notFinal],{at,block:120});
 assert.equal(j.buckets.length,24);
 assert.equal(j.buckets[22].opened,1);
 assert.equal(j.buckets[23].paid,1);
 assert.equal(j.buckets[23].opened,null);
 assert.equal(j.windows[0].paid,0);
 assert.equal(j.windows[1].avg,HOUR);
 assert.equal(j.pairs.find(x=>x.id==='open').settled,null);
 assert.equal(j.pairs.find(x=>x.id==='test').paid,1);
 const broken=summarizeChannels([{...row,minerPaid:null}],{at,block:120});
 assert.equal(broken.buckets[23].paid,null);
 assert.equal(broken.windows[1].paid,null);
});

test('discard requires a finalized refund; old open is not declared blocked',()=>{
 const at=Date.parse('2026-12-16T14:20Z');
 const base={observationHead:'finalized',openedAt:at-2*HOUR,openedBlock:90};
 const rows=[
  {...base,channelId:'aged',status:'open'},
  {...base,channelId:'refund',status:'timedout',paymentStatus:'REFUNDED',updatedAt:at-100, statusBlockNumber:99},
  {...base,channelId:'unfinalized',status:'timedout',paymentStatus:'REFUNDED',updatedAt:at-100,statusBlockNumber:101},
  {...base,channelId:'unknown',status:'timedout',paymentStatus:'LOCKED',updatedAt:at-100,statusBlockNumber:99}
 ];
 const jobs=jobFlow(rows,{at,block:100});
 assert.deepEqual(jobs.map(j=>[j.id,j.state]),[['refund','Discarded'],['aged','Needs attention']]);
 assert.equal(jobs[0].paid,null);
});

test('broker matching respects the effective opening block and verified account format',()=>{
 const payer='5GEp8q8S6WLUrdin2haJpFuhMLrMB1t47AW4zadGzc1WPS9f';
 assert.equal(brokerSource(payer,669576),'free-broker');
 assert.equal(brokerSource(payer,669575),'unknown');
 assert.equal(brokerSource('0x689ac061df185b0db182a5407b548eb6bd3f55cbb5a185b72af2c8cc0238a31a',1075139),'free-broker');
 assert.equal(brokerSource(payer,null),'unknown');
 assert.equal(brokerSource('5unlisted',1500000),'unknown');
});

test('hourly chart only plots known positive finalized activity without a coverage watermark',()=>{
 const at=Date.parse('2026-12-17T02:16Z'), anchor={at,block:120};
 const empty=summarizeChannels([],anchor);
 assert.ok(empty.buckets.every(b=>b.paid===null&&b.opened===null));
 const paid={channelId:'paid',status:'settled',observationHead:'best',openedAt:at-HOUR,openedBlock:100,
  minerPaid:'5000000000000000000',settlement:{timestamp:at-30*60000,blockNumber:101}};
 const unread=summarizeChannels([paid],anchor);
 assert.deepEqual([unread.buckets[23].paid,unread.buckets[23].opened],[null,null]);
 const indexed={...paid,observationHead:'finalized'};
 const partial=summarizeChannels([indexed,{...indexed,channelId:'missing-amount',minerPaid:null}],anchor);
 assert.deepEqual([partial.buckets[23].paid,partial.buckets[23].opened],[5,2]);
});

test('completed history counts paid jobs older than the live window, not refunds or best-head rows',()=>{
 const at=Date.UTC(2026,11,17,10), block=10000;
 const settled=(id,h,amount,head='finalized')=>({status:'settled',channelId:id,
  observationHead:head,minerPaid:amount,settlement:{timestamp:at-h*3600000,blockNumber:9000}});
 const rows=[settled('old',72,'3000000000000000000'),settled('recent',0.1,'2500000000000000000'),
  settled('zero',1,'0'),settled('unfinalized',0.1,'9000000000000000000','best'),
  {status:'timedout',observationHead:'finalized',minerPaid:'9000000000000000000'}];
 const summary=summarizeChannels(rows,{at,block});
 assert.deepEqual(summary.completedHistory,{count:2,paid:5.5,lowest:{paid:2.5,at:at-360000},highest:{paid:3,at:at-72*3600000}});
 assert.deepEqual(summarizeChannels([rows[2]],{at,block}).completedHistory,{count:0,paid:0,lowest:null,highest:null});
 assert.equal(summarizeChannels([...rows,settled('bad',2,null)],{at,block}).completedHistory,null);
});

test('cumulative incoming counts include settled, discarded and still-open finalized channels',()=>{
 const at=Date.parse('2026-12-23T15:12:00+07:00'),block=100;
 const base={observationHead:'finalized',openedAt:at-HOUR*2,openedBlock:80};
 const rows=[
  {...base,channelId:'paid',status:'settled',minerPaid:'2000000000000000000',settlement:{timestamp:at-HOUR,blockNumber:90}},
  {...base,channelId:'refund',status:'timedout',paymentStatus:'REFUNDED',updatedAt:at-HOUR,statusBlockNumber:90},
  {...base,channelId:'open',status:'open'},
  {...base,channelId:'pending',status:'open',observationHead:'best'}
 ];
 const x=summarizeChannels(rows,{at,block});
 assert.deepEqual(x.counts,{incoming:3,discarded:1,open:1});
 assert.equal(x.completedHistory.paid,2);
 assert.equal(x.completedHistory.count,1);
});
