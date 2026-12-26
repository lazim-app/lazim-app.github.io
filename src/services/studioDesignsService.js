// LAZIM 3B Tasarım Stüdyosu — Cihazlar Arası Bulut (Supabase) & Yerel Tasarım Kayıt Servisi
import { supabase } from '../lib/supabase';
import { scheduleCloudPush } from '../lib/cloudSync';

const LEGACY_STORAGE_KEY = 'lazim_saved_3d_designs_v1';
const USER_STORAGE_PREFIX = 'lazim_saved_3d_designs_v2_';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isRealSupabaseUser(user) {
  return Boolean(
    supabase &&
    user &&
    !user.isDemo &&
    typeof user.id === 'string' &&
    UUID_RE.test(user.id)
  );
}

function getStorageKey(user) {
  if (user && typeof user.id === 'string' && user.id.trim()) {
    return `${USER_STORAGE_PREFIX}${user.id.trim()}`;
  }
  return LEGACY_STORAGE_KEY;
}

function safeParseList(raw) {
  try {
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function readLocalDesigns(user = null) {
  try {
    const key = getStorageKey(user);
    const scoped = safeParseList(localStorage.getItem(key));
    if (key === LEGACY_STORAGE_KEY) return scoped;
    // Eski sürümden PC'de yerel olarak kalmış tasarımları kaybetmeden hesaba taşı
    const legacy = safeParseList(localStorage.getItem(LEGACY_STORAGE_KEY));
    if (!legacy.length) return scoped;
    const seen = new Set(scoped.map((d) => d.id));
    const merged = [...scoped, ...legacy.filter((d) => d && !seen.has(d.id))];
    return merged.slice(0, 24);
  } catch {
    return [];
  }
}

function writeLocalDesigns(list, user = null) {
  try {
    const key = getStorageKey(user);
    localStorage.setItem(key, JSON.stringify((list || []).slice(0, 24)));
    scheduleCloudPush(250);
  } catch {}
}

function clearLegacySyncedDesigns(migratedIds) {
  if (!migratedIds.size) return;
  try {
    const legacy = safeParseList(localStorage.getItem(LEGACY_STORAGE_KEY));
    const remaining = legacy.filter((d) => d && !migratedIds.has(d.id));
    if (remaining.length) {
      localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(remaining));
    } else {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    }
  } catch {}
}

function mapRemoteRow(r) {
  const payload = (r?.layouts_3d && r.layouts_3d.source === 'pro-studio-3d')
    ? r.layouts_3d
    : (r?.studio_config && r.studio_config.source === 'pro-studio-3d' ? r.studio_config : null);
  if (!payload) return null;
  return {
    id: r.id,
    title: r.title || payload.title || 'Kayıtlı Tasarım',
    roomName: r.room_type || payload.roomName || 'Salon',
    roomCfg: payload.roomCfg || r.studio_config?.roomCfg,
    archState: payload.archState || r.studio_config?.archState,
    items: Array.isArray(payload.items) ? payload.items : [],
    thumbnail: payload.thumbnail || '',
    updatedAt: r.updated_at || new Date().toISOString(),
    synced: true,
  };
}

function buildSupabasePayload(record, userId) {
  const studio3dBlob = {
    source: 'pro-studio-3d',
    title: record.title,
    roomName: record.roomName,
    roomCfg: record.roomCfg,
    archState: record.archState,
    items: record.items,
    thumbnail: record.thumbnail,
  };
  return {
    user_id: userId,
    title: record.title,
    room_type: record.roomName,
    studio_config: {
      source: 'pro-studio-3d',
      roomName: record.roomName,
      roomCfg: record.roomCfg,
      archState: record.archState,
    },
    layouts_3d: studio3dBlob,
  };
}

export async function listSavedDesigns(user) {
  const local = readLocalDesigns(user);
  if (!isRealSupabaseUser(user)) {
    return { data: local, source: 'local', error: null };
  }

  try {
    const { data, error } = await supabase
      .from('user_studio_projects')
      .select('id, title, room_type, studio_config, layouts_3d, updated_at')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false })
      .limit(24);

    if (error) {
      return { data: local, source: 'local', error: error.message };
    }

    const remote = (data || []).map(mapRemoteRow).filter(Boolean);
    const remoteKeys = new Set(remote.map((r) => `${r.title}::${r.roomName}`));
    const remoteIds = new Set(remote.map((r) => r.id));

    // Daha önce PC'de yerelde kalmış (buluta gitmemiş) tasarımları otomatik buluta eşitle
    const unsyncedLocal = local.filter(
      (d) => d && !d.synced && !remoteIds.has(d.id) && !remoteKeys.has(`${d.title}::${d.roomName}`)
    );

    const newlySynced = [];
    const migratedLegacyIds = new Set();
    for (const item of unsyncedLocal.slice(0, 6)) {
      try {
        const payload = buildSupabasePayload(item, user.id);
        const ins = await supabase
          .from('user_studio_projects')
          .insert(payload)
          .select('id, updated_at')
          .single();
        if (!ins.error && ins.data?.id) {
          newlySynced.push({
            ...item,
            id: ins.data.id,
            updatedAt: ins.data.updated_at || item.updatedAt,
            synced: true,
          });
          migratedLegacyIds.add(item.id);
        }
      } catch {}
    }

    if (migratedLegacyIds.size) clearLegacySyncedDesigns(migratedLegacyIds);

    // Başarısız olan yerel kayıtlar varsa koru, bulut kayıtlarıyla birleştir
    const stillLocal = unsyncedLocal.filter((d) => !migratedLegacyIds.has(d.id));
    const combined = [...newlySynced, ...remote, ...stillLocal]
      .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
      .slice(0, 24);

    writeLocalDesigns(combined, user);
    return { data: combined, source: 'supabase', error: null };
  } catch (err) {
    return { data: local, source: 'local', error: err?.message || 'Bulut yüklenemedi' };
  }
}

