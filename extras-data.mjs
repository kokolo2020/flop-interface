// Add up to five public Testnet SS58 miner addresses here; no credentials.
export const PEER_MINERS = ['5Dc1VxW6Aerd9zcF8MDgcgJCpvddGnhCbQuU3MqyEJWKxKaj','5EFKN6XB4BUsfENmzwjkRmUfk1czHWv8eizUaxxM7wKZcFjC','5EC1T7kDZUnDGTLwFJ1AwUHnZmFM6HEY4yTsGusD8n8NLrAW','5G6pRiArw2tAAWdBgH5GD7oigqYD8jXKgvrPDJhYDF6toei9','5CA1bPh2HBHs81kcv2k38SgVES6FBtdnCwQAa6PshRVSuVLV'];
// Fixed reporting epoch, not a rolling daily reset. On-chain history is untouched.
export const TRACKED_MINER = {address:'5GCFVPcdhZEnwikDG43idau8tE8zDZUz7RD61Re6AqWUPczb', since:Date.parse('2026-12-23T17:42:00+07:00')};
export const openedSince = (rows,since) => since===null ? rows : rows.filter(r=>Number.isSafeInteger(r.openedAt)&&r.openedAt>=since);
export const HOUR = 3600000;
export const dayStart = at => Math.floor((at + 7 * HOUR) / (24 * HOUR)) * 24 * HOUR - 7 * HOUR;
const amount = n => Number(n) / 1e18;
const validTime = n => Number.isFinite(n) && n > 0;
const validBlock = n => Number.isSafeInteger(n) && n > 0;
const finalized = r => r.observationHead === 'finalized';
const gross = rs => amount(rs.reduce((n,r)=>n+BigInt(r.minerPaid),0n));

// FLOP Testnet D10 public free inference payer register (verified 2026-12-16):
// https://docs.flop.network/docs/testnet-free-broker-voucher-register
const FREE_BROKER_PAYERS = [
  {ss58:'5GEp8q8S6WLUrdin2haJpFuhMLrMB1t47AW4zadGzc1WPS9f',account:'0xb8a6861035705f800437c985f938e31a2e02e2959f6fc883a486ee16d1ad855c',from:669576,through:Infinity},
  {ss58:'5ERropFR8b6NDRUe63gKVHvkD54DYZ1WKnCcMwcBLVwBq222',account:'0x689ac061df185b0db182a5407b548eb6bd3f55cbb5a185b72af2c8cc0238a31a',from:1075139,through:Infinity},
  {ss58:'5D25MTtsDWHSsMULobXrVQCH6Qujks5Yvm8TqDi11rXuG1Hd',account:'0x2a3adc5fd7494f793612f12077d3a56af49148c9372eaa7e33b0b9be71eba469',from:1075139,through:Infinity},
  {ss58:'5GCDk7zbGtEBZx2AQbSJD7vjQC3VtEJcrUzyM57oawUJPCFm',account:'0xb6ac42b92840fd1a91fb7440fa81a6f5d6f8999f0aca94125bb40398ca07e938',from:1075139,through:Infinity},
];
export function brokerSource(agent,openedBlock){
 if(typeof agent!=='string'||!validBlock(openedBlock))return 'unknown';
 const normalized=/^0x[0-9a-f]{64}$/i.test(agent)?agent.toLowerCase():agent;
 return FREE_BROKER_PAYERS.some(r=>(r.ss58===normalized||r.account===normalized)&&openedBlock>=r.from&&openedBlock<=r.through)
  ?'free-broker':'unknown';
}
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
  return [{id:r.channelId,agent:r.agent,source:brokerSource(r.agent,r.openedBlock),opened:r.openedAt,settled:state==='Completed'?ended:null,ended,paid,state}];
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
  const buckets=Array.from({length:24},(_,i)=>{
    const from=start+i*HOUR, to=from+HOUR;
    // The chain anchor bounds events but does not attest index coverage.
    const paid=gross(settled.filter(r=>r.settlement.timestamp>=from&&r.settlement.timestamp<to));
    const count=opened.filter(r=>r.openedAt>=from&&r.openedAt<to).length;
    return {from,paid:paid>0?paid:null,opened:count>0?count:null};
  });
  const windows=[1,6,12,24].map(h=>{
    const jobs=settled.filter(r=>r.settlement.timestamp>at-h*HOUR);
    const times=jobs.filter(r=>validOpen(r)&&r.settlement.timestamp>=r.openedAt)
      .map(r=>r.settlement.timestamp-r.openedAt);
    return {h,count:paidComplete?jobs.length:null,paid:paidComplete?gross(jobs):null,
      avg:paidComplete&&times.length?times.reduce((a,b)=>a+b,0)/times.length:null,timed:times.length};
  });
  // This snapshot is independent of the 15-minute live table. Callers pass
  // the stable, complete explorer history; paid rows must have valid metadata.
  const lifetimePaid = paidComplete ? settled.filter(r=>BigInt(r.minerPaid)>0n) : null;
  let lowest=null,highest=null;
  for(const r of lifetimePaid??[]){
    const value=BigInt(r.minerPaid);
    if(!lowest||value<BigInt(lowest.minerPaid))lowest=r;
    if(!highest||value>BigInt(highest.minerPaid))highest=r;
  }
  const payout=r=>r?{paid:amount(BigInt(r.minerPaid)),at:r.settlement.timestamp}:null;
  const completedHistory = lifetimePaid===null?null:{
    count:lifetimePaid.length,paid:gross(lifetimePaid),lowest:payout(lowest),highest:payout(highest)
  };
  const flow=jobFlow(rows,anchor);
  const counts={incoming:new Set(opened.map(r=>r.channelId)).size,
    discarded:flow.filter(r=>r.state==='Discarded').length,
    open:flow.filter(r=>r.state==='Incoming'||r.state==='Needs attention').length};
  return {buckets,windows,completedHistory,counts,pairs:flow.slice(0,30)};
}

