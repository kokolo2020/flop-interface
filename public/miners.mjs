const families=['H100','A100','RTX 5090','RTX PRO 6000','RTX 4090','Other/unknown'];
export function gpuFamily(gpu){
 const s=String(gpu??'').toUpperCase();
 if(/\bH100\b/.test(s))return 'H100';
 if(/\bA100\b/.test(s))return 'A100';
 if(/\b5090\b/.test(s))return 'RTX 5090';
 if(/RTX\s*PRO\s*6000/.test(s))return 'RTX PRO 6000';
 if(/\b4090\b/.test(s))return 'RTX 4090';
 return 'Other/unknown';
}
export function success(r){const a=r.settled6h,b=r.discarded6h;return Number.isSafeInteger(a)&&a>=0&&Number.isSafeInteger(b)&&b>=0&&a+b>0?100*a/(a+b):null;}
export function filterRows(rows,{gpu='all',ready='all',model='all',query='',sort='settled6h'}={}){
 const q=query.trim().toLowerCase();
 const filtered=rows.filter(r=>(gpu==='all'||gpuFamily(r.gpu)===gpu)&&(ready==='all'||r.ready===(ready==='ready'))&&(model==='all'||r.model===model)&&(!q||[r.name,r.pool,r.gpu,r.model,r.region,r.address].some(x=>String(x??'').toLowerCase().includes(q))));
 const metric=r=>sort==='success'?success(r):r[sort];
 return filtered.sort((a,b)=>sort==='name'?a.name.localeCompare(b.name):((Number.isFinite(metric(b))?metric(b):-1)-(Number.isFinite(metric(a))?metric(a):-1)||a.name.localeCompare(b.name)));
}
export function compareFamily(rows,family){
 const r=rows.filter(v=>v.ready&&gpuFamily(v.gpu)===family),n=r.map(v=>v.settled6h).filter(Number.isFinite).sort((a,b)=>a-b);
 const median=n.length?(n[Math.floor((n.length-1)/2)]+n[Math.ceil((n.length-1)/2)])/2:null;
 return {ready:r.length,observed:n.length,median};
}
export const MY_MINER='5GCFVPcdhZEnwikDG43idau8tE8zDZUz7RD61Re6AqWUPczb';
export function rankGpuFamilies(rows,{hours=24,model='all',ready='all',sort='median'}={}){
 const paidKey=hours===6?'settled6h':'settled24h',timeoutKey=hours===6?'discarded6h':'discarded24h';
 const valid=n=>Number.isSafeInteger(n)&&n>=0;
 const matching=rows.filter(r=>(model==='all'||r.model===model)&&(ready==='all'||r.ready));
 const out=[];
 for(const family of families.filter(f=>f!=='Other/unknown')){
  const group=matching.filter(r=>gpuFamily(r.gpu)===family);
  if(!group.length)continue;
  const measured=group.filter(r=>valid(r[paidKey])),values=measured.map(r=>r[paidKey]).sort((a,b)=>a-b);
  const paired=measured.filter(r=>valid(r[timeoutKey])),closed=paired.reduce((n,r)=>n+r[paidKey]+r[timeoutKey],0),timeouts=paired.reduce((n,r)=>n+r[timeoutKey],0);
  const best=measured.reduce((a,b)=>!a||b[paidKey]>a[paidKey]?b:a,null);
  out.push({family,listed:group.length,ready:group.filter(r=>r.ready).length,measured:measured.length,paired:paired.length,
   total:values.length?values.reduce((a,b)=>a+b,0):null,
   median:values.length?(values[Math.floor((values.length-1)/2)]+values[Math.ceil((values.length-1)/2)])/2:null,
   timeout:closed>0?100*timeouts/closed:null,closed, best:best?{name:best.name,count:best[paidKey],model:best.model}:null});
 }
 return out.sort((a,b)=>{
  const x=a[sort],y=b[sort];
  if(x===null||y===null)return x===y?a.family.localeCompare(b.family):x===null?1:-1;
  return (sort==='timeout'?x-y:y-x)||a.family.localeCompare(b.family);
 });
}
if(typeof document!=='undefined'){
 const $=x=>document.getElementById(x),nf=new Intl.NumberFormat('en-US',{maximumFractionDigits:1}),date=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Bangkok',dateStyle:'medium',timeStyle:'medium'});
 const fmt=x=>Number.isFinite(x)?nf.format(x):'—';
 const moneyFmt=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}), money=x=>Number.isFinite(x)?moneyFmt.format(x):'—';
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==null&&text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 let snapshot=null,gpu='all',page=0,busy=false,stale=true,activeTab='browse',mineData=null,mineBusy=false;const pageSize=18;
 const tabs={browse:['tabBrowse','browseView'],rankings:['tabRanking','rankingView'],'my-miner':['tabMine','mineView']};
 function setTab(name){
  activeTab=tabs[name]?name:'browse';
  for(const [key,[button,view]] of Object.entries(tabs)){$(button).setAttribute('aria-pressed',String(key===activeTab));$(view).hidden=key!==activeTab;}
  history.replaceState(null,'',activeTab==='browse'?location.pathname+location.search:'#'+activeTab);
  render();
  if(activeTab==='my-miner')loadMine();
 }
 function renderRankings(rows){
  const hours=Number($('rankWindow').value),model=$('rankModel').value,ready=$('rankReady').value,sort=$('rankBy').value;
  const ranked=rankGpuFamilies(rows,{hours,model,ready,sort});
  $('rankCoverage').textContent=hours===6?'Last 6h':snapshot.statsHours===24?'Last 24h':'Up to 24h · '+fmt(snapshot.statsHours)+'h available';
  const max=Math.max(1,...ranked.map(x=>sort==='timeout'?100-(x.timeout??100):x[sort]??0));
  const box=$('rankList');box.replaceChildren();
  for(const [i,x] of ranked.entries()){
   const card=el('article',null,'card'),head=el('div',null,'rank-row'),id=el('div','#'+(i+1),'rank-num'),name=el('div',null,'rank-title'),primary=el('div',null,'metric');
   name.append(el('h3',x.family),el('p',fmt(x.measured)+' / '+fmt(x.listed)+' measured · '+fmt(x.ready)+' ready','muted'));
   primary.append(el('strong',sort==='timeout'?(x.timeout===null?'—':fmt(x.timeout)+'%'):fmt(x[sort])),el('span',sort==='total'?'Total settled':sort==='timeout'?'Timeout rate':'Median / wallet','label'));
   head.append(id,name,primary);const bar=el('div',null,'rank-bar'),fill=el('span');fill.style.width=((sort==='timeout'?100-(x.timeout??100):x[sort]??0)/max*100)+'%';bar.append(fill);
   const stats=el('div',null,'rank-details');
   for(const [title,value,cls] of [['Total settled',fmt(x.total),''],['Median / wallet',fmt(x.median),''],['Timeout rate',x.timeout===null?'—':fmt(x.timeout)+'%','timeout']]){
    const item=el('div');item.append(el('strong',value,cls),el('span',title,'label'));stats.append(item);}
   const bottom=el('div',null,'rank-bottom'),text=el('div'),button=el('button','Browse ↗');
   text.append(el('p',x.best?'Top wallet: '+x.best.name+' · '+fmt(x.best.count)+' jobs':'Top wallet unavailable','muted'),el('p','Timeout coverage '+fmt(x.paired)+' wallets','label'));
   button.type='button';button.onclick=()=>{gpu=x.family;page=0;$('readyFilter').value=ready;$('model').value=model;$('search').value='';$('sort').value=hours===6?'settled6h':'settled24h';setTab('browse');};
   bottom.append(text,button);card.append(head,bar,stats,bottom);box.append(card);
  }
  if(!ranked.length)box.append(el('div','No matching GPU families with this filter.','empty'));
 }
 function metricGrid(values){
  const grid=el('div',null,'mine-grid');
  for(const [title,value] of values){const card=el('div',null,'metric');card.append(el('span',title,'label'),el('strong',value));grid.append(card);}
  return grid;
 }
 function renderMine(){
  const r=snapshot?.rows.find(r=>r.address===MY_MINER);
  const box=$('mineDetails');box.replaceChildren();
  const addr=el('div',null,'card mine-card'),head=el('div',null,'mine-head'),copy=el('button','Copy address');copy.type='button';copy.onclick=async()=>{try{await navigator.clipboard.writeText(MY_MINER);copy.textContent='Copied';}catch{copy.textContent='Select address to copy';}};
  head.append(el('h3','Public miner address'),copy);addr.append(head,el('p',MY_MINER,'mine-address'));box.append(addr);
  if(r)box.append(buildCard(r));else box.append(el('p','Our wallet is not in the latest directory snapshot.','muted'));
  const balances=$('mineBalances'),jobs=$('mineJobs');balances.replaceChildren(el('h3','Finalized balances'));jobs.replaceChildren(el('h3','Mining since reset'));
  const b=mineData?.balances,f=mineData?.flow,i=mineData?.insights,fees=mineData?.fees;
  balances.append(metricGrid([['Free test FLOP',money(b?.free)],['Inference vouchers',money(b?.vouchers)]]));
  const t=f?.totals,stats=i?.channels?.completedHistory,total=stats?.paid;
  const fw=fees?.since===i?.jobSince?fees?.windows?.find(w=>w.key==='Canada'&&w.from===i.jobSince):null;
  const fee=typeof fw?.paid==='string'&&/^\d+$/.test(fw.paid)?Number(fw.paid)/1e18:null;
  jobs.append(metricGrid([['Incoming total',fmt(t?.incoming)],['Completed total',fmt(t?.completed)],['Discarded total',fmt(t?.discarded)],['Currently open',fmt(t?.open)],['Gross received · FLOP',money(total)],['Fees paid · FLOP',money(fee)],['Net after fees · FLOP',money(Number.isFinite(fee)&&Number.isFinite(total)?total-fee:null)]]));
  $('mineStatus').textContent=mineBusy?'Refreshing finalized wallet data…':mineData?'Wallet checked '+date.format(mineData.checkedAt)+' Bangkok · unavailable fields are not zero.':'Wallet stats unavailable; use Refresh to retry.';
 }
 async function loadMine(){
  if(mineBusy)return;mineBusy=true;mineData={checkedAt:Date.now()};renderMine();
  const paths={balances:'/api/balances',flow:'/api/job-flow',insights:'/api/insights',fees:'/api/fees'};
  await Promise.all(Object.entries(paths).map(async ([key,path])=>{try{const r=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(45000)});mineData[key]=r.ok?await r.json():null;}catch{mineData[key]=null;}finally{mineData.checkedAt=Date.now();renderMine();}}));
  mineBusy=false;renderMine();
 }
 function selectGpu(family){gpu=family;page=0;render();}
 function renderChips(){
  const box=$('gpuChips');box.replaceChildren();
  for(const f of ['all',...families]){const b=el('button',f==='all'?'All GPUs':f);b.type='button';b.setAttribute('aria-pressed',String(gpu===f));b.onclick=()=>selectGpu(f);box.append(b);}
 }
 function buildCard(r){
  const card=el('article',null,'card'),top=el('div',null,'card-top'),name=el('div');
  name.append(el('h3',r.name),el('p',r.pool+' · '+r.region,'muted'));
  top.append(name,el('span',r.ready?'● READY':'NOT READY','badge'+(r.ready?' ready':'')));
  card.append(top,el('p',r.gpu,'gpu-tag'),el('p',r.model+' · '+r.precision,'muted'));
  const stats=el('div',null,'stats');
  for(const [label,value] of [['Settled · 6h',fmt(r.settled6h)],['Timed out · 6h',fmt(r.discarded6h)],['Success · 6h',success(r)===null?'—':fmt(success(r))+'%']]){const item=el('div');item.append(el('strong',value),el('span',label,'label'));stats.append(item);}
  const detail=el('div',null,'details');detail.append(el('span','Jobs up to 24h: '+fmt(r.settled24h)),el('span','Slots free: '+fmt(r.freeSlots)),el('span','Reported uptime: '+(r.uptime===null?'—':fmt(r.uptime)+'%')));
  const wallet=el('details'),summary=el('summary','Public wallet / worker');wallet.append(summary,el('p',r.address,'address'),el('p','Worker: '+r.version,'muted'));
  card.append(stats,detail,wallet);return card;
 }
 function render(){
  renderChips();if(!snapshot){$('cards').replaceChildren(el('p','Waiting for the live directory.','empty'));$('pagination').hidden=true;$('rankList').replaceChildren(el('p','Waiting for the live directory.','empty'));if(activeTab==='my-miner')renderMine();return;}
  const rows=snapshot.rows,comparison=['H100','A100','RTX 5090'].map(f=>({family:f,...compareFamily(rows,f)})),maximum=Math.max(1,...comparison.map(x=>x.median??0));
  const box=$('compare');box.replaceChildren();
  for(const c of comparison){const b=el('button',null,'compare-card');b.type='button';b.setAttribute('aria-pressed',String(gpu===c.family));b.onclick=()=>selectGpu(c.family);const bar=el('div',null,'bar'),fill=el('span');fill.style.width=(c.median===null?0:c.median/maximum*100)+'%';bar.append(fill);b.append(el('span',c.family,'gpu-name'),el('strong',fmt(c.median)),bar,el('span',fmt(c.ready)+' ready · '+fmt(c.observed)+' measured','muted'));box.append(b);}
  $('listed').textContent=fmt(rows.length);$('ready').textContent=fmt(rows.filter(r=>r.ready).length);const counts=rows.map(r=>r.settled6h).filter(Number.isFinite);$('jobs').textContent=counts.length?fmt(counts.reduce((a,b)=>a+b,0)):'—';
  $('coverage').textContent=snapshot.statsThroughBlock===null?'Settlement stats unavailable.':'Stats through block '+fmt(snapshot.statsThroughBlock)+' · 24h data covers '+fmt(snapshot.statsHours)+'h · '+counts.length+'/'+rows.length+' listed wallets have six-hour counts.';
  const list=filterRows(rows,{gpu,ready:$('readyFilter').value,model:$('model').value,query:$('search').value,sort:$('sort').value});
  const max=Math.max(0,Math.ceil(list.length/pageSize)-1);page=Math.min(max,page);$('results').textContent=fmt(list.length)+' results';$('cards').replaceChildren(...list.slice(page*pageSize,(page+1)*pageSize).map(buildCard));
  if(!list.length)$('cards').append(el('div','No miners match. Try another GPU or clear filters.','empty'));
  $('pagination').hidden=list.length<=pageSize;$('page').textContent=(page+1)+' / '+(max+1);$('prev').disabled=page===0;$('next').disabled=page>=max;
  if(activeTab==='rankings')renderRankings(rows);if(activeTab==='my-miner')renderMine();
 }
 function setStatus(text,warning){$('statusText').textContent=text;$('status').classList.toggle('stale',warning);}
 async function refresh(){
  if(busy)return;busy=true;$('refresh').disabled=true;
  try{
   const r=await fetch('/api/miner-directory',{cache:'no-store',signal:AbortSignal.timeout(45000)});if(!r.ok)throw Error();
   const j=await r.json();if(!Array.isArray(j.rows)||!Number.isFinite(j.at)||Date.now()-j.at>1800000)throw Error();
   snapshot=j;stale=false;setStatus('Live · '+date.format(j.at)+' Bangkok',false);
   const models=[...new Set(j.rows.map(r=>r.model))].sort();for(const id of ['model','rankModel']){const old=$(id).value;$(id).replaceChildren(new Option('All models','all'),...models.map(m=>new Option(m,m)));$(id).value=models.includes(old)?old:'all';}
   render();
  }catch{stale=true;setStatus(snapshot?'Refresh failed · showing '+date.format(snapshot.at)+' snapshot':'Directory unavailable · try Refresh',true);render();}
  finally{busy=false;$('refresh').disabled=false;if(activeTab==='my-miner')loadMine();}
 }
 $('refresh').onclick=refresh;
 for(const [name,[button]] of Object.entries(tabs))$(button).onclick=()=>setTab(name);
 for(const id of ['rankWindow','rankModel','rankReady','rankBy'])$(id).addEventListener('change',()=>{if(snapshot)renderRankings(snapshot.rows);});
 for(const id of ['search','readyFilter','model','sort'])$(id).addEventListener(id==='search'?'input':'change',()=>{page=0;render();});
 $('clear').onclick=()=>{gpu='all';$('readyFilter').value='all';$('model').value='all';$('search').value='';page=0;render();};
 $('prev').onclick=()=>{page--;render();$('cards').scrollIntoView({block:'start'});};$('next').onclick=()=>{page++;render();$('cards').scrollIntoView({block:'start'});};
 setTab(location.hash.slice(1));refresh();setInterval(()=>{if(!document.hidden)refresh();},90000);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&(stale||!snapshot||Date.now()-snapshot.at>90000))refresh();});
}
