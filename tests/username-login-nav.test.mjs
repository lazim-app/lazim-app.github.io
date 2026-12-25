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
  assert.equal(normalizeUsername('  @Kullanici_01 '), 'kullanici_01');
  assert.equal(normalizeUsername('@@Mimar.Ofis'), 'mimar.ofis');
  assert.equal(isValidUsername('@kullanici_01'), true);
  assert.equal(isValidUsername('ab'), false);
  assert.equal(isValidUsername('bad user'), false);
  assert.equal(isValidUsername('_leading'), false);
  assert.equal(isValidEmail('ornek@lazim.app'), true);
  assert.equal(isValidEmail('kullanici_01'), false);
});

test('authIdentifier builds and detects synthetic emails for username-only accounts', () => {
  const synth = buildSyntheticEmailForUsername('@Kullanici_01');
  assert.equal(synth, `kullanici_01@${INTERNAL_USERNAME_DOMAIN}`);
  assert.equal(isSyntheticEmail(synth), true);
  assert.equal(isSyntheticEmail('ornek@gmail.com'), false);
  assert.equal(buildSyntheticEmailForUsername(''), '');
});

test('parseLoginIdentifier distinguishes email, username, @username, and empty input', () => {
  assert.deepEqual(parseLoginIdentifier('   '), { kind: 'empty', value: '', fallbackEmail: '' });
  assert.deepEqual(parseLoginIdentifier('User@Example.COM'), {
    kind: 'email',
    value: 'user@example.com',
    fallbackEmail: 'user@example.com',
  });
  assert.deepEqual(parseLoginIdentifier('kullanici_01'), {
    kind: 'username',
    value: 'kullanici_01',
    fallbackEmail: `kullanici_01@${INTERNAL_USERNAME_DOMAIN}`,
  });
  assert.deepEqual(parseLoginIdentifier('@Kullanici_01'), {
    kind: 'username',
    value: 'kullanici_01',
    fallbackEmail: `kullanici_01@${INTERNAL_USERNAME_DOMAIN}`,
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
  assert.match(src, /placeholder="Kullanıcı Adı"/);
  assert.doesNotMatch(src, /furkan/i);
  assert.match(src, /placeholder="E-posta Adresi \(Kullanıcı adı varsa opsiyonel\)"/);
  assert.match(src, /if \(!cleanUser && !cleanEmail\)/);
  assert.match(src, /username:\s*normalizeUsername\(username\)/);
  assert.match(src, /document\.body\.classList\.remove\('lz-kb-open'\)/);
});
