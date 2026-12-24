import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { render, renderRobotsTxt, renderSitemapXml } from '../dist/server/entry-server.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const clientDir = join(rootDir, 'dist', 'client');
const serverDir = join(rootDir, 'dist', 'server');

const port = Number(process.env.PORT || process.env.WEB_PORT || 3000);
const host = process.env.HOST || '0.0.0.0';
const apiOrigin = (
  process.env.API_PROXY_TARGET ||
  process.env.VITE_API_PROXY_TARGET ||
  'http://localhost:4000'
).replace(/\/+$/, '');
const apiBaseUrl = `${apiOrigin}/api/v1`;
const siteUrl = (process.env.SITE_URL || process.env.VITE_SITE_URL || `http://localhost:${port}`).replace(
  /\/+$/,
  '',
);

const templatePath = existsSync(join(serverDir, 'template.html'))
  ? join(serverDir, 'template.html')
  : join(clientDir, 'index.html');

if (!existsSync(templatePath)) {
  console.error('Web build not found. Run "pnpm --filter @landsadda/web build" first.');
  process.exit(1);
}

const template = readFileSync(templatePath, 'utf8');

const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

const HEAD_PLACEHOLDER = /<!--app-head-start-->[\s\S]*?<!--app-head-end-->/;

function send(res, status, headers, body, headOnly = false) {
  const payload = body ?? '';
  res.writeHead(status, {
    ...headers,
    'Content-Length': Buffer.byteLength(payload),
  });
  res.end(headOnly ? undefined : payload);
}

function sendJson(res, status, payload) {
  send(res, status, { 'Content-Type': 'application/json; charset=utf-8' }, JSON.stringify(payload));
}

function serveStaticAsset(pathname, res, headOnly) {
  let decoded;

  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    send(res, 400, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Bad request');
    return true;
  }

  const filePath = resolve(clientDir, `.${decoded}`);

  if (!filePath.startsWith(`${resolve(clientDir)}${sep}`)) {
    send(res, 403, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Forbidden');
    return true;
  }

  if (!existsSync(filePath) || !statSync(filePath).isFile()) {
    send(res, 404, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Not found');
    return true;
  }

  const extension = extname(filePath).toLowerCase();
  const isHashedAsset = decoded.startsWith('/assets/');
  const headers = {
    'Content-Type': mimeTypes[extension] ?? 'application/octet-stream',
    'Cache-Control': isHashedAsset ? 'public, max-age=31536000, immutable' : 'public, max-age=3600',
  };

  const stat = statSync(filePath);
  res.writeHead(200, { ...headers, 'Content-Length': stat.size });
  if (headOnly) {
    res.end();
    return true;
  }

  createReadStream(filePath).pipe(res);
  return true;
}

function proxyApi(req, res) {
  const target = new URL(apiOrigin);
  const requester = target.protocol === 'https:' ? httpsRequest : httpRequest;

  const proxyReq = requester(
    {
      protocol: target.protocol,
      hostname: target.hostname,
      port: target.port || undefined,
      method: req.method,
      path: req.url,
      headers: { ...req.headers, host: target.host },
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode ?? 502, proxyRes.headers);
      proxyRes.pipe(res);
    },
  );

  proxyReq.on('error', () => {
    if (!res.headersSent) {
      sendJson(res, 502, {
        success: false,
        error: { code: 'API_UNREACHABLE', message: 'The LANDSADDA API is not reachable.' },
        meta: { requestId: 'web-proxy', timestamp: new Date().toISOString() },
      });
    } else {
      res.end();
    }
  });

  req.pipe(proxyReq);
}

function renderTemplate(result) {
  const stateScript = `<script>window.__QUERY_STATE__=${JSON.stringify(result.dehydratedState)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')}</script>`;

  return template
    .replace(HEAD_PLACEHOLDER, result.head)
    .replace('<!--app-html-->', result.html)
    .replace('<!--app-state-->', stateScript);
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const { pathname, search } = url;
    const headOnly = req.method === 'HEAD';

    if (pathname === '/api' || pathname.startsWith('/api/')) {
      proxyApi(req, res);
      return;
    }

    if (req.method !== 'GET' && !headOnly) {
      send(res, 405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' }, 'Method not allowed');
      return;
    }

    if (pathname === '/robots.txt') {
      send(res, 200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' }, renderRobotsTxt(siteUrl), headOnly);
      return;
    }

    if (pathname === '/sitemap.xml') {
      const xml = await renderSitemapXml(siteUrl, apiBaseUrl);
      send(res, 200, { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=1800' }, xml, headOnly);
      return;
    }

    const extension = extname(pathname);

    if (pathname.startsWith('/assets/') || (extension && extension !== '.html')) {
      serveStaticAsset(pathname, res, headOnly);
      return;
    }

    const result = await render(`${pathname}${search}`, { apiBaseUrl, siteUrl });
    const html = renderTemplate(result);
    send(
      res,
      result.status,
      { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' },
      html,
      headOnly,
    );
  } catch (error) {
    console.error('SSR request failed', error);
    send(
      res,
      500,
      { 'Content-Type': 'text/html; charset=utf-8' },
      '<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><title>LANDSADDA</title></head><body><h1>Something went wrong</h1><p>Please try again in a moment.</p></body></html>',
    );
  }
});

server.listen(port, host, () => {
  console.log(`LANDSADDA web SSR server listening on http://${host}:${port}`);
  console.log(`API proxy target: ${apiOrigin}`);
  console.log(`Site URL: ${siteUrl}`);
});
