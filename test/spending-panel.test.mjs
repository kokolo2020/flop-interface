import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const page=readFileSync(new URL('../public/insights.mjs',import.meta.url),'utf8');
const helpers=page.slice(page.indexOf('function spendingWindow('),page.indexOf("const fees=section("));
const context={U:'Unavailable'};
runInNewContext(helpers,context);
const {spendingWindow,spendingAtoms}=context;
const at=1700000000000;
const one='1000000000000000000';
const insights={at,jobSince:at-1000000,channels:{fetchedAt:at+300,windows:[{h:1,paid:0},{h:6,paid:4.25}],completedHistory:{paid:12.75}}};
const fees={at:at+3000,windows:[{key:'1h',from:at-1000000,paid:one},{key:'6h',from:at-1000000,paid:null},{key:'Canada',from:at-1000000,paid:'0'}]};

test('shows paid fees and indexed gross for the selected period without inventing a net',()=>{
 const oneHour=spendingWindow('1h',insights,fees);
 assert.equal(oneHour.indexedGross,0);
 assert.equal(oneHour.paid,one);
 assert.equal(oneHour.net,null);
 assert.equal(oneHour.payoutAt,at);
 assert.equal(oneHour.feeAt,at+3000);
 assert.equal(oneHour.payoutFrom,insights.jobSince);
 const six=spendingWindow('6h',insights,fees);
 assert.equal(six.indexedGross,4.25);
 assert.equal(six.paid,null);
 const since=spendingWindow('Canada',insights,fees);
 assert.equal(since.indexedGross,12.75);
 assert.equal(since.paid,'0');
 assert.equal(since.history,true);
 assert.equal(since.net,null);
});
test('only uses matched authoritative bounds and a consistent exact net from the fees service',()=>{
 const row={key:'6h',from:at-20000,paid:one,gross:'0',net:'-'+one};
 const measure=row=>spendingWindow('6h',null,{at,windows:[row]});
 assert.equal(measure(row).net,'-'+one);
 assert.equal(measure({...row,net:'0'}).net,null);
 assert.equal(measure({...row,gross:'-1'}).net,null);
 assert.equal(measure({...row,from:at}).paid,null);
 assert.equal(measure({...row,from:at}).net,null);
 assert.equal(spendingWindow('Canada',null,null).indexedGross,null);
});
test('formats exact atomic fees, keeps sub-micro fees visible, and separates missing from zero',()=>{
 assert.equal(spendingAtoms(null),'Unavailable');
 assert.equal(spendingAtoms('0'),'0');
 assert.equal(spendingAtoms('1'),'<0.000001');
 assert.equal(spendingAtoms('-1'),'−<0.000001');
 assert.equal(spendingAtoms('1500000499999999999'),'1.5');
 assert.equal(spendingAtoms('1500000500000000000'),'1.500001');
});
