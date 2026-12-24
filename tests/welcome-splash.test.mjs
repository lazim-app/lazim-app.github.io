import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('purple Lazım brand logo and mark assets exist and are non-empty', () => {
  for (const rel of [
    'public/assets/lazim-splash-logo.png',
    'public/assets/lazim-logo-light.png',
    'public/assets/lazim-mark.png',
    'public/assets/lazim-logo.png',
    'public/assets/lazim-favicon.png',
    'public/apple-touch-icon.png',
    'public/icon-192.png',
    'public/icon-512.png',
  ]) {
    const filePath = path.join(rootDir, rel);
    assert.ok(fs.existsSync(filePath), `${rel} must exist`);
    assert.ok(fs.statSync(filePath).size > 5_000, `${rel} must be non-trivial`);
  }
});

test('WelcomeSplash contains only the logo with animated purple streaks, brightening morph, zero buttons/slogans, and smooth duration', () => {
  const splashPath = path.join(rootDir, 'src', 'components', 'WelcomeSplash.jsx');
  const src = fs.readFileSync(splashPath, 'utf8');

  assert.ok(src.includes('lazim-splash-logo.png'), 'Must reference lazim-splash-logo.png');
  assert.ok(src.includes('lz-brand-streak-tl'), 'Must include top-left purple light streak');
  assert.ok(src.includes('lz-brand-streak-br'), 'Must include bottom-right purple light streaks');
  assert.ok(src.includes('lz-brand-morph-violet'), 'Must include vibrant violet mid-bridge');
  assert.ok(src.includes('lz-brand-morph-bg'), 'Must include brightening morph background behind logo');
  assert.ok(src.includes('.lz-auth-logo'), 'Must measure .lz-auth-logo for pixel-locked handoff');
  assert.ok(!/<button\b/i.test(src), 'Splash must not contain any buttons');
  assert.ok(!/<h1\b|<p\b/i.test(src), 'Splash must not contain headings or paragraphs');
  assert.ok(!/Hayal Et|Hoş geldin|Atla|Giriş Yap|Kayıt Ol/i.test(src), 'Splash must not contain slogans or welcome copy');

  const holdMatch = src.match(/SPLASH_HOLD_AND_ANIM_MS\s*=\s*(\d+)/);
  const fadeMatch = src.match(/SPLASH_FADE_MS\s*=\s*(\d+)/);
  assert.ok(holdMatch && fadeMatch, 'Must export timing constants');
  const total = Number(holdMatch[1]) + Number(fadeMatch[1]);
  assert.ok(total >= 2500 && total <= 4500, `Expected 2500-4500ms total splash duration, got ${total}ms`);
});

test('App.jsx preloads AccountPage, transitions to /giris, and uses lazim_splash_seen guard', () => {
  const appPath = path.join(rootDir, 'src', 'App.jsx');
  const src = fs.readFileSync(appPath, 'utf8');

  assert.ok(src.includes('lazim_splash_seen'), 'Must guard splash with sessionStorage key');
  assert.ok(src.includes('lz-splash-active'), 'Must toggle lz-splash-active body class for seamless handoff');
  assert.ok(src.includes("import('./pages/AccountPage')"), 'Must preload AccountPage during splash');
  assert.ok(src.includes("navigate('/giris'"), 'Must transition directly to /giris');
});

test('index.html uses deep purple base background and preloads splash logo', () => {
  const htmlPath = path.join(rootDir, 'index.html');
  const html = fs.readFileSync(htmlPath, 'utf8');

  assert.ok(html.includes('lazim-splash-logo.png'), 'Must preload splash logo');
  assert.ok(html.includes('#15072C'), 'Must set deep purple initial background matching reference');
});

test('RegisterWizard implements Hizmet Alan, Hizmet Veren, and Tasarımcı multi-step flows', () => {
  const wizPath = path.join(rootDir, 'src', 'components', 'auth', 'RegisterWizard.jsx');
  assert.ok(fs.existsSync(wizPath), 'RegisterWizard.jsx must exist');
  const src = fs.readFileSync(wizPath, 'utf8');

  assert.ok(src.includes('Hizmet Alan Hesabınız Oluşturuldu!'), 'Must include customer completion message');
  assert.ok(src.includes('Hizmet Veren Hesabınız Oluşturuldu!'), 'Must include provider completion message');
  assert.ok(src.includes('Tasarımcı Hesabınız Oluşturuldu!'), 'Must include designer completion message');
  assert.ok(src.includes('Portfolyo'), 'Must include designer portfolio upload');
  assert.ok(src.includes('Mesleki Yeterlilik'), 'Must include provider required mastery doc');
});
