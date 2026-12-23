const root=document.getElementById('flop-extras');
const svgNS='http://www.w3.org/2000/svg';
const H=3600000,U='unavailable';
const n=new Intl.NumberFormat('en-US',{maximumFractionDigits:2});
const dt=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Bangkok',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const hh=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Bangkok',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const num=v=>Number.isFinite(v)?n.format(v):U;
const when=t=>Number.isFinite(t)&&Math.abs(t)<8.64e15?dt.format(t)+' ICT':U;
const div=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&b>0?a/b:null;
const dur=v=>Number.isFinite(v)?num(v/60000)+' min':U;
const el=(tag,value,cls)=>{const x=document.createElement(tag);if(value!=null)x.textContent=value;if(cls)x.className=cls;return x;};
const add=(p,...xs)=>p.append(...xs);
const style=el('style',`
.fx-geo-controls[hidden],.fx-geo-nav[hidden]{display:none}
#flop-extras table{border-collapse:collapse;width:100%;font-size:.9rem}
#flop-extras th,#flop-extras td{padding:9px 8px;text-align:left;border-bottom:1px solid var(--line);vertical-align:top}
#flop-extras th{color:var(--muted);font-weight:650}
.fx-completed-history{margin:8px 0 14px;padding:13px}.fx-completed-history .money{font-size:clamp(1.25rem,4vw,1.8rem)}
.fx-reg-lead{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:8px;margin-bottom:13px}
.fx-reg-lead strong{display:block;color:var(--cyan);font-size:clamp(1.45rem,5vw,2rem);font-variant-numeric:tabular-nums}
.fx-reg-rows{display:grid;gap:9px}.fx-reg-row{border-top:1px solid var(--line);padding-top:8px}
.fx-reg-key{display:flex;align-items:baseline;justify-content:space-between;gap:8px}.fx-reg-key strong{text-align:right;font-variant-numeric:tabular-nums}
.fx-reg-bar{display:block;width:100%;height:7px;border:0;border-radius:5px;overflow:hidden;margin-top:6px;color:var(--cyan);background:var(--bg)}
.fx-reg-bar::-webkit-progress-bar{background:var(--bg)}.fx-reg-bar::-webkit-progress-value{background:var(--cyan)}.fx-reg-bar::-moz-progress-bar{background:var(--cyan)}
.fx-reg-row,.fx-map .fx-reg-marker{--region-color:#708eb0}
.fx-reg-row.fx-reg-unknown{--region-color:#8292ae}
.fx-reg-row.fx-reg-rank-1,.fx-map .fx-reg-rank-1{--region-color:#ffd27f}
.fx-reg-row.fx-reg-rank-2,.fx-map .fx-reg-rank-2{--region-color:#73eddb}
.fx-reg-row.fx-reg-rank-3,.fx-map .fx-reg-rank-3{--region-color:#91baff}
.fx-reg-rank-1 .fx-reg-key{color:var(--region-color)}
.fx-reg-rank-label{color:var(--region-color);font-size:.7rem;white-space:nowrap;margin-inline-start:.5em}
.fx-reg-row .fx-reg-bar::-webkit-progress-value{background:var(--region-color)}
.fx-reg-row .fx-reg-bar::-moz-progress-bar{background:var(--region-color)}
.fx-map .fx-reg-marker circle{fill:#203e59;stroke:var(--region-color);stroke-width:2.5}
.fx-map .fx-reg-marker.fx-reg-rank-1 circle{fill:#624826;stroke-width:3.5}
.fx-hosts summary{cursor:pointer;color:var(--cyan);font-weight:700}
.fx-hosts-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:8px;margin-top:12px}
.fx-hosts-grid .card{padding:11px;overflow-wrap:anywhere}.fx-hosts-grid .card p{margin:4px 0 0}
.fx-hosts-grid a{color:var(--cyan)}
.fx-geo-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:8px;margin:10px 0}.fx-geo-grid .card{padding:10px}.fx-geo-grid button{text-align:left}
.fx-geo-grid button[aria-pressed=true]{background:#233e57;color:var(--text)}
.fx-map .fx-reg-marker{cursor:pointer}.fx-map .fx-reg-marker:focus-visible circle,.fx-map .fx-reg-marker[aria-pressed=true] circle{stroke:white;stroke-width:4}
.fx-geo-controls{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px}
.fx-geo-controls input{min-height:44px;min-width:0;flex:1 1 180px;padding:8px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--text);font:inherit}
.fx-geo-results{border-top:1px solid var(--line);padding-top:10px;margin-top:10px}
.fx-geo-entry{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:start;gap:10px;border-bottom:1px solid var(--line);padding:10px 0;overflow-wrap:anywhere}
.fx-geo-entry p{margin:0}.fx-geo-nav{display:flex;align-items:center;gap:8px;justify-content:space-between;margin-top:10px}
.fx-geo-basis{color:var(--muted);font-size:.76rem}.fx-geo-entry a{color:var(--cyan)}
.fx-scroll{overflow-x:auto}.fx-deck{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-bottom:10px}
.fx-chart{width:100%;height:auto;display:block}.fx-chart text{fill:var(--muted);font:12px system-ui}
.fx-chart .line{fill:none;stroke:var(--mint);stroke-width:2.5}.fx-chart .bar{fill:#4a92c3}
.fx-chart .high{fill:#71dfff}.fx-chart .low{fill:#ffbd72}
.fx-map{position:relative;overflow:hidden;background:radial-gradient(ellipse at 48% 47%,#193b55,#0b1527 73%);border:1px solid var(--line);border-radius:14px;margin:10px 0}
.fx-map svg{display:block;width:100%;min-height:145px}.fx-map path.land{fill:#25435a;stroke:#396078;stroke-width:1.4}
.fx-map path.route{fill:none;stroke:#79ecff;stroke-width:2;stroke-dasharray:5 7;animation:none}
.fx-map path.out{stroke:var(--mint)}.fx-map.incoming-pulse path:not(.out),.fx-map.outgoing-pulse path.out{animation:fx-move .65s linear 4;stroke-width:4}.fx-map text{fill:#f1f6ff;font:bold 15px system-ui;paint-order:stroke;stroke:#0b1020;stroke-width:4px}
.fx-map circle{fill:#88fff0}@keyframes fx-move{to{stroke-dashoffset:-24}}
@media(prefers-reduced-motion:reduce){.fx-map path.route{animation:none}}
.fx-lanes{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:12px 0}.fx-lanes button{text-align:left}.fx-lanes button[aria-pressed=true]{border-color:var(--cyan);background:#203953;color:var(--text)}.fx-lanes strong{display:block;font-size:1.4rem}.fx-lanes .card{padding:10px}
@media(max-width:650px){.fx-lanes{grid-template-columns:repeat(2,minmax(0,1fr))}}
.fx-flow-head{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}.fx-flow-head button{padding:4px 10px}.fx-wallet{overflow-wrap:anywhere;font: .84rem ui-monospace, monospace}.fx-wallet summary{cursor:pointer;color:var(--cyan)}.fx-recent{min-height:24px}.fx-recent strong{color:var(--mint)}.fx-highlight td{background:#20374a}.fx-health{display:flex;gap:8px;flex-wrap:wrap}.fx-health span{border-radius:9px;border:1px solid var(--line);padding:6px 9px}
.fx-green{color:var(--mint)}.fx-amber{color:#ffd794}.fx-red{color:#ff9696}
.fx-cost{width:100px;padding:6px;margin:8px;color:var(--text);background:var(--bg);border:1px solid var(--line);border-radius:7px}
@media(max-width:560px){#flop-extras th,#flop-extras td{padding:8px 5px;font-size:.8rem}}
`);
document.head.append(style);
function section(title,source){
 const s=el('section'), body=el('div',null,'panel');
 add(s,el('h2',title),body,el('p',source,'small'));root.append(s);return {s,body};
}
const flow=section('Hourly activity and job flow','Source: Finalized channels indexed by FLOPScan. The chart uses 24 completed Bangkok clock hours; “In” means on-chain open, not arrival at the GPU.');
const geo=section('Miner locations','Source: Hayes FLOP Tribe’s public directory and linked operator reports. The map covers every listed miner, not the entire Testnet. Pool regions are estimates; ambiguous or cross-region miners are left unplaced.');
geo.s.id='miner-locations';
const geoJobs=section('Settled jobs by region · Last 6h','Source: Hayes FLOP Tribe’s indexed settlements, grouped by miners’ declared pool region. Unknown includes multi-region pools. These aren’t verified GPU locations, buyer origins, or all Testnet jobs.');
// Rank only positive, single-region totals. Equal totals share a rank.
function regionLeaders(summary){
 if(!summary||!Number.isSafeInteger(summary.total)||summary.total<0||
    !Number.isSafeInteger(summary.mapped)||!Array.isArray(summary.regions)||
    !summary.regions.every(r=>r&&typeof r.region==='string'&&Number.isSafeInteger(r.settled)&&r.settled>=0&&r.settled<=summary.total))return null;
 const known=summary.regions.filter(r=>r.region!=='Unknown').sort((a,b)=>b.settled-a.settled);
 const levels=[...new Set(known.filter(r=>r.settled>0).map(r=>r.settled))];
 return {known,unknown:summary.regions.find(r=>r.region==='Unknown'),
  ranks:Object.fromEntries(known.filter(r=>r.settled>0).map(r=>[r.region,1+levels.indexOf(r.settled)]))};
}
const hosts=section('Miner hosting clues','Public operator listings and endpoint geolocation checked 17 Dec 2026 (Bangkok). A gateway can be in a different country from the GPU; these notes do not change the regional totals above.');
const hostingNotes=[
 ['Brilliant Nodes · bn-tn64','GPU location reported: Washington, U.S.','The operator labels this H100 “Washington”; its public endpoint maps to New Jersey.','https://dash.mn.brilliantnodes.com/miners.json'],
 ['AMCONSEIL · antju10','Gateway clue: Vilnius, Lithuania','EU / U.S. fleet. This GPU’s location is unverified.','https://collectif-flop.collectif-flop.workers.dev/api/miners'],
 ['MintFleet · mf-34','Gateway clue: Helsinki, Finland','Fleet lists GPUs in multiple regions; this GPU’s location is unverified.','https://hayesfloptribe.com/'],
 ['Bitscale · bs-m07','Fleet lists South Korea','Public endpoint maps to Minnesota, U.S.; exact GPU location is unverified.','https://hayesfloptribe.com/'],
 ['thefmdev · fmdev-7','Fleet lists U.S., Asia-Pacific and Europe','Cloudflare endpoint; exact GPU location is unverified.','https://hayesfloptribe.com/'],
 ['wondwo · wondwo-pro-s02','GPU location unknown','Cloudflare endpoint; no verified GPU region.','https://hayesfloptribe.com/'],
 ['snaupa · snaupa-3090-2','GPU location unknown','Cloudflare endpoint; no verified GPU region.','https://miner.snaupacrypto.xyz/api/miners'],
 ['minertes · minertes-8b-01','GPU location unknown','Tailscale endpoint; no verified GPU region.','https://hayesfloptribe.com/']
];
const hostDetails=el('details',null,'fx-hosts');hostDetails.open=true;
const hostGrid=el('div',null,'fx-hosts-grid');
add(hostDetails,el('summary','8 miners · GPU vs. gateway'),hostGrid);hosts.body.append(hostDetails);
for(const [name,heading,note,url] of hostingNotes){
 const card=el('div',null,'card'),source=el('a','Public listing','small');
 source.href=url;source.target='_blank';source.rel='noopener noreferrer';
 add(card,el('strong',name),el('p',heading),el('p',note,'small'),source);hostGrid.append(card);
}
function renderGeoJobs(){
 const p=geoJobs.body;p.replaceChildren();
 if(geoError){p.append(el('p','Regional settlement data unavailable.','warn'));return;}
 if(!geoSnapshot){p.append(el('p','Loading regional settlements…','small'));return;}
 const j=geoSnapshot.settlements6h;
 const ranked=regionLeaders(j);
 if(!ranked){
  p.append(el('p','Regional settlement data unavailable.','warn'));return;
 }
 const share=v=>j.total>0?Math.round(100*v/j.total)+'%':U;
 const {known,unknown,ranks}=ranked;
 const leaders=known.filter(r=>ranks[r.region]===1).map(r=>r.region);
 const lead=el('div',null,'fx-reg-lead'), headline=el('div');
 add(headline,el('span','Indexed settlements','label'),el('strong',num(j.total)));
 add(lead,headline,el('p',leaders.length?leaders.join(' / ')+' · most mapped jobs':'No mapped settlements','small'));p.append(lead);
 const rows=el('div',null,'fx-reg-rows');p.append(rows);
 for(const r of [...known,...(unknown?[unknown]:[])]){
  const label=r.region==='Unknown'?'Unknown / multi-region':r.region;
  const place=ranks[r.region], highlight=place>=1&&place<=3;
  const item=el('div',null,'fx-reg-row'+(r.region==='Unknown'?' fx-reg-unknown':highlight?' fx-reg-rank-'+place:''));
  const key=el('div',null,'fx-reg-key'), bar=el('progress',null,'fx-reg-bar');
  const title=el('span',label);
  if(highlight)title.append(el('span','#'+place+' mapped','fx-reg-rank-label'));
  add(key,title,el('strong',num(r.settled)+' · '+share(r.settled)));
  bar.max=Math.max(j.total,1);bar.value=r.settled;bar.setAttribute('aria-label',label+' share of indexed settlements');
  add(item,key,bar);rows.append(item);
 }
 const missing=j.missing>0?' · '+num(j.missing)+' miners without settlement stats':'';
 p.append(el('p',share(j.mapped)+' mapped · Directory checked '+when(geoSnapshot.at)+missing,'small'));
}
const geoPins={'North America':[125,65],'Europe':[340,51],'Asia':[543,59],'Oceania':[595,166]};
let geoSnapshot=null,geoBusy=false,geoError=false,geoSelected=null,geoPage=0,geoQuery='';
const GEO_PAGE_SIZE=12;
function visibleGeoRows(directory,selection,query){
 const q=query.trim().toLowerCase();
 return directory.filter(r=>{
  const matchRegion=selection==='All'||(selection==='Unknown'?!r.region:r.region===selection);
  return matchRegion&&(!q||[r.name,r.pool,r.address,r.location,r.region].some(v=>typeof v==='string'&&v.toLowerCase().includes(q)));
 });
}
function renderGeoDirectory(p,directory){
 p.replaceChildren();
 if(!geoSelected)return;
 if(!Array.isArray(directory)){p.append(el('p','Miner location list unavailable.','warn'));return;}
 const title=geoSelected==='All'?'All listed miners':geoSelected==='Unknown'?'Unknown / multi-region':geoSelected;
 const heading=el('h3',title);heading.style.margin='0 0 8px';
 const input=el('input');input.type='search';input.value=geoQuery;input.placeholder='Miner, pool, wallet or location';
 input.setAttribute('aria-label','Search '+title);
 const close=el('button','Close list');close.type='button';
 close.onclick=()=>{const previous=geoSelected;geoSelected=null;geoQuery='';geoPage=0;renderGeo();
  const button=Array.from(geo.body.querySelectorAll('button[data-geo-region]')).find(b=>b.dataset.geoRegion===previous);
  button?.focus();};
 const ctl=el('div',null,'fx-geo-controls'), results=el('div');
 add(ctl,input,close);add(p,heading,ctl,results);
 function display(moveFocus=false){
  results.replaceChildren();
  const matched=visibleGeoRows(directory,geoSelected,geoQuery);
  const pages=Math.max(1,Math.ceil(matched.length/GEO_PAGE_SIZE));
  geoPage=Math.min(geoPage,pages-1);const start=geoPage*GEO_PAGE_SIZE;
  const counter=el('p',matched.length?(num(start+1)+'–'+num(Math.min(start+GEO_PAGE_SIZE,matched.length))+' of '+num(matched.length)):'No matching miners','small');
  counter.setAttribute('role','status');counter.tabIndex=-1;results.append(counter);
  for(const r of matched.slice(start,start+GEO_PAGE_SIZE)){
   const entry=el('div',null,'fx-geo-entry'), who=el('div'), where=el('div');
   const wallet=el('p',r.address.slice(0,7)+'…'+r.address.slice(-5),'fx-geo-basis');wallet.title=r.address;
   add(who,el('strong',r.name),el('p',r.pool,'small'),wallet);
   const basis=r.basis==='reported'?'Operator-reported GPU location':r.basis==='pool'?'Estimate from pool region':'No reliable single-region estimate';
   const mark=el('p',basis,'fx-geo-basis');
   add(where,el('strong',r.location??'Unknown / multi-region'),mark);
   if(r.basis==='reported'&&r.source){const a=el('a','Source','small');a.href=r.source;a.target='_blank';a.rel='noopener noreferrer';where.append(a);}
   add(entry,who,where);results.append(entry);
  }
  if(pages>1){
   const footer=el('div',null,'fx-geo-nav'), back=el('button','Previous'),next=el('button','Next');
   back.type=next.type='button';back.disabled=geoPage===0;next.disabled=geoPage===pages-1;
   back.onclick=()=>{geoPage--;display(true);};next.onclick=()=>{geoPage++;display(true);};
   add(footer,back,el('span','Page '+num(geoPage+1)+' of '+num(pages),'small'),next);results.append(footer);
  }
  if(moveFocus)counter.focus();
 }
 input.oninput=()=>{geoQuery=input.value;geoPage=0;display();};
 display();
}
function chooseGeo(region){
 geoSelected=region;geoQuery='';geoPage=0;renderGeo();
 geo.body.querySelector('.fx-geo-controls input')?.focus();
}

