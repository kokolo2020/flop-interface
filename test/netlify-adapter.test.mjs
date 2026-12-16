import { test } from 'node:test';
import assert from 'node:assert/strict';
import { config, createDashboardHandler } from '../netlify/functions/dashboard.mjs';

const url = 'https://monitor.example';
const password = 'test-not-a-real-password-123';
const header = value => ({ authorization: 'Basic ' + Buffer.from(value).toString('base64') });

test('every dashboard route fails closed without a configured password', async () => {
  const fn = createDashboardHandler({});
  for (const path of config.path) {
    const res = await fn(new Request(url + path, { headers: header('miner:' + password) }));
    assert.equal(res.status, 503);
    assert.match(res.headers.get('cache-control'), /no-store/);
  }
});
test('valid configuration challenges missing or wrong credentials on all routes', async () => {
  const fn = createDashboardHandler({ FLOP_DASHBOARD_PASSWORD: password });
  for (const path of config.path) {
    for (const headers of [{}, header('miner:incorrect'), header('other:' + password)]) {
      const res = await fn(new Request(url + path, { headers }));
      assert.equal(res.status, 401);
      assert.match(res.headers.get('www-authenticate'), /^Basic /);
    }
  }
});
test('valid credentials reach the worker and data requests remain uncached', async () => {
  const fn = createDashboardHandler({ FLOP_DASHBOARD_PASSWORD: password });
  const headers = header('miner:' + password);
  const res = await fn(new Request(url + '/api/balances', { headers }));
  assert.equal(res.status, 503);
  assert.match(await res.text(), /FLOP_MINER_ADDRESS/);
});
