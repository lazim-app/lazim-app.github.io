import { supabase } from './supabaseClient';

const DEVICE_ID = 'dev-' + Math.random().toString(36).slice(2, 10);
const rawSetItem = Storage.prototype.setItem;

let pushTimer = null;
let pulling = false;
let pushing = false;
let pendingPush = false;
let pendingPull = false;
let lastSyncRev = 0;
let syncState = 'connecting';
let syncApiUnavailable = false;

const isStaticGithubPagesHost = () => {
  if (typeof window === 'undefined') return false;
  return /\.github\.io$/i.test(String(window.location?.hostname || ''));
};

const setStatus = (next) => {
  if (syncState === next) return;
  syncState = next;
  window.dispatchEvent(new CustomEvent('lazim-sync-status', { detail: syncState }));
};

export const getSyncStatus = () => syncState;

const safeParse = (k) => {
  try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; }
  catch { return null; }
};

// ID bazlı çakışmasız birleştirme (PC ve Mobil aynı anda yazsa bile veri kaybolmaz)
function mergeArrayById(remoteArr = [], localArr = []) {
  const map = new Map();
  (Array.isArray(remoteArr) ? remoteArr : []).forEach(item => {
    if (item?.id) map.set(item.id, item);
  });
  (Array.isArray(localArr) ? localArr : []).forEach(item => {
    if (!item?.id) return;
    const prev = map.get(item.id);
    if (!prev) {
      map.set(item.id, item);
    } else {
      const tRemote = Date.parse(prev.updated_at || prev.created_at || 0) || 0;
      const tLocal = Date.parse(item.updated_at || item.created_at || 0) || 0;
      map.set(item.id, tLocal >= tRemote ? { ...prev, ...item } : { ...item, ...prev });
    }
  });
  return [...map.values()].sort((a, b) => (Date.parse(b.created_at || 0) || 0) - (Date.parse(a.created_at || 0) || 0));
}

function mergeModularDb(remoteDb, localDb) {
  if (!remoteDb) return localDb;
  if (!localDb) return remoteDb;
  return {
    users: mergeArrayById(remoteDb.users, localDb.users),
    projects: mergeArrayById(remoteDb.projects, localDb.projects),
    proposals: mergeArrayById(remoteDb.proposals, localDb.proposals),
    messages: mergeArrayById(remoteDb.messages, localDb.messages).reverse(),
    reviews: mergeArrayById(remoteDb.reviews, localDb.reviews),
  };
}

function mergeChatThreads(remoteThreads, localThreads) {
  if (!remoteThreads) return localThreads;
  if (!localThreads) return remoteThreads;
  const out = {};
  const keys = new Set([...Object.keys(remoteThreads), ...Object.keys(localThreads)]);
  keys.forEach(k => {
    const rList = Array.isArray(remoteThreads[k]) ? remoteThreads[k] : [];
    const lList = Array.isArray(localThreads[k]) ? localThreads[k] : [];
    const seen = new Set();
    const merged = [];
    [...rList, ...lList].forEach(m => {
      if (!m || !m.text) return;
      const sig = m.id || `${m.senderRole || m.from}|${m.time}|${m.text}`;
      if (seen.has(sig)) return;
      seen.add(sig);
      merged.push(m);
    });
    merged.sort((a, b) => (a.at || 0) - (b.at || 0));
    out[k] = merged;
  });
  return out;
}

async function getAuthHeaders() {
  if (!supabase?.auth?.getSession) return null;
  try {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    return token ? { Authorization: `Bearer ${token}` } : null;
  } catch {
    return null;
  }
}

async function fetchWorkspaceRow() {
  if (syncApiUnavailable || isStaticGithubPagesHost()) {
    syncApiUnavailable = true;
    return null;
  }
  try {
    const authHeaders = await getAuthHeaders();
    if (!authHeaders) return null;
    const res = await fetch('/api/sync', {
      method: 'GET',
      headers: { Accept: 'application/json', ...authHeaders },
    });
    if (res.status === 404 || res.status === 405) {
      syncApiUnavailable = true;
      return null;
    }
    if (!res.ok) return null;
    const json = await res.json();
    return json?.row || null;
  } catch {
    return null;
  }
}

async function saveWorkspaceRow(payload) {
  if (syncApiUnavailable || isStaticGithubPagesHost()) {
    syncApiUnavailable = true;
    return { ok: false };
  }
  try {
    const authHeaders = await getAuthHeaders();
    if (!authHeaders) return { ok: false };
    const localModularDb = mergeModularDb(null, payload.modularDb);
    const localChatThreads = mergeChatThreads(null, payload.chatThreads);
    const nextPayload = {
      ...payload,
      ...(localModularDb ? { modularDb: localModularDb } : {}),
      ...(localChatThreads ? { chatThreads: localChatThreads } : {}),
    };
    const res = await fetch('/api/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify(nextPayload),
    });
    if (res.status === 404 || res.status === 405) {
      syncApiUnavailable = true;
      return { ok: false };
    }
    if (!res.ok) return { ok: false };
    return res.json();
  } catch {
    return { ok: false };
  }
}