function renderGeo(){
 const p=geo.body;p.replaceChildren();
 const m=svg('svg',{viewBox:'0 0 720 215',role:'group','aria-label':'Interactive miner location map; select a region to see its miners. Your miner is marked separately in New York.'},el('div',null,'fx-map'));
 p.append(m.parentNode);
 for(const d of continents)svg('path',{d,class:'land'},m);
 const own=svg('g',{},m);
 svg('circle',{cx:187,cy:60,r:5,style:'fill:#ffd794;stroke:#151f30;stroke-width:2'},own);
 svg('title',{},own,'Your GPU · New York · RTX PRO 6000 (operator reported)');
 svg('text',{x:187,y:43,'text-anchor':'middle',style:'fill:#ffd794'},own,'Your GPU · New York');
 p.append(el('p','Current GPU: New York · RTX PRO 6000 · Qwen3-14B (operator reported). Reporting starts at 17:42 Bangkok; pre-move chain history is retained.','small'));
 if(geoError){p.append(el('p','Miner directory counts unavailable.','warn'));return;}
 if(!geoSnapshot){p.append(el('p','Loading miner directory…','small'));return;}
 const j=geoSnapshot;
 const unplaced=j.total-j.mapped;
 const all=el('button','Browse all '+num(j.total));all.type='button';all.dataset.geoRegion='All';
 all.setAttribute('aria-pressed',String(geoSelected==='All'));all.onclick=()=>chooseGeo('All');
 const mapHeader=el('div',null,'fx-flow-head');
 add(mapHeader,el('p',num(j.mapped)+' mapped · '+num(unplaced)+' unplaced. Select a map marker to see its miners.','small'),all);p.append(mapHeader);
 const grid=el('div',null,'fx-geo-grid');p.append(grid);
 const ranked=regionLeaders(j.settlements6h);
 for(const r of j.regions){
  const pin=geoPins[r.region];
  if(pin&&r.total>0){
   const [cx,cy]=pin, label=r.region+': '+num(r.total)+' listed, '+num(r.ready)+' ready';
   const place=ranked?.ranks[r.region];
   const g=svg('g',{class:'fx-reg-marker'+(place>=1&&place<=3?' fx-reg-rank-'+place:''),role:'button',tabindex:0,
    'aria-label':label,'aria-pressed':String(geoSelected===r.region)},m);
   g.onclick=()=>chooseGeo(r.region);
   g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();chooseGeo(r.region);}};
   svg('circle',{cx,cy,r:Math.min(23,12+Math.sqrt(r.total)/2.2)},g);
   svg('text',{x:cx,y:cy+5,'text-anchor':'middle',style:'stroke-width:2'},g,num(r.total));
   svg('title',{},g,label+(place>=1&&place<=3?' · #'+place+' for six-hour settlements among mapped regions':''));
  }
  const card=el('button',null,'card');card.type='button';card.dataset.geoRegion=r.region;
  card.setAttribute('aria-pressed',String(geoSelected===r.region));card.onclick=()=>chooseGeo(r.region);
  add(card,el('strong',r.region==='Unknown'?'Unknown / multi-region':r.region),el('p',num(r.total)+' listed · '+num(r.ready)+' ready','small'));grid.append(card);
 }
 if(geoSelected){
  const matches=el('div',null,'fx-geo-results');p.append(matches);renderGeoDirectory(matches,j.directory);
 }
 p.append(el('p','Directory snapshot '+when(j.at)+'. Markers are regional clusters, not exact coordinates. Gold, mint and blue rank mapped regions by six-hour settled jobs.','small'));
}
async function refreshGeo(){
 if(document.hidden||geoBusy)return;geoBusy=true;
 try{
  const r=await read('/api/miner-regions');if(!r.ok)throw Error();
  const j=await r.json();if(!Array.isArray(j.regions)||!Number.isSafeInteger(j.total)||!Number.isFinite(j.at))throw Error();
  geoSnapshot=j;geoError=false;
 }catch{geoSnapshot=null;geoError=true;}
 finally{geoBusy=false;renderGeo();renderGeoJobs();}
}

