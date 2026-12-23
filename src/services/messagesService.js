import { supabase } from '../lib/supabaseClient';
import { readLocalDb, writeLocalDb, uid } from '../lib/localDb';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const SAFE_MESSAGE_COLUMNS = 'id, project_id, sender_id, receiver_id, body, read_at, created_at';

const byOldest = (a, b) => (Date.parse(a.created_at || 0) || 0) - (Date.parse(b.created_at || 0) || 0);
const isUuid = (v) => UUID_RE.test(String(v || ''));
const isDemoId = (v) => String(v || '').startsWith('demo-');
const isExplicitDemoUser = (user) =>
  Boolean(user && typeof user.id === 'string' && isDemoId(user.id));
const isPermissionError = (err) =>
  Boolean(err && (err.code === '42501' || err.status === 403 || /permission denied|row-level security/i.test(String(err.message || ''))));

// Merkezi oturum ayrımı (v1.13.1):
//   - Supabase istemcisi yoksa gerçek UUID veya belirsiz kullanıcı otomatik demo sayılmaz.
//   - Demo yazma işlemleri YALNIZCA açık demo kimliğiyle (user.isDemo === true veya id 'demo-*') çalışır.
async function resolveSessionContext(passedUser, { requireUser = false } = {}) {
  if (!supabase) {
    if (requireUser) {
      if (isExplicitDemoUser(passedUser)) {
        return { mode: 'demo', sessionUserId: null, error: null };
      }
      if (passedUser && isUuid(passedUser.id)) {
        return {
          mode: 'error',
          sessionUserId: null,
          error: 'Supabase istemcisi yapılandırılmamış; gerçek kullanıcı işlemi yapılamaz.',
          code: 'SUPABASE_NOT_CONFIGURED',
          permissionDenied: true,
        };
      }
      return {
        mode: 'error',
        sessionUserId: null,
        error: 'Geçerli bir kullanıcı oturumu veya açık demo kullanıcı kimliği gereklidir.',
        code: 'INVALID_USER_CONTEXT',
        permissionDenied: true,
      };
    }

    if (passedUser !== undefined && passedUser !== null && !isExplicitDemoUser(passedUser)) {
      const isReal = isUuid(passedUser.id);
      return {
        mode: 'error',
        sessionUserId: null,
        error: isReal
          ? 'Supabase istemcisi yapılandırılmamış; gerçek kullanıcı işlemi yapılamaz.'
          : 'Geçersiz kullanıcı nesnesi; açık demo kimliği gereklidir.',
        code: isReal ? 'SUPABASE_NOT_CONFIGURED' : 'INVALID_USER_CONTEXT',
        permissionDenied: true,
      };
    }

    return { mode: 'demo', sessionUserId: null, error: null };
  }

  let sessionUserId = null;
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      return {
        mode: 'error',
        sessionUserId: null,
        error: 'Supabase oturumu doğrulanamadı.',
        code: 'SESSION_ERROR',
        permissionDenied: true,
      };
    }
    sessionUserId = data?.session?.user?.id || null;
  } catch (err) {
    return {
      mode: 'error',
      sessionUserId: null,
      error: err?.message || 'Supabase oturumu okunurken hata oluştu.',
      code: 'SESSION_ERROR',
      permissionDenied: true,
    };
  }

  if (sessionUserId) {
    if (requireUser) {
      if (!passedUser || !passedUser.id) {
        return {
          mode: 'error',
          sessionUserId,
          error: 'Aktif Supabase oturumunda kullanıcı nesnesi eksik; işlem engellendi.',
          code: 'SESSION_USER_MISSING',
          permissionDenied: true,
        };
      }
      if (isExplicitDemoUser(passedUser) || passedUser.isDemo === true || !isUuid(passedUser.id)) {
        return {
          mode: 'error',
          sessionUserId,
          error: 'Aktif Supabase oturumu açıkken demo kullanıcı nesnesi ile işlem yapılamaz.',
          code: 'SESSION_DEMO_MISMATCH',
          permissionDenied: true,
        };
      }
      if (passedUser.id !== sessionUserId) {
        return {
          mode: 'error',
          sessionUserId,
          error: 'Gönderilen kullanıcı kimliği aktif oturum kimliğiyle uyuşmuyor.',
          code: 'SESSION_USER_MISMATCH',
          permissionDenied: true,
        };
      }
    } else if (passedUser !== undefined && passedUser !== null) {
      if (isExplicitDemoUser(passedUser) || passedUser.isDemo === true || !isUuid(passedUser.id) || passedUser.id !== sessionUserId) {
        return {
          mode: 'error',
          sessionUserId,
          error: 'Aktif Supabase oturumu ile tutarsız kullanıcı nesnesi gönderildi.',
          code: 'SESSION_USER_MISMATCH',
          permissionDenied: true,
        };
      }
    }

    return { mode: 'supabase', sessionUserId, error: null };
  }

  if (requireUser) {
    if (isExplicitDemoUser(passedUser)) {
      return { mode: 'demo', sessionUserId: null, error: null };
    }
    if (passedUser && isUuid(passedUser.id)) {
      return {
        mode: 'error',
        sessionUserId: null,
        error: 'Gerçek kullanıcı işlemi için aktif Supabase oturumu gereklidir.',
        code: 'SESSION_REQUIRED',
        permissionDenied: true,
      };
    }
    return {
      mode: 'error',
      sessionUserId: null,
      error: 'Oturum açık değil; yazma işlemi için açık demo kullanıcı kimliği gereklidir.',
      code: 'INVALID_USER_CONTEXT',
      permissionDenied: true,
    };
  }

  if (passedUser !== undefined && passedUser !== null && !isExplicitDemoUser(passedUser)) {
    const isReal = isUuid(passedUser.id);
    return {
      mode: 'error',
      sessionUserId: null,
      error: isReal
        ? 'Gerçek kullanıcı işlemi için aktif Supabase oturumu gereklidir.'
        : 'Geçersiz kullanıcı nesnesi.',
      code: isReal ? 'SESSION_REQUIRED' : 'INVALID_USER_CONTEXT',
      permissionDenied: true,
    };
  }

  return { mode: 'demo', sessionUserId: null, error: null };
}

