// Add up to five public Testnet SS58 miner addresses here; no credentials.
export const PEER_MINERS = ['5Dc1VxW6Aerd9zcF8MDgcgJCpvddGnhCbQuU3MqyEJWKxKaj','5EFKN6XB4BUsfENmzwjkRmUfk1czHWv8eizUaxxM7wKZcFjC','5EC1T7kDZUnDGTLwFJ1AwUHnZmFM6HEY4yTsGusD8n8NLrAW','5G6pRiArw2tAAWdBgH5GD7oigqYD8jXKgvrPDJhYDF6toei9','5CA1bPh2HBHs81kcv2k38SgVES6FBtdnCwQAa6PshRVSuVLV'];
export const HOUR = 3600000;
export const dayStart = at => Math.floor((at + 7 * HOUR) / (24 * HOUR)) * 24 * HOUR - 7 * HOUR;
const amount = n => Number(n) / 1e18;
const validTime = n => Number.isFinite(n) && n > 0;
const validBlock = n => Number.isSafeInteger(n) && n > 0;
const finalized = r => r.observationHead === 'finalized';
const gross = rs => amount(rs.reduce((n,r)=>n+BigInt(r.minerPaid),0n));

export function jobFlow(rows, {at,block}) {
 return rows.flatMap(r=>{
  if(!finalized(r)||!validTime(r.openedAt)||!validBlock(r.openedBlock)||r.openedAt>at||r.openedBlock>block)return [];
  let state, ended=null, paid=null;
  if(r.status==='settled'&&validTime(r.settlement?.timestamp)&&r.settlement.timestamp<=at&&validBlock(r.settlement?.blockNumber)&&r.settlement.blockNumber<=block){
   state='Completed';ended=r.settlement.timestamp;paid=/^\d+$/.test(String(r.minerPaid??''))?amount(BigInt(r.minerPaid)):null;
  }else if(r.status==='timedout'&&r.paymentStatus==='REFUNDED'&&validTime(r.updatedAt)&&r.updatedAt<=at&&validBlock(r.statusBlockNumber)&&r.statusBlockNumber<=block){
   state='Discarded';ended=r.updatedAt;
  }else if(r.status==='open')state=at-r.openedAt>HOUR?'Needs attention':'Incoming';
  else return [];
  return [{id:r.channelId,agent:r.agent,opened:r.openedAt,settled:state==='Completed'?ended:null,ended,paid,state}];
 }).sort((a,b)=>(b.ended??b.opened)-(a.ended??a.opened));
}
export function summarizeChannels(rows, anchor) {
  const {at, block} = anchor;
  const end = Math.floor(at/HOUR)*HOUR;
  const start = end-24*HOUR;
  const validOpen = r => validTime(r.openedAt) && validBlock(r.openedBlock);
  const isSettled = r => r.status==='settled';
  const validPaid = r => validTime(r.settlement?.timestamp) && validBlock(r.settlement?.blockNumber) &&
    /^\d+$/.test(String(r.minerPaid ?? ''));
  const settled = rows.filter(r=>isSettled(r)&&finalized(r)&&validPaid(r)&&r.settlement.blockNumber<=block&&r.settlement.timestamp<=at);
  const opened = rows.filter(r=>validOpen(r)&&finalized(r)&&r.openedBlock<=block&&r.openedAt<=at);
  const paidComplete = rows.every(r=>!isSettled(r)||!finalized(r)||validPaid(r));
  const opensComplete = rows.every(r=>!finalized(r)||validOpen(r));
  const buckets=Array.from({length:24},(_,i)=>{
    const from=start+i*HOUR, to=from+HOUR;
    return {from, paid:paidComplete?gross(settled.filter(r=>r.settlement.timestamp>=from&&r.settlement.timestamp<to)):null,
      opened:opensComplete?opened.filter(r=>r.openedAt>=from&&r.openedAt<to).length:null};
  });
  const windows=[1,6,12,24].map(h=>{
    const jobs=settled.filter(r=>r.settlement.timestamp>at-h*HOUR);
    const times=jobs.filter(r=>validOpen(r)&&r.settlement.timestamp>=r.openedAt)
      .map(r=>r.settlement.timestamp-r.openedAt);
    return {h,count:paidComplete?jobs.length:null,paid:paidComplete?gross(jobs):null,
      avg:paidComplete&&times.length?times.reduce((a,b)=>a+b,0)/times.length:null,timed:times.length};
  });
  return {buckets,windows,pairs:jobFlow(rows,anchor).slice(0,30)};
}
