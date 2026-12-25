import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

test('no hardcoded fake Premium Üye text exists in Navbar or ProfilePage', () => {
  const navbarSrc = fs.readFileSync(path.join(ROOT, 'src/components/Navbar.jsx'), 'utf8');
  const profileSrc = fs.readFileSync(path.join(ROOT, 'src/pages/ProfilePage.jsx'), 'utf8');
  const authSrc = fs.readFileSync(path.join(ROOT, 'src/context/AuthContext.jsx'), 'utf8');

  assert.doesNotMatch(navbarSrc, /Premium Üye/);
  assert.doesNotMatch(profileSrc, /Premium Üye/);
  assert.match(authSrc, /Standart Üye/);
  assert.match(navbarSrc, /Standart Üye/);
});

test('Alışveriş section is removed from customer navigation and home view', () => {
  const navbarSrc = fs.readFileSync(path.join(ROOT, 'src/components/Navbar.jsx'), 'utf8');
  const homeSrc = fs.readFileSync(path.join(ROOT, 'src/components/home/CustomerHomeView.jsx'), 'utf8');

  assert.doesNotMatch(navbarSrc, /group:\s*'ALIŞVERİŞ'/);
  assert.doesNotMatch(navbarSrc, /Ürün Mağazası/);
  assert.doesNotMatch(homeSrc, /Popüler Ürünler ve Mağazalar/);
});

test('ProfilePage restricts professional fields to active professional roles and keeps 4 tabs', () => {
  const profileSrc = fs.readFileSync(path.join(ROOT, 'src/pages/ProfilePage.jsx'), 'utf8');

  assert.match(profileSrc, /Profil Bilgilerim/);
  assert.match(profileSrc, /Hesap Güvenliği/);
  assert.match(profileSrc, /Üyelik & Plan/);
  assert.match(profileSrc, /Bildirim Ayarları/);
  assert.match(profileSrc, /\{hasActiveProRole && \(/);
  assert.match(profileSrc, /applyForRole/);
  assert.match(profileSrc, /updatePassword/);
  assert.match(profileSrc, /signOut/);
});

test('app.css enforces high-contrast light form focus states and professional sidebar text colors', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src/styles/app.css'), 'utf8');
  assert.match(css, /\.field input:focus[\s\S]*?background-color:\s*#FFFFFF !important;[\s\S]*?color:\s*#1A0B33 !important;/);
  assert.match(css, /\.lz-prof-tier-card/);
  assert.match(css, /\.lz-lux-nav-item\s*\{\s*color:\s*#1E1B2E !important;/);
});

test('Vitrin redesign removes utilbar, centers nav, adds visual megamenu, floating actions, compact gallery, and upgraded pros', () => {
  const homeSrc = fs.readFileSync(path.join(ROOT, 'src/components/home/CustomerHomeView.jsx'), 'utf8');
  const navSrc = fs.readFileSync(path.join(ROOT, 'src/components/Navbar.jsx'), 'utf8');
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.jsx'), 'utf8');
  const fabSrc = fs.readFileSync(path.join(ROOT, 'src/components/FloatingQuickActions.jsx'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT, 'src/styles/app.css'), 'utf8');

  // Home sections
  assert.match(homeSrc, /Hayalindeki mekânı/);
  assert.match(homeSrc, /3B Tasarım Stüdyosu/);
  assert.match(homeSrc, /Usta &amp; Hizmet Bul/);
  assert.match(homeSrc, /İlham Veren Tasarımlar/);
  assert.match(homeSrc, /lz-v-cat-thumb/);
  assert.match(homeSrc, /lz-v-ideas-grid/);
  assert.match(homeSrc, /lz-v-pro-card/);
  assert.match(homeSrc, /hasRealRating/);
  assert.doesNotMatch(homeSrc, /lz-hv2-assist-bar/);
  assert.match(homeSrc, /© 2026 Lazım/);

  // Header & megamenu
  assert.doesNotMatch(navSrc, /lz-v-utilbar/);
  assert.doesNotMatch(navSrc, /Tasarla • Hizmet Bul • Yaşam Alanını Yenile/);
  assert.doesNotMatch(navSrc, /lz-v-ai-link/);
  assert.match(navSrc, /lz-v-mainbar/);
  assert.match(navSrc, /lz-v-navbar/);
  assert.match(navSrc, /lz-v-megamenu/);
  assert.match(navSrc, /lz-v-nav-spacer/);
  assert.match(navSrc, /Tüm Kategoriler/);
  assert.match(navSrc, /lazim-mark\.png/);
  assert.doesNotMatch(navSrc, /Premium Üye/);
  assert.ok(navSrc.indexOf('const isPro') < navSrc.indexOf('const desktopNavItems'));
  assert.ok(navSrc.indexOf('const isAdmin') < navSrc.indexOf('const fullDesktopNav'));

  // Floating Mesajlar + Lazım AI icon-only buttons + Gmail-style popup + auth guard
  assert.match(appSrc, /<FloatingQuickActions\s*\/>/);
  assert.match(fabSrc, /aria-label="Mesajlar"/);
  assert.match(fabSrc, /aria-label="Lazım AI"/);
  assert.match(fabSrc, /lz-msg-popup/);
  assert.match(fabSrc, /giriş yapmanız gerekiyor/i);
  assert.doesNotMatch(fabSrc, /<span>Mesajlar<\/span>/);
  assert.doesNotMatch(fabSrc, /<span>Lazım AI<\/span>/);

  // CSS rules present
  assert.match(css, /\.lz-v-megamenu/);
  assert.match(css, /\.lz-v-ideas-grid/);
  assert.match(css, /\.lz-v-pro-card/);
  assert.match(css, /\.lz-fab-stack/);
  assert.match(css, /\.lz-msg-popup/);
  assert.match(css, /max-width:\s*1360px !important;/);

  // Category carousel (3-card wide, prominent arrows) + emoji notification + mobile all-cats sheet
  const notifSrc = fs.readFileSync(path.join(ROOT, 'src/components/NotificationBell.jsx'), 'utf8');
  assert.match(homeSrc, /lz-v-cats-carousel/);
  assert.match(homeSrc, /lz-v-cats-arrow/);
  assert.match(homeSrc, /is-carousel/);
  assert.match(homeSrc, /lz-v-allcats-sheet/);
  assert.match(css, /\.lz-v-cats\.is-carousel/);
  assert.match(css, /calc\(\(100% - 32px\) \/ 3\)/);
  assert.match(notifSrc, /lz-notif-btn/);
  assert.match(notifSrc, /lz-notif-count/);
  assert.match(notifSrc, /🔔/);
  assert.ok(navSrc.indexOf('className="lz-v-user"') < navSrc.indexOf('className="lz-v-notif-wrap"'));
  assert.match(css, /\.lz-top-utils\s*\{[^}]*justify-self:\s*end !important;/);
  assert.match(css, /html:not\(:has\(\.is-studio\)\)\s*\{\s*zoom:\s*0\.9;/);
});