async function fetchSenderProfileNames(senderIds = []) {
  const uniqueIds = [...new Set(senderIds.filter(isUuid))];
  const map = new Map();
  if (!supabase || uniqueIds.length === 0) return map;
  const { data, error } = await supabase
    .from('user_profiles')
    .select('user_id, full_name')
    .in('user_id', uniqueIds);
  if (!error && Array.isArray(data)) {
    for (const p of data) {
      map.set(p.user_id, p.full_name);
    }
  }
  return map;
}

export async function listMessages(projectId, user) {
  if (!projectId) {
    return { data: [], error: null, source: supabase ? 'supabase' : 'demo' };
  }

  const ctx = await resolveSessionContext(user, { requireUser: false });
  if (ctx.mode === 'error') {
    return { data: [], error: ctx.error, code: ctx.code, permissionDenied: ctx.permissionDenied, source: supabase ? 'supabase' : 'error' };
  }

  if (ctx.mode === 'supabase') {
    if (!isUuid(projectId)) {
      return {
        data: [],
        error: 'Aktif oturumda yalnızca geçerli UUID proje mesajları görüntülenebilir.',
        code: 'VALIDATION_ERROR',
        permissionDenied: true,
        source: 'supabase',
      };
    }

    try {
      const { data, error } = await supabase
        .from('messages')
        .select(SAFE_MESSAGE_COLUMNS)
        .eq('project_id', projectId)
        .order('created_at', { ascending: true });

      if (error) {
        return {
          data: [],
          error: isPermissionError(error)
            ? 'Bu projenin mesajlarını görüntüleme yetkiniz yok.'
            : (error.message || 'Mesajlar yüklenemedi.'),
          code: error.code || 'SUPABASE_ERROR',
          permissionDenied: isPermissionError(error),
          source: 'supabase',
        };
      }

      const rows = Array.isArray(data) ? data : [];
      const senderMap = await fetchSenderProfileNames(rows.map((m) => m.sender_id));
      const mapped = rows.map((m) => ({
        ...m,
        sender_name: senderMap.get(m.sender_id) || 'Kullanıcı',
      }));

      return { data: mapped.sort(byOldest), error: null, source: 'supabase' };
    } catch (err) {
      return {
        data: [],
        error: err?.message || 'Mesajlar alınırken ağ hatası oluştu.',
        code: 'NETWORK_OR_RUNTIME_ERROR',
        permissionDenied: false,
        source: 'supabase',
      };
    }
  }

  // Demo modu: yalnızca açık demo proje kimliği ('demo-*') localDb üzerinden okunabilir
  if (!isDemoId(projectId)) {
    if (!supabase) {
      return {
        data: [],
        error: 'Supabase istemcisi yapılandırılmamış; gerçek proje mesajları okunamaz.',
        code: 'SUPABASE_NOT_CONFIGURED',
        permissionDenied: true,
        source: 'error',
      };
    }
    return {
      data: [],
      error: 'Proje mesajlarını görüntülemek için aktif Supabase oturumu gereklidir.',
      code: 'SESSION_REQUIRED',
      permissionDenied: true,
      source: 'supabase',
    };
  }

  const local = (readLocalDb().messages || []).filter((m) => m.project_id === projectId);
  return { data: [...local].sort(byOldest), error: null, source: 'demo' };
}

