const GENESIS='0x918abd58fb16306b30ef3886514cfaebffecb4de43e82b6f8ec4795c43cfd800';
const groups={
 'North America': [
  'US','US-Central','US-West','US-East','US Multi-Region (62 Calibrated GPUs)',
  'North America (US Dedicated L40S / L40 48GB)','North America (us-central, GPU.ai)',
  'NA (Montréal, Hyperstack)','North America (Canada)','Canada (ca-central)','Canada (Spheron)',
 ],
 Europe:[
  'EU','EU central','EU (Independent)','EU (16 GPU Miners)','EU (Madrid, ES)','EU (Riga, Latvia)',
  'EU (France)','EU-West (France)','EU (Denmark)','EU (Norway, Hyperstack)','EU-Central (DE / FR)',
  'EU (Estonia)','EU (Slovakia)','EU (Bulgaria)',
 ],
 Asia:['Asia','APAC (Japan)','Asia (KR)','CN / Asia','Vietnam (Asia)'],
 Oceania:['APAC (Australia)'],
};
const locations=new Map(Object.entries(groups).flatMap(([region,labels])=>labels.map(label=>[label.toLowerCase(),region])));
export function declaredMinerRegion(value){
 return typeof value==='string'?(locations.get(value.trim().toLowerCase())??null):null;
}
// Public, per-node operator disclosures only; endpoint IPs are not GPU sites.
const reportedGpuLocations=new Map([
 ['5Dc1VxW6Aerd9zcF8MDgcgJCpvddGnhCbQuU3MqyEJWKxKaj',{region:'North America',location:'Washington, U.S.',source:'https://dash.mn.brilliantnodes.com/miners.json'}],
 ['5HeNB9kChXMRKynfMQ7Zch6FoWs9RN8nupyxEtEaV1CFkEQe',{region:'Europe',location:'Madrid, Spain',source:'https://hayesfloptribe.com/#pools'}],
]);
const publicLabel=(v,fallback)=>typeof v==='string'&&v.trim()?v.trim().slice(0,100):fallback;
function sixHourSettlementCounts(payload){
 const declaredTotal=payload.fleetSettled6h;
 if(!Number.isSafeInteger(declaredTotal)||declaredTotal<0||!(payload.statsWindowHours>=6))return null;
 const byMiner=new Map();
 for(const row of payload.miners){
  const region=declaredMinerRegion(row.poolRegion)??'Unknown';
  const count=Number.isSafeInteger(row.settled6h)&&row.settled6h>=0?row.settled6h:null;
  const old=byMiner.get(row.miner);
  byMiner.set(row.miner,{region:old&&old.region!==region?'Unknown':region,
    count:old&&old.count!==count?null:count});
 }
 const totals=new Map([...Object.keys(groups),'Unknown'].map(region=>[region,0]));
 let missing=0,total=0;
 for(const {region,count} of byMiner.values()){
  if(count===null){missing++;continue;}
  totals.set(region,totals.get(region)+count);total+=count;
 }
 if(missing===byMiner.size||total!==declaredTotal)return null;
 const mapped=total-totals.get('Unknown');
 return {hours:6,total,mapped,missing,throughBlock:Number.isSafeInteger(payload.statsThroughBlock)?payload.statsThroughBlock:null,
  regions:[...totals].map(([region,settled])=>({region,settled}))};
}
export function summarizeMinerRegions(payload,ownAddress,now=Date.now()){
 const at=Date.parse(payload?.updatedAt);
 const rows=payload?.miners;
 if(payload?.network!=='flop-testnet'||payload?.genesis!==GENESIS||!Number.isFinite(at)||at>now+60000||now-at>1800000||
   !Array.isArray(rows)||!Number.isSafeInteger(payload.totalCount)||rows.length!==payload.totalCount||rows.length>10000)
  throw Error('Miner directory unavailable or stale');
 const byMiner=new Map();
 for(const row of rows){
  if(!/^5[1-9A-HJ-NP-Za-km-z]{47}$/.test(row?.miner??'')||typeof row.ready!=='boolean')throw Error('Invalid directory miner');
  if(row.miner===ownAddress)continue;
  const declared=declaredMinerRegion(row.poolRegion), prev=byMiner.get(row.miner);
  const reported=reportedGpuLocations.get(row.miner);
  const region=reported?.region??(prev&&prev.region!==declared?null:declared);
  const location=reported?.location??(region?(prev&&prev.location!==row.poolRegion?.trim()?region:row.poolRegion.trim()):null);
  byMiner.set(row.miner,{address:row.miner,name:prev?.name??publicLabel(row.name,'Unnamed miner'),
   pool:prev?.pool??publicLabel(row.poolName,'Unspecified pool'),region,location,
   basis:reported?'reported':region?'pool':'unknown',source:reported?.source??null,ready:prev?.ready===true||row.ready});
 }
 const tally=new Map([...Object.keys(groups),'Unknown'].map(region=>[region,{region,total:0,ready:0}]));
 for(const entry of byMiner.values()){
  const t=tally.get(entry.region??'Unknown');t.total++;if(entry.ready)t.ready++;
 }
 const regions=[...tally.values()];
 const directory=[...byMiner.values()].sort((a,b)=>a.name.localeCompare(b.name)||a.address.localeCompare(b.address));
 return {at,total:byMiner.size,ready:regions.reduce((n,r)=>n+r.ready,0),
  mapped:regions.filter(r=>r.region!=='Unknown').reduce((n,r)=>n+r.total,0),regions,directory,settlements6h:sixHourSettlementCounts(payload)};
}
