import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  INTERNAL_USERNAME_DOMAIN,
  normalizeUsername,
  isValidUsername,
  isValidEmail,
  buildSyntheticEmailForUsername,
  isSyntheticEmail,
  parseLoginIdentifier,
} from '../src/services/authIdentifier.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('authIdentifier normalizes and validates usernames and emails cleanly', () => {
  assert.equal(normalizeUsername('  @Furkan_35 '), 'furkan_35');
  assert.equal(normalizeUsername('@@Mimar.Ali'), 'mimar.ali');
  assert.equal(isValidUsername('@furkan_35'), true);
  assert.equal(isValidUsername('ab'), false);
  assert.equal(isValidUsername('bad user'), false);
  assert.equal(isValidUsername('_leading'), false);
  assert.equal(isValidEmail('furkan@example.com'), true);
  assert.equal(isValidEmail('furkan_35'), false);
});

test('authIdentifier builds and detects synthetic emails for username-only accounts', () => {
  const synth = buildSyntheticEmailForUsername('@Furkan_35');
  assert.equal(synth, `furkan_35@${INTERNAL_USERNAME_DOMAIN}`);
  assert.equal(isSyntheticEmail(synth), true);
  assert.equal(isSyntheticEmail('furkan@gmail.com'), false);
  assert.equal(buildSyntheticEmailForUsername(''), '');
});

test('parseLoginIdentifier distinguishes email, username, @username, and empty input', () => {
  assert.deepEqual(parseLoginIdentifier('   '), { kind: 'empty', value: '', fallbackEmail: '' });
  assert.deepEqual(parseLoginIdentifier('User@Example.COM'), {
    kind: 'email',
    value: 'user@example.com',
    fallbackEmail: 'user@example.com',
  });
  assert.deepEqual(parseLoginIdentifier('furkan_35'), {
    kind: 'username',
    value: 'furkan_35',
    fallbackEmail: `furkan_35@${INTERNAL_USERNAME_DOMAIN}`,
  });
  assert.deepEqual(parseLoginIdentifier('@Furkan_35'), {
    kind: 'username',
    value: 'furkan_35',
    fallbackEmail: `furkan_35@${INTERNAL_USERNAME_DOMAIN}`,
  });
});

test('AccountPage redirects /giris to Home (/) after login while /hesap opens security tab', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/pages/AccountPage.jsx'), 'utf8');
  assert.match(src, /navigate\('\/',\s*\{\s*replace:\s*true\s*\}\)/);
  assert.match(src, /if \(location\.pathname === '\/hesap'\)[\s\S]*?<ProfilePage initialTab="security"/);
  assert.match(src, /return <Navigate to="\/" replace \/>;/);
  assert.match(src, /type="text"[\s\S]*?placeholder="Kullanıcı adı veya e-posta"/);
  assert.match(src, /document\.body\.classList\.remove\('lz-kb-open'\)/);
});

test('App.jsx clears lz-kb-open on route/auth transitions and skips it on standalone auth', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/App.jsx'), 'utf8');
  assert.match(src, /if \(window\.innerWidth > 960 \|\| !isTextControl\(e\.target\) \|\| isStandaloneAuth\) return;/);
  assert.match(src, /document\.body\.classList\.remove\('lz-kb-open'\);\s*window\.scrollTo\(0,\s*0\);\s*\}, \[pathname, isLoggedInRealUser\]\);/);
});

test('RegisterWizard supports username-only or email-only registration and clears keyboard class', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/components/auth/RegisterWizard.jsx'), 'utf8');
  assert.match(src, /placeholder="Kullanıcı Adı \(örn\. furkan_35\)"/);
  assert.match(src, /placeholder="E-posta Adresi \(Kullanıcı adı varsa opsiyonel\)"/);
  assert.match(src, /if \(!cleanUser && !cleanEmail\)/);
  assert.match(src, /username:\s*normalizeUsername\(username\)/);
  assert.match(src, /document\.body\.classList\.remove\('lz-kb-open'\)/);
});
