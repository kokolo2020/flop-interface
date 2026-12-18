import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeMinerFees,verifiedFee} from '../miner-fees.mjs';

const at=Date.UTC(2026,11,18,6);
const since=at-3*3_600_000;
const h=n=>'0x'+String(n).padStart(64,'0');
const address='miner';
const sample=(n,t,fee='1,000,000,000,000,000,001',sender=address)=>({
 hash:h(n),blockHash:h(10+n),blockNumber:n+10,timestamp:t,sender,success:false,
 events:[
  {section:'balances',method:'Withdraw',data:{who:sender,amount:'9,000'}},
  {section:'transactionPayment',method:'TransactionFeePaid',data:{who:sender,actualFee:fee,tip:'500'}}
 ]
});
const recent=sample(3,at-1), incoming=sample(2,at-2,'100','buyer');
const older=sample(1,at-5_000_000,'2');
const previous=sample(4,since-1,'333');
const setup=(options={})=>makeMinerFees({
 address,since,head:async()=>({at,block:20}),
 nonceAt:async(_,points)=>new Map(points.map(p=>[p,p===since?2:1])),
 canonical:async blocks=>blocks.map(h),
 getPage:async()=>[recent,incoming,older,previous],
 getDetail:async id=>[recent,older].find(x=>x.hash===id),
 ...options
});

test('fees use actual fee once, including a charged failed transaction, not withdrawals or extra tips', async()=>{
 const res=await setup()();
 assert.deepEqual(res.windows.map(x=>x.paid),['1000000000000000001','1000000000000000003','1000000000000000003']);
 assert.equal(res.windows[1].from,since);
 assert.equal(verifiedFee(recent,recent,address,20),1_000_000_000_000_000_001n);
});

test('a nonce gap, missing event, or mismatched canonical block means unavailable, not zero',async()=>{
 for (const options of [
  {getPage:async()=>[incoming,previous]},
  {getDetail:async()=>({...recent,events:[]})},
  {canonical:async ns=>ns.map(()=>h(999))}
 ]){
  const result=await setup(options)();
  assert.deepEqual(result.windows.map(x=>x.paid),[null,null,null]);
 }
});
test('zero requires confirmed coverage from the nonce and a successful history read',async()=>{
 let opts={nonceAt:async(_,points)=>new Map(points.map(p=>[p,0]))};
 const result=await setup({...opts,getPage:async()=>[incoming,previous]})();
 assert.deepEqual(result.windows.map(x=>x.paid),['0','0','0']);
 const failed=await setup({...opts,getPage:async()=>{throw Error();}})();
 assert.deepEqual(failed.windows.map(x=>x.paid),[null,null,null]);
});
