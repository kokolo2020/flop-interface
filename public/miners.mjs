const families=['H100','A100','RTX 5090','RTX PRO 6000','RTX 4090','Other/unknown'];
export function gpuFamily(gpu){
 const s=String(gpu??'').toUpperCase();
 if(/\bH100\b/.test(s))return 'H100';
 if(/\bA100\b/.test(s))return 'A100';
 if(/\b5090\b/.test(s))return 'RTX 5090';
 if(/RTX\s+PRO\s+6000/.test(s))return 'RTX PRO 6000';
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
if(typeof document!=='undefined'){
 const $=x=>document.getElementById(x),nf=new Intl.NumberFormat('en-US',{maximumFractionDigits:1}),date=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Bangkok',dateStyle:'medium',timeStyle:'medium'});
 const fmt=x=>Number.isFinite(x)?nf.format(x):'—';
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==null&&text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 let snapshot=null,gpu='all',page=0,busy=false,stale=true;const pageSize=18;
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
  renderChips();if(!snapshot){$('cards').replaceChildren(el('p','Waiting for the live directory.','empty'));$('pagination').hidden=true;return;}
  const rows=snapshot.rows,comparison=['H100','A100','RTX 5090'].map(f=>({family:f,...compareFamily(rows,f)})),maximum=Math.max(1,...comparison.map(x=>x.median??0));
  const box=$('compare');box.replaceChildren();
  for(const c of comparison){const b=el('button',null,'compare-card');b.type='button';b.setAttribute('aria-pressed',String(gpu===c.family));b.onclick=()=>selectGpu(c.family);const bar=el('div',null,'bar'),fill=el('span');fill.style.width=(c.median===null?0:c.median/maximum*100)+'%';bar.append(fill);b.append(el('span',c.family,'gpu-name'),el('strong',fmt(c.median)),bar,el('span',fmt(c.ready)+' ready · '+fmt(c.observed)+' measured','muted'));box.append(b);}
  $('listed').textContent=fmt(rows.length);$('ready').textContent=fmt(rows.filter(r=>r.ready).length);const counts=rows.map(r=>r.settled6h).filter(Number.isFinite);$('jobs').textContent=counts.length?fmt(counts.reduce((a,b)=>a+b,0)):'—';
  $('coverage').textContent=snapshot.statsThroughBlock===null?'Settlement stats unavailable.':'Stats through block '+fmt(snapshot.statsThroughBlock)+' · 24h data covers '+fmt(snapshot.statsHours)+'h · '+counts.length+'/'+rows.length+' listed wallets have six-hour counts.';
  const list=filterRows(rows,{gpu,ready:$('readyFilter').value,model:$('model').value,query:$('search').value,sort:$('sort').value});
  const max=Math.max(0,Math.ceil(list.length/pageSize)-1);page=Math.min(max,page);$('results').textContent=fmt(list.length)+' results';$('cards').replaceChildren(...list.slice(page*pageSize,(page+1)*pageSize).map(buildCard));
  if(!list.length)$('cards').append(el('div','No miners match. Try another GPU or clear filters.','empty'));
  $('pagination').hidden=list.length<=pageSize;$('page').textContent=(page+1)+' / '+(max+1);$('prev').disabled=page===0;$('next').disabled=page>=max;
 }
 function setStatus(text,warning){$('statusText').textContent=text;$('status').classList.toggle('stale',warning);}
 async function refresh(){
  if(busy)return;busy=true;$('refresh').disabled=true;
  try{
   const r=await fetch('/api/miner-directory',{cache:'no-store',signal:AbortSignal.timeout(45000)});if(!r.ok)throw Error();
   const j=await r.json();if(!Array.isArray(j.rows)||!Number.isFinite(j.at)||Date.now()-j.at>1800000)throw Error();
   snapshot=j;stale=false;setStatus('Live · '+date.format(j.at)+' Bangkok',false);
   const old=$('model').value,models=[...new Set(j.rows.map(r=>r.model))].sort();$('model').replaceChildren(new Option('All models','all'),...models.map(m=>new Option(m,m)));$('model').value=models.includes(old)?old:'all';
   render();
  }catch{stale=true;setStatus(snapshot?'Refresh failed · showing '+date.format(snapshot.at)+' snapshot':'Directory unavailable · try Refresh',true);render();}
  finally{busy=false;$('refresh').disabled=false;}
 }
 $('refresh').onclick=refresh;
 for(const id of ['search','readyFilter','model','sort'])$(id).addEventListener(id==='search'?'input':'change',()=>{page=0;render();});
 $('clear').onclick=()=>{gpu='all';$('readyFilter').value='all';$('model').value='all';$('search').value='';page=0;render();};
 $('prev').onclick=()=>{page--;render();$('cards').scrollIntoView({block:'start'});};$('next').onclick=()=>{page++;render();$('cards').scrollIntoView({block:'start'});};
 render();refresh();setInterval(()=>{if(!document.hidden)refresh();},90000);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&(stale||!snapshot||Date.now()-snapshot.at>90000))refresh();});
}
