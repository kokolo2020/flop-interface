import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeAgents} from '../extras-data.mjs';

const at=1797606000000, block=1700000, since=at-86400000;
const agent='5GEp8q8S6WLUrdin2haJpFuhMLrMB1t47AW4zadGzc1WPS9f';
const make=(id,extra={})=>({channelId:'0x'+String(id).padStart(64,'0'),agent,
 openedAt:at-60000,openedBlock:block-40,statusBlockNumber:block-1,updatedAt:at-30000,
 observationHead:'finalized', status:'open',paymentStatus:'LOCKED',...extra});
const settlement={timestamp:at-30000,blockNumber:block-1};

test('groups finalized channels by wallet, deduplicates, and keeps old discarded jobs in stats',()=>{
 const paid=make(1,{status:'settled',paymentStatus:'PAID',minerPaid:'12000000000000000000',settlement});
 const x=summarizeAgents([paid,paid,make(2,{status:'timedout',paymentStatus:'REFUNDED',openedAt:at-5000000,updatedAt:at-4000000}),make(3),make(4,{openedAt:since-1}),make(5,{observationHead:'best'}),make(6,{agent:null}),make(7,{status:'pendingAck'})],{at,block},since);
 assert.deepEqual([x.totalJobs,x.unattributed,x.repeatWallets],[5,1,1]);
 const w=x.wallets[0];
 assert.deepEqual([w.opened,w.open,w.settled,w.paidJobs,w.discarded,w.other,w.brokerJobs,w.paid],[4,1,1,1,1,1,4,12]);
});

test('unavailable payout data does not become zero; a zero settlement is not paid',()=>{
 const a=summarizeAgents([make(1,{status:'settled',settlement})],{at,block},since).wallets[0];
 assert.equal(a.paid,null);
 const b=summarizeAgents([make(2,{status:'settled',settlement,minerPaid:'0'})],{at,block},since).wallets[0];
 assert.deepEqual([b.settled,b.paidJobs,b.paid],[1,0,0]);
});
