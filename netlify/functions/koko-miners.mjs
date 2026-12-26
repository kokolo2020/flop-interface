/**
 * Koko's opt-in Testnet broker discovery route.
 * Feed schema: https://github.com/flop-labs/network/blob/main/networks/testnet-broker.md
 * Verification: https://docs.flop.network/docs/send-to-specific-miner
 *
 * This route trusts ONLY the operator-controlled, same-site proof snapshot.
 * It does not verify signatures itself, sign requests, open channels, spend funds,
 * contact other directories, expose keys/tokens, or report capacity. Producers may
 * write koko-proof-status.json only after independently verifying the official SDK
 * challenge, wallet/genesis/model/key binding, signed endpoint ad, current signed
 * offer and calibration. Never manually mark a miner verified or ready.
 * The proof snapshot contains ONLY network, checkedAt (UTC ISO), miner, model,
 * endpoint, verifier ("official-sdk"), proofVerified, endpointAdVerified,
 * offerVerified, calibrationValid, ready, fenced. No raw proofs or private data.
 *
 * If this snapshot is absent/unverified/stale, the broker array is empty.
 * The current signed proof is unavailable, so no status file ships with this route.
 * No Hayes dependency or paid service; the existing site's function quota applies.
 */
const SITE = 'https://flop-interface.netlify.app';
const SOURCE = SITE + '/koko-proof-status.json';
export const CANDIDATE = Object.freeze({
  model: 'qwen/qwen3-14b',
  miner: '5GCFVPcdhZEnwikDG43idau8tE8zDZUz7RD61Re6AqWUPczb',
  endpoint: 'https://monoxide-perky-dividend.ngrok-free.dev',
});
const MAX_AGE_MS = 5 * 60 * 1000;
const MAX_BYTES = 4096;
const PROOF_FLAGS = ['proofVerified','endpointAdVerified','offerVerified','calibrationValid','ready'];

export function evaluate(snapshot, now) {
  if (!snapshot || Array.isArray(snapshot) || typeof snapshot !== 'object') return 'unverified';
  if (snapshot.network !== 'testnet' || snapshot.verifier !== 'official-sdk' ||
      Object.keys(CANDIDATE).some(k => snapshot[k] !== CANDIDATE[k]) ||
      PROOF_FLAGS.some(k => snapshot[k] !== true) || snapshot.fenced !== false) return 'unverified';
  if (typeof snapshot.checkedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(snapshot.checkedAt)) return 'invalid-time';
  const checked = Date.parse(snapshot.checkedAt);
  if (!Number.isFinite(checked) || checked > now || now - checked > MAX_AGE_MS) return 'stale';
  return 'verified';
}
async function boundedJson(res) {
  if (!res.ok || !/^application\/json\b/i.test(res.headers.get('content-type') || '') ||
      Number(res.headers.get('content-length')) > MAX_BYTES || !res.body) throw new Error('unavailable');
  const reader = res.body.getReader();
  const chunks = [];
  let count = 0;
  try {
    for (;;) {
      const {value,done} = await reader.read();
      if (done) break;
      count += value.byteLength;
      if (count > MAX_BYTES) throw new Error('oversize');
      chunks.push(value);
    }
  } finally { await reader.cancel().catch(()=>{}); }
  const bytes = new Uint8Array(count);
  let at = 0;
  for (const c of chunks) { bytes.set(c, at); at += c.byteLength; }
  return JSON.parse(new TextDecoder().decode(bytes));
}
export function makeHandler({fetchImpl = globalThis.fetch, clock = Date.now} = {}) {
  return async function handler(request) {
    const now = clock();
    const headers = {'Content-Type':'application/json; charset=utf-8',
      'Cache-Control':'no-store, max-age=0', 'Netlify-CDN-Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff',
      'X-Koko-Checked-At': new Date(now).toISOString()};
    if (!['GET','HEAD'].includes(request.method)) {
      return new Response('[]', {status:405,headers:{...headers,Allow:'GET, HEAD','X-Koko-Discovery-Status':'method-not-allowed'}});
    }
    let status = 'source-unavailable';
    let snapshot;
    try {
      snapshot = await boundedJson(await fetchImpl(SOURCE,{
        method:'GET', redirect:'error', cache:'no-store',
        headers:{Accept:'application/json','Cache-Control':'no-cache'},
        signal:AbortSignal.timeout(3000)
      }));
      status = evaluate(snapshot, now);
    } catch { /* Fail closed: no stale cache, no unverified fallback. */ }
    headers['X-Koko-Discovery-Status'] = status;
    if (status === 'verified') headers['X-Koko-Proof-Verified-At'] = snapshot.checkedAt;
    return new Response(request.method === 'HEAD' ? null : JSON.stringify(status === 'verified' ? [CANDIDATE] : []),
      {status:200,headers});
  };
}
export default makeHandler();
export const config = {path:'/api/koko-miners'};
