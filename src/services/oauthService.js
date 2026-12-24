/**
 * LAZIM OAuth (Google & Apple) Yardımcı Servisi
 * - Yalnızca Supabase Auth'ta desteklenen kesin sağlayıcı adlarını ('google', 'apple') kabul eder.
 * - Sağlayıcı Supabase üzerinde kapalıysa kullanıcıyı ham JSON 400 hata sayfasına yönlendirmek yerine
 *   uygulama içi net Türkçe hata mesajı döner.
 * - PKCE (?code=...) ve implicit (#access_token=...) callback parametrelerini ve OAuth hatalarını ayrıştırır.
 */

export const SUPPORTED_OAUTH_PROVIDERS = Object.freeze(['google', 'apple']);

export const OAUTH_PROVIDER_LABELS = Object.freeze({
  google: 'Google',
  apple: 'Apple',
});

export function normalizeOAuthProvider(provider) {
  const key = String(provider || '').trim().toLowerCase();
  return SUPPORTED_OAUTH_PROVIDERS.includes(key) ? key : null;
}

export function buildOAuthRedirectUrl(origin, basePath = '/') {
  const cleanOrigin = String(origin || '').replace(/\/+$/, '');
  if (!cleanOrigin) return '';
  const rawBase = String(basePath || '/').trim();
  const normalizedBase = rawBase.startsWith('/') ? rawBase : `/${rawBase}`;
  const withTrailingSlash = normalizedBase.endsWith('/') ? normalizedBase : `${normalizedBase}/`;
  return `${cleanOrigin}${withTrailingSlash}`;
}

export function formatOAuthErrorMessage(rawError, provider = null) {
  const label = provider && OAUTH_PROVIDER_LABELS[provider] ? OAUTH_PROVIDER_LABELS[provider] : 'OAuth';
  const text = String(rawError || '').trim();
  const lower = text.toLowerCase();

  if (!text) {
    return `${label} ile giriş tamamlanamadı. Lütfen tekrar deneyin veya e-posta ile devam edin.`;
  }
  if (lower.includes('provider is not enabled') || lower.includes('unsupported provider') || lower.includes('provider_not_enabled')) {
    return `${label} ile giriş henüz Supabase Auth ayarlarında etkinleştirilmemiş (400 – provider is not enabled). Yönetici panelinden ${label} OAuth kimlik bilgileri kaydedilene kadar e-posta ve şifre ile giriş yapabilirsiniz.`;
  }
  if (lower.includes('access_denied') || lower.includes('user_cancelled') || lower.includes('cancelled')) {
    return `${label} ile giriş işlemi iptal edildi.`;
  }
  if (lower.includes('redirect_uri_mismatch') || lower.includes('invalid_redirect') || lower.includes('redirect url')) {
    return `${label} yönlendirme (Redirect URL) yapılandırması eşleşmiyor. Supabase Auth URL ayarları kontrol edilmelidir.`;
  }
  if (lower.includes('bad_oauth_state') || lower.includes('invalid_state') || lower.includes('pkce')) {
    return 'Oturum doğrulama kodu zaman aşımına uğradı. Lütfen giriş işlemini yeniden başlatın.';
  }
  return `${label} ile giriş başarısız: ${text}`;
}

