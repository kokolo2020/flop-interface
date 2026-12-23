import {publicMinerDirectory} from './miner-directory.mjs';
import {makeMinerFees} from './miner-fees.mjs';
import {summarizeMinerRegions} from './miner-regions.mjs';
import {PEER_MINERS,dayStart,summarizeChannels,jobFlow,TRACKED_MINER,openedSince,summarizeAgents} from './extras-data.mjs';
function createApp(ADDRESS,KEY) {
const ownSince=ADDRESS===TRACKED_MINER.address?TRACKED_MINER.since:null;
const discardSince=ownSince;
const reportingFrom = t => Math.max(t, ownSince ?? -Infinity);
const FREE='0x26aa394eea5630e07c48ae0c9558cef7b99d880ec681799c0cf30e8886371da9'+KEY;
const VOUCHER='0x682a59d51ab9e48a8c8cc418ff9708d2b99d880ec681799c0cf30e8886371da9dea8e925064bceb53b51f43d3233c5fcc0c7530b3840cb2e29ac8714fda06d6c1f353bcc20e2dbb156693c772bb4ad14'+KEY;
const TS='0xf0c365c3cf59d671eb72da0e7a4113c49f1f0515f462cdcf84e0f1d6045dfcbb';
const RPC='https://testnet.flop.network/';
const SCAN='https://testnet.flopscan.io';
const HOURS=[1,6,12,24], HOUR=3600000, N=100;
const safeHash=v=>/^0x[0-9a-f]{64}$/i.test(v||'');
const amount=x=>Number(BigInt(x))/1e18;
function unhex(s,offset=0,length=16){if(!/^0x[0-9a-f]+$/i.test(s||'')||s.length<2+2*(offset+length))throw Error('Invalid chain balance');return BigInt('0x'+s.slice(2+offset*2,2+(offset+length)*2).match(/../g).reverse().join(''));}
const ts=s=>Number(unhex(s,0,8));
async function json(url,init={}){for(let n=0;n<2;n++){const r=await fetch(url,{...init,signal:AbortSignal.timeout(14000)});if(r.ok)return r.json();if(!n&&[502,503,504].includes(r.status)){await r.body?.cancel();await new Promise(resolve=>setTimeout(resolve,300));continue;}throw Error('Upstream HTTP '+r.status);}}
async function batch(calls){const r=await json(RPC,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(calls.map(([method,...params],id)=>({jsonrpc:'2.0',id,method,params})))});if(!Array.isArray(r))throw Error('Unexpected RPC response');return calls.map((_,i)=>{const v=r.find(a=>a.id===i);if(!v||v.error)throw Error('RPC read failed');return v.result;});}
async function head(){const [hash,gen]=await batch([['chain_getFinalizedHead'],['chain_getBlockHash',0]]);if(!safeHash(hash)||gen!=='0x918abd58fb16306b30ef3886514cfaebffecb4de43e82b6f8ec4795c43cfd800')throw Error('Wrong Testnet identity');const [header,time]=await batch([['chain_getHeader',hash],['state_getStorage',TS,hash]]);return {hash,block:parseInt(header.number,16),at:ts(time)};}
async function balances(){const h=await head();const [a,b]=await batch([['state_getStorage',FREE,h.hash],['state_getStorage',VOUCHER,h.hash]]);return {...h,free:amount(unhex(a,16)),vouchers:amount(unhex(b))};}
function pageUrl(status,offset){const u=new URL('/api/compute-channels',SCAN);u.search=new URLSearchParams({miner:ADDRESS,status,limit:N,offset});return u;}
async function page(status,offset){const x=await json(pageUrl(status,offset));if(!Array.isArray(x.data)||!x.pagination||Number(x.pagination.offset)!==offset)throw Error('Explorer paging unavailable');if(x.data.some(r=>r.miner!==ADDRESS||r.status!==status||!safeHash(r.channelId)))throw Error('Unexpected explorer records');return x;}
function row(r){return {id:r.channelId,status:r.status,openedAt:r.openedAt??null,at:r.settlement?.timestamp??r.updatedAt??null,block:r.settlement?.blockNumber??r.statusBlockNumber??null,escrow:r.escrow!=null?amount(r.escrow):null,paid:r.minerPaid!=null?amount(r.minerPaid):null,tx:safeHash(r.settlement?.extrinsicHash)?r.settlement.extrinsicHash:null,finalized:r.observationHead==='finalized'};}
async function feed(u){const status=u.searchParams.get('status')==='settled'?'settled':'open';const o=Math.max(0,Math.min(50000,Number(u.searchParams.get('offset'))||0));const offset=Math.floor(o/N)*N;if(ownSince===null){const p=await page(status,offset);return {rows:p.data.map(row),...p.pagination};}
 const rows=await scopedHistory(status);return {rows:rows.slice(offset,offset+N).map(row),offset,limit:N,total:rows.length,hasMore:offset+N<rows.length};}