const network=section('Network job activity','Source: Changes in FLOPScan’s indexed Testnet channel totals. They can lag or be revised; “opened” is on-chain demand, not a request reaching a GPU.');
const NETWORK_STEP=60000, NETWORK_MAX_GAP=150000, NETWORK_HISTORY=7200000, NETWORK_KEY='flop-network-observations-v1';
const networkKeys=['opened','settled','timedout'];
const validNetworkTotal=v=>Number.isSafeInteger(v)&&v>=0;
const validNetwork=x=>x&&Number.isSafeInteger(x.at)&&networkKeys.some(k=>validNetworkTotal(x[k]))&&networkKeys.every(k=>x[k]===null||validNetworkTotal(x[k]));
function networkIntervals(points){
 return points.slice(1).map((b,i)=>{
  const a=points[i], dt=b.at-a.at;
  if(dt<45000||dt>NETWORK_MAX_GAP)return null;
  // A flat count can also be a stalled index; without an independent indexed
  // watermark only a positive, comparable change can be shown as a rate.
  return {at:b.at,...Object.fromEntries(networkKeys.map(k=>[k,validNetworkTotal(a[k])&&validNetworkTotal(b[k])&&b[k]>a[k]?(b[k]-a[k])*60000/dt:null]))};
 });
}
let networkPoints=[],networkBusy=false, networkFailed=false;
try{
 const saved=JSON.parse(localStorage.getItem(NETWORK_KEY)||'[]');
 if(Array.isArray(saved))networkPoints=saved.filter(x=>validNetwork(x)&&x.at>Date.now()-NETWORK_HISTORY&&x.at<=Date.now()).sort((a,b)=>a.at-b.at).slice(-125);
}catch{}
function renderNetwork(snapshot){
 const p=network.body;p.replaceChildren();
 if(networkFailed){p.append(el('p','Network feed unavailable. The miner’s own feed is separate.','warn'));return;}
 if(!snapshot){p.append(el('p','Checking network activity…','small'));return;}
 const intervals=networkIntervals(networkPoints);
 const last=intervals.at(-1);
 const deck=el('div',null,'fx-deck');p.append(deck);
 const labels={opened:'In · Opened',settled:'Out · Settled',timedout:'Out · Timed out'};
 for(const k of networkKeys){
  const card=el('div',null,'card');add(card,el('strong',labels[k]),el('p',Number.isFinite(last?.[k])?num(last[k])+' / min':'unavailable','small'));deck.append(card);
 }
 if(!last)p.append(el('p','Keep this tab open for a minute to measure a rate.','small'));
 p.append(el('p','Flat, revised, or unavailable counters show as gaps; they do not confirm zero jobs.','small'));
 const colors={opened:'var(--cyan)',settled:'var(--mint)',timedout:'var(--warning)'};
 const available=intervals.filter(v=>v&&networkKeys.some(k=>Number.isFinite(v[k])));
 if(available.length){
  const width=720,height=160,x0=46,x1=700,y0=124;
  const from=networkPoints[0].at,to=snapshot.at;
  const max=Math.max(1,...available.flatMap(v=>networkKeys.map(k=>v[k])));
  const xp=t=>x0+(x1-x0)*(t-from)/Math.max(1,to-from);
  const yp=v=>y0-v/max*98;
  const chart=svg('svg',{viewBox:'0 0 '+width+' '+height,class:'fx-chart',role:'img','aria-label':'Network jobs per minute, with gaps for missing observations'},p);
  for(const v of [0,max/2,max]){
   const y=yp(v);
   svg('line',{x1:x0,x2:x1,y1:y,y2:y,stroke:'var(--line)'},chart);
   svg('text',{x:x0-6,y:y+4,'text-anchor':'end'},chart,num(v));
  }
  for(const k of networkKeys){
   let prev=null;
   for(const point of intervals){
    if(Number.isFinite(point?.[k])){
     if(prev)svg('line',{x1:xp(prev.at),x2:xp(point.at),y1:yp(prev[k]),y2:yp(point[k]),stroke:colors[k],'stroke-width':2.5},chart);
     const dot=svg('circle',{cx:xp(point.at),cy:yp(point[k]),r:3.5,fill:colors[k]},chart);
     svg('title',{},dot,when(point.at)+' · '+labels[k]+' '+num(point[k])+' / min');
    }
    prev=Number.isFinite(point?.[k])?point:null;
   }
  }
  svg('text',{x:x0,y:151},chart,hh.format(from));
  svg('text',{x:x1,y:151,'text-anchor':'end'},chart,hh.format(to)+' ICT');
  const legend=el('p',null,'small');for(const k of networkKeys){const label=el('span','● '+labels[k]+'   ');label.style.color=colors[k];legend.append(label);}p.append(legend);
 }
 p.append(el('p','Explorer checked '+when(snapshot.at)+' · Latest sampled open '+when(snapshot.observed)+' · Latest sampled finalized settlement '+when(snapshot.latestPaid),'small'));
 p.append(el('p','Samples once a minute while this tab is visible. This browser keeps up to two hours of observations.','small'));
}
async function refreshNetwork(){
 if(document.hidden||networkBusy)return;networkBusy=true;
 try{
  const r=await read('/api/network-flow');if(!r.ok)throw Error();
  const next=await r.json();
  if(!validNetwork(next)||Math.abs(Date.now()-next.at)>90000)throw Error();
  if(!networkPoints.length||next.at-networkPoints.at(-1).at>=45000)networkPoints.push(next);
  networkPoints=networkPoints.filter(x=>x.at>next.at-NETWORK_HISTORY).slice(-125);
  try{localStorage.setItem(NETWORK_KEY,JSON.stringify(networkPoints));}catch{}
  networkFailed=false;renderNetwork(networkPoints.at(-1));
 }catch{networkFailed=true;renderNetwork(null);}
 finally{networkBusy=false;}
}