export function parseOAuthCallbackParams(search = '', hash = '') {
  const searchStr = String(search || '').replace(/^\?/, '');
  const hashStr = String(hash || '').replace(/^#/, '');
  const searchParams = new URLSearchParams(searchStr);
  const hashParams = new URLSearchParams(hashStr);

  const code = searchParams.get('code') || hashParams.get('code') || '';
  const accessToken = hashParams.get('access_token') || searchParams.get('access_token') || '';
  const refreshToken = hashParams.get('refresh_token') || searchParams.get('refresh_token') || '';
  const error = searchParams.get('error') || hashParams.get('error') || '';
  const errorCode = searchParams.get('error_code') || hashParams.get('error_code') || '';
  const errorDescription = searchParams.get('error_description') || hashParams.get('error_description') || '';

  const hasAuthPayload = Boolean(code || (accessToken && refreshToken));
  const hasError = Boolean(error || errorCode || errorDescription);
  const rawError = errorDescription || errorCode || error;

  return {
    hasCallback: hasAuthPayload || hasError,
    hasAuthPayload,
    hasError,
    code,
    hasImplicitTokens: Boolean(accessToken && refreshToken),
    error,
    errorCode,
    errorDescription,
    errorMessage: hasError ? formatOAuthErrorMessage(rawError) : '',
  };
}

export async function fetchEnabledAuthProviders({
  supabaseUrl,
  anonKey,
  fetchImpl = globalThis.fetch,
  timeoutMs = 5000,
} = {}) {
  const cleanUrl = String(supabaseUrl || '').replace(/\/+$/, '');
  const cleanKey = String(anonKey || '').trim();
  if (!cleanUrl || !cleanKey || typeof fetchImpl !== 'function') {
    return { ok: false, providers: null, error: 'Supabase yapılandırması eksik.' };
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetchImpl(`${cleanUrl}/auth/v1/settings`, {
      method: 'GET',
      headers: {
        apikey: cleanKey,
        Accept: 'application/json',
      },
      signal: controller?.signal,
    });
    if (!res.ok) {
      return { ok: false, status: res.status, providers: null, error: `HTTP ${res.status}` };
    }
    const payload = await res.json();
    const external = payload?.external && typeof payload.external === 'object' ? payload.external : {};
    return {
      ok: true,
      status: res.status,
      providers: {
        google: Boolean(external.google),
        apple: Boolean(external.apple),
        email: Boolean(external.email),
      },
      raw: external,
    };
  } catch (err) {
    return {
      ok: false,
      providers: null,
      error: err?.name === 'AbortError' ? 'timeout' : (err?.message || 'network_error'),
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function startOAuthSignIn({
  provider,
  supabaseClient,
  supabaseUrl = '',
  anonKey = '',
  redirectTo = '',
  fetchImpl = globalThis.fetch,
} = {}) {
  const normalized = normalizeOAuthProvider(provider);
  if (!normalized) {
    return {
      ok: false,
      provider: null,
      code: 'invalid_provider',
      error: {
        code: 'invalid_provider',
        message: 'Desteklenmeyen OAuth sağlayıcısı. Yalnızca Google ve Apple desteklenir.',
      },
    };
  }

  if (!supabaseClient?.auth?.signInWithOAuth) {
    return {
      ok: false,
      provider: normalized,
      code: 'supabase_not_configured',
      error: {
        code: 'supabase_not_configured',
        message: `${OAUTH_PROVIDER_LABELS[normalized]} ile giriş için Supabase bağlantısı yapılandırılmalıdır.`,
      },
    };
  }

  // Supabase /auth/v1/settings üzerinden sağlayıcının gerçekten açık olup olmadığını önceden doğrula.
  // Kapalıysa kullanıcıyı ham 400 JSON sayfasına fırlatmak yerine uygulama içinde net hata göster.
  if (supabaseUrl && anonKey) {
    const statusCheck = await fetchEnabledAuthProviders({
      supabaseUrl,
      anonKey,
      fetchImpl,
    });
    if (statusCheck.ok && statusCheck.providers && statusCheck.providers[normalized] === false) {
      return {
        ok: false,
        provider: normalized,
        code: 'provider_not_enabled',
        error: {
          status: 400,
          code: 'provider_not_enabled',
          message: formatOAuthErrorMessage('Unsupported provider: provider is not enabled', normalized),
        },
      };
    }
  }

  const options = {};
  if (redirectTo) {
    options.redirectTo = redirectTo;
  }
  if (normalized === 'google') {
    options.queryParams = {
      access_type: 'offline',
      prompt: 'select_account',
    };
  }

  try {
    const { data, error } = await supabaseClient.auth.signInWithOAuth({
      provider: normalized,
      options,
    });
    if (error) {
      return {
        ok: false,
        provider: normalized,
        code: error.code || 'oauth_error',
        error: {
          ...error,
          message: formatOAuthErrorMessage(error.message || error.code, normalized),
        },
      };
    }
    return {
      ok: true,
      provider: normalized,
      data: data || null,
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      provider: normalized,
      code: 'oauth_exception',
      error: {
        message: formatOAuthErrorMessage(err?.message || '', normalized),
      },
    };
  }
}
