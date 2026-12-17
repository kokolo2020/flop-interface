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