const fees=section('Fees paid','Source: Finalized on-chain transaction fees paid by your miner wallet, including evidence submissions and charged failures. Excludes GPU rental.');
root.prepend(fees.s);
fees.body.textContent=U;
let feesBusy=false,feeSnapshot=null,netCards=null;
// Only subtract a fee total with the exact same reporting boundary.
// Unknown fees are not zero and independent snapshot times are disclosed.
function netReportingTotals(gross, since, fees){
 const row=fees?.since===since&&Number.isSafeInteger(since)&&Number.isSafeInteger(fees?.at)&&fees.at>=since
  ?fees.windows?.find(w=>w.from===since&&(w.key==='Canada'||w.key==='SinceReset')):null;
 const paid=typeof row?.paid==='string'&&/^\d+$/.test(row.paid)?Number(row.paid)/1e18:null;
 const verified=Number.isFinite(paid)&&paid>=0?paid:null;
 return {paid:verified,net:Number.isFinite(gross)&&gross>=0&&verified!==null?gross-verified:null};
}
function renderNetCards(){
 if(!netCards)return;
 const {gross,since,paidNode,netNode,note,at}=netCards;
 const {paid,net}=netReportingTotals(gross,since,feeSnapshot);
 paidNode.textContent=num(paid);
 netNode.textContent=num(net);
 netNode.style.color=net!==null&&net<0?'var(--warning)':'';
 note.textContent=net===null?'Net unavailable until verified fee history is available.':
  'Gross through '+when(at)+' · Fees through '+when(feeSnapshot.at)+' · Not wallet balance or GPU profit.';
}
async function refreshFees(){
 if(document.hidden||feesBusy)return;
 feesBusy=true;
 try{
  const r=await read('/api/fees');
  if(!r.ok)throw Error();
  const next=await r.json();
  if(!Array.isArray(next.windows)||!Number.isSafeInteger(next.at))throw Error();
  const fmt=new Intl.NumberFormat('en-US',{maximumFractionDigits:6});
  const cards=el('div',null,'fx-geo-grid');
  for(const w of next.windows){
   const label={'1h':'Last 1h','6h':'Last 6h',Canada:'Total fees paid since reset'}[w.key];
   if(!label)continue;
   const v=typeof w.paid==='string'&&/^\d+$/.test(w.paid)?Number(w.paid)/1e18:null;
   const card=el('div');add(card,el('strong',v===null?U:v>0&&v<0.000001?'<0.000001':fmt.format(v),'money'),el('p',label+' · test FLOP','label'));cards.append(card);
  }
  fees.body.replaceChildren(cards,el('p', 'Finalized through '+when(next.at)+(next.since?' · Fees counted by transaction time since '+when(next.since):''),'small'));
  feeSnapshot=next;
 }catch{fees.body.textContent=U;feeSnapshot=null;}finally{feesBusy=false;renderNetCards();}
}

