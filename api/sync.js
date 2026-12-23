import { createClient } from '@supabase/supabase-js';
import { createRateLimiter, getClientIp, verifySupabaseJwt } from './_lib/apiSecurity.js';

const MAX_SYNC_BODY_BYTES = 1_000_000;
const defaultRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 60 });

export function createSyncHandler({
  createClientImpl = createClient,
  env = process.env,
  rateLimiter = defaultRateLimiter,
} = {}) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store, max-age=0');

    if (req.method !== 'GET' && req.method !== 'POST') {
      return res.status(405).json({ ok: false, error: 'Method not allowed' });
    }

    const auth = await verifySupabaseJwt(req, { createClientImpl, env });
    if (!auth.ok) {
      return res.status(auth.status).json({ ok: false, error: auth.error });
    }

    const rl = rateLimiter.check(`${auth.user.id}:${getClientIp(req)}`);
    res.setHeader('X-RateLimit-Remaining', String(rl.remaining));
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(rl.retryAfterSec));
      return res.status(429).json({
        ok: false,
        error: 'Çok fazla senkronizasyon isteği gönderildi. Lütfen biraz bekleyin.',
      });
    }

    const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
    const key = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;
    const token = env.WORKSPACE_SYNC_TOKEN;

    if (!url || !key || !token) {
      return res.status(503).json({ ok: false, error: 'Sync env not configured' });
    }

    let body = null;
    if (req.method === 'POST') {
      const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
      if (Buffer.byteLength(rawBody, 'utf8') > MAX_SYNC_BODY_BYTES) {
        return res.status(413).json({ ok: false, error: 'Senkronizasyon verisi boyut sınırını aşıyor.' });
      }
      try {
        body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          return res.status(400).json({ ok: false, error: 'Geçersiz senkronizasyon yükü.' });
        }
      } catch {
        return res.status(400).json({ ok: false, error: 'Geçersiz JSON isteği.' });
      }
    }

    const sb = createClientImpl(url, key, {
      auth: { persistSession: false },
      global: { headers: { 'x-workspace-token': token } },
    });

    try {
      const { data: rows, error: selErr } = await sb
        .from('workspaces')
        .select('id, updated_at, studio_config, light_prefs, cad_plan, cad_project, extras')
        .limit(1);

      if (selErr) {
        return res.status(500).json({ ok: false, error: 'Senkronizasyon verisi okunamadı.' });
      }
      const current = rows?.[0] || null;
      if (!current) return res.status(404).json({ ok: false, error: 'Workspace row not found' });

      if (req.method === 'GET') {
        return res.status(200).json({ ok: true, row: current });
      }

      const prevExtras = current.extras && typeof current.extras === 'object' ? current.extras : {};
      const nextExtras = { ...prevExtras };

      if (body.modularDb) nextExtras.modularDb = body.modularDb;
      if (body.chatThreads) nextExtras.chatThreads = body.chatThreads;
      if (body.savedIdeas) nextExtras.savedIdeas = body.savedIdeas;
      if (body.marketState) nextExtras.marketState = body.marketState;
      if (body.onDutyProviders) nextExtras.onDutyProviders = body.onDutyProviders;
      if (body.layouts3d) nextExtras.layouts3d = body.layouts3d;
      if (body.studioApp?.studio?.cadSpec !== undefined) nextExtras.cadSpec = body.studioApp.studio.cadSpec;
      nextExtras.syncRev = Date.now();
      nextExtras.lastDevice = typeof body.deviceId === 'string' ? body.deviceId.slice(0, 64) : 'web';
      nextExtras.lastUserId = auth.user.id;

      const patch = { extras: nextExtras };
      if (body.studioApp?.studio) {
        const st = body.studioApp.studio;
        patch.studio_config = { room: st.room, style: st.style, wall: st.wall, floor: st.floor, area: st.area };
      }
      if (body.studioApp?.cadPlan !== undefined) patch.cad_plan = body.studioApp.cadPlan;
      if (body.studioApp?.cadProject !== undefined) patch.cad_project = body.studioApp.cadProject;
      if (body.light3d) patch.light_prefs = body.light3d;

      const { data: updated, error: upErr } = await sb
        .from('workspaces')
        .update(patch)
        .eq('id', current.id)
        .select('id, updated_at')
        .single();

      if (upErr) {
        return res.status(500).json({ ok: false, error: 'Senkronizasyon verisi kaydedilemedi.' });
      }
      return res.status(200).json({ ok: true, updated_at: updated.updated_at, syncRev: nextExtras.syncRev });
    } catch {
      return res.status(500).json({ ok: false, error: 'Senkronizasyon işlemi sırasında sunucu hatası oluştu.' });
    }
  };
}

export default createSyncHandler();
