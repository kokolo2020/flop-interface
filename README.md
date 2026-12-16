# FLOP Miner Monitor

Read-only FLOP Testnet dashboard: open and settled jobs, free test FLOP and miner inference vouchers, and 1-, 6-, 12-, and 24-hour payment, voucher-change and average settlement views. All data comes from public Testnet RPC and FLOPScan; there are no signing keys or miner credentials in this repository.

## Run on your computer

Install Node.js 22 or later and Python 3. Pass only the miner's **public** Testnet address:

```sh
export FLOP_MINER_ADDRESS='YOUR_PUBLIC_SS58_ADDRESS'
export FLOP_STORAGE_SUFFIX="$(python3 storage-key.py "$FLOP_MINER_ADDRESS")"
node server.mjs
```

Open http://127.0.0.1:4173. To host remotely, deploy `worker.mjs` as a Cloudflare Worker with those two environment variables, or run `server.mjs` behind an authenticated HTTPS reverse proxy. Configure access protection before exposing the dashboard. GitHub Pages alone does not run the backend, and pushing this repository does not deploy or update any existing hosted copy.

## Deploy to Netlify

Use **Add new project → Import an existing project → GitHub** and select this repository and the `main` branch. Do not drag and drop files into Netlify Drop. The checked-in `netlify.toml` configures the functions directory and publish folder; no build command is needed.

Before using the dashboard, add these variables under **Project configuration → Environment variables**, available to **Functions** (or all scopes):

| Key | Value |
| --- | --- |
| `FLOP_MINER_ADDRESS` | Your public FLOP Testnet SS58 address. |
| `FLOP_STORAGE_SUFFIX` | The output of `python3 storage-key.py "$FLOP_MINER_ADDRESS"`. Use the public address, never a key. |

Deploy (or trigger a new deploy after saving the variables) and open the project's **HTTPS** URL. This Netlify deployment is **public and read-only**: anyone with the URL can see the dashboard and request the same data feeds. No login is required, and the previous dashboard-password variable is no longer used. This does not change any separately hosted private copy. A function or upstream timeout may temporarily leave history unavailable without affecting the miner.

## Data notes

- Incoming means an on-chain open channel, not a request that never reached the chain. Open age does not prove a job is stuck.
- Average settlement time starts at on-chain open and ends at finalized settlement. Unsettled jobs are excluded.
- Voucher windows show net on-chain balance change, not confirmed mainnet entitlement. Gross settlement payments are not profit.
- The page refreshes while visible. It does not submit transactions or change miner settings.

