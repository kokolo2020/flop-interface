const host=document.getElementById('payout-display')||document.getElementById('flop-extras');
if(host){
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
 const date=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Bangkok',dateStyle:'medium',timeStyle:'short'});
 const formatAt=t=>date.format(t)+' Bangkok';
 const day=t=>Math.floor((t+25200000)/86400000);
 const validUnits=v=>typeof v==='string'&&/^\d{1,43}$/.test(v);
 function amount(v){
  const n=BigInt(v), base=1000000000000000000n;
  const whole=n/base, fraction=(n%base).toString().padStart(18,'0').slice(0,6).replace(/0+$/,'');
  if(whole===0n&&!fraction&&n>0n)return '<0.000001';
  return whole.toLocaleString('en-US')+(fraction?'.'+fraction:'');
 }
 const section=el('section',null,'panel fx-network-payouts');
 const h=el('h2','Network payout leaders');
 const note=el('p','Today in Bangkok · FLOPScan sample only. Not a network-wide ranking.','small');
 const ctr=el('div',null,'fx-geo-controls');
 const css=el('style', '.fx-network-payouts .fx-geo-controls button[aria-pressed=true]{background:#233e57;color:var(--text)}.fx-network-payouts details summary{cursor:pointer;min-height:30px;color:var(--cyan);font-weight:700}');
 const refresh=el('button','Refresh sample');refresh.type='button';
 const top=el('button','By wallet');top.type='button';
 const largest=el('button','Largest payouts');largest.type='button';
 ctr.append(top,largest,refresh);
 const status=el('p','Checking today’s sample…','small');status.setAttribute('role','status');
 const result=el('div');
 section.id='network-payout-leaders';section.append(css,h,note,ctr,status,result);
 host.insertBefore(section,host.children[1]??null);
 let data=null, mode='payments', working=false;
 function draw(){
  top.setAttribute('aria-pressed',String(mode==='wallets'));
  largest.setAttribute('aria-pressed',String(mode==='payments'));
  result.replaceChildren();
  if(!data)return;
  const wallets=mode==='wallets', rows=wallets?data.topMiners:data.topPayments;
  if(!rows.length)return;
  const grid=el('div',null,'fx-geo-grid');result.append(grid);
  rows.slice(0,10).forEach((r,i)=>{
   const units=wallets?r.total:r.paid;if(!validUnits(units)||typeof r.wallet!=='string')return;
   const c=el('details',null,'card');
   const money=amount(units)+' test FLOP';
   c.append(el('summary',(i+1)+'. '+money),
    el('p',r.wallet,'fx-geo-basis'),
    el('p',wallets?r.count+' sampled payout'+(r.count===1?'':'s'):formatAt(r.at),'small'));
   if(!wallets){const id=el('p',r.id,'fx-geo-basis');id.style.overflowWrap='anywhere';c.append(id);}
   c.querySelector('p').style.overflowWrap='anywhere';grid.append(c);
  });
 }
 function valid(x){
  return x?.scope==='sample-only'&&[x.from,x.through,x.checkedAt,x.limit,x.examined,x.matches,x.miners].every(Number.isSafeInteger)&&
   x.from<=x.through&&x.through<=x.checkedAt+60000&&Math.abs(Date.now()-x.checkedAt)<5*60000&&day(x.through)===day(Date.now())&&
   x.miners>=0&&x.miners<=x.matches&&x.matches<=x.examined&&x.examined<=x.limit&&
   Array.isArray(x.topMiners)&&Array.isArray(x.topPayments);
 }
 async function load(force=false){
  if(working||(!force&&document.hidden))return;
  working=true;refresh.disabled=true;
  try{
   const r=await fetch('/api/network-payouts',{cache:'no-store',signal:AbortSignal.timeout(55000)});
   if(!r.ok)throw Error();
   const x=await r.json();if(!valid(x))throw Error();
   data=x;
   status.textContent=x.matches?x.matches+' finalized payouts across '+x.miners+' wallets in '+x.examined+' sampled channels · chain through '+formatAt(x.through)+' · checked '+formatAt(x.checkedAt)+'.':
    'No finalized payouts for today found in '+x.examined+' sampled channels. That does not mean the network paid zero.';
  }catch{
   if(data&&day(data.through)===day(Date.now()))status.textContent='Refresh failed. Last verified sample: '+data.matches+' payouts from '+data.examined+' channels, checked '+formatAt(data.checkedAt)+'.';
   else {data=null;status.textContent='FLOPScan payout sample unavailable. No ranking can be verified right now.';}
  }finally{working=false;refresh.disabled=false;draw();}
 }
 top.onclick=()=>{mode='wallets';draw()};largest.onclick=()=>{mode='payments';draw()};
 refresh.onclick=()=>load(true);draw();load();setInterval(load,120000);
}