export async function pullCloudSync() {
  if (pushing) { pendingPull = true; return false; }
  if (pulling) return false;
  pulling = true;
  try {
    const row = await fetchWorkspaceRow();
    if (!row) { setStatus('offline'); return false; }

    const ex = row.extras && typeof row.extras === 'object' ? row.extras : {};
    const remoteRev = Number(ex.syncRev) || Date.parse(row.updated_at) || 0;

    if (!ex.modularDb && !ex.chatThreads) {
      setStatus('live');
      pulling = false;
      scheduleCloudPush(80);
      return true;
    }

    if ((remoteRev && remoteRev === lastSyncRev) || ex.lastDevice === DEVICE_ID) {
      if (remoteRev) lastSyncRev = remoteRev;
      setStatus('live');
      return true;
    }
    lastSyncRev = remoteRev;

    let studioChanged = false;
    const prevLayouts = localStorage.getItem('mou-3d-v1') || '';
    const prevLight = localStorage.getItem('mou-3d-light-v1') || '';
    const prevApp = localStorage.getItem('oguz-uzun-ev-v1') || '';

    if (ex.modularDb) {
      const mergedDb = mergeModularDb(ex.modularDb, safeParse('lazim_modular_db_v1'));
      rawSetItem.call(localStorage, 'lazim_modular_db_v1', JSON.stringify(mergedDb));
    }
    if (ex.chatThreads) {
      const mergedChats = mergeChatThreads(ex.chatThreads, safeParse('lazim_chat_threads_v1'));
      rawSetItem.call(localStorage, 'lazim_chat_threads_v1', JSON.stringify(mergedChats));
    }
    if (ex.savedIdeas) rawSetItem.call(localStorage, 'lazim_saved_ideas_v1', JSON.stringify(ex.savedIdeas));
    if (ex.onDutyProviders) rawSetItem.call(localStorage, 'lazim_on_duty_providers_v1', JSON.stringify(ex.onDutyProviders));
    if (ex.marketState) rawSetItem.call(localStorage, 'lazim_market_v1', JSON.stringify(ex.marketState));
    if (ex.layouts3d) {
      const nextL = JSON.stringify(ex.layouts3d);
      if (nextL !== prevLayouts) {
        rawSetItem.call(localStorage, 'mou-3d-v1', nextL);
        studioChanged = true;
      }
    }
    if (row.light_prefs) {
      const nextLP = JSON.stringify(row.light_prefs);
      if (nextLP !== prevLight) {
        rawSetItem.call(localStorage, 'mou-3d-light-v1', nextLP);
        studioChanged = true;
      }
    }

    if (row.studio_config || row.cad_plan || row.cad_project) {
      const curApp = safeParse('oguz-uzun-ev-v1') || {};
      const nextApp = {
        ...curApp,
        cadPlan: row.cad_plan ?? curApp.cadPlan ?? null,
        cadProject: row.cad_project ?? curApp.cadProject ?? null,
        studio: { ...(curApp.studio || {}), ...(row.studio_config || {}), cadSpec: ex.cadSpec ?? curApp.studio?.cadSpec ?? null },
      };
      const nextAppStr = JSON.stringify(nextApp);
      if (nextAppStr !== prevApp) {
        rawSetItem.call(localStorage, 'oguz-uzun-ev-v1', nextAppStr);
        studioChanged = true;
      }
    }

    setStatus('live');
    window.dispatchEvent(new CustomEvent('lazim-cloud-sync', { detail: { rev: remoteRev, fromRemote: true, studioChanged } }));
    return true;
  } catch {
    setStatus('offline');
    return false;
  } finally {
    pulling = false;
  }
}

export async function pushCloudSync() {
  if (pushing) { pendingPush = true; return; }
  pushing = true;
  setStatus('saving');
  try {
    const payload = {
      deviceId: DEVICE_ID,
      modularDb: safeParse('lazim_modular_db_v1'),
      chatThreads: safeParse('lazim_chat_threads_v1'),
      savedIdeas: safeParse('lazim_saved_ideas_v1'),
      onDutyProviders: safeParse('lazim_on_duty_providers_v1'),
      marketState: safeParse('lazim_market_v1'),
      studioApp: safeParse('oguz-uzun-ev-v1'),
      layouts3d: safeParse('mou-3d-v1'),
      light3d: safeParse('mou-3d-light-v1'),
    };
    const out = await saveWorkspaceRow(payload);
    if (out?.ok) {
      if (out.syncRev) lastSyncRev = Number(out.syncRev);
      setStatus('live');
    } else {
      setStatus('offline');
    }
  } catch {
    setStatus('offline');
  } finally {
    pushing = false;
    if (pendingPush) {
      pendingPush = false;
      scheduleCloudPush(250);
    } else if (pendingPull) {
      pendingPull = false;
      pullCloudSync();
    }
  }
}

export function scheduleCloudPush(delayMs = 200) {
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => { pushCloudSync(); }, delayMs);
}

let started = false;
export function startCloudSync() {
  if (started || typeof window === 'undefined') return;
  started = true;

  if (isStaticGithubPagesHost()) {
    syncApiUnavailable = true;
    setStatus('offline');
    return;
  }

  pullCloudSync();

  window.addEventListener('message', (ev) => {
    if (ev.origin === window.location.origin && ev.data?.type === 'STUDIO_DIRTY') {
      scheduleCloudPush(380);
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') pullCloudSync();
  });
  window.addEventListener('focus', () => pullCloudSync());

  setInterval(() => {
    if (document.visibilityState === 'visible') pullCloudSync();
  }, 5000);
}
