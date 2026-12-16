# FLOP Miner Monitor

Read-only FLOP Testnet dashboard: open and settled jobs, free test FLOP and miner inference vouchers, and 6-, 12-, and 20-hour payment, voucher-change and average settlement views. All data comes from public Testnet RPC and FLOPScan; there are no signing keys or miner credentials in this repository.

## Run on your computer

Install Node.js 22 or later and Python 3. Pass only the miner's **public** Testnet address:

```sh
export FLOP_MINER_ADDRESS='YOUR_PUBLIC_SS58_ADDRESS'
export FLOP_STORAGE_SUFFIX="$(python3 storage-key.py "$FLOP_MINER_ADDRESS")"
node server.mjs
```

Open http://127.0.0.1:4173. To host remotely, deploy `worker.mjs` as a Cloudflare Worker with those two environment variables, or run `server.mjs` behind an authenticated HTTPS reverse proxy. Configure access protection before exposing the dashboard. GitHub Pages alone does not run the backend, and pushing this repository does not deploy or update any existing hosted copy.

## Data notes

- Incoming means an on-chain open channel, not a request that never reached the chain. Open age does not prove a job is stuck.
- Average settlement time starts at on-chain open and ends at finalized settlement. Unsettled jobs are excluded.
- Voucher windows show net on-chain balance change, not confirmed mainnet entitlement. Gross settlement payments are not profit.
- The page refreshes while visible. It does not submit transactions or change miner settings.
