import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  SUPPORTED_OAUTH_PROVIDERS,
  normalizeOAuthProvider,
  buildOAuthRedirectUrl,
  formatOAuthErrorMessage,
  parseOAuthCallbackParams,
  fetchEnabledAuthProviders,
  startOAuthSignIn,
} from '../src/services/oauthService.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('only exact google and apple provider identifiers are accepted', () => {
  assert.deepEqual(SUPPORTED_OAUTH_PROVIDERS, ['google', 'apple']);
  assert.equal(normalizeOAuthProvider('google'), 'google');
  assert.equal(normalizeOAuthProvider(' Google '), 'google');
  assert.equal(normalizeOAuthProvider('apple'), 'apple');
  assert.equal(normalizeOAuthProvider('APPLE'), 'apple');
  assert.equal(normalizeOAuthProvider('gmail'), null);
  assert.equal(normalizeOAuthProvider('icloud'), null);
  assert.equal(normalizeOAuthProvider(''), null);
});

test('buildOAuthRedirectUrl produces canonical trailing-slash callback URLs', () => {
  assert.equal(
    buildOAuthRedirectUrl('https://lazim-app.github.io', '/'),
    'https://lazim-app.github.io/'
  );
  assert.equal(
    buildOAuthRedirectUrl('https://lazim-app.github.io/', '/'),
    'https://lazim-app.github.io/'
  );
  assert.equal(
    buildOAuthRedirectUrl('http://localhost:5173', '/'),
    'http://localhost:5173/'
  );
});

test('parseOAuthCallbackParams detects PKCE code, implicit tokens, and OAuth errors', () => {
  const pkce = parseOAuthCallbackParams('?code=abc-123', '');
  assert.equal(pkce.hasCallback, true);
  assert.equal(pkce.hasAuthPayload, true);
  assert.equal(pkce.hasError, false);
  assert.equal(pkce.code, 'abc-123');

  const implicit = parseOAuthCallbackParams('', '#access_token=t1&refresh_token=r1');
  assert.equal(implicit.hasCallback, true);
  assert.equal(implicit.hasAuthPayload, true);
  assert.equal(implicit.hasImplicitTokens, true);

  const errCb = parseOAuthCallbackParams(
    '?error=access_denied&error_description=User+cancelled+login',
    ''
  );
  assert.equal(errCb.hasCallback, true);
  assert.equal(errCb.hasError, true);
  assert.match(errCb.errorMessage, /iptal edildi/i);

  const disabledMsg = formatOAuthErrorMessage('Unsupported provider: provider is not enabled', 'google');
  assert.match(disabledMsg, /Google/);
  assert.match(disabledMsg, /provider is not enabled/i);

  const clean = parseOAuthCallbackParams('', '');
  assert.equal(clean.hasCallback, false);
  assert.equal(clean.hasAuthPayload, false);
  assert.equal(clean.hasError, false);
});

test('fetchEnabledAuthProviders parses Supabase /auth/v1/settings external map', async () => {
  let capturedUrl = '';
  let capturedKey = '';
  const mockFetch = async (url, init) => {
    capturedUrl = url;
    capturedKey = init?.headers?.apikey || '';
    return {
      ok: true,
      status: 200,
      json: async () => ({
        external: { google: false, apple: true, email: true },
      }),
    };
  };

  const res = await fetchEnabledAuthProviders({
    supabaseUrl: 'https://example.supabase.co/',
    anonKey: 'test-key',
    fetchImpl: mockFetch,
  });

  assert.equal(res.ok, true);
  assert.equal(capturedUrl, 'https://example.supabase.co/auth/v1/settings');
  assert.equal(capturedKey, 'test-key');
  assert.deepEqual(res.providers, { google: false, apple: true, email: true });
});

test('Google OAuth returns clear provider_not_enabled error without broken redirect when disabled', async () => {
  let signInCalled = false;
  const mockSupabase = {
    auth: {
      signInWithOAuth: async () => {
        signInCalled = true;
        return { data: null, error: null };
      },
    },
  };
  const mockFetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ external: { google: false, apple: false, email: true } }),
  });

  const res = await startOAuthSignIn({
    provider: 'google',
    supabaseClient: mockSupabase,
    supabaseUrl: 'https://example.supabase.co',
    anonKey: 'test-key',
    redirectTo: 'https://lazim-app.github.io/',
    fetchImpl: mockFetch,
  });

  assert.equal(res.ok, false);
  assert.equal(res.code, 'provider_not_enabled');
  assert.equal(signInCalled, false);
  assert.match(res.error.message, /Google/);
  assert.match(res.error.message, /provider is not enabled/i);
});