export async function sendMessage({ project_id, receiver_id, body }, user) {
  const ctx = await resolveSessionContext(user, { requireUser: true });
  if (ctx.mode === 'error') {
    return {
      data: null,
      error: ctx.error,
      code: ctx.code,
      permissionDenied: ctx.permissionDenied,
      source: supabase ? 'supabase' : 'error',
    };
  }

  const cleanBody = String(body || '').trim();
  if (!cleanBody) {
    return { data: null, error: 'Boş mesaj gönderilemez.', code: 'VALIDATION_ERROR' };
  }

  if (ctx.mode === 'supabase') {
    if (!isUuid(project_id) || !isUuid(receiver_id)) {
      return {
        data: null,
        error: 'Mesaj göndermek için geçerli proje ve alıcı kimliği gereklidir.',
        code: 'VALIDATION_ERROR',
        permissionDenied: false,
        source: 'supabase',
      };
    }

    const row = {
      project_id,
      sender_id: ctx.sessionUserId,
      receiver_id,
      body: cleanBody,
    };

    try {
      const { data, error } = await supabase
        .from('messages')
        .insert(row)
        .select(SAFE_MESSAGE_COLUMNS)
        .single();

      if (error || !data) {
        return {
          data: null,
          error: isPermissionError(error)
            ? 'Bu projede seçilen kullanıcıya mesaj gönderme yetkiniz yok.'
            : (error?.message || 'Mesaj gönderilemedi.'),
          code: error?.code || 'SUPABASE_ERROR',
          permissionDenied: isPermissionError(error),
          source: 'supabase',
        };
      }

      return {
        data: { ...data, sender_name: user?.full_name || 'Siz' },
        error: null,
        source: 'supabase',
      };
    } catch (err) {
      return {
        data: null,
        error: err?.message || 'Mesaj gönderilirken ağ hatası oluştu.',
        code: 'NETWORK_OR_RUNTIME_ERROR',
        permissionDenied: false,
        source: 'supabase',
      };
    }
  }

  // Demo modu: yalnızca açık demo kullanıcı + açık demo proje + açık demo alıcı kimliğiyle ('demo-*') çalışır
  if (!isDemoId(project_id)) {
    return {
      data: null,
      error: 'Demo modunda yalnızca demo projelerine mesaj gönderilebilir.',
      code: 'INVALID_DEMO_ID',
      permissionDenied: true,
      source: 'demo',
    };
  }

  if (!isDemoId(receiver_id)) {
    return {
      data: null,
      error: 'Demo modunda geçerli bir demo alıcı kimliği gereklidir.',
      code: 'INVALID_DEMO_RECEIVER',
      permissionDenied: true,
      source: 'demo',
    };
  }

  const db = readLocalDb();
  const localRow = {
    id: `demo-msg-${uid()}`,
    project_id,
    sender_id: user.id,
    receiver_id,
    body: cleanBody,
    read_at: null,
    sender_name: user?.full_name || 'Siz',
    created_at: new Date().toISOString(),
  };
  db.messages.push(localRow);
  writeLocalDb(db);
  return { data: localRow, error: null, source: 'demo' };
}

