const PAGE = 100;
const MAX_PAGES = 4;
const HOUR = 3_600_000;
const hash = value => typeof value === 'string' && /^0x[0-9a-f]{64}$/.test(value);
const uint = value => {
  if (typeof value !== 'string' || !/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(value)) throw Error('Invalid fee amount');
  return BigInt(value.replaceAll(',', ''));
};

export function verifiedFee(detail, row, address, anchorBlock) {
  if (detail?.hash !== row.hash || detail.blockHash !== row.blockHash ||
      detail.timestamp !== row.timestamp || detail.sender !== address ||
      !Number.isSafeInteger(detail.blockNumber) || detail.blockNumber < 1 ||
      detail.blockNumber > anchorBlock || !Array.isArray(detail.events)) throw Error('Fee detail unavailable');
  const fees = detail.events.filter(e =>
    e.section === 'transactionPayment' && e.method === 'TransactionFeePaid' && e.data?.who === address);
  if (fees.length !== 1) throw Error('Actual fee unavailable');
  return uint(fees[0].data.actualFee); // actualFee already includes any tip
}

// List coverage is checked against the finalized on-chain nonce delta. A gap,
// pending transaction, stale index, or missing fee never becomes a zero.
export function makeMinerFees({address, since, head, nonceAt, canonical, getPage, getDetail}) {
  const cache = new Map();
  return async function readFees() {
    const anchor = await head();
    const oneHour = anchor.at - HOUR;
    const windows = [
      {key:'1h', from:Math.max(oneHour,since ?? -Infinity)},
      {key:'6h', from:Math.max(anchor.at-6*HOUR,since ?? -Infinity)},
    ];
    if(since!==null && since<anchor.at)windows.push({key:'Canada',from:since});
    const result = sums => ({at:anchor.at, block:anchor.block, since, windows: windows.map((w,i)=>({...w, paid:sums[i]?.toString()??null}))});
    if (windows.some(w=>w.from>=anchor.at)) return result([]);
    const earliest = Math.min(...windows.map(w=>w.from));
    const nonceRead = nonceAt(anchor,[...new Set(windows.map(w=>w.from))]).catch(()=>null);
    const rows=[];
    const seen=new Set();
    let covered=false, previous=Infinity;
    for(let i=0;i<MAX_PAGES;i++){
      let page;
      try {page=await getPage(PAGE,i*PAGE);} catch {break;}
      if(!Array.isArray(page)||page.length>PAGE)return result([]);
      for(const r of page){
        if(!hash(r?.hash)||!hash(r.blockHash)||!Number.isSafeInteger(r.timestamp)||r.timestamp<=0||
           r.timestamp>previous||seen.has(r.hash))return result([]);
        previous=r.timestamp;seen.add(r.hash);
        if(r.timestamp<=anchor.at&&r.sender===address)rows.push(r);
      }
      if(page.length<PAGE){covered=true;break;}
      if(previous<=earliest)break;
    }
    const nonces=await nonceRead;
    if(!nonces)return result([]);
    const selections=windows.map(({from})=>{
      if(!covered&&previous>from)return null;
      const subset=rows.filter(r=>r.timestamp>from);
      return nonces.get(from)===subset.length?subset:null;
    });
    const needed=[...new Map(selections.flatMap(s=>s??[]).map(r=>[r.hash,r])).values()];
    if(needed.length>MAX_PAGES*PAGE)return result([]);
    const fresh = needed.filter(r=>!cache.has(r.hash));
    const verified=[];
    // Work in bounded groups and stop early enough to return on regular refresh.
    const deadline=Date.now()+24_000;
    for(let start=0;start<fresh.length&&Date.now()<deadline;start+=10){
      const group=await Promise.allSettled(fresh.slice(start,start+10).map(async r=>{
        const tx=await getDetail(r.hash);
        return {row:r, block:tx.blockNumber, fee:verifiedFee(tx,r,address,anchor.block)};
      }));
      verified.push(...group.filter(r=>r.status==='fulfilled').map(r=>r.value));
    }
    for(let start=0;start<verified.length;start+=30){
      const group=verified.slice(start,start+30);
      const blocks=[...new Set(group.map(r=>r.block))];
      const hashes=await canonical(blocks).catch(()=>null);
      if(!hashes)continue;
      for(const x of group)if(hashes[blocks.indexOf(x.block)]===x.row.blockHash)cache.set(x.row.hash,x.fee);
    }
    const sums=selections.map(s=>s&&s.every(r=>cache.has(r.hash))?s.reduce((a,r)=>a+cache.get(r.hash),0n):null);
    while(cache.size>800)cache.delete(cache.keys().next().value);
    return result(sums);
  };
}
