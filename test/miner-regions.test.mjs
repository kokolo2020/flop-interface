import {test} from 'node:test';
import assert from 'node:assert/strict';
import {summarizeMinerRegions} from '../miner-regions.mjs';
const now=Date.parse('2026-12-17T02:30Z');
const own='5'+'A'.repeat(47), a='5'+'B'.repeat(47), b='5'+'C'.repeat(47), c='5'+'D'.repeat(47), d='5'+'E'.repeat(47);
const miners=[
 {miner:own,poolRegion:'EU (Madrid, ES)',ready:true},
 {miner:a,poolRegion:'CN / Asia',ready:true},
 {miner:a,poolRegion:'CN / Asia',ready:true},
 {miner:b,poolRegion:'EU (Finland Gateway + Multi-Region GPUs)',ready:true},
 {miner:c,poolRegion:'US / APAC / EU',ready:false},
 {miner:d,poolRegion:'EU (France)',ready:false}
];
const feed={network:'flop-testnet',genesis:'0x918abd58fb16306b30ef3886514cfaebffecb4de43e82b6f8ec4795c43cfd800',updatedAt:new Date(now).toISOString(),totalCount:miners.length,miners};
test('aggregates unique other miners and excludes ambiguous gateway or multi-continent labels',()=>{
 const j=summarizeMinerRegions(feed,own,now);
 assert.deepEqual([j.total,j.ready,j.mapped],[4,2,2]);
 assert.deepEqual(j.regions.filter(x=>x.total),[
  {region:'Europe',total:1,ready:0},{region:'Asia',total:1,ready:1},{region:'Unknown',total:2,ready:1}
 ]);
});
test('rejects partial, stale, or wrong-network directory snapshots',()=>{
 assert.throws(()=>summarizeMinerRegions({...feed,totalCount:700},own,now));
 assert.throws(()=>summarizeMinerRegions(feed,own,now+1800001));
 assert.throws(()=>summarizeMinerRegions({...feed,genesis:'0x000'},own,now));
});

test('regional 6h settlements include own miner, de-duplicate and preserve unknown volume',()=>{
 const counts=[8,11,11,9,15,0];
 const j=summarizeMinerRegions({...feed,statsWindowHours:24,fleetSettled6h:43,statsThroughBlock:1234,
  miners:miners.map((m,i)=>({...m,settled6h:counts[i]}))},own,now);
 assert.deepEqual(j.settlements6h,{hours:6,total:43,mapped:19,missing:0,throughBlock:1234,regions:[
  {region:'North America',settled:0},{region:'Europe',settled:8},{region:'Asia',settled:11},{region:'Oceania',settled:0},{region:'Unknown',settled:24}
 ]});
});
test('six-hour source gaps or unreconciled counts are unavailable, not zero',()=>{
 assert.equal(summarizeMinerRegions(feed,own,now).settlements6h,null);
 assert.equal(summarizeMinerRegions({...feed,statsWindowHours:24,fleetSettled6h:0},own,now).settlements6h,null);
 const m=miners.map(x=>({...x,settled6h:3}));
 assert.equal(summarizeMinerRegions({...feed,statsWindowHours:24,fleetSettled6h:18,miners:m},own,now).settlements6h,null);
 const partial=summarizeMinerRegions({...feed,statsWindowHours:24,fleetSettled6h:12,miners:[{...m[0],settled6h:null},...m.slice(1)]},own,now);
 assert.equal(partial.settlements6h.missing,1);
});