export async function saveStudioDesign(design, user) {
  const id = design.id || `dsg-${Date.now()}`;
  const record = {
    id,
    title: String(design.title || `${design.roomName || 'Oda'} Tasarımı`).trim(),
    roomName: design.roomName || 'Salon',
    roomCfg: design.roomCfg,
    archState: design.archState,
    items: Array.isArray(design.items) ? design.items : [],
    thumbnail: design.thumbnail || '',
    updatedAt: new Date().toISOString(),
    synced: false,
  };

  const prev = readLocalDesigns(user).filter((x) => x.id !== id);
  const nextLocal = [record, ...prev];
  writeLocalDesigns(nextLocal, user);

  if (!isRealSupabaseUser(user)) {
    return { data: record, list: nextLocal, synced: false, error: null };
  }

  try {
    const payload = buildSupabasePayload(record, user.id);
    const res = UUID_RE.test(id)
      ? await supabase
          .from('user_studio_projects')
          .update(payload)
          .eq('id', id)
          .eq('user_id', user.id)
          .select('id, updated_at')
          .single()
      : await supabase
          .from('user_studio_projects')
          .insert(payload)
          .select('id, updated_at')
          .single();

    if (res.error) {
      return { data: record, list: nextLocal, synced: false, error: res.error.message };
    }
    const syncedRec = { ...record, id: res.data.id, updatedAt: res.data.updated_at, synced: true };
    const merged = [syncedRec, ...prev.filter((x) => x.id !== res.data.id)];
    writeLocalDesigns(merged, user);
    return { data: syncedRec, list: merged, synced: true, error: null };
  } catch (err) {
    return { data: record, list: nextLocal, synced: false, error: err?.message || 'Bulut kaydı başarısız' };
  }
}

export async function deleteStudioDesign(id, user) {
  const nextLocal = readLocalDesigns(user).filter((x) => x.id !== id);
  writeLocalDesigns(nextLocal, user);
  clearLegacySyncedDesigns(new Set([id]));

  if (isRealSupabaseUser(user) && UUID_RE.test(String(id || ''))) {
    try {
      const { error } = await supabase
        .from('user_studio_projects')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);
      if (error) return { list: nextLocal, error: error.message };
    } catch (err) {
      return { list: nextLocal, error: err?.message || 'Silme hatası' };
    }
  }
  return { list: nextLocal, error: null };
}
