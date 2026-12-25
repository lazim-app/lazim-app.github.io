import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
}

function relativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fg, bg) {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

test('NotificationBell uses high-contrast light popup and mobile-safe class', () => {
  const src = read('src/components/NotificationBell.jsx');
  assert.match(src, /className="lz-notif-pop"/);
  assert.doesNotMatch(src, /#17161E/i);
  assert.doesNotMatch(src, /#FFF7ED/i);
  assert.match(src, /background:\s*'#FFFFFF'/);
  assert.match(src, /color:\s*'#191922'/);
  assert.match(src, /#F6F2FE/);
  assert.ok(contrastRatio('#191922', '#FFFFFF') >= 12);
  assert.ok(contrastRatio('#652CE0', '#F7F5FC') >= 4.5);
});

test('MessagesPage replaces inline dark chat backgrounds in both real and demo views', () => {
  const src = read('src/pages/MessagesPage.jsx');
  assert.doesNotMatch(src, /#111016/i);
  assert.doesNotMatch(src, /#16151C/i);
  assert.doesNotMatch(src, /#1F1E26/i);
  const chatBodies = src.match(/background:\s*'#FAF9FD'/g) || [];
  const composers = src.match(/background:\s*'#FFFFFF',\s*borderTop:\s*'1px solid #EAE6F5'/g) || [];
  assert.equal(chatBodies.length, 2, 'Both real and demo chat bodies must use #FAF9FD');
  assert.equal(composers.length, 2, 'Both real and demo composers must use #FFFFFF');
});

test('AiAssistantPage and ServicesPage remove unreadable cream text (#F4DEC0) on light cards', () => {
  const ai = read('src/pages/AiAssistantPage.jsx');
  const services = read('src/pages/ServicesPage.jsx');
  assert.doesNotMatch(ai, /#F4DEC0/i);
  assert.doesNotMatch(ai, /#8D673D/i);
  assert.match(ai, /color:\s*'#2E1065'/);
  assert.match(ai, /color:\s*'#652CE0'/);
  assert.doesNotMatch(services, /#F4DEC0/i);
  assert.match(services, /background:\s*active\s*\?\s*'#F6F2FE'\s*:\s*'#FFFFFF'/);
  assert.match(services, /color:\s*active\s*\?\s*'#FFFFFF'\s*:\s*'#652CE0'/);
  assert.ok(contrastRatio('#2E1065', '#F6F2FE') >= 10);
  assert.ok(contrastRatio('#652CE0', '#F4EEFF') >= 4.5);
});

test('Dark hero/panel banners are isolated from .card white override', () => {
  for (const rel of [
    'src/components/listings/ProviderPanelView.jsx',
    'src/components/market/MarketStoreView.jsx',
    'src/components/market/SellerMarketPanel.jsx',
  ]) {
    const src = read(rel);
    assert.match(src, /className="lz-dark-banner"/, `${rel} must use .lz-dark-banner`);
  }
});

test('ProviderHomeView duty toggle uses dedicated .lz-duty-btn class', () => {
  const src = read('src/components/home/ProviderHomeView.jsx');
  assert.match(src, /lz-duty-btn/);
  assert.ok(contrastRatio('#052E16', '#10B981') >= 5.5);
});

test('Legacy warm-beige/orange inline colors are replaced in secondary pages', () => {
  assert.doesNotMatch(read('src/pages/IdeasPage.jsx'), /#B08250|#FAF8F4/i);
  assert.doesNotMatch(read('src/pages/UstalarPage.jsx'), /#C2410C|#FAF8F4|rgba\(213,\s*176,\s*129/i);
  assert.doesNotMatch(read('src/pages/FavoritesPage.jsx'), /#C2410C/i);
  assert.doesNotMatch(read('src/components/listings/CustomerWizardModal.jsx'), /#F1ECE3|#FFF7F3|#FAF8F4/i);
});

test('app.css ends with definitive WCAG AA contrast & state protection layer', () => {
  const css = read('src/styles/app.css');
  const layerIdx = css.indexOf('WCAG AA Kurumsal Kontrast & Durum Koruması');
  assert.ok(layerIdx > 0, 'WCAG AA layer header must exist in app.css');
  const layer = css.slice(layerIdx);

  for (const selector of [
    '.lz-dark-banner',
    '.lz-dark-banner .badge.ok',
    '.lz-duty-btn',
    '.lz-duty-btn.is-on',
    '.studio-tab',
    '.studio-tab:hover',
    '.studio-tab.on',
    '.lz-pro3d-pill.gold',
    '.lz-pro3d-pill.on',
    '.lz-pro3d-rtabs button.on',
    '.lz-pro3d-chips button.on',
    '.lz-pro3d-subchips button.on',
    '.lz-pro3d-tgroup button.on',
    '.badge.ok',
    '.badge.warn',
    '.badge.dark',
    '.btn-dark',
    '.btn-ok',
    '.req-offers',
    '.req-ok',
    '.lz-ai-starters button:hover',
    '.msg-bubble.me',
    '.main-area input::placeholder',
    '.main-area input:disabled',
    '.lz-notif-pop',
    '.lz-v-footer',
  ]) {
    assert.ok(layer.includes(selector), `Missing selector in WCAG AA layer: ${selector}`);
  }

  // WCAG AA >= 4.5:1 checks on core light-mode pairings defined in the layer
  assert.ok(contrastRatio('#2E1065', '#F4EEFF') >= 10, '.studio-tab inactive');
  assert.ok(contrastRatio('#FFFFFF', '#652CE0') >= 5.5, '.studio-tab.on / .msg-bubble.me');
  assert.ok(contrastRatio('#065F46', '#ECFDF5') >= 6.5, '.badge.ok');
  assert.ok(contrastRatio('#92400E', '#FFFBEB') >= 6.0, '.badge.warn');
  assert.ok(contrastRatio('#FFFFFF', '#191922') >= 16, '.btn-dark / .badge.dark');
  assert.ok(contrastRatio('#047857', '#FFFFFF') >= 5.0, '.req-ok');
  assert.ok(contrastRatio('#652CE0', '#FFFFFF') >= 5.5, '.req-offers');
  assert.ok(contrastRatio('#2E1065', '#EDE3FF') >= 9.0, '.lz-ai-starters button:hover');
  assert.ok(contrastRatio('#5F5A70', '#F0EEF6') >= 5.5, 'disabled input');
  assert.ok(contrastRatio('#6B657D', '#F6F6F8') >= 4.5, 'placeholder text');
});

test('Live-audit fixes: no duplicate Bildirim label, blob: in CSP, stacking, search padding, AA gradients, and mobile wrapping', () => {
  // 1. Navbar duplicate Bildirim removed
  const navbar = read('src/components/Navbar.jsx');
  const notifWrapMatch = navbar.match(/className="lz-v-notif-wrap"[\s\S]*?<\/div>/);
  assert.ok(notifWrapMatch, 'lz-v-notif-wrap must exist in Navbar.jsx');
  assert.doesNotMatch(notifWrapMatch[0], /<span>\s*Bildirim\s*<\/span>/, 'Duplicate Bildirim span must be removed');

  // 2. index.html CSP allows blob: in connect-src for 3D Studio GLTFLoader
  const html = read('index.html');
  assert.match(html, /connect-src[^;]*\bblob:/, 'CSP connect-src must include blob:');

  // 3. CSS fixes in final layer
  const css = read('src/styles/app.css');
  const layer = css.slice(css.indexOf('Canlı Doğrulama Düzeltmeleri'));
  assert.ok(layer.length > 0, 'Live-audit fixes CSS block must exist');
  assert.match(layer, /\.mobile-top\s*\{\s*z-index:\s*95\s*!important;/);
  assert.match(layer, /\.lz-smart-search\s*\{\s*z-index:\s*20\s*!important;/);
  assert.match(layer, /\.lz-notif-pop\s*\{\s*z-index:\s*120\s*!important;/);
  assert.match(layer, /\.card\s*>\s*div\s*>\s*input\[placeholder\*="ara" i\]\s*\{[^}]*padding-left:\s*36px\s*!important;/);
  assert.match(layer, /\.msg-bubble small\s*\{[^}]*opacity:\s*1\s*!important;/);
  assert.match(layer, /\.msg-bubble\.me small\s*\{[^}]*color:\s*#F5F3FF\s*!important;/);
  assert.match(layer, /\.msg-bubble:not\(\.me\) small\s*\{[^}]*color:\s*#4A3B63\s*!important;/);
  assert.match(layer, /\.lz-ai-bubble\.is-user,\s*\.lz-hv2-btn-primary\s*\{[^}]*#7C3AED/);
  assert.match(layer, /\.btn-ok\s*\{[^}]*#047857/);
  assert.match(layer, /\.seg-tabs\s*\{[^}]*flex-wrap:\s*wrap\s*!important;/);
  assert.match(layer, /\.msg-quick-bar\s*\{[^}]*flex-wrap:\s*wrap\s*!important;/);

  // WCAG AA >= 4.5:1 checks on updated pairings
  assert.ok(contrastRatio('#F5F3FF', '#7C3AED') >= 4.5, '.msg-bubble.me small vs #7C3AED');
  assert.ok(contrastRatio('#4A3B63', '#F5F0FF') >= 4.5, '.msg-bubble:not(.me) small vs #F5F0FF');
  assert.ok(contrastRatio('#FFFFFF', '#7C3AED') >= 4.5, '.lz-ai-bubble.is-user / .lz-hv2-btn-primary vs #7C3AED');
  assert.ok(contrastRatio('#FFFFFF', '#047857') >= 4.5, '.btn-ok vs #047857');
});

test('Security, Studio default collapsed categories, compact select, and mobile drawer scroll/layering fixes', () => {
  // 1. Trivy GitHub Action upgraded past compromised 0.28.0 tag
  const wf = read('.github/workflows/security.yml');
  assert.match(wf, /aquasecurity\/trivy-action@v0\.36\.0/);
  assert.doesNotMatch(wf, /aquasecurity\/trivy-action@0\.28\.0/);

  // 2. ProStudio3D starts with all product categories collapsed
  const studio = read('src/components/studio/ProStudio3D.jsx');
  assert.match(studio, /const\s+\[openCats,\s*setOpenCats\]\s*=\s*useState\(\{\s*\}\);/);
  assert.doesNotMatch(studio, /seating:\s*true/);

  // 3. Navbar locks body scroll while mobile drawer is open
  const navbar = read('src/components/Navbar.jsx');
  assert.match(navbar, /document\.body\.style\.overflow\s*=\s*sheetOpen\s*\?\s*'hidden'\s*:\s*''/);

  // 4. Compact select + mobile drawer z-index/scroll + bottom bar clearance
  const css = read('src/styles/app.css');
  const layer = css.slice(css.indexOf('Kompakt Select, Mobil Çekmece Yığınlama'));
  assert.ok(layer.length > 0, 'Compact select & drawer CSS block must exist');
  assert.match(layer, /appearance:\s*none\s*!important;/);
  assert.match(layer, /height:\s*40px\s*!important;/);
  assert.match(layer, /line-height:\s*1\.2\s*!important;/);
  assert.match(layer, /overflow:\s*hidden\s*!important;/);
  assert.match(layer, /::picker-icon[\s\S]*display:\s*none\s*!important;/);
  assert.match(layer, /\.lz-lux-drawer-bg\s*\{\s*z-index:\s*140\s*!important;/);
  assert.match(layer, /\.lz-lux-drawer\s+\.lz-lux-nav-inner\s*\{[^}]*overflow-y:\s*auto\s*!important;/);
  assert.match(layer, /\.main-area\s*\{\s*padding-bottom:\s*calc\(108px/);
  assert.match(layer, /\.lz-v-footer\s*\{\s*padding-bottom:\s*calc\(116px/);
});
