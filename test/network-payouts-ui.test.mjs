import {test} from 'node:test';
import assert from 'node:assert/strict';

class Element {
 constructor(tag){this.tagName=tag;this.children=[];this.style={};this.attributes={};this.textContent='';}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=[...nodes];}
 insertBefore(node,before){const i=this.children.indexOf(before);if(i<0)this.append(node);else this.children.splice(i,0,node);}
 setAttribute(k,v){this.attributes[k]=v;}
 querySelector(tag){return this.children.find(n=>n.tagName===tag);}
 text(){return [this.textContent,...this.children.map(x=>x.text())].join(' ');}
}
test('payout mode buttons browse the same bounded sample and keep a failed check unknown', async t=>{
 const host=new Element('main'), timer=()=>0, now=Date.now();
 let fail=false;
 t.mock.method(globalThis,'setInterval',timer);
 const original=globalThis.document;
 globalThis.document={hidden:false,getElementById:()=>host,createElement:tag=>new Element(tag)};
 t.after(()=>{if(original)globalThis.document=original;else delete globalThis.document;});
 t.mock.method(globalThis,'fetch',async ()=>fail?{ok:false}:({ok:true,json:async()=>({
  scope:'sample-only',checkedAt:now,from:now-2000,through:now,limit:100,examined:100,matches:17,miners:3,
  topMiners:[{wallet:'Miner wallet A',total:'140000000000000000000',count:2}],
  topPayments:[{wallet:'Miner wallet B',paid:'80000000000000000000',at:now,id:'Unique channel'}]
 })}));
 await import('../public/network-payouts.mjs?ui-test');
 await new Promise(setImmediate);
 assert.match(host.text(),/FLOPScan sample only/);
 assert.match(host.text(),/140 test FLOP.*Miner wallet A/);
 const section=host.children[0], ctr=section.children.find(x=>x.className==='fx-geo-controls');
 ctr.children[1].onclick();
 assert.match(host.text(),/80 test FLOP.*Miner wallet B/);
 assert.doesNotMatch(host.text(),/140 test FLOP/);
 fail=true;await ctr.children[2].onclick();
 assert.match(host.text(),/sample unavailable/);
 assert.doesNotMatch(host.text(),/80 test FLOP/);
});
