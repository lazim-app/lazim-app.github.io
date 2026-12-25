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

test('corporate Home V2 layout keeps 2-row Lazım header, 3 feature cards, and non-overlapping actions', () => {
  const homeSrc = fs.readFileSync(path.join(ROOT, 'src/components/home/CustomerHomeView.jsx'), 'utf8');
  const navSrc = fs.readFileSync(path.join(ROOT, 'src/components/Navbar.jsx'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT, 'src/styles/app.css'), 'utf8');

  assert.match(homeSrc, /Hayalindeki mekânı/);
  assert.match(homeSrc, /3B Tasarım Stüdyosu/);
  assert.match(homeSrc, /Usta &amp; Hizmet Bul/);
  assert.match(homeSrc, /Tasarım Galerisi/);
  assert.match(homeSrc, /İlham Veren Tasarımlar/);
  assert.match(homeSrc, /Boya & Dekor/);
  assert.match(homeSrc, /Lazım ile/);
  assert.match(homeSrc, /lz-hv2-assist-bar/);
  assert.match(homeSrc, /to="\/mesajlar"/);
  assert.match(homeSrc, /to="\/lazim-ai"/);
  assert.doesNotMatch(homeSrc, /LAZİM/);

  assert.match(navSrc, /lz-top-header/);
  assert.match(navSrc, /lz-top-nav/);
  assert.match(navSrc, /lazim-mark\.png/);
  assert.match(navSrc, /Mesajlar/);
  assert.match(navSrc, /Lazım AI/);
  assert.doesNotMatch(navSrc, /Premium Üye/);
  assert.ok(navSrc.indexOf('const isPro') < navSrc.indexOf('const desktopNavItems'));
  assert.ok(navSrc.indexOf('const isAdmin') < navSrc.indexOf('const fullDesktopNav'));

  assert.match(css, /\.lz-hv2-assist-bar\s*\{\s*position:\s*static;/);
  assert.match(css, /\.lz-hv2-trio/);
});
