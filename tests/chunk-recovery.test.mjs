import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CHUNK_RELOAD_KEY,
  DEFAULT_COOLDOWN_MS,
  buildCacheBustedUrl,
  isChunkLoadError,
  attemptChunkReload,
  withChunkRetry,
} from '../src/lib/chunkRecovery.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function createMockStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    dump: () => Object.fromEntries(map.entries()),
  };
}

test('isChunkLoadError recognizes browser stale-chunk errors and ignores runtime errors', () => {
  assert.equal(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: https://lazim-app.github.io/assets/AccountPage-DjYNww7o.js')), true);
  assert.equal(isChunkLoadError(new TypeError('Importing a module script failed.')), true);
  assert.equal(isChunkLoadError(new TypeError('error loading dynamically imported module')), true);
  const chunkErr = new Error('Loading chunk 42 failed.');
  chunkErr.name = 'ChunkLoadError';
  assert.equal(isChunkLoadError(chunkErr), true);
  assert.equal(isChunkLoadError('Loading CSS chunk main failed'), true);

  assert.equal(isChunkLoadError(new ReferenceError("Cannot access 'el' before initialization")), false);
  assert.equal(isChunkLoadError(new Error('Network timeout')), false);
  assert.equal(isChunkLoadError(null), false);
});

test('attemptChunkReload reloads once and blocks rapid loops within cooldown', () => {
  const storage = createMockStorage();
  let reloads = 0;
  const location = { reload: () => { reloads += 1; } };

  assert.equal(attemptChunkReload({ storage, location, now: 1000 }), true);
  assert.equal(reloads, 1);
  assert.equal(storage.getItem(CHUNK_RELOAD_KEY), '1000');

  assert.equal(attemptChunkReload({ storage, location, now: 1000 + DEFAULT_COOLDOWN_MS - 1 }), false);
  assert.equal(reloads, 1);

  assert.equal(attemptChunkReload({ storage, location, now: 1000 + DEFAULT_COOLDOWN_MS + 1 }), true);
  assert.equal(reloads, 2);
});

test('withChunkRetry resolves normal modules, reloads on stale chunks, and rethrows other errors', async () => {
  // Normal module loads cleanly
  const okLoader = withChunkRetry(async () => ({ default: 'Page' }));
  assert.deepEqual(await okLoader(), { default: 'Page' });

  // Stale chunk triggers guarded reload and keeps promise pending
  const storage = createMockStorage();
  let reloads = 0;
  const location = { reload: () => { reloads += 1; } };
  const chunkErr = new TypeError('Failed to fetch dynamically imported module: /assets/Foo-abc.js');
  const staleLoader = withChunkRetry(async () => { throw chunkErr; }, { storage, location, now: 5000 });
  const result = await Promise.race([
    staleLoader().then(() => 'resolved', () => 'rejected'),
    new Promise((r) => setTimeout(() => r('pending'), 25)),
  ]);
  assert.equal(result, 'pending');
  assert.equal(reloads, 1);

  // Within cooldown, stale chunk error is rethrown instead of looping
  await assert.rejects(() => staleLoader(), /Failed to fetch dynamically imported module/);
  assert.equal(reloads, 1);

  // Non-chunk error is rethrown without reload
  const runtimeLoader = withChunkRetry(async () => { throw new Error('Boom'); }, { storage, location, now: 99_999 });
  await assert.rejects(() => runtimeLoader(), /Boom/);
  assert.equal(reloads, 1);
});

test('main.jsx, App.jsx, and ErrorBoundary.jsx wire up permanent chunk recovery', () => {
  assert.match(read('src/main.jsx'), /installChunkRecoveryListeners\s*\(\s*\)/);
  const app = read('src/App.jsx');
  const lazyWrapped = app.match(/lazy\(\s*withChunkRetry\(/g) || [];
  assert.equal(lazyWrapped.length, 13, 'All 13 lazy page routes must be wrapped with withChunkRetry');
  assert.match(app, /import\('\.\/pages\/AccountPage'\)\.catch/);
  const eb = read('src/components/ErrorBoundary.jsx');
  assert.match(eb, /isChunkLoadError/);
  assert.match(eb, /attemptChunkReload/);
  assert.match(eb, /color:\s*'#191922'/);
  assert.match(eb, /color:\s*'#4A435C'/);
  assert.match(eb, /buildCacheBustedUrl/);
});

test('buildCacheBustedUrl and attemptChunkReload bypass HTTP cache cleanly via location.replace', () => {
  assert.equal(
    buildCacheBustedUrl('https://lazim-app.github.io/giris?foo=1#top', 12345),
    'https://lazim-app.github.io/giris?foo=1&_v=12345#top'
  );
  assert.equal(
    buildCacheBustedUrl('https://lazim-app.github.io/giris?_v=999', 555),
    'https://lazim-app.github.io/giris?_v=555'
  );

  const storage = createMockStorage();
  let replacedWith = null;
  let reloads = 0;
  const location = {
    href: 'https://lazim-app.github.io/giris',
    replace: (u) => { replacedWith = u; },
    reload: () => { reloads += 1; },
  };
  assert.equal(attemptChunkReload({ storage, location, now: 777 }), true);
  assert.equal(replacedWith, 'https://lazim-app.github.io/giris?_v=777');
  assert.equal(reloads, 0);
});

test('cloudSync disables /api/sync polling on static GitHub Pages and stops on 404/405', () => {
  const cs = read('src/lib/cloudSync.js');
  assert.match(cs, /isStaticGithubPagesHost/);
  assert.match(cs, /\\\.github\\\.io\$/i);
  assert.match(cs, /res\.status === 404 \|\| res\.status === 405/);
  assert.match(cs, /syncApiUnavailable = true/);

  const html = read('index.html');
  assert.match(html, /mobile-web-app-capable/);
  assert.match(html, /cleanUrl\.searchParams\.delete\('_v'\)/);
});
