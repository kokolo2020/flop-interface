import { test } from 'node:test';
import assert from 'node:assert/strict';
import { config, createDashboardHandler } from '../netlify/functions/dashboard.mjs';

const base = 'https://monitor.example';
const env = { FLOP_MINER_ADDRESS:'5'+'A'.repeat(47), FLOP_STORAGE_SUFFIX:'0'.repeat(96) };

test('configured dashboard opens without credentials and discourages indexing', async () => {
  const r = await createDashboardHandler({...env,FLOP_DASHBOARD_PASSWORD:'unused-old-sample'})(new Request(base));
  assert.equal(r.status, 200);
  assert.match(await r.text(), /Miner Monitor/);
  assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.equal(r.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.equal(r.headers.get('www-authenticate'), null);
});
test('missing wallet configuration reports an error, not a login challenge', async () => {
  for(const path of config.path){
    const r = await createDashboardHandler({})(new Request(base+path));
    assert.equal(r.status, 503);
    assert.equal(r.headers.get('www-authenticate'), null);
  }
});
test('dashboard APIs still reject write requests', async () => {
  const r = await createDashboardHandler(env)(new Request(base+'/api/balances',{method:'POST'}));
  assert.equal(r.status, 405);
});

test('dashboard renders all four rolling windows from the API window configuration', async () => {
  const r = await createDashboardHandler(env)(new Request(base));
  assert.match(await r.text(), /for\(const h of \[1,6,12,24\]\)/);
});

test('last hour uses finalized settlement and voucher cutoffs without changing longer windows', async t => {
  const hour = 3_600_000;
  const anchorBlock = 150_000;
  const at = Date.UTC(2026, 11, 16, 12);
  const hash = n=>'0x'+n.toString(16).padStart(64,'0');
  const le = (n,len)=> '0x'+BigInt(n).toString(16).padStart(len*2,'0').match(/../g).reverse().join('');
  const mint = 10n**18n;
  const settled = [
    {ago: 30*60_000, paid: 5n, block: anchorBlock-900},
    {ago: hour, paid: 7n, block: anchorBlock-1800},
    {ago: 7*hour, paid: 9n, block: anchorBlock-12600},
    {ago: 21*hour, paid: 11n, block: anchorBlock-37800},
    {ago: 24*hour, paid: 13n, block: anchorBlock-43200},
    {ago: -2000, paid: 99n, block: anchorBlock+1},
  ].map(({ago,paid,block},i)=>({
    miner:env.FLOP_MINER_ADDRESS,status:'settled',channelId:hash(i+1),
    observationHead:'finalized',openedAt:at-ago-60_000,minerPaid:String(paid*mint),
    settlement:{timestamp:at-ago,blockNumber:block}
  }));
  t.mock.method(globalThis,'fetch',async (url,init)=>{
    if(new URL(url).hostname==='testnet.flopscan.io'){
      return Response.json({data:settled,pagination:{offset:0,total:settled.length,limit:100}});
    }
    return Response.json(JSON.parse(init.body).map(({id,method,params})=>{
      const block = Number(BigInt(params.at(-1) ?? 0));
      let result;
      if(method==='chain_getFinalizedHead')result=hash(anchorBlock);
      if(method==='chain_getBlockHash')result=block===0?'0x918abd58fb16306b30ef3886514cfaebffecb4de43e82b6f8ec4795c43cfd800':hash(block);
      if(method==='chain_getHeader')result={number:'0x'+block.toString(16)};
      if(method==='state_getStorage')result=params[0].startsWith('0xf0c365')?le(at+(block-anchorBlock)*2000,8):le(BigInt(block)*mint,16);
      return {id,result};
    }));
  });
  const get = path=>createDashboardHandler(env)(new Request(base+path)).then(async r=>{
    assert.equal(r.status,200);
    return r.json();
  });
  const [rewards,vouchers] = await Promise.all([get('/api/rewards'),get('/api/voucher-windows')]);
  assert.equal(rewards.complete,true);
  assert.deepEqual(rewards.windows.map(({h,count,paid})=>[h,count,paid]),[[1,1,5],[6,2,12],[12,3,21],[24,4,32]]);
  assert.equal(rewards.windows[0].avgSettlementMs,60_000);
  assert.deepEqual(vouchers.windows.map(({h,delta})=>[h,delta]),[[1,1800],[6,10800],[12,21600],[24,43200]]);
});

test('network snapshot preserves settlement counts when openings are old and timeouts unavailable', async t => {
  const observed=Date.now()-600_000;
  const channelId='0x'+'a'.repeat(64);
  t.mock.method(globalThis,'fetch',async url=>{
    const status=new URL(url).searchParams.get('status');
    if(status==='timedout')throw Error('fixture: request unavailable');
    const opened={channelId,status:'open',openedAt:observed};
    const paid={...opened,status:'settled',observationHead:'finalized',settlement:{timestamp:observed+590_000}};
    return Response.json({data:[status?paid:opened],pagination:{total:1}});
  });
  const r=await createDashboardHandler(env)(new Request(base+'/api/network-flow'));
  assert.equal(r.status,200);
  const j=await r.json();
  assert.deepEqual([j.observed,j.opened,j.settled,j.timedout,j.latestPaid],[observed,1,1,null,observed+590_000]);
});

test('miner worker badge uses only the configured address’s public version', async t => {
  const at=Date.now()-5000;
  const expected='/api/miners/'+env.FLOP_MINER_ADDRESS;
  t.mock.method(globalThis,'fetch',async target=>{
    const url=new URL(target);
    assert.equal(url.origin,'https://testnet.flopscan.io');
    assert.equal(url.pathname,expected);
    return Response.json({address:env.FLOP_MINER_ADDRESS,workerBuild:{status:'reported',version:'0.1.745',reportedAt:at,revision:'omitted'}});
  });
  assert.ok(config.path.includes('/api/miner-build'));
  const handler=createDashboardHandler(env);
  const r=await handler(new Request(base+'/api/miner-build'));
  assert.equal(r.status,200);
  assert.deepEqual(await r.json(),{version:'v0.1.745',reportedAt:at});
  const html=await handler(new Request(base)).then(r=>r.text());
  assert.match(html,/id="miner-build"/);
  assert.match(html,/Miner worker version: unavailable/);
  assert.match(html,/if\(!document.hidden\)minerBuild\(\)/);
});

test('missing or mismatched public miner records never imply a worker version', async t => {
  const other={...env,FLOP_MINER_ADDRESS:'5'+'B'.repeat(47)};
  t.mock.method(globalThis,'fetch',async ()=>Response.json({address:env.FLOP_MINER_ADDRESS,workerBuild:{status:'reported',version:'0.1.745'}}));
  const r=await createDashboardHandler(other)(new Request(base+'/api/miner-build'));
  assert.equal(r.status,502);
  assert.deepEqual(await r.json(),{error:'Miner worker version unavailable'});
});

test('Canada dashboard hides jobs opened before cutover even if they closed afterward', async t => {
  const address='5GCFVPcdhZEnwikDG43idau8tE8zDZUz7RD61Re6AqWUPczb';
  const cutoff=Date.parse('2026-12-18T10:15:50+07:00');
  const at=cutoff+600000, block=1600000;
  const hash=n=>'0x'+n.toString(16).padStart(64,'0');
  const le=(n,len)=>'0x'+BigInt(n).toString(16).padStart(len*2,'0').match(/../g).reverse().join('');
  const rows=[
   {status:'open',openedAt:cutoff+3000},
   {status:'settled',openedAt:cutoff, minerPaid:'3000000000000000000',settlement:{timestamp:at-3000,blockNumber:block-2}},
   {status:'timedout',paymentStatus:'REFUNDED',openedAt:cutoff,updatedAt:cutoff+100000,statusBlockNumber:block-2},
   {status:'settled',openedAt:cutoff-1,minerPaid:'8000000000000000000',settlement:{timestamp:at-1000,blockNumber:block-1}},
   {status:'timedout',paymentStatus:'REFUNDED',openedAt:cutoff-1000,updatedAt:at-1000,statusBlockNumber:block-1},
   {status:'open',openedAt:cutoff-2000}
  ].map((r,i)=>({...r,miner:address,channelId:hash(i+1),openedBlock:block-32-i,observationHead:'finalized'}));
  t.mock.method(globalThis,'fetch',async (input,init)=>{
   const u=new URL(input);
   if(u.hostname==='testnet.flopscan.io'){
    const status=u.searchParams.get('status'), data=rows.filter(r=>!status||r.status===status);
    return Response.json({data,pagination:{offset:0,total:data.length,limit:100}});
   }
   return Response.json(JSON.parse(init.body).map(({id,method,params})=>({id,result:
    method==='chain_getFinalizedHead'?hash(block):
    method==='chain_getBlockHash'&&params[0]===0?'0x918abd58fb16306b30ef3886514cfaebffecb4de43e82b6f8ec4795c43cfd800':
    method==='chain_getHeader'?{number:'0x'+block.toString(16)}:le(at,8)
   })));
  });
  const handler=createDashboardHandler({...env,FLOP_MINER_ADDRESS:address});
  const get=async path=>{const res=await handler(new Request(base+path));assert.equal(res.status,200);return res.json();};
  const [open,settled,flow,rewards]=await Promise.all(['/api/jobs?status=open','/api/jobs?status=settled','/api/job-flow','/api/rewards'].map(get));
  assert.deepEqual([open.total,settled.total],[1,1]);
  assert.equal(settled.rows[0].openedAt,cutoff);
  assert.deepEqual(flow.rows.map(x=>x.id).sort(),[hash(1),hash(2),hash(3)]);
  assert.equal(flow.discardedTotal,1);
  assert.match(await handler(new Request(base)).then(x=>x.text()),/data-job-scope="Canada"/);
  assert.equal(rewards.windows[0].paid,3);
  assert.equal(rewards.windows[0].count,1);
});

test('network payout route uses the global decided sample, not a wallet query', async t => {
  const at=Date.now(), anchorBlock=150000, hash=n=>'0x'+n.toString(16).padStart(64,'0');
  const le=n=>'0x'+BigInt(n).toString(16).padStart(16,'0').match(/../g).reverse().join('');
  const wallet='5GCFVPcdhZEnwikDG43idau8tE8zDZUz7RD61Re6AqWUPczb';
  assert.ok(config.path.includes('/api/network-payouts'));
  t.mock.method(globalThis,'fetch',async (input,init)=>{
    const u=new URL(input);
    if(u.hostname==='testnet.flopscan.io'){
      assert.equal(u.pathname,'/api/compute-channels');
      assert.equal(u.searchParams.get('miner'),null);
      assert.equal(u.searchParams.get('status'),'settled');
      assert.equal(u.searchParams.get('limit'),'100');
      return Response.json({data:[{miner:wallet,status:'settled',observationHead:'finalized',
        channelId:hash(1),openedAt:at-7200000,minerPaid:'123000000000000000000',
        settlement:{timestamp:at,blockNumber:anchorBlock}}],pagination:{offset:0,limit:100,total:1}});
    }
    return Response.json(JSON.parse(init.body).map(({id,method})=>({id,result:{
      chain_getFinalizedHead:hash(anchorBlock),
      chain_getBlockHash:'0x918abd58fb16306b30ef3886514cfaebffecb4de43e82b6f8ec4795c43cfd800',
      chain_getHeader:{number:'0x'+anchorBlock.toString(16)},state_getStorage:le(at)
    }[method]})));
  });
  const h=createDashboardHandler(env), page=await h(new Request(base));
  const html=await page.text();
  assert.match(html,/src="\/network-payouts\.mjs\?v=payout-display-v2"/);
  assert.match(html,/href="#wallet-payouts">Your payouts/);
  assert.ok(html.indexOf('id="payout-display"') < html.indexOf('id="jobs-section"'));
  assert.ok(html.indexOf('id="jobs-section"') < html.indexOf('id="flop-extras"'));
  const inline=html.match(/<script>([\s\S]*?)<\/script>/)[1];
  assert.doesNotThrow(()=>new Function(inline));
  const result=await h(new Request(base+'/api/network-payouts'));
  assert.equal(result.status,200);
  const data=await result.json();
  assert.equal(data.scope,'sample-only');assert.equal(data.examined,1);
  assert.equal(data.topMiners[0].wallet,wallet);
  assert.equal(data.topPayments[0].paid,'123000000000000000000');
});
