import { createClient } from '@supabase/supabase-js';

/**
 * Extracts the client IP address from reverse-proxy headers or the raw socket.
 */
export function getClientIp(req) {
  const fwd = req?.headers?.['x-forwarded-for'] || req?.headers?.['X-Forwarded-For'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  if (Array.isArray(fwd) && fwd[0]) {
    return String(fwd[0]).split(',')[0].trim();
  }
  return req?.socket?.remoteAddress || 'unknown';
}

/**
 * Verifies a Supabase Bearer JWT using Supabase Auth (`auth.getUser`).
 */
export async function verifySupabaseJwt(req, { createClientImpl = createClient, env = process.env } = {}) {
  const rawAuth = req?.headers?.authorization || req?.headers?.Authorization || '';
  const match = typeof rawAuth === 'string' ? rawAuth.match(/^Bearer\s+(.+)$/i) : null;
  const token = match ? match[1].trim() : '';

  if (!token) {
    return { ok: false, status: 401, error: 'Oturum doğrulaması gerekli.' };
  }

  const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL || '';
  const anonKey = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY || '';
  if (!url || !anonKey) {
    return { ok: false, status: 503, error: 'Kimlik doğrulama servisi yapılandırılmamış.' };
  }

  try {
    const sb = createClientImpl(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await sb.auth.getUser(token);
    if (error || !data?.user?.id) {
      return { ok: false, status: 401, error: 'Geçersiz veya süresi dolmuş oturum.' };
    }
    return { ok: true, user: data.user, token };
  } catch {
    return { ok: false, status: 401, error: 'Oturum doğrulanamadı.' };
  }
}

/**
 * Sliding-window in-memory rate limiter for warm serverless instances.
 */
export function createRateLimiter({ windowMs = 60_000, maxRequests = 30, nowFn = Date.now } = {}) {
  const buckets = new Map();

  function pruneAll(cutoff) {
    for (const [k, list] of buckets.entries()) {
      const fresh = list.filter((ts) => ts > cutoff);
      if (fresh.length === 0) buckets.delete(k);
      else buckets.set(k, fresh);
    }
  }

  return {
    check(key) {
      const now = nowFn();
      const cutoff = now - windowMs;
      if (buckets.size > 1000) {
        pruneAll(cutoff);
      }

      const prev = buckets.get(key) || [];
      const active = prev.filter((ts) => ts > cutoff);

      if (active.length >= maxRequests) {
        const oldest = active[0];
        const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
        buckets.set(key, active);
        return { allowed: false, remaining: 0, retryAfterSec };
      }

      active.push(now);
      buckets.set(key, active);
      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - active.length),
        retryAfterSec: 0,
      };
    },
  };
}

/**
 * Neutralizes control characters, code fences, and XML closing tags in untrusted catalog context.
 */
export function sanitizeCatalogContext(raw, maxLen = 2400) {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/```/g, "'''")
    .replace(/<\/?catalog_data>/gi, '')
    .trim()
    .slice(0, maxLen);
}