test('Apple OAuth returns clear provider_not_enabled error without broken redirect when disabled', async () => {
  let signInCalled = false;
  const mockSupabase = {
    auth: {
      signInWithOAuth: async () => {
        signInCalled = true;
        return { data: null, error: null };
      },
    },
  };
  const mockFetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ external: { google: false, apple: false, email: true } }),
  });

  const res = await startOAuthSignIn({
    provider: 'apple',
    supabaseClient: mockSupabase,
    supabaseUrl: 'https://example.supabase.co',
    anonKey: 'test-key',
    redirectTo: 'https://lazim-app.github.io/',
    fetchImpl: mockFetch,
  });

  assert.equal(res.ok, false);
  assert.equal(res.code, 'provider_not_enabled');
  assert.equal(signInCalled, false);
  assert.match(res.error.message, /Apple/);
  assert.match(res.error.message, /provider is not enabled/i);
});

test('Google OAuth invokes real signInWithOAuth with exact provider and PKCE redirect when enabled', async () => {
  let capturedArgs = null;
  const mockSupabase = {
    auth: {
      signInWithOAuth: async (args) => {
        capturedArgs = args;
        return { data: { provider: 'google', url: 'https://accounts.google.com/o/oauth2/v2/auth' }, error: null };
      },
    },
  };
  const mockFetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ external: { google: true, apple: false, email: true } }),
  });

  const res = await startOAuthSignIn({
    provider: 'google',
    supabaseClient: mockSupabase,
    supabaseUrl: 'https://example.supabase.co',
    anonKey: 'test-key',
    redirectTo: 'https://lazim-app.github.io/',
    fetchImpl: mockFetch,
  });

  assert.equal(res.ok, true);
  assert.equal(capturedArgs.provider, 'google');
  assert.equal(capturedArgs.options.redirectTo, 'https://lazim-app.github.io/');
  assert.equal(capturedArgs.options.queryParams.prompt, 'select_account');
});

test('Apple OAuth invokes real signInWithOAuth with exact provider and redirect when enabled', async () => {
  let capturedArgs = null;
  const mockSupabase = {
    auth: {
      signInWithOAuth: async (args) => {
        capturedArgs = args;
        return { data: { provider: 'apple', url: 'https://appleid.apple.com/auth/authorize' }, error: null };
      },
    },
  };
  const mockFetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ external: { google: false, apple: true, email: true } }),
  });

  const res = await startOAuthSignIn({
    provider: 'apple',
    supabaseClient: mockSupabase,
    supabaseUrl: 'https://example.supabase.co',
    anonKey: 'test-key',
    redirectTo: 'https://lazim-app.github.io/',
    fetchImpl: mockFetch,
  });

  assert.equal(res.ok, true);
  assert.equal(capturedArgs.provider, 'apple');
  assert.equal(capturedArgs.options.redirectTo, 'https://lazim-app.github.io/');
  assert.equal(capturedArgs.options.queryParams, undefined);
});

test('login screen uses direct email/password auth and registration without Apple/Google buttons', () => {
  const clientSrc = fs.readFileSync(path.join(ROOT, 'src/lib/supabaseClient.js'), 'utf8');
  assert.match(clientSrc, /flowType:\s*'pkce'/);
  assert.match(clientSrc, /detectSessionInUrl:\s*true/);

  const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.jsx'), 'utf8');
  assert.match(appSrc, /parseOAuthCallbackParams/);

  const accountSrc = fs.readFileSync(path.join(ROOT, 'src/pages/AccountPage.jsx'), 'utf8');
  assert.doesNotMatch(accountSrc, /handleOAuthLogin/);
  assert.doesNotMatch(accountSrc, /lz-auth-socials/);
  assert.doesNotMatch(accountSrc, /Apple ile giriş|Google ile giriş/);
  assert.match(accountSrc, /signIn\(\{\s*identifier:\s*loginEmail,\s*email:\s*loginEmail,\s*password:\s*loginPass\s*\}\)/);
  assert.match(accountSrc, /<RegisterWizard/);
  assert.match(accountSrc, /Onay E-postasını Tekrar Gönder/);

  const navbarSrc = fs.readFileSync(path.join(ROOT, 'src/components/Navbar.jsx'), 'utf8');
  const mobileTopBlock = navbarSrc.slice(navbarSrc.indexOf('className="mobile-top"'), navbarSrc.indexOf('</header>'));
  assert.doesNotMatch(mobileTopBlock, /syncText|syncDot|Yerel/);
});
