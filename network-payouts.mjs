import {dayStart} from './extras-data.mjs';

export const SAMPLE_LIMIT=100;
const validChannel=v=>typeof v==='string'&&/^0x[0-9a-f]{64}$/i.test(v);
const validWallet=v=>typeof v==='string'&&(/^[1-9A-HJ-NP-Za-km-z]{46,50}$/.test(v)||validChannel(v));
const validInt=n=>Number.isSafeInteger(n)&&n>0;
function byAmount(a,b,key) {
 const diff=BigInt(b[key])-BigInt(a[key]);
 return diff>0n?1:diff<0n?-1:0;
}
export function sampleDayPayouts(page,anchor,observedAt) {
 const rows=page?.data, total=page?.pagination?.total;
 if(!Array.isArray(rows)||!Number.isSafeInteger(total)||total<0||page.pagination.offset!==0||(page.pagination.limit!==undefined&&page.pagination.limit!==SAMPLE_LIMIT)||
    rows.length!==Math.min(total,SAMPLE_LIMIT)||!validInt(anchor?.at)||!validInt(anchor?.block)||
    !validInt(observedAt)||anchor.at>observedAt+60000||dayStart(anchor.at)!==dayStart(observedAt))
  throw Error('Payout sample unavailable');
 const from=dayStart(anchor.at), seen=new Set(), wallets=new Map(), payouts=[];
 for(const row of rows){
  if(row?.status!=='settled'||!validChannel(row.channelId)||seen.has(row.channelId.toLowerCase()))
   throw Error('Invalid payout sample');
  const id=row.channelId.toLowerCase();seen.add(id);
  if(row.observationHead!=='finalized')continue;
  const at=row.settlement?.timestamp, block=row.settlement?.blockNumber;
  if(!validInt(at)||!validInt(block))throw Error('Finalized payout data incomplete');
  if(at<from||at>anchor.at||block>anchor.block)continue;
  const paid=row.minerPaid;
  if(!validWallet(row.miner)||typeof paid!=='string'||!/^\d{1,39}$/.test(paid))
   throw Error('Finalized payout data incomplete');
  const wallet=validChannel(row.miner)?row.miner.toLowerCase():row.miner;
  const units=BigInt(paid);
  if(units===0n)continue;
  payouts.push({id,wallet,at,paid:units.toString()});
  const w=wallets.get(wallet)??{wallet,total:0n,count:0};
  w.total+=units;w.count++;wallets.set(w.wallet,w);
 }
 const topPayments=payouts.sort((a,b)=>byAmount(a,b,'paid')||a.at-b.at||a.id.localeCompare(b.id)).slice(0,10);
 const topMiners=Array.from(wallets.values(),w=>({...w,total:w.total.toString()}))
  .sort((a,b)=>byAmount(a,b,'total')||a.wallet.localeCompare(b.wallet)).slice(0,10);
 return {scope:'sample-only',from,through:anchor.at,block:anchor.block,checkedAt:observedAt,
  limit:SAMPLE_LIMIT,examined:rows.length,matches:payouts.length,miners:wallets.size,topPayments,topMiners};
}
