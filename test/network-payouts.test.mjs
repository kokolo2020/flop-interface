import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleDayPayouts} from '../network-payouts.mjs';
const from=Date.parse('2026-12-20T00:00:00+07:00');
const now=from+3600000, anchor={at:now,block:500};
const A='5GCFVPcdhZEnwikDG43idau8tE8zDZUz7RD61Re6AqWUPczb';
const B='5Dc1VxW6Aerd9zcF8MDgcgJCpvddGnhCbQuU3MqyEJWKxKaj';
const row=(k,miner,minerPaid,at,other={})=>({channelId:'0x'+String(k).padStart(64,'0'),miner,minerPaid,
 status:'settled',observationHead:'finalized',openedAt:from-1000,settlement:{timestamp:at,blockNumber:498},...other});
const page=(data)=>({data,pagination:{offset:0,total:data.length}});
test('separates highest single payment from top wallet and includes prior-day openings',()=>{
 const d=sampleDayPayouts(page([
  row(1,A,'72000000000000000000',from),row(2,A,'72000000000000000000',from+1),
  row(3,B,'80000000000000000000',from+1000),row(4,B,'999000000000000000000',from-2),
  row(5,B,'99000000000000000000000',now+1),row(6,B,'0',from+5),
  row(7,B,'9999',from+5,{observationHead:'best'}),row(8,A,'9999',from+6,{settlement:{timestamp:from+6,blockNumber:501}})
 ]),anchor,now+100);
 assert.equal(d.scope,'sample-only');assert.equal(d.matches,3);assert.equal(d.miners,2);
 assert.equal(d.topMiners[0].wallet,A);assert.equal(d.topMiners[0].total,'144000000000000000000');
 assert.equal(d.topPayments[0].wallet,B);assert.equal(d.topPayments[0].paid,'80000000000000000000');
});
test('refuses incomplete samples, duplicates, missing payout data, and prior Bangkok day heads',()=>{
 const a=row(1,A,'1',from);
 assert.throws(()=>sampleDayPayouts({data:[a],pagination:{offset:0,total:10}},anchor,now),/unavailable/);
 assert.throws(()=>sampleDayPayouts(page([a,a]),anchor,now),/Invalid/);
 assert.throws(()=>sampleDayPayouts(page([row(2,B,null,from)]),anchor,now),/incomplete/);
 assert.throws(()=>sampleDayPayouts(page([a]),{at:from-1000,block:500},now),/unavailable/);
});
