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
