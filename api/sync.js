import { createClient } from '@supabase/supabase-js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_ANON_KEY;
  const token = process.env.WORKSPACE_SYNC_TOKEN;

  if (!url || !key || !token) {
    return res.status(503).json({ ok: false, error: 'Sync env not configured' });
  }

  const sb = createClient(url, key, {
    auth: { persistSession: false },
    global: { headers: { 'x-workspace-token': token } },
  });

  try {
    const { data: rows, error: selErr } = await sb
      .from('workspaces')
      .select('id, updated_at, studio_config, light_prefs, cad_plan, cad_project, extras')
      .limit(1);

    if (selErr) return res.status(500).json({ ok: false, error: selErr.message });
    const current = rows?.[0] || null;
    if (!current) return res.status(404).json({ ok: false, error: 'Workspace row not found' });

    if (req.method === 'GET') {
      return res.status(200).json({ ok: true, row: current });
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const prevExtras = current.extras && typeof current.extras === 'object' ? current.extras : {};
      const nextExtras = { ...prevExtras };

      if (body.modularDb) nextExtras.modularDb = body.modularDb;
      if (body.chatThreads) nextExtras.chatThreads = body.chatThreads;
      if (body.savedIdeas) nextExtras.savedIdeas = body.savedIdeas;
      // istemcideki (src/lib/cloudSync.js) kayıtla aynı alanlar: market ve 7/24 nöbetçi durumu da yedek yoldan kaybolmasın
      if (body.marketState) nextExtras.marketState = body.marketState;
      if (body.onDutyProviders) nextExtras.onDutyProviders = body.onDutyProviders;
      if (body.layouts3d) nextExtras.layouts3d = body.layouts3d;
      if (body.studioApp?.studio?.cadSpec !== undefined) nextExtras.cadSpec = body.studioApp.studio.cadSpec;
      nextExtras.syncRev = Date.now();
      nextExtras.lastDevice = body.deviceId || 'web';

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

      if (upErr) return res.status(500).json({ ok: false, error: upErr.message });
      return res.status(200).json({ ok: true, updated_at: updated.updated_at, syncRev: nextExtras.syncRev });
    }

    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Internal sync error' });
  }
}