const speed=section('Settlement speed','Source: Average elapsed time from on-chain open to settlement for timed, finalized FLOPScan channels in each rolling window.');
const efficiency=section('Efficiency','Source: Finalized FLOPScan payments and net Testnet RPC voucher changes at one chain cutoff. Net changes can include transfers; FLOP/USD is test FLOP, not profit.');
const peers=section('Compare with other miners','Source: FLOPScan finalized per-miner channel payments; ratios compare gross paid FLOP over the same rolling window.');
const slots=section('Miner slots','Source: Optional status.json with worker-measured active sessions only. Daily average uses observed time since 07:00 Bangkok, not on-chain open channels.');
slots.body.textContent='Unavailable: no worker slot data.';
const health=section('Health lights','Source: Manually published status.json; calibration expiry uses the finalized Testnet block and an estimate of six seconds per block.');
health.s.hidden=true;
const peerButton=el('button','Load comparison'),peerBody=el('div',U,'small');peerButton.type='button';add(peers.body,peerButton,peerBody);
const cost=el('input',null,'fx-cost');Object.assign(cost,{type:'number',min:'0',step:'any',inputMode:'decimal',placeholder:'USD/hour'});
const costLabel=el('label','GPU cost (USD/hour, optional) '), efficientTable=el('div');costLabel.append(cost);add(efficiency.body,costLabel,efficientTable);
try{cost.value=localStorage.getItem('flop-pro6000-usd-per-hour')||'1.398';}catch{}
let latest=null;
for(const x of [flow.body,speed.body,efficientTable])x.textContent=U;
function table(target,headers,rows){
 const wrap=el('div',null,'fx-scroll'), t=el('table'), hd=el('thead'), hr=el('tr'), body=el('tbody');
 for(const c of headers){const th=el('th',c);th.scope='col';hr.append(th);}
 hd.append(hr);
 for(const row of rows){const tr=el('tr');for(const c of row){const td=el('td');if(c instanceof Node)td.append(c);else td.textContent=c;tr.append(td);}body.append(tr);}
 add(t,hd,body);wrap.append(t);target.append(wrap);
}
const shorten=s=>typeof s==='string'&&s.length>14?s.slice(0,7)+'…'+s.slice(-5):U;
function svg(name,attrs={},p,content){
 const node=document.createElementNS(svgNS,name);
 for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
 if(content!=null)node.textContent=content;if(p)p.append(node);return node;
}
function spark(target, data, isHours=false){
 const x=svg('svg',{viewBox:'0 0 720 200',class:'fx-chart',role:'img','aria-label':isHours?'Hourly FLOP paid and channels opened':'Average settlement duration by rolling window'});
 const B=155,W=640,X=44, step=W/data.length;
 const pm=Math.max(1,...data.map(d=>Number.isFinite(d.paid)?d.paid:0));
 const lm=Math.max(1,...data.map(d=>Number.isFinite(d.line)?d.line:0));
 const px=i=>X+(i+.5)*step, py=(v,m)=>B-110*v/m;
 for(const k of [0,.5,1]){
  svg('line',{x1:X,x2:X+W,y1:py(k,1),y2:py(k,1),stroke:'#30415c'},x);
  if(isHours) svg('text',{x:X-5,y:py(k,1)+4,'text-anchor':'end'},x,num(k*pm));
  svg('text',{x:X+W+4,y:py(k,1)+4},x,num(k*lm));
 }
 let prev=null;
 data.forEach((d,i)=>{
  if(Number.isFinite(d.paid)){
   const rect=svg('rect',{x:px(i)-step*.34,y:py(d.paid,pm),width:step*.68,height:Math.max(1,B-py(d.paid,pm)),rx:2,class:'bar '+(d.mark||'')},x);
   svg('title',{},rect,d.label+' ICT: '+num(d.paid)+' FLOP paid');
  }
  if(Number.isFinite(d.line)){
   const coord=[px(i),py(d.line,lm)];
   if(prev)svg('line',{x1:prev[0],y1:prev[1],x2:coord[0],y2:coord[1],class:'line'},x);
   const dot=svg('circle',{cx:coord[0],cy:coord[1],r:3,fill:'#75edc1'},x);
   svg('title',{},dot,d.label+': '+num(d.line)+(isHours?' channels opened':' minutes'));
   prev=coord;
  }else prev=null;
  if(!isHours||i%4===0||i===data.length-1)svg('text',{x:px(i),y:177,'text-anchor':'middle'},x,d.label);
 });
 target.append(x);
}
const continents=['M38 49L64 29 112 25 139 35 170 30 194 48 176 61 156 66 149 91 131 91 117 107 97 97 91 80 64 74 58 63Z','M129 106L151 104 181 117 198 138 184 151 172 176 157 195 148 174 154 157 135 141Z','M185 38L194 16 222 13 230 29 215 49 199 54Z','M292 67L305 44 335 39 339 22 368 29 393 42 413 31 454 27 480 37 520 34 550 43 586 39 631 54 655 67 623 75 601 69 583 87 557 87 551 106 529 112 510 100 492 117 469 101 454 108 431 84 407 78 391 84 360 68 341 79 320 72Z','M325 80L351 76 377 90 402 95 395 121 379 133 367 165 348 155 337 132 326 118 310 105Z','M532 114L556 113 564 122 583 119 589 130 565 134 548 126Z','M558 161L585 148 619 150 635 167 618 183 580 181 560 175Z'];
function map(target){
 const box=el('div',null,'fx-map');target.append(box);
 const m=svg('svg',{viewBox:'0 0 720 215',role:'img','aria-label':'Illustrative world map: public agent, miner, on-chain settlement. Paths do not imply actual locations.'},box);
 for(const d of continents)svg('path',{d,class:'land'},m);
 svg('path',{d:'M105 128 Q229 17 350 107',class:'route'},m);
 svg('path',{d:'M350 107 Q488 17 615 120',class:'route out'},m);
 for(const [cx,cy,label] of [[105,128,'IN · PUBLIC AGENT'],[350,107,'MINER'],[615,120,'OUT · SETTLED']]){
  svg('circle',{cx,cy,r:5},m);svg('text',{x:cx,y:cy+22,'text-anchor':'middle'},m,label);
 }
 return box;
}
let flowSnapshot=null;
const lanes=['Incoming','Completed','Discarded','Needs attention'];
let flowCurrent, flowMap, flowFilter=null, tracked=new Map(), trackingStarted=false, observedChanges=[], pulseTimer;
const FLOW_MS=20000;
const FLOW_VISIBLE_LIMIT=20;
function recentFlowRows(rows){
 return [...rows].sort((a,b)=>(b.ended??b.opened??0)-(a.ended??a.opened??0)).slice(0,FLOW_VISIBLE_LIMIT);
}
function flowLaneCount(label,rows,snapshot){
 if(snapshot.jobSince){
  const key={'Incoming':'incoming','Completed':'completed','Discarded':'discarded','Needs attention':'needsAttention'}[label];
  const value=snapshot.totals?.[key];
  return Number.isSafeInteger(value)&&value>=0?String(value):'Unavailable';
 }
 return String(rows.filter(x=>x.state===label).length);
}
function observeFlow(rows){
 const changes=[];
 for(const r of rows){
  const before=tracked.get(r.id);
  if(trackingStarted&& ((!before&&r.state==='Incoming') || (before&&before!==r.state)))changes.push(r);
  tracked.delete(r.id);tracked.set(r.id,r.state);
 }
 while(tracked.size>1000)tracked.delete(tracked.keys().next().value);
 trackingStarted=true;
 return changes;
}
function pulseFlow(){
 if(!flowMap||!observedChanges.length)return;
 clearTimeout(pulseTimer);
 flowMap.classList.remove('incoming-pulse','outgoing-pulse');
 if(observedChanges.some(r=>r.state==='Incoming'))flowMap.classList.add('incoming-pulse');
 if(observedChanges.some(r=>r.state==='Completed'||r.state==='Discarded'))flowMap.classList.add('outgoing-pulse');
 pulseTimer=setTimeout(()=>flowMap?.classList.remove('incoming-pulse','outgoing-pulse'),2700);
}
function sourceWallet(s){
 if(typeof s!=='string'||!s)return el('span',U);
 const d=el('details');d.className='fx-wallet';
 add(d,el('summary',shorten(s)),el('div',s));return d;
}