let cache={};
function memo(key,ttl,f){const now=Date.now(), old=cache[key];if(old&&old.until>now)return old.p;const p=f().catch(e=>{if(cache[key]?.p===p)delete cache[key];throw e;});cache[key]={until:now+ttl,p};return p;}
function settlementTiming(rows){
 const values=rows.flatMap(r=>{
  const open=r.openedAt, close=r.settlement?.timestamp;
  return Number.isFinite(open)&&open>0&&Number.isFinite(close)&&close>=open?[close-open]:[];
 });
 return {timed:values.length,avgSettlementMs:values.length?values.reduce((a,b)=>a+b,0)/values.length:null};
}
async function rewards(){const anchor=await head();let raw,complete;
 if(ownSince!==null){raw=await scopedHistory('settled');complete=true;}
 else {
 const first=await page('settled',0);const total=Number(first.pagination.total), pageSize=Number(first.pagination.limit);if(!Number.isInteger(total)||pageSize!==N||total>4000)throw Error('Reward scan exceeds current limit');raw=[...first.data]; const pages=Math.ceil(total/N);
 for(let from=1;from<pages;from+=4){const batchPages=await Promise.all(Array.from({length:Math.min(4,pages-from)},(_,i)=>page('settled',(from+i)*N)));for(const p of batchPages)raw.push(...p.data);}
 const newest=await page('settled',0);
 complete=newest.pagination.total===total&&newest.data[0]?.channelId===first.data[0]?.channelId&&new Set(raw.map(x=>x.channelId)).size===total;
 }
 const entries=[...new Map(raw.map(r=>[r.channelId,r])).values()].filter(r=>r.observationHead==='finalized'&&r.settlement?.timestamp&&Number(r.settlement.blockNumber)<=anchor.block);
 const missing=raw.some(r=>!r.settlement?.timestamp||r.minerPaid==null||r.observationHead!=='finalized');
 return {at:anchor.at,complete:complete&&!missing,windows:HOURS.map(h=>{const rs=entries.filter(r=>r.settlement.timestamp>anchor.at-h*HOUR&&r.settlement.timestamp<=anchor.at);return {h,count:rs.length,...settlementTiming(rs),paid:amount(rs.reduce((a,r)=>a+BigInt(r.minerPaid??0),0n))};})};
}
async function sampleBlocks(nums){const hashes=await batch(nums.map(n=>['chain_getBlockHash',n]));if(hashes.some(h=>!safeHash(h)))throw Error('Historical block unavailable');const times=await batch(hashes.map(h=>['state_getStorage',TS,h]));return nums.map((n,i)=>({n,hash:hashes[i],t:ts(times[i])}));}
async function historical(a,wanted){
 const [lower]=await sampleBlocks([Math.max(1,a.block-100000)]);
 if(lower.t>Math.min(...wanted))throw Error('Historical range unavailable');
 const states=wanted.map(t=>({t,lo:lower,hi:{n:a.block,t:a.at,hash:a.hash}}));
 for(let k=0;k<22;k++){const active=states.filter(s=>s.hi.n-s.lo.n>1);if(!active.length)break;const nums=active.map(({lo,hi,t})=>{const gap=hi.n-lo.n;const x=Math.round(gap*(t-lo.t)/(hi.t-lo.t));return lo.n+Math.max(1,Math.min(gap-1,k<4?x:Math.floor(gap/2)));});const rs=await sampleBlocks(nums);for(let i=0;i<rs.length;i++){const s=active[i],r=rs[i];if(r.t<=s.t)s.lo=r;else s.hi=r;}}
 if(states.some(s=>s.hi.n-s.lo.n!==1))throw Error('Historical cutoff not verified');
 return states.map(s=>s.lo.hash);
}
const readMinerFees=makeMinerFees({
 address:ADDRESS,since:ownSince,head,
 async nonceAt(anchor,from){
  const points=await historical(anchor,from);
  const states=await batch([anchor.hash,...points].map(hash=>['state_getStorage',FREE,hash]));
  const base=unhex(states[0],0,4);
  return new Map(from.map((t,i)=>[t,Number(base-unhex(states[i+1],0,4))]));
 },
 canonical:blocks=>batch(blocks.map(n=>['chain_getBlockHash',n])),
 async getPage(limit,offset){
  const read=async (limit,offset)=>{
   const url=new URL('/api/accounts/'+ADDRESS+'/transactions',SCAN);
   url.search=new URLSearchParams({limit,offset});
   const r=await fetch(url,{signal:AbortSignal.timeout(5000)});
   if(!r.ok){await r.body?.cancel();throw Error('Fee history unavailable');}
   const rows=await r.json();
   if(!Array.isArray(rows)||rows.length>limit)throw Error('Invalid fee history page');
   return rows;
  };
  try{return await read(limit,offset);}catch{
   const [first,second]=await Promise.all([read(limit/2,offset),read(limit/2,offset+limit/2)]);
   if(first.length<limit/2&&second.length)throw Error('Inconsistent fee history pages');
   return [...first,...second];
  }
 },
 async getDetail(hash){
  const url=new URL('/api/transactions/'+hash,SCAN);
  for(let attempt=0;attempt<4;attempt++){
   if(attempt)await new Promise(resolve=>setTimeout(resolve,120*attempt+Math.random()*150));
   try{
    const r=await fetch(url,{signal:AbortSignal.timeout(2500)});
    if(r.ok)return r.json();
    await r.body?.cancel();
   }catch{}
  }
  throw Error('Transaction detail unavailable');
 }
});
async function voucherWindows(){const a=await head();const hashes=await historical(a,HOURS.map(h=>reportingFrom(a.at-h*HOUR)));
 const v=await batch([a.hash,...hashes].map(x=>['state_getStorage',VOUCHER,x]));
 const now=unhex(v[0]);return {at:a.at,windows:HOURS.map((h,i)=>({h,delta:amount(now-(v[i+1]==null?0n:unhex(v[i+1])))}))};
}
async function getChannelPage(address,status,offset=0){
 const u=new URL('/api/compute-channels',SCAN);
 u.search=new URLSearchParams({miner:address,limit:N,offset,...(status?{status}:{})});
 const x=await json(u);
 if(!Array.isArray(x.data)||x.pagination?.offset!==offset||x.pagination.limit!==N||
   x.data.some(r=>r.miner!==address||!safeHash(r.channelId)||(status&&r.status!==status)))throw Error('Invalid explorer page');
 return x;
}
async function channelHistory(address,status){
 const get=offset=>getChannelPage(address,status,offset);
 for(let attempt=0;attempt<2;attempt++){
   const first=await get(0), total=first.pagination.total;
   if(!Number.isInteger(total)||total<0||total>5000)throw Error('Explorer coverage unavailable');
   const rows=[...first.data], pages=Math.ceil(total/N);
   for(let i=1;i<pages;i+=6){
     const next=await Promise.all(Array.from({length:Math.min(6,pages-i)},(_,j)=>get((i+j)*N)));
     rows.push(...next.flatMap(p=>p.data));
   }
   const latest=await get(0);
   if(total===latest.pagination.total&&latest.data.map(r=>r.channelId).join()===first.data.map(r=>r.channelId).join()&&
       rows.length===total&&new Set(rows.map(r=>r.channelId)).size===total)return rows;
 }
 throw Error('Explorer pages changed during read');
}
// FLOPScan pages newest openings first. Reject inconsistent pages rather than
// showing a misleading partial run total. Read only through the cutover page.
async function recentChannelHistory(status,since){
 const get=offset=>getChannelPage(ADDRESS,status,offset);
 for(let attempt=0;attempt<2;attempt++){
  const first=await get(0),total=first.pagination.total,rows=[],ids=new Set();
  if(!Number.isSafeInteger(total)||total<0)throw Error('Explorer coverage unavailable');
  let prior=Infinity,consistent=true;
  for(let offset=0;offset<Math.max(1,total);offset+=N){
   if(offset>=5000)throw Error('Job history exceeds scan limit');
   const p=offset===0?first:await get(offset);
   if(p.pagination.total!==total||p.data.length!==Math.min(N,total-offset)){consistent=false;break;}
   for(const r of p.data){
    if(!Number.isSafeInteger(r.openedAt)||r.openedAt<=0||r.openedAt>prior||ids.has(r.channelId)){consistent=false;break;}
    ids.add(r.channelId);prior=r.openedAt;
    if(r.openedAt>=since)rows.push(r);
   }
   if(!consistent||prior<since)break;
  }
  const latest=await get(0);
  if(consistent&&latest.pagination.total===total&&latest.data.map(r=>r.channelId).join()===first.data.map(r=>r.channelId).join())return rows;
 }
 throw Error('Job history unavailable: explorer pages changed');
}
const scopedHistory=status=>memo('reporting-'+(status||'all'),20000,()=>recentChannelHistory(status,ownSince));
async function walletRates(a){
 const points=[a.at-HOUR,a.at-6*HOUR,dayStart(a.at),a.at-24*HOUR].map(reportingFrom);
 const hashes=await historical(a,points);
 const values=await batch([a.hash,...hashes].flatMap(hash=>[['state_getStorage',FREE,hash],['state_getStorage',VOUCHER,hash]]));
 const decode=(f,v)=>[f===null?0n:unhex(f,16),v===null?0n:unhex(v)];
 const balance=decode(...values.slice(0,2));
 return {free:amount(balance[0]),vouchers:amount(balance[1]),windows:points.map((from,i)=>{
  const past=decode(...values.slice(2+2*i,4+2*i));
  return {key:['1h','6h','Today','24h'][i],hours:(a.at-from)/HOUR,free:amount(balance[0]-past[0]),vouchers:amount(balance[1]-past[1])};
 })};
}
const extraChannels = a=>memo('extra-index',120000,()=>(ownSince===null?channelHistory(ADDRESS):scopedHistory()).then(rows=>({rows, fetchedAt:Date.now()})));
async function insights(){
 const a=await head();
 const [wallet,channels]=await Promise.allSettled([walletRates(a),extraChannels(a)]);
 return {at:a.at,block:a.block,jobSince:ownSince,wallet:wallet.status==='fulfilled'?wallet.value:null,
  channels:channels.status==='fulfilled'?{...summarizeChannels(channels.value.rows,a),fetchedAt:channels.value.fetchedAt}:null};
}
async function recentFlow(){
 const [a,history]=await Promise.all([head(),ownSince===null?Promise.resolve(null):scopedHistory().catch(()=>null)]);
 // Count the whole verified reporting cohort, not the visible rows. On a failed
 // full scan, show a recent-page fallback with unavailable cumulative totals.
 const raw=history??(await getChannelPage(ADDRESS)).data;
 const rows=jobFlow(openedSince(raw,ownSince),a);
 const totals=history===null?null:{
  incoming:summarizeChannels(history,a).counts.incoming,
  completed:rows.filter(r=>r.state==='Completed').length,
  discarded:rows.filter(r=>r.state==='Discarded'&&r.ended>=discardSince).length,
  needsAttention:rows.filter(r=>r.state==='Needs attention').length,
  open:rows.filter(r=>r.state==='Incoming'||r.state==='Needs attention').length,
 };
 return {at:a.at,fetchedAt:Date.now(),jobSince:ownSince,discardSince,totals,discardedTotal:totals?.discarded??null,rows:rows.slice(0,20)};
}
async function peers(){
 const a=await head();
 const addresses=PEER_MINERS.slice(0,5).filter(x=>/^5[1-9A-HJ-NP-Za-km-z]{47}$/.test(x)&&x!==ADDRESS);
 const sums=async address=>{
   try{
    const rows=address===ADDRESS?(await extraChannels(a)).rows:await channelHistory(address,'settled');
    return summarizeChannels(rows,a).windows.slice(0,2).map(w=>w.paid);
   }catch{return [null,null];}
 };
 const mine=addresses.length?await sums(ADDRESS):[null,null];
 const list=[];
 // Load on demand, with a bounded number of concurrent miner scans.
 for(let i=0;i<addresses.length;i+=2){
   list.push(...await Promise.all(addresses.slice(i,i+2).map(async address=>{
    const paid=await sums(address);
    return {address,paid,ratio:paid.map((v,j)=>v===null||!(mine[j]>0)?null:v/mine[j])};
   })));
 }
 return {at:a.at,rows:list};
}
async function minerBuild(){
 const miner=await json(new URL('/api/miners/'+encodeURIComponent(ADDRESS),SCAN));
 const build=miner?.workerBuild;
 if(miner?.address!==ADDRESS||build?.status!=='reported'||typeof build.version!=='string'||
    !/^v?\d{1,6}\.\d{1,6}\.\d{1,6}(?:[-+][a-zA-Z0-9.-]{1,32})?$/.test(build.version))
  throw Error('Miner worker version unavailable');
 const reportedAt=Number.isSafeInteger(build.reportedAt)&&build.reportedAt>0&&build.reportedAt<=Date.now()+60000?build.reportedAt:null;
 return {version:'v'+build.version.replace(/^v/,''),reportedAt};
}
async function networkFlow(){
 const sample=async status=>{
  const url=new URL('/api/compute-channels',SCAN);
  url.searchParams.set('limit',3);
  if(status)url.searchParams.set('status',status);
  const snapshot=await json(url);
  const total=snapshot.pagination?.total, rows=snapshot.data;
  if(!Number.isSafeInteger(total)||total<0||!Array.isArray(rows)||rows.length!==Math.min(total,3)||
    rows.some(r=>!safeHash(r.channelId)||(status&&r.status!==status)))throw Error('Invalid network channel totals');
  return {total,rows};
 };
 const [all,paid,expired]=await Promise.all([sample(),sample('settled'),sample('timedout')].map(p=>p.catch(()=>null)));
 if(!all&&!paid&&!expired)throw Error('Network activity unavailable');
 const at=Date.now();
 const latest=values=>Math.max(0,...values.filter(n=>Number.isSafeInteger(n)&&n<=at+60000))||null;
 return {at,observed:latest((all?.rows??[]).map(r=>r.openedAt)),
  opened:all?.total??null,settled:paid?.total??null,timedout:expired?.total??null,
  latestPaid:latest((paid?.rows??[]).filter(r=>r.observationHead==='finalized').map(r=>r.settlement?.timestamp))};
}

