/**
 * Kullanıcı Adı & E-posta Kimlik Doğrulama Yardımcıları
 * - Hem e-posta hem kullanıcı adı ile giriş/kayıt destekler.
 * - Yalnızca kullanıcı adıyla kayıt olan kullanıcılar için deterministik iç adres üretir.
 */

export const INTERNAL_USERNAME_DOMAIN = 'lazim.app';
const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,23}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeUsername(raw) {
  return String(raw || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
}

export function isValidUsername(raw) {
  const clean = normalizeUsername(raw);
  return USERNAME_RE.test(clean);
}

export function isValidEmail(raw) {
  return EMAIL_RE.test(String(raw || '').trim());
}

export function buildSyntheticEmailForUsername(username) {
  const clean = normalizeUsername(username);
  if (!clean) return '';
  return `${clean}@${INTERNAL_USERNAME_DOMAIN}`;
}

export function isSyntheticEmail(email) {
  const clean = String(email || '').trim().toLowerCase();
  return Boolean(clean && clean.endsWith(`@${INTERNAL_USERNAME_DOMAIN}`));
}

export function parseLoginIdentifier(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) {
    return { kind: 'empty', value: '', fallbackEmail: '' };
  }
  if (trimmed.includes('@') && !trimmed.startsWith('@')) {
    return {
      kind: 'email',
      value: trimmed.toLowerCase(),
      fallbackEmail: trimmed.toLowerCase(),
    };
  }
  const cleanUser = normalizeUsername(trimmed);
  return {
    kind: 'username',
    value: cleanUser,
    fallbackEmail: buildSyntheticEmailForUsername(cleanUser),
  };
}