function drawFlowRows(target,snapshot){
 if(!target)return;
 const expanded=new Set([...target.querySelectorAll('details[open]')].map(d=>d.dataset.channel));
 target.replaceChildren();
 const banner=el('div',null,'fx-flow-head'), check=el('button','Check now');
 check.type='button';check.onclick=refreshFlow;
 add(banner,el('strong',snapshot?'Live indexed wallet activity':'Job feed unavailable',snapshot?'tone':'warn'),check);
 target.append(banner);
 if(!snapshot)return;
 const {fetchedAt}=snapshot;
 const rows=recentFlowRows(snapshot.rows),changes=recentFlowRows(observedChanges),deck=el('div',null,'fx-lanes');target.append(deck);
 for(const [i,label] of lanes.entries()){
  const card=el('button',null,'card');card.type='button';card.setAttribute('aria-pressed',String(flowFilter===label));
  card.onclick=()=>{flowFilter=flowFilter===label?null:label;drawFlowRows(target,snapshot);target.querySelectorAll('.fx-lanes button')[i]?.focus();};
  add(card,el('strong',flowLaneCount(label,rows,snapshot),['','fx-green','fx-red','fx-amber'][i]),el('span',snapshot.jobSince&&label!=='Needs attention'?label+' total':label,'label'));deck.append(card);
 }
 const activity=el('p',null,'small fx-recent');activity.setAttribute('role','status');
 if(changes.length){
  const counts=lanes.map(x=>[x,changes.filter(r=>r.state===x).length]).filter(([,n])=>n);
  activity.append(el('strong','Just updated: '+counts.map(([k,v])=>v+' '+k.toLowerCase()).join(' · ')));
 }else activity.textContent='Watching for newly indexed jobs and status changes…';
 add(target,activity,el('p','Checks every 20 seconds while visible · Explorer fetched '+when(fetchedAt)+' · The indexer can lag.', 'small'));
 const visible=flowFilter?rows.filter(x=>x.state===flowFilter):rows;
 if(visible.length){
  const changed=new Set(changes.map(r=>r.id));
  table(target,['Channel','From · agent wallet','State','In · opened','Out · closed','FLOP paid'],visible.map(x=>{
   const wallet=sourceWallet(x.agent);wallet.dataset.channel=x.id;
   if(expanded.has(x.id)&&wallet.tagName==='DETAILS')wallet.open=true;
   const state=el('span',x.state+(changed.has(x.id)?' · Updated':''));
   const origin=el('div');add(origin,el('strong',x.source==='free-broker'?'FLOP Free Broker':'Unknown',x.source==='free-broker'?'tone':'label'),wallet);
   return [shorten(x.id),origin,state,when(x.opened),x.ended?when(x.ended):'Still open',x.state==='Completed'?num(x.paid):'—'];
  }));
  [...target.querySelectorAll('tbody tr')].forEach((tr,i)=>{if(changed.has(visible[i].id))tr.classList.add('fx-highlight');});
 }else target.append(el('p','No channels in this lane among the latest 20 jobs.','small'));
 const sourceNote=el('p',rows.filter(r=>r.source==='free-broker').length+' of '+rows.length+' shown channels match a registered FLOP Free Broker payer. Unknown does not mean direct. ','small');
 const sourceLink=el('a','Official payer register'); sourceLink.href='https://docs.flop.network/docs/testnet-free-broker-voucher-register';sourceLink.target='_blank';sourceLink.rel='noopener noreferrer';sourceNote.append(sourceLink);target.append(sourceNote);
 if(Number.isFinite(snapshot.discardSince))target.append(el('p','Discarded total counts finalized refunds for tracked jobs since '+when(snapshot.discardSince)+' Bangkok time.','small'));
 target.append(el('p','Showing the latest 20 jobs by opening or closing time. Incoming, completed and discarded totals include the entire reporting period. Tap a status to filter the visible jobs. Needs attention = currently open over 1 hour.','small'));
}
function drawCompletedHistory(target,j){
 netCards=null;
 const box=el('div',null,'card fx-completed-history');
 const heading=el('div',null,'fx-flow-head'), openHistory=el('a','See settled jobs');
 openHistory.href='#jobs-title';
 openHistory.addEventListener('click',()=>document.getElementById('settled')?.click());
 add(heading,el('strong',(j?.jobSince||document.documentElement.dataset.jobScope==='Tracked wallet')?'Totals since reporting start':'All indexed paid jobs'),openHistory);box.append(heading);
 const stats=j?.channels?.completedHistory;
 if(!Number.isSafeInteger(stats?.count)||stats.count<0||!Number.isFinite(stats.paid)||stats.paid<0){
  box.append(el('p','Completed-job totals unavailable.','warn'));target.append(box);return;
 }
 const cards=el('div',null,'fx-geo-grid');
 for(const [label,value] of [['Total incoming jobs',num(j.channels.counts?.incoming)],['Currently open',num(j.channels.counts?.open)],['Total discarded',num(j.channels.counts?.discarded)],['Completed and paid',num(stats.count)],['Gross received · FLOP',num(stats.paid)]]){
  const card=el('div');add(card,el('strong',value,'money'),el('p',label,'label'));cards.append(card);
 }
 if(Number.isSafeInteger(j.jobSince)){
  const paidNode=el('strong',U,'money'),netNode=el('strong',U,'money'),note=el('p',null,'small');
  for(const [label,value] of [['Total fees paid · FLOP',paidNode],['Net FLOP since reset',netNode]]){
   const card=el('div');add(card,value,el('p',label,'label'));cards.append(card);
  }
  netCards={gross:stats.paid,since:j.jobSince,at:j.at,paidNode,netNode,note};
  renderNetCards();
 }
 if(stats.count>0){
  const payoutFmt=new Intl.NumberFormat('en-US',{maximumFractionDigits:6});
  for(const [label,x] of [['Highest paid settlement',stats.highest],['Lowest paid settlement',stats.lowest]]){
   const ok=Number.isFinite(x?.paid)&&x.paid>0&&Number.isSafeInteger(x.at)&&x.at<=j.at;
   const value=ok?(x.paid<0.000001?'<0.000001':payoutFmt.format(x.paid)):U;
   const card=el('div');
   add(card,el('strong',value,'money'),el('p',label,'label'));
   if(ok)card.append(el('p',when(x.at),'small'));
   cards.append(card);
  }
 }
 add(box,cards,el('p',(j.jobSince?'Jobs opened since '+when(j.jobSince)+' · May include multiple GPU hosts · ':'')+'Finalized through '+when(j.at)+' · Gross, before fees. Live rows age out; paid totals stay.','small'));
 if(netCards)box.append(netCards.note);
 target.append(box);
}
function showFlow(j){
 const p=flow.body;p.replaceChildren();flowMap=map(p);
 p.append(el('p','Illustrative routes only. FLOPScan shows public agent wallets, not their geographic locations.','small'));
 p.append(el('h3','Recent job flow'));drawCompletedHistory(p,j);
 flowCurrent=el('div');p.append(flowCurrent);drawFlowRows(flowCurrent,flowSnapshot);
 const c=j?.channels;p.append(el('h3','Wallet · Last 24 completed hours within reporting period'));
 if(!c){p.append(el('p',U,'warn'));return;}
 const bs=c.buckets, paidHours=bs.filter(x=>Number.isFinite(x.paid));
 const high=paidHours.length?paidHours.reduce((a,b)=>b.paid>a.paid?b:a):null;
 const low=paidHours.length?paidHours.reduce((a,b)=>b.paid<a.paid?b:a):null;
 const same=high&&high.paid===low.paid;
 spark(p,bs.map(b=>({paid:b.paid,line:b.opened,label:hh.format(b.from),mark:same?'':b===high?'high':b===low?'low':''})),true);
 add(p,el('p','Bars: FLOP paid (left axis) · Line: channels opened (right axis)','small'),
  el('p','Only finalized activity seen by FLOPScan is plotted. A gap means no positive indexed value for that series; it does not prove zero.','small'),
  el('p',high?'Best observed: '+when(high.from)+' · '+num(high.paid)+' FLOP'+(paidHours.length>1?' | Lowest observed: '+when(low.from)+' · '+num(low.paid)+' FLOP'+(same?' (tied)':''):'')+' | Average across '+paidHours.length+' plotted payout hours: '+num(paidHours.reduce((a,b)=>a+b.paid,0)/paidHours.length)+' FLOP/h':'No positive finalized payouts found in the index for these hours.','small'),
  el('p','Explorer fetched '+when(c.fetchedAt)+' · Chain cutoff '+when(j.at)+' (indexer may lag)','small'));
}
function showSpeed(j){
 const p=speed.body;p.replaceChildren();
 if(!j?.channels){p.textContent=U;return;}
 const ws=j.channels.windows;
 spark(p,ws.map(x=>({label:x.h+'h',line:div(x.avg,60000)})));
 table(p,['Window','Average settlement time','Timed settlements'],ws.map(x=>[x.h+'h',dur(x.avg),Number.isFinite(x.count)?x.timed+' / '+x.count:U]));
}
function showEfficiency(j){
 const p=efficientTable;p.replaceChildren();
 const c=j?.channels,b=j?.wallet;
 table(p,['Window','FLOP / settled job','Net vouchers / paid FLOP','Paid FLOP / USD'],[1,6,24].map(h=>{
  const x=c?.windows.find(w=>w.h===h), v=b?.windows.find(w=>w.key===h+'h');
  const hours=j?.jobSince?Math.min(h,Math.max(0,(j.at-j.jobSince)/H)):h;
  return [h+'h',num(div(x?.paid,x?.count)),j?.jobSince?'Wallet-wide vouchers':num(div(v?.vouchers,x?.paid)),cost.value.trim()&&Number(cost.value)>0?num(div(x?.paid,hours*Number(cost.value))):'Set GPU cost'];
 }));
}
cost.oninput=()=>{try{localStorage.setItem('flop-pro6000-usd-per-hour',cost.value);}catch{}showEfficiency(latest);};
const statusDate=v=>typeof v==='string'&&/(Z|[+-]\d\d:\d\d)$/i.test(v)?Date.parse(v):NaN;
const SLOT_DAY_MS=24*H;
const SLOT_SNAPSHOT_LIMIT_MS=25*60*1000;
function readSlots(s,now){
 const d=s?.slots, at=statusDate(s?.updated_at);
 if(!d||!Number.isFinite(at)||at>now||now-at>SLOT_SNAPSHOT_LIMIT_MS||!Number.isSafeInteger(d.total)||d.total<=0||!Number.isSafeInteger(d.active)||d.active<0||d.active>d.total)return null;
 // 07:00 Bangkok (UTC+7) is exactly 00:00 UTC.
 const start=Math.floor(now/SLOT_DAY_MS)*SLOT_DAY_MS;
 const elapsed=(at-start)/1000;
 const seconds=d.observed_seconds, slotSeconds=d.active_slot_seconds;
 const valid=statusDate(d.window_start)===start&&Number.isFinite(seconds)&&seconds>0&&
  seconds<=elapsed&&Number.isFinite(slotSeconds)&&slotSeconds>=0&&slotSeconds<=seconds*d.total;
 return {at,active:d.active,total:d.total,avg:valid?slotSeconds/seconds:null,coverage:valid?100*seconds/elapsed:null};
}
function renderSlots(snapshot){
 const p=slots.body;p.replaceChildren();
 const value=readSlots(snapshot,Date.now());
 const deck=el('div',null,'fx-deck');p.append(deck);
 const cards=[
  ['Slots in use',value?value.active+' / '+value.total:'Unavailable'],
  ['Average since 07:00 Bangkok',value?.avg!=null?num(value.avg)+' / '+value.total:'Unavailable'],
 ];
 for(const [label,metric] of cards){
  const card=el('div',null,'card');
  add(card,el('div',label,'label'),el('div',metric,'reward'));deck.append(card);
 }
 p.append(el('p',value?'Worker snapshot: '+when(value.at)+(value.coverage!=null?' · '+num(value.coverage)+'% of time since reset observed.':' · Daily average unavailable.'):'No recent worker slot snapshot.','small'));
}
renderSlots(null);
function renderStatus(s,block){
 const p=health.body;p.replaceChildren();const lights=el('div',null,'fx-health');p.append(lights);
 const badge=(label,value,tone='')=>lights.append(el('span',label+': '+value,tone?'fx-'+tone:''));
 const age=(Date.now()-statusDate(s.updated_at))/60000;
 const cal=Number.isSafeInteger(s.calibration_expires_block)&&Number.isSafeInteger(block)?(s.calibration_expires_block-block)*6/86400:null;
 const metric=(k,max=Infinity)=>typeof s[k]==='number'&&Number.isFinite(s[k])&&s[k]>=0&&s[k]<=max?s[k]:null;
 const delay=metric('minutes_since_last_payout'),disk=metric('disk_percent',100);
 badge('Ready',typeof s.ready==='boolean'?(s.ready?'Yes':'No'):U,typeof s.ready==='boolean'?(s.ready?'green':'red'):'');
 badge('Not fenced',typeof s.fenced==='boolean'?(s.fenced?'No':'Yes'):U,typeof s.fenced==='boolean'?(s.fenced?'red':'green'):'');
 badge('Calibration',cal===null?U:cal<=0?'Expired':num(cal)+' days',cal===null?'':cal<1?'red':cal<3?'amber':'green');
 badge('Last payout',delay===null?U:num(delay)+' min ago',delay===null?'':delay>60?'red':delay>30?'amber':'green');
 badge('Disk',disk===null?U:num(disk)+'%',disk===null?'':disk>85?'amber':'green');
 badge('Pending close',num(metric('pending_close')));badge('DA failures (24h)',num(metric('da_failures_24h')));
 p.append(el('p',Number.isFinite(age)&&age>=0?'Data is '+Math.floor(age)+' minutes old · '+when(statusDate(s.updated_at)):'Snapshot age: '+U,age>45?'fx-red small':'small'));
}
function apply(j){latest=j;showFlow(j);showSpeed(j);showEfficiency(j);}
async function read(path){return fetch(path,{cache:'no-store',signal:AbortSignal.timeout(55000)});}
let busy=false, statusSeen=false;
async function refresh(){
 if(document.hidden||busy)return;
 busy=true;
 refreshFees();
 await Promise.allSettled([
  (async()=>{try{const r=await read('/api/insights');if(!r.ok)throw Error();apply(await r.json());}catch{apply(null);}})(),
  (async()=>{try{
   const r=await read('/status.json');
   if(r.status===404){statusSeen=false;health.s.hidden=true;return null;}
   if(!r.ok)throw Error();
   statusSeen=true;health.s.hidden=false;
   const s=await r.json();if(!s||typeof s!=='object'||Array.isArray(s))throw Error();
   return s;
  }catch{if(statusSeen)health.body.textContent=U;return null;}})()
 ]).then(([,status])=>{renderSlots(status.value??null);if(status.value)renderStatus(status.value,latest?.block);});
 busy=false;
}
peerButton.onclick=async()=>{
 if(document.hidden)return;
 peerButton.disabled=true;peerBody.textContent='Loading public comparison…';
 try{const r=await read('/api/peer-miners');if(!r.ok)throw Error();const j=await r.json();peerBody.replaceChildren();
  if(!j.rows.length)peerBody.textContent='Unavailable until public miner addresses are configured.';
  else {table(peerBody,['Miner','Paid 1h','Ratio 1h','Paid 6h','Ratio 6h'],j.rows.map(x=>[x.address,num(x.paid[0]),x.ratio[0]===null?U:num(x.ratio[0])+'×',num(x.paid[1]),x.ratio[1]===null?U:num(x.ratio[1])+'×']));peerBody.append(el('p','Cutoff: '+when(j.at),'small'));}
 }catch{peerBody.textContent=U;}finally{peerButton.disabled=false;}
};
let flowBusy=false;
async function refreshFlow(){
 if(document.hidden||flowBusy)return;flowBusy=true;
 try{const r=await read('/api/job-flow');if(!r.ok)throw Error();const next=await r.json();if(!Array.isArray(next.rows))throw Error();if(next.fetchedAt!==flowSnapshot?.fetchedAt)observedChanges=observeFlow(next.rows);flowSnapshot=next;}catch{flowSnapshot=null;observedChanges=[];}
 finally{drawFlowRows(flowCurrent,flowSnapshot);pulseFlow();flowBusy=false;}
}
if(globalThis.FLOP_PREVIEW){flowSnapshot=globalThis.FLOP_PREVIEW_FLOW;apply(globalThis.FLOP_PREVIEW);if(globalThis.FLOP_PREVIEW_STATUS){health.s.hidden=false;renderSlots(globalThis.FLOP_PREVIEW_STATUS);renderStatus(globalThis.FLOP_PREVIEW_STATUS,latest.block);}}
else {showFlow(null);refresh();refreshFlow();renderNetwork(null);refreshNetwork();renderGeo();renderGeoJobs();refreshGeo();setInterval(refreshGeo,300000);setInterval(refreshNetwork,NETWORK_STEP);addEventListener('flop-refresh',()=>{refresh();refreshFlow();refreshNetwork();refreshGeo();});setInterval(refresh,180000);setInterval(refreshFlow,FLOW_MS);document.addEventListener('visibilitychange',()=>{if(!document.hidden){refresh();refreshFlow();refreshNetwork();refreshGeo();}});}
const agentStats=section('Agent wallet stats · Up to last 24h since reporting start','Source: FLOPScan’s finalized channels opened for this miner wallet, across hosts. One channel counts once. A wallet may be shared or automated; this does not identify a person or the cause of a refund.');
agentStats.s.id='agent-wallet-stats';
const agentDetails=el('details',null,'fx-hosts'), agentBody=el('div');
add(agentDetails,el('summary','View agent wallets'),agentBody);agentStats.body.append(agentDetails);
const agentLabel=el('p','Loading finalized channels…','small');
agentLabel.setAttribute('role','status');
const agentControls=el('div',null,'fx-geo-controls'),agentSearch=el('input'),agentSort=el('select'),agentRepeat=el('button','Repeat only');
agentSearch.type='search';agentSearch.placeholder='Find a wallet';agentSearch.setAttribute('aria-label','Search agent wallets');
agentSort.setAttribute('aria-label','Sort agent wallets');
for(const [k,t] of [['opened','Most jobs'],['paid','Most FLOP paid'],['discarded','Most discarded'],['lastSeen','Most recent']]){
 const o=el('option',t);o.value=k;agentSort.append(o);
}
agentRepeat.type='button';agentRepeat.setAttribute('aria-pressed','false');
const agentRows=el('div',null,'fx-hosts-grid'),agentNav=el('div',null,'fx-geo-nav');
const agentPrev=el('button','Previous'),agentNext=el('button','Next'),agentPageLabel=el('span',null,'small');
add(agentNav,agentPrev,agentPageLabel,agentNext);add(agentControls,agentSearch,agentSort,agentRepeat);add(agentBody,agentLabel,agentControls,agentRows,agentNav);
let agentSnapshot=null,agentPage=0,agentBusy=false,agentChecked=false,agentRepeatOnly=false;
const agentPageSize=8;
function drawAgents(){
 const j=agentSnapshot;agentRows.replaceChildren();
 agentControls.hidden=!j;agentNav.hidden=!j;
 if(!j){agentLabel.textContent=agentChecked?'Agent stats unavailable. Use Refresh now to retry.':'Loading finalized channels…';return;}
 agentLabel.textContent=num(j.totalJobs)+' opened · '+num(j.wallets.length)+' wallets · '+num(j.repeatWallets)+' repeat'+(j.unattributed?' · '+num(j.unattributed)+' missing wallet':'')+' · Checked '+when(j.at);
 const q=agentSearch.value.trim().toLowerCase(),k=agentSort.value;
 const results=j.wallets.filter(x=>(!agentRepeatOnly||x.opened>1)&&x.agent.toLowerCase().includes(q))
  .sort((a,b)=>(b[k]??-1)-(a[k]??-1)||b.lastSeen-a.lastSeen||a.agent.localeCompare(b.agent));
 const max=Math.max(0,Math.ceil(results.length/agentPageSize)-1);agentPage=Math.min(max,agentPage);
 for(const x of results.slice(agentPage*agentPageSize,(agentPage+1)*agentPageSize)){
  const card=el('article',null,'card'), account=el('a',x.agent.slice(0,8)+'…'+x.agent.slice(-6));
  account.href='https://testnet.flopscan.io/account/'+encodeURIComponent(x.agent);account.target='_blank';account.rel='noreferrer';account.title=x.agent;
  add(card,account,el('p',num(x.paid)+(x.paid===null?'':' FLOP paid'),'tone'),
   el('p',num(x.opened)+' opened · '+(x.paid===null?'unavailable':num(x.paidJobs))+' paid · '+num(x.settled)+' settled','small'),
   el('p',num(x.discarded)+' discarded (refunded) · '+num(x.open)+' open'+(x.other?' · '+num(x.other)+' other':''),'small'),
   el('p','Last opened '+when(x.lastSeen)+(x.brokerJobs?' · '+num(x.brokerJobs)+' known free-broker jobs':''),'small'));
  if(/^0x[0-9a-f]{64}$/i.test(x.latestChannel??'')){const a=el('a','Latest job','small');a.href='https://testnet.flopscan.io/channels/'+x.latestChannel;a.target='_blank';a.rel='noreferrer';card.append(a);}
  agentRows.append(card);
 }
 if(!results.length)agentRows.append(el('p',q?'No matching wallets.':agentRepeatOnly?'No wallet opened more than one channel in this window.':'No finalized channels opened in this window.','small'));
 agentNav.hidden=results.length<=agentPageSize;
 agentPageLabel.textContent=results.length?num(agentPage*agentPageSize+1)+'–'+num(Math.min(results.length,(agentPage+1)*agentPageSize))+' of '+num(results.length):'';
 agentPrev.disabled=agentPage===0;agentNext.disabled=agentPage>=max;
}
agentSearch.oninput=agentSort.onchange=()=>{agentPage=0;drawAgents();};
agentRepeat.onclick=()=>{agentRepeatOnly=!agentRepeatOnly;agentRepeat.setAttribute('aria-pressed',String(agentRepeatOnly));agentPage=0;drawAgents();};
agentPrev.onclick=()=>{agentPage=Math.max(0,agentPage-1);drawAgents();};
agentNext.onclick=()=>{agentPage++;drawAgents();};
async function refreshAgentStats(){
 if(document.hidden||!agentDetails.open||agentBusy)return;
 agentBusy=true;
 try{const r=await read('/api/agent-stats');if(!r.ok)throw Error();const j=await r.json();if(!Array.isArray(j.wallets))throw Error();agentSnapshot=j;}
 catch{agentSnapshot=null;}
 finally{agentChecked=true;agentBusy=false;drawAgents();}
}
agentDetails.addEventListener('toggle',refreshAgentStats);
addEventListener('flop-refresh',refreshAgentStats);
document.addEventListener('visibilitychange',refreshAgentStats);
if(!globalThis.FLOP_PREVIEW)setInterval(refreshAgentStats,180000);
requestAnimationFrame(()=>document.getElementById('jobs-title')?.closest('section')?.after(agentStats.s));

