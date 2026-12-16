import { createHash, timingSafeEqual } from 'node:crypto';
import worker from '../../worker.mjs';

export const config = {
  path: ['/', '/api/balances', '/api/jobs', '/api/rewards', '/api/voucher-windows']
};

const guardHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
  'Vary': 'Authorization'
};
const digest = text => createHash('sha256').update(text).digest();

export function createDashboardHandler(env) {
  return async request => {
    const password = env.FLOP_DASHBOARD_PASSWORD;
    if (typeof password !== 'string' || password.length < 16) {
      return new Response('Set a private FLOP_DASHBOARD_PASSWORD of at least 16 characters in Netlify, then redeploy.', {
        status: 503, headers: guardHeaders
      });
    }
    const match = /^Basic ([A-Za-z0-9+/]+={0,2})$/i.exec(request.headers.get('authorization') || '');
    const provided = match && match[1].length <= 4096 ? Buffer.from(match[1], 'base64') : Buffer.alloc(0);
    if (!timingSafeEqual(digest(provided), digest('miner:' + password))) {
      return new Response('Sign in to open the miner dashboard.', {
        status: 401,
        headers: { ...guardHeaders, 'WWW-Authenticate': 'Basic realm="FLOP Miner Monitor", charset="UTF-8"' }
      });
    }
    const response = await worker.fetch(request, env);
    const headers = new Headers(response.headers);
    for (const [name, value] of Object.entries(guardHeaders)) headers.set(name, value);
    return new Response(response.body, { status: response.status, headers });
  };
}

export default createDashboardHandler(process.env);
