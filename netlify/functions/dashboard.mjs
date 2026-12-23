import worker from '../../worker.mjs';

export const config = {
  path: ['/', '/api/balances', '/api/jobs', '/api/rewards', '/api/voucher-windows', '/api/insights', '/api/agent-stats', '/api/fees', '/api/job-flow', '/api/network-flow', '/api/miner-regions', '/api/miner-directory', '/api/miner-build', '/api/peer-miners']
};

export function createDashboardHandler(env) {
  return async request => {
    const response = await worker.fetch(request, env);
    const headers = new Headers(response.headers);
    headers.set('Cache-Control', 'no-store');
    headers.set('X-Robots-Tag', 'noindex, nofollow');
    headers.set('X-Content-Type-Options', 'nosniff');
    return new Response(response.body, { status: response.status, headers });
  };
}

export default createDashboardHandler(process.env);
