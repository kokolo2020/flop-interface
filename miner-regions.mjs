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
  const region=declaredMinerRegion(row.poolRegion), prev=byMiner.get(row.miner);
  byMiner.set(row.miner,{region:prev&&prev.region!==region?null:region,ready:prev?.ready===true||row.ready});
 }
 const tally=new Map([...Object.keys(groups),'Unknown'].map(region=>[region,{region,total:0,ready:0}]));
 for(const entry of byMiner.values()){
  const t=tally.get(entry.region??'Unknown');t.total++;if(entry.ready)t.ready++;
 }
 const regions=[...tally.values()];
 return {at,total:byMiner.size,ready:regions.reduce((n,r)=>n+r.ready,0),
  mapped:regions.filter(r=>r.region!=='Unknown').reduce((n,r)=>n+r.total,0),regions};
}