// First testnet miner bonus: finalized-block countdown, separate from wallet credits.
{
 const target=1814400;
 const card=el('aside',null,'card panel');
 card.id='bonus-countdown';
 card.setAttribute('aria-label','First miner block bonus');
 const headline=el('div','Checking finalized block…','money');
 headline.setAttribute('role','status');
 const detail=el('p','Target: block #1,814,400.','small');
 const link=el('a','View target block on FLOPScan','small');
 link.href='https://testnet.flopscan.io/block/'+target;
 link.target='_blank';link.rel='noreferrer';
 const clock=el('div','Estimating time…','reward');
 clock.setAttribute('role','timer');clock.setAttribute('aria-live','off');
 add(card,el('strong','First miner block bonus'),clock,headline,detail,link);
 const walletStatus=document.getElementById('wallet-status');
 const walletSection=walletStatus?.closest('section');
 if(walletSection)walletSection.prepend(card);else root?.prepend(card);
 let pending=false,highest=0,previousAt=0,timer=null,ticker=null, pace=1500, estimatedAt=0;
 function tickBonus(){
  if(highest>=target){clock.textContent='';return;}
  if(!estimatedAt)return;
  if(Date.now()-previousAt>90000){clock.textContent='Timer paused · awaiting fresh block data';return;}
  const left=Math.ceil((estimatedAt-Date.now())/1000);
  if(left<=0){clock.textContent='Awaiting block confirmation';return;}
  const h=Math.floor(left/3600),m=Math.floor(left/60)%60,s=left%60;
  clock.textContent='Est. '+[h,m,s].map(v=>String(v).padStart(2,'0')).join(':');
 }
 const etaClock=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Bangkok',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 async function refreshBonus(){
  if(pending||document.hidden||highest>=target)return;
  pending=true;
  try{
   const response=await fetch('/api/balances',{cache:'no-store',signal:AbortSignal.timeout(12000)});
   if(!response.ok)throw Error();
   const j=await response.json(), head=j?.block;
   const seen=Number(j?.at);
   if(!Number.isSafeInteger(head)||head<1||head<highest||
      !Number.isFinite(seen)||Math.abs(Date.now()-seen)>120000)throw Error();
   const measured=highest&&head>highest?(seen-previousAt)/(head-highest):null;
   if(Number.isFinite(measured)&&measured>=400&&measured<=8000)pace=pace*.65+measured*.35;
   if(head>highest){highest=head;previousAt=seen;}
   const left=Math.max(0,target-head);
   if(!left){
    headline.textContent='Bonus block reached';
    detail.textContent='Block #1,814,400 is finalized. This does not confirm a payout to this wallet.';
    estimatedAt=0;tickBonus();clearInterval(ticker);clearInterval(timer);return;
   }
   headline.textContent=n.format(left)+' blocks to go';
   const estimate=seen+left*pace;
   estimatedAt=estimate;tickBonus();
   const eta=Number.isFinite(pace)&&pace>=200&&pace<=60000&&estimate>Date.now()&&estimate-Date.now()<604800000
     ?' · Estimated '+etaClock.format(estimate)+' Bangkok time at the current pace':'';
   detail.textContent='Finalized #'+n.format(head)+' of #1,814,400'+eta+'.';
  }catch{
   headline.textContent=highest?'Last seen: '+n.format(target-highest)+' blocks left':'Countdown unavailable';
   estimatedAt=0;clock.textContent='Timer paused · awaiting fresh block data';
   detail.textContent='Live block data unavailable. Target: #1,814,400.';
  }finally{pending=false;}
 }
 if(card.isConnected&&!globalThis.FLOP_PREVIEW){
  ticker=setInterval(tickBonus,1000);
  timer=setInterval(refreshBonus,30000);
  addEventListener('flop-refresh',refreshBonus);
  document.addEventListener('visibilitychange',refreshBonus);
  refreshBonus();
 }
}
