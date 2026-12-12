/**
 * Netlify Function that server-side renders pals-web.
 *
 * The SSR build (`npm run build:ssr`, legacy :server builder) produces dist/pals-web/server/main.js — a CommonJS bundle
 * that exports `app()` (the Express server from server.ts). It does not export a Lambda-style `handler`, so this function
 * starts that Express app once per cold start on a private local port and forwards each request to it. No extra
 * packages needed. Static files (JS, CSS, images) never reach the function: Netlify serves files from `publish` before
 * applying the /* redirect.
 */
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
let origin;   // http://127.0.0.1:<port> once started

function start() {
  if (origin) return Promise.resolve(origin);
  const bundle = require(path.join(process.cwd(), 'dist/pals-web/server/main.js'));
  const server = bundle.app();
  return new Promise((resolve, reject) => {
    const listener = server.listen(0, '127.0.0.1', () => {
      origin = `http://127.0.0.1:${listener.address().port}`;
      resolve(origin);
    });
    listener.on('error', reject);
  });
}

export default async (request) => {
  const base = await start();
  const url = new URL(request.url);
  const headers = new Headers(request.headers);
  // keep the public host so Angular renders absolute URLs (canonical links, og: tags) for the real site
  headers.set('x-forwarded-host', url.host);
  headers.set('x-forwarded-proto', url.protocol.replace(':', ''));
  const upstream = await fetch(base + url.pathname + url.search, {
    method: request.method,
    headers,
    body: ['GET', 'HEAD'].includes(request.method) ? undefined : await request.arrayBuffer(),
    redirect: 'manual',
  });
  const out = new Headers(upstream.headers);
  out.delete('content-encoding');   // fetch already decoded the body
  out.delete('content-length');
  return new Response(upstream.body, { status: upstream.status, headers: out });
};