// Alıcı için yalnızca read_at güncellemesi (body/sender/receiver/project_id asla değiştirilmez)
export async function markMessageRead(messageId, user) {
  if (!messageId) {
    return { data: null, error: 'Geçersiz mesaj kimliği.', code: 'VALIDATION_ERROR' };
  }

  const ctx = await resolveSessionContext(user, { requireUser: true });
  if (ctx.mode === 'error') {
    return {
      data: null,
      error: ctx.error,
      code: ctx.code,
      permissionDenied: ctx.permissionDenied,
      source: supabase ? 'supabase' : 'error',
    };
  }

  const readAt = new Date().toISOString();

  if (ctx.mode === 'supabase') {
    if (!isUuid(messageId)) {
      return {
        data: null,
        error: 'Aktif oturumda demo mesaj güncellenemez.',
        code: 'VALIDATION_ERROR',
        permissionDenied: true,
        source: 'supabase',
      };
    }

    try {
      const { data, error } = await supabase
        .from('messages')
        .update({ read_at: readAt })
        .eq('id', messageId)
        .select(SAFE_MESSAGE_COLUMNS)
        .single();

      if (error || !data) {
        const permDenied = isPermissionError(error) || error?.code === 'PGRST116';
        return {
          data: null,
          error: permDenied
            ? 'Yalnızca kendi aldığınız mesajın okundu bilgisini güncelleyebilirsiniz.'
            : (error?.message || 'Okundu bilgisi güncellenemedi.'),
          code: error?.code || 'SUPABASE_ERROR',
          permissionDenied: permDenied,
          source: 'supabase',
        };
      }

      return { data, error: null, source: 'supabase' };
    } catch (err) {
      return {
        data: null,
        error: err?.message || 'Okundu bilgisi güncellenirken ağ hatası oluştu.',
        code: 'NETWORK_OR_RUNTIME_ERROR',
        permissionDenied: false,
        source: 'supabase',
      };
    }
  }

  // Demo modu: yalnızca açık demo mesaj kimliği ('demo-*') ve geçerli demo alıcı kimliğiyle güncellenebilir
  if (!isDemoId(messageId)) {
    if (!supabase) {
      return {
        data: null,
        error: 'Supabase istemcisi yapılandırılmamış; gerçek mesaj güncellenemez.',
        code: 'SUPABASE_NOT_CONFIGURED',
        permissionDenied: true,
        source: 'error',
      };
    }
    return {
      data: null,
      error: 'Okundu bilgisini güncellemek için aktif Supabase oturumu gereklidir.',
      code: 'SESSION_REQUIRED',
      permissionDenied: true,
      source: 'supabase',
    };
  }

  if (!isDemoId(user?.id)) {
    return {
      data: null,
      error: 'Demo mesajını okundu işaretlemek için geçerli demo kullanıcı kimliği gereklidir.',
      code: 'INVALID_USER_CONTEXT',
      permissionDenied: true,
      source: 'demo',
    };
  }

  const db = readLocalDb();
  const msg = (db.messages || []).find((m) => m.id === messageId);
  if (!msg) {
    return { data: null, error: 'Demo mesajı bulunamadı.', code: 'NOT_FOUND', source: 'demo' };
  }
  if (msg.receiver_id !== user.id) {
    return {
      data: null,
      error: 'Yalnızca kendi aldığınız mesajın okundu bilgisini güncelleyebilirsiniz.',
      code: 'PERMISSION_DENIED',
      permissionDenied: true,
      source: 'demo',
    };
  }
  msg.read_at = readAt;
  writeLocalDb(db);
  return { data: msg, error: null, source: 'demo' };
}
