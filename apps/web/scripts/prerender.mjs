import { existsSync, readFileSync } from 'node:fs';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  listPrerenderPaths,
  render,
  renderRobotsTxt,
  renderSitemapXml,
} from '../dist/server/entry-server.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const clientDir = join(rootDir, 'dist', 'client');
const serverDir = join(rootDir, 'dist', 'server');

const apiOrigin = (
  process.env.API_PROXY_TARGET ||
  process.env.VITE_API_PROXY_TARGET ||
  'http://localhost:4000'
).replace(/\/+$/, '');
const apiBaseUrl = `${apiOrigin}/api/v1`;
const siteUrl = (process.env.SITE_URL || process.env.VITE_SITE_URL || 'http://localhost:3000').replace(
  /\/+$/,
  '',
);

const indexPath = join(clientDir, 'index.html');

if (!existsSync(indexPath)) {
  console.error('Client build not found. Run "pnpm --filter @landsadda/web build" first.');
  process.exit(1);
}

const template = await readFile(indexPath, 'utf8');

if (!template.includes('<!--app-head-start-->') || !template.includes('<!--app-html-->')) {
  console.error('index.html is already prerendered or missing placeholders. Rebuild the client first.');
  process.exit(1);
}

// Keep an untouched template for the Node SSR server.
await mkdir(serverDir, { recursive: true });
await copyFile(indexPath, join(serverDir, 'template.html'));

const HEAD_PLACEHOLDER = /<!--app-head-start-->[\s\S]*?<!--app-head-end-->/;

function outputPathFor(route) {
  const clean = route.split('?')[0].split('#')[0];
  if (clean === '/' || clean === '') return indexPath;

  const relative = clean.replace(/^\/+/, '');
  return join(clientDir, relative, 'index.html');
}

function buildHtml(result) {
  const stateScript = `<script>window.__QUERY_STATE__=${JSON.stringify(result.dehydratedState)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')}</script>`;

  return template
    .replace(HEAD_PLACEHOLDER, result.head)
    .replace('<!--app-html-->', result.html)
    .replace('<!--app-state-->', stateScript);
}

const paths = await listPrerenderPaths(apiBaseUrl);
const routes = [...new Set(['/404', ...paths])];
let written = 0;
let failed = 0;

for (const route of routes) {
  try {
    const result = await render(route, { apiBaseUrl, siteUrl });
    const html = buildHtml(result);

    if (route === '/404') {
      await writeFile(join(clientDir, '404.html'), html, 'utf8');
      written += 1;
      continue;
    }

    const target = outputPathFor(route);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, html, 'utf8');
    written += 1;
    console.log(`prerendered ${route} -> ${target.replace(clientDir, 'dist/client')}`);
  } catch (error) {
    failed += 1;
    console.error(`failed to prerender ${route}`, error);
  }
}

await writeFile(join(clientDir, 'robots.txt'), renderRobotsTxt(siteUrl), 'utf8');
await writeFile(join(clientDir, 'sitemap.xml'), await renderSitemapXml(siteUrl, apiBaseUrl), 'utf8');

console.log(`Prerendered ${written} page(s), ${failed} failure(s).`);
console.log('Wrote robots.txt and sitemap.xml.');
