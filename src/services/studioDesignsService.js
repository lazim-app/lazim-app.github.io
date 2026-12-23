// LAZIM 3B Tasarım Stüdyosu — Tasarım Kaydetme, Listeleme & Tekrar Düzenleme Servisi
import { supabase } from '../lib/supabase';
import { scheduleCloudPush } from '../lib/cloudSync';

const STORAGE_KEY = 'lazim_saved_3d_designs_v1';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isRealSupabaseUser(user) {
  return Boolean(
    supabase &&
    user &&
    !user.isDemo &&
    typeof user.id === 'string' &&
    UUID_RE.test(user.id)
  );
}

export function readLocalDesigns() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function writeLocalDesigns(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 24)));
    scheduleCloudPush(250);
  } catch {}
}

export async function listSavedDesigns(user) {
  const local = readLocalDesigns();
  if (!isRealSupabaseUser(user)) {
    return { data: local, source: 'local', error: null };
  }
  try {
    const { data, error } = await supabase
      .from('user_studio_projects')
      .select('id, title, room_type, studio_3d_data, updated_at')
      .eq('owner_id', user.id)
      .order('updated_at', { ascending: false })
      .limit(24);
    if (error) return { data: local, source: 'local', error: error.message };
    const remote = (data || [])
      .filter((r) => r.studio_3d_data && r.studio_3d_data.source === 'pro-studio-3d')
      .map((r) => ({
        id: r.id,
        title: r.title || 'Kayıtlı Tasarım',
        roomName: r.room_type || r.studio_3d_data.roomName || 'Salon',
        roomCfg: r.studio_3d_data.roomCfg,
        archState: r.studio_3d_data.archState,
        items: r.studio_3d_data.items || [],
        thumbnail: r.studio_3d_data.thumbnail || '',
        updatedAt: r.updated_at,
        synced: true,
      }));
    return { data: remote.length ? remote : local, source: remote.length ? 'supabase' : 'local', error: null };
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

  const prev = readLocalDesigns().filter((x) => x.id !== id);
  const nextLocal = [record, ...prev];
  writeLocalDesigns(nextLocal);

  if (!isRealSupabaseUser(user)) {
    return { data: record, list: nextLocal, synced: false, error: null };
  }

  try {
    const payload = {
      owner_id: user.id,
      title: record.title,
      room_type: record.roomName,
      studio_3d_data: {
        source: 'pro-studio-3d',
        roomName: record.roomName,
        roomCfg: record.roomCfg,
        archState: record.archState,
        items: record.items,
        thumbnail: record.thumbnail,
      },
    };
    const res = UUID_RE.test(id)
      ? await supabase.from('user_studio_projects').update(payload).eq('id', id).eq('owner_id', user.id).select('id, updated_at').single()
      : await supabase.from('user_studio_projects').insert(payload).select('id, updated_at').single();

    if (res.error) {
      return { data: record, list: nextLocal, synced: false, error: res.error.message };
    }
    const syncedRec = { ...record, id: res.data.id, updatedAt: res.data.updated_at, synced: true };
    const merged = [syncedRec, ...prev.filter((x) => x.id !== res.data.id)];
    writeLocalDesigns(merged);
    return { data: syncedRec, list: merged, synced: true, error: null };
  } catch (err) {
    return { data: record, list: nextLocal, synced: false, error: err?.message || 'Bulut kaydı başarısız' };
  }
}

export async function deleteStudioDesign(id, user) {
  const nextLocal = readLocalDesigns().filter((x) => x.id !== id);
  writeLocalDesigns(nextLocal);

  if (isRealSupabaseUser(user) && UUID_RE.test(String(id || ''))) {
    try {
      const { error } = await supabase
        .from('user_studio_projects')
        .delete()
        .eq('id', id)
        .eq('owner_id', user.id);
      if (error) return { list: nextLocal, error: error.message };
    } catch (err) {
      return { list: nextLocal, error: err?.message || 'Silme hatası' };
    }
  }
  return { list: nextLocal, error: null };
}
