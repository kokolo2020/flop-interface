const GENESIS='0x918abd58fb16306b30ef3886514cfaebffecb4de43e82b6f8ec4795c43cfd800';
const label=(v,fallback='Unknown')=>typeof v==='string'&&v.trim()?v.trim().slice(0,140):fallback;
const count=v=>Number.isSafeInteger(v)&&v>=0?v:null;
const rate=v=>Number.isFinite(v)&&v>=0&&v<=100?v:null;
export function publicMinerDirectory(payload,now=Date.now()){
 const at=Date.parse(payload?.updatedAt),rows=payload?.miners,block=payload?.statsThroughBlock;
 if(payload?.network!=='flop-testnet'||payload?.genesis!==GENESIS||!Number.isFinite(at)||at>now+60000||now-at>1800000||
   !Array.isArray(rows)||!Number.isSafeInteger(payload.totalCount)||rows.length!==payload.totalCount||rows.length>10000)
  throw Error('Live miner directory unavailable or stale');
 const hours=Number.isFinite(payload.statsWindowHours)&&payload.statsWindowHours>=0?Math.min(24,payload.statsWindowHours):null;
 const statsValid=Number.isSafeInteger(block)&&block>0&&hours!==null&&hours>=6;
 const byMiner=new Map();
 for(const r of rows){
  if(!/^5[1-9A-HJ-NP-Za-km-z]{47}$/.test(r?.miner??'')||typeof r.ready!=='boolean')throw Error('Invalid miner record');
  const miner={address:r.miner,name:label(r.name,'Unnamed miner'),pool:label(r.poolName,'Unspecified'),
   region:label(r.poolRegion),gpu:label(r.gpu,'Not reported'),model:label(r.modelFamily||r.model,'Not reported'),
   precision:label(r.precision,'Not reported'),version:label(r.version,'Not reported'),ready:r.ready,
   settled6h:statsValid?count(r.settled6h):null,discarded6h:statsValid?count(r.timedOut6h):null,
   settled24h:statsValid?count(r.settled24h):null,discarded24h:statsValid?count(r.timedOut24h):null,
   uptime:rate(r.uptime24hPct),freeSlots:count(r.free_slots),inProgress:count(r.inProgress)};
  // Conflicting duplicate wallet records must not multiply counts.
  const old=byMiner.get(miner.address);
  if(old&&JSON.stringify(old)!==JSON.stringify(miner))throw Error('Conflicting miner directory records');
  byMiner.set(miner.address,miner);
 }
 return {at,statsThroughBlock:statsValid?block:null,statsHours:hours,rows:[...byMiner.values()]};
}
