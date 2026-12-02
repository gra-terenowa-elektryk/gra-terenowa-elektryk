import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
async function files(dir) {
  const results = await Promise.all(
    (await readdir(dir, { withFileTypes: true })).map((entry) =>
      entry.isDirectory()
        ? files(join(dir, entry.name))
        : [join(dir, entry.name)],
    ),
  );
  return results.flat();
}
const assets = (await files(root)).filter(
  (path) => !path.endsWith('service-worker.js') && !path.endsWith('.map'),
);
const hash = createHash('sha256');
for (const file of assets.sort()) hash.update(await readFile(file));
const cache = `gra-terenowa-shell-${hash.digest('hex').slice(0, 16)}`;
const paths = assets.map(
  (file) =>
    './' + relative(root, file).split(sep).map(encodeURIComponent).join('/'),
);
await writeFile(
  join(root, 'service-worker.js'),
  `/* Generated: npm run build:web. API, tokens and uploaded photos are never cached. */
const CACHE = ${JSON.stringify(cache)};
const ASSETS = ${JSON.stringify(paths)};
const assetUrls = new Set(ASSETS.map((path) => new URL(path, self.registration.scope).href));
self.addEventListener('install', (event) => event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())));
self.addEventListener('activate', (event) => event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith('gra-terenowa-shell-') && key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.includes('/api/') || request.headers.has('Authorization')) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.open(CACHE).then((cache) => cache.match('./index.html'))));
    return;
  }
  if (assetUrls.has(url.href)) event.respondWith(caches.open(CACHE).then(async (cache) => (await cache.match(request)) || fetch(request)));
});
`,
);
console.log(`Offline web: ${paths.length} files, cache ${cache}`);
