import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('lazim-splash-logo.png exists and is non-empty', () => {
  const logoPath = path.join(rootDir, 'public', 'assets', 'lazim-splash-logo.png');
  assert.ok(fs.existsSync(logoPath), 'public/assets/lazim-splash-logo.png must exist');
  const stats = fs.statSync(logoPath);
  assert.ok(stats.size > 10_000, 'Logo PNG must be non-trivial');
});

test('WelcomeSplash contains only the logo, zero buttons/slogans, and 2-3s total duration', () => {
  const splashPath = path.join(rootDir, 'src', 'components', 'WelcomeSplash.jsx');
  const src = fs.readFileSync(splashPath, 'utf8');

  assert.ok(src.includes('lazim-splash-logo.png'), 'Must reference lazim-splash-logo.png');
  assert.ok(!/<button\b/i.test(src), 'Splash must not contain any buttons');
  assert.ok(!/<h1\b|<p\b/i.test(src), 'Splash must not contain headings or paragraphs');
  assert.ok(!/Hayal Et|Hoş geldin|Atla|Giriş Yap|Kayıt Ol/i.test(src), 'Splash must not contain slogans or welcome copy');

  const holdMatch = src.match(/SPLASH_HOLD_AND_ANIM_MS\s*=\s*(\d+)/);
  const fadeMatch = src.match(/SPLASH_FADE_MS\s*=\s*(\d+)/);
  assert.ok(holdMatch && fadeMatch, 'Must export timing constants');
  const total = Number(holdMatch[1]) + Number(fadeMatch[1]);
  assert.ok(total >= 2000 && total <= 3000, `Expected 2000-3000ms total splash duration, got ${total}ms`);
});

test('App.jsx preloads AccountPage, transitions to /kayit, and uses lazim_splash_seen guard', () => {
  const appPath = path.join(rootDir, 'src', 'App.jsx');
  const src = fs.readFileSync(appPath, 'utf8');

  assert.ok(src.includes('lazim_splash_seen'), 'Must guard splash with sessionStorage key');
  assert.ok(src.includes("import('./pages/AccountPage')"), 'Must preload AccountPage during splash');
  assert.ok(src.includes("navigate('/kayit'"), 'Must transition directly to /kayit');
});

test('index.html uses light lilac base background and preloads splash logo', () => {
  const htmlPath = path.join(rootDir, 'index.html');
  const html = fs.readFileSync(htmlPath, 'utf8');

  assert.ok(html.includes('lazim-splash-logo.png'), 'Must preload splash logo');
  assert.ok(html.includes('#FAF7FF'), 'Must set light lilac initial background to avoid dark flash');
});