const RENTAL_CONTEXT = `<section class="panel" aria-label="New York PRO 6000 test"><div class="section-head"><div><p class="eyebrow">NEW YORK · RTX PRO 6000</p><h2>Qwen3-14B · 96 GB</h2><p class="small">Latest operator-confirmed calibration: 386,388 G_n/s · 23 Dec 17:41 Bangkok</p></div><div><div class="reward">+54.8%</div><div class="small">vs Norway 249,640 G_n/s</div></div></div><p class="small">Reporting from 23 Dec 17:42 · Approved test cutoff: <strong>24 Dec 18:25 Bangkok</strong> · $1.398/hour · 24-hour extension $33.55 estimated.</p><p class="small">Calibration is a measured capacity, not a guaranteed earnings increase. Job and wallet metrics below refresh from the network.</p></section>`;
const HTML="<!doctype html><html lang=\"en\" data-job-scope=\"__JOB_SCOPE__\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"description\" content=\"FLOP Testnet miner job and reward dashboard\"><title>FLOP Miner Monitor</title><style>\n:root{color-scheme:dark;--bg:#0b1020;--panel:#141c2d;--panel2:#17243a;--line:#2b3850;--text:#f1f6ff;--muted:#a7b6cc;--cyan:#71dfff;--mint:#75edc1;--warning:#ffd794}*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at top right,#192b4d 0,transparent 48%),var(--bg);color:var(--text);font:16px/1.5 system-ui,-apple-system,sans-serif}main{width:min(1120px,100%);margin:auto;padding:32px clamp(16px,4vw,44px) 48px}h1,h2,p{margin:0}h1{font-size:clamp(2rem,6vw,3.3rem);letter-spacing:-.055em;line-height:1.05}h2{font-size:1.32rem;letter-spacing:-.025em}a{color:var(--cyan)}button{background:#20304b;border:1px solid #455b78;border-radius:10px;min-height:44px;padding:8px 14px;color:var(--text);font:inherit;cursor:pointer}button:hover{background:#293d5e}button[aria-pressed=true]{color:#061728;background:var(--cyan);border-color:var(--cyan);font-weight:700}button:disabled{opacity:.5;cursor:default}button:focus-visible,a:focus-visible{outline:2px solid var(--mint);outline-offset:3px}.top,.section-head,.controls{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}.top{align-items:end}.eyebrow{color:var(--cyan);letter-spacing:.13em;font-weight:750;font-size:.875rem;margin-bottom:6px}.meta,.small{color:var(--muted);font-size:.875rem}.meta{margin-top:8px}.small{margin-top:5px}.status{margin:17px 0;color:var(--muted);min-height:24px}.warn{color:var(--warning)}.wallet,.windows{display:grid;gap:12px}.wallet{grid-template-columns:repeat(2,minmax(0,1fr))}.windows{grid-template-columns:repeat(4,minmax(0,1fr));margin-top:12px}.card,.panel{background:linear-gradient(140deg,var(--panel2),var(--panel));border:1px solid var(--line);border-radius:16px;padding:16px}.money,.reward{font-variant-numeric:tabular-nums;font-weight:740;letter-spacing:-.04em}.money{font-size:clamp(1.35rem,5vw,2.75rem);color:var(--mint);overflow-wrap:anywhere}.reward{font-size:clamp(1.15rem,4vw,1.8rem);color:var(--cyan)}.label{font-size:.875rem;color:var(--muted)}section{margin-top:24px}.panel{margin-top:12px}.group{display:flex;gap:8px;flex-wrap:wrap}.grid{display:grid;grid-template-columns:minmax(110px,.9fr) minmax(105px,1.1fr) minmax(76px,.8fr) minmax(70px,.65fr);align-items:center;gap:12px}.table-head{padding:12px 0;color:var(--muted);font-size:.875rem}.job{padding:12px 0;border-top:1px solid var(--line);font-variant-numeric:tabular-nums}.job a{font-size:.875rem;font-family:ui-monospace,monospace;overflow-wrap:anywhere}.table-foot{margin-top:12px}.tone{color:var(--mint)}footer{margin-top:22px}.sr{position:absolute;clip:rect(0,0,0,0)}@media(max-width:740px){.windows{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:560px){main{padding-top:22px}.windows{gap:7px}.windows .card{padding:10px 7px}.wallet .card{padding:11px}.grid{grid-template-columns:minmax(77px,.95fr) minmax(80px,1fr) minmax(61px,.7fr) minmax(49px,.55fr);gap:5px}.table-head,.job,.job a{font-size:.83rem}.panel{padding:11px}.reward{letter-spacing:-.06em}.group button{padding:8px 10px}}\n</style></head><body><main><header class=\"top\"><div><div class=\"eyebrow\">FLOP TESTNET · READ ONLY</div><h1>Miner Monitor</h1><p class=\"meta\">FLOP Testnet miner · __WALLET_BADGE__</p><p class=\"small\" id=\"reporting-start\">__REPORTING_LABEL__</p><p class=\"small\" id=\"miner-build\">Miner worker version: loading…</p></div><div class=\"group\"><a href=\"/miners.html\" style=\"align-self:center\">Live miner directory ↗</a><button id=\"refresh\">Refresh now</button></div></header>\n__RENTAL_CONTEXT__<p id=\"wallet-status\" class=\"status\" role=\"status\">Reading finalized wallet…</p>\n<div class=\"wallet\"><article class=\"card\"><div class=\"label\">Free test FLOP</div><div class=\"money\" id=\"free\">—</div></article><article class=\"card\"><div class=\"label\">Miner inference vouchers</div><div class=\"money\" id=\"vouchers\">—</div></article></div>\n<div id=\"flop-extras\"></div><section aria-labelledby=\"rewards-title\"><div class=\"section-head\"><h2 id=\"rewards-title\">Settlement rewards · __JOB_SCOPE__</h2><p class=\"label\">Rolling windows · Bangkok time · restricted to reporting start</p></div><div class=\"windows\" id=\"windows\"></div><p class=\"small\" id=\"rewards-status\" role=\"status\">Checking settled payments…</p><p class=\"small\">Average settlement time is measured from on-chain open to finalized settlement. Unsettled jobs are excluded.</p><p class=\"small\" id=\"voucher-status\" role=\"status\">Checking historical voucher balances…</p></section>\n<section aria-labelledby=\"jobs-title\"><div class=\"section-head\"><h2 id=\"jobs-title\">Miner jobs · __JOB_SCOPE__</h2><div class=\"group\" aria-label=\"Filter jobs\"><button type=\"button\" id=\"open\" aria-pressed=\"true\">Incoming / open</button><button type=\"button\" id=\"settled\" aria-pressed=\"false\">Settled</button></div></div>\n<div class=\"panel\"><p id=\"jobs-status\" class=\"small\" role=\"status\">Loading indexed jobs…</p><div class=\"grid table-head\" aria-hidden=\"true\"><span>Channel</span><span>Bangkok time</span><span id=\"amount-label\">Escrow</span><span>Block</span></div><div id=\"jobs\" aria-label=\"Job list\"></div><div class=\"controls table-foot\"><button id=\"prev\" disabled>Previous</button><span class=\"small\" id=\"page\"></span><button id=\"next\" disabled>Next</button></div></div>\n<p class=\"small\">Incoming means an indexed on-chain open channel, not an offer that never opened. Payments are gross test FLOP reported by finalized settlements, before fees. Net wallet voucher changes can include transfers and are not mainnet entitlement.</p></section>\n<footer class=\"small\">Sources: <a href=\"https://docs.flop.network/docs/official-links#public-testnet-access\" target=\"_blank\" rel=\"noreferrer\">FLOP Testnet RPC</a> and <a href=\"https://testnet.flopscan.io/mining\" target=\"_blank\" rel=\"noreferrer\">FLOPScan</a>. Auto-refresh runs only while this page is visible.</footer>\n</main><script>\n'use strict';\nconst $=s=>document.getElementById(s), fmt=new Intl.NumberFormat('en-US',{maximumFractionDigits:2,minimumFractionDigits:2}), ints=new Intl.NumberFormat('en-US'), clk=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Bangkok',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}), time=t=>Number.isFinite(t)?clk.format(t):'—', num=v=>v==null?'—':fmt.format(v);\nconst jobSince=__JOB_SINCE__;\nconst duration=ms=>{if(!Number.isFinite(ms)||ms<0)return '—';const s=Math.round(ms/1000), h=Math.floor(s/3600), m=Math.floor(s/60)%60;return h?h+'h '+m+'m':m?m+'m '+s%60+'s':s+'s';};\nlet status='open',offset=0,jobsToken=0;const pending=new Set();\nfor(const h of __WINDOW_HOURS__){const a=document.createElement('article');a.className='card';a.innerHTML='<div class=\"label\">Last '+h+'h</div><div class=\"reward\" id=\"paid'+h+'\">—</div><div class=\"label\">FLOP paid</div><div class=\"small\" id=\"count'+h+'\">— settled</div><div class=\"small\" id=\"delta'+h+'\">— vouchers net</div><div class=\"small\" id=\"avg'+h+'\">Avg. settle: —</div>';$('windows').append(a);}\nfunction text(id,s,warn=false){$(id).textContent=s;$(id).classList.toggle('warn',warn);}\nasync function run(name,path,apply,fail){if(pending.has(name))return;pending.add(name);try{const r=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(85000)});if(!r.ok)throw Error('Feed not available');apply(await r.json());}catch{fail();}finally{pending.delete(name);}}\nfunction minerBuild(){\n return run('miner-build','/api/miner-build',j=>{\n  if(!j.version)throw Error('Worker version unavailable');\n  text('miner-build','Miner worker: '+j.version+' · reported to FLOPScan'+(Number.isSafeInteger(j.reportedAt)?' '+time(j.reportedAt)+' ICT':''));\n },()=>text('miner-build','Miner worker version: unavailable',true));\n}\nfunction wallet(){return run('wallet','/api/balances',j=>{text('free',num(j.free));text('vouchers',num(j.vouchers));text('wallet-status','Finalized block '+ints.format(j.block)+' · '+time(j.at)+' ICT');},()=>text('wallet-status','Wallet feed unavailable. Any numbers shown are from the last successful refresh.',true));}\nfunction rewards(){return run('rewards','/api/rewards',j=>{for(const x of j.windows){text('paid'+x.h,(j.complete?'':'≥ ')+num(x.paid));text('count'+x.h,ints.format(x.count)+(j.complete?'':' indexed')+' settled');text('avg'+x.h,'Avg. settle: '+duration(x.avgSettlementMs)+(x.timed!==x.count?' ('+x.timed+'/'+x.count+' timed)':''));}text('rewards-status',(j.complete?'Payments through ':'Partial history. Confirmed payments through ')+time(j.at)+' ICT.'+(jobSince===null?'':' Tracked wallet jobs opened since '+time(jobSince)+' ICT.'),!j.complete);},()=>text('rewards-status','Settlement totals could not refresh. Any numbers shown are from the last successful refresh.',true));}\nfunction voucherHistory(){return run('history','/api/voucher-windows',j=>{for(const x of j.windows){text('delta'+x.h,(x.delta>=0?'+':'')+num(x.delta)+' wallet vouchers net');}text('voucher-status','Voucher changes through '+time(j.at)+' ICT.'+(jobSince===null?'':' Windows restricted to reporting start.'));},()=>text('voucher-status','Historical voucher changes are temporarily unavailable; current balance is separate.',true));}\nfunction cell(el,s,cls){const n=document.createElement('span');n.textContent=s;if(cls)n.className=cls;el.append(n);}\nasync function jobs(quiet=false){const token=++jobsToken;const s=status,o=offset;if(!quiet){text('jobs-status','Loading indexed jobs…');$('jobs').replaceChildren();$('prev').disabled=true;$('next').disabled=true;text('page','');}\ntry{const r=await fetch('/api/jobs?status='+s+'&offset='+o,{cache:'no-store',signal:AbortSignal.timeout(18000)});if(!r.ok)throw Error();const j=await r.json();if(token!==jobsToken)return;const frag=document.createDocumentFragment();\nfor(const x of j.rows){const el=document.createElement('div');el.className='grid job';const a=document.createElement('a');a.textContent=x.id.slice(0,7)+'…'+x.id.slice(-4);a.title=x.id;a.target='_blank';a.rel='noreferrer';a.href='https://testnet.flopscan.io/'+(x.tx?'transactions/'+x.tx:'channels/'+x.id);el.append(a);cell(el,time(s==='settled'?x.at:x.openedAt)+(s==='open'&&Number.isFinite(x.openedAt)?' · '+duration(Date.now()-x.openedAt)+' open':''));cell(el,num(s==='settled'?x.paid:x.escrow),s==='settled'?'tone':'');cell(el,x.block==null?'—':String(x.block));frag.append(el);}\n$('jobs').replaceChildren(frag);text('jobs-status',ints.format(j.total)+' '+(s==='settled'?'settled channels':'open channels')+' indexed · '+time(Date.now())+' ICT fetched');text('page',j.rows.length?ints.format(o+1)+'–'+ints.format(o+j.rows.length)+' of '+ints.format(j.total):'No jobs on this page');$('prev').disabled=o===0;$('next').disabled=!j.hasMore;\n}catch{if(token===jobsToken)text('jobs-status','Job feed unavailable. Use Refresh now to retry.',true);}}\nfor(const s of ['open','settled'])$(s).onclick=()=>{status=s;offset=0;for(const i of ['open','settled'])$(i).setAttribute('aria-pressed',String(s===i));text('amount-label',s==='open'?'Escrow':'FLOP paid');jobs();};\n$('prev').onclick=()=>{offset=Math.max(0,offset-100);jobs();};$('next').onclick=()=>{offset+=100;jobs();};\nfunction all(){wallet();if(!document.hidden)minerBuild();jobs(true);rewards();voucherHistory();if(!document.hidden)dispatchEvent(new Event('flop-refresh'));}\n$('refresh').onclick=all;all();setInterval(()=>{if(!document.hidden){wallet();if(!offset)jobs(true);}},45000);setInterval(()=>{if(!document.hidden){rewards();voucherHistory();minerBuild();}},180000);\n</script><script type=\"module\" src=\"/insights.mjs?v=pro6000-20261223\"></script></body></html>";
const response=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
return {async fetch(request){const u=new URL(request.url);if(request.method!=='GET')return new Response('Method Not Allowed',{status:405});
 try{switch(u.pathname){case '/':return new Response(HTML.replace('__WALLET_BADGE__',ADDRESS.slice(0,8)+'…'+ADDRESS.slice(-4)).replace('__WINDOW_HOURS__',JSON.stringify(HOURS)).replaceAll('__JOB_SCOPE__',ownSince===null?'Wallet':'Tracked wallet').replace('__JOB_SINCE__',JSON.stringify(ownSince)).replace('__RENTAL_CONTEXT__',ownSince===null?'':RENTAL_CONTEXT).replace('__REPORTING_LABEL__',ownSince===null?'All wallet history':'RTX PRO 6000 · New York · Reporting starts 23 Dec 2026 · 17:42 Bangkok time'),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-cache','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"}});
 case '/api/fees':return response(await memo('miner-fees',120000,readMinerFees));
 case '/api/agent-stats':return response(await memo('agent-stats',90000,async()=>{
  const anchor=await head(),since=reportingFrom(anchor.at-24*HOUR);
  return summarizeAgents(await recentChannelHistory(null,since),anchor,since);
 }));
 case '/api/insights':return response(await memo('insights',120000,insights));
 case '/api/miner-directory':return response(await memo('public-miner-directory',90000,async()=>publicMinerDirectory(await memo('directory-source',90000,()=>json('https://hayesfloptribe.com/api/miners?ready=0')))));
 case '/api/miner-regions':return response(await memo('miner-regions',300000,async()=>{
  const source=await memo('directory-source',90000,()=>json('https://hayesfloptribe.com/api/miners?ready=0'));
  return summarizeMinerRegions(source,ADDRESS);
 }));
 case '/api/miner-build':return response(await memo('miner-build',120000,minerBuild));
 case '/api/network-flow':return response(await memo('network-flow',40000,networkFlow));
 case '/api/job-flow':return response(await memo('job-flow',15000,recentFlow));
 case '/api/peer-miners':return response(await memo('peers',180000,peers));
 case '/api/balances':return response(await memo('balance',30000,balances));
 case '/api/jobs':return response(await feed(u));
 case '/api/rewards':return response(await memo('rewards',120000,rewards));
 case '/api/voucher-windows':return response(await memo('voucher-windows',300000,voucherWindows));
 default:return new Response('Not found',{status:404});}}catch(e){return response({error:e instanceof Error?e.message:'Data source unavailable'},502);}}};


}
let active=null;
export default {fetch(request,env={}){
 const address=env.FLOP_MINER_ADDRESS, key=env.FLOP_STORAGE_SUFFIX;
 if(typeof address!=='string'||!/^5[1-9A-HJ-NP-Za-km-z]{47}$/.test(address)||typeof key!=='string'||! /^[a-f0-9]{96}$/.test(key))
  return new Response('Configure FLOP_MINER_ADDRESS and FLOP_STORAGE_SUFFIX to start the dashboard.',{status:503});
 if(!active||active.address!==address||active.key!==key)active={address,key,app:createApp(address,key)};
 return active.app.fetch(request);
}};