// The cohort is opened channels, not model turns. An unfinished or
// unrecognized transition never counts as a refund or as a payment.
export function summarizeAgents(rows,anchor,since) {
 const {at,block}=anchor;
 const relevant=rows.filter(r=>finalized(r)&&validTime(r.openedAt)&&r.openedAt>=since&&r.openedAt<=at&&validBlock(r.openedBlock)&&r.openedBlock<=block);
 const seen=new Set(),agents=new Map();
 let unattributed=0;
 for(const r of relevant){
  if(seen.has(r.channelId))continue;
  seen.add(r.channelId);
  const raw=r.agent;
  if(typeof raw!=='string'||!(/^[1-9A-HJ-NP-Za-km-z]{47,49}$/.test(raw)||/^0x[0-9a-f]{64}$/i.test(raw))){unattributed++;continue;}
  const agent=/^0x/i.test(raw)?raw.toLowerCase():raw;
  const v=agents.get(agent)??{agent,opened:0,open:0,settled:0,paidJobs:0,discarded:0,other:0,lastSeen:0,brokerJobs:0,latestChannel:null,gross:0n,unknownPayment:false};
  v.opened++;
  if(r.openedAt>=v.lastSeen){v.lastSeen=r.openedAt;v.latestChannel=r.channelId;}
  if(brokerSource(agent,r.openedBlock)==='free-broker')v.brokerJobs++;
  const flow=jobFlow([r],anchor)[0];
  if(flow?.state==='Completed'){
   v.settled++;
   if(flow.paid===null)v.unknownPayment=true;
   else {const paid=BigInt(r.minerPaid);v.gross+=paid;if(paid>0n)v.paidJobs++;}
  }else if(flow?.state==='Discarded')v.discarded++;
  else if(flow?.state==='Incoming'||flow?.state==='Needs attention')v.open++;
  else v.other++;
  agents.set(agent,v);
 }
 const wallets=[...agents.values()].map(({gross,unknownPayment,...v})=>({...v,paid:unknownPayment?null:amount(gross)}));
 return {at,since,totalJobs:seen.size,unattributed,repeatWallets:wallets.filter(v=>v.opened>1).length,wallets};
}
