import { supabase } from '../lib/supabaseClient';
import { readLocalDb, writeLocalDb, uid } from '../lib/localDb';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_SERVICE_MODES = new Set(['cad', 'urgent', 'home_service', 'service']);
const VALID_PROJECT_STATUSES = new Set(['open', 'in_progress', 'completed', 'cancelled']);

// v1.13 SQL sütun yetkileriyle birebir uyumlu 16 güvenli listeleme sütunu
// (cad_data ve studio_3d_data KESİNLİKLE bu listede yer almaz)
export const SAFE_PROJECT_COLUMNS = [
  'id',
  'customer_id',
  'title',
  'description',
  'category',
  'city',
  'district',
  'room_type',
  'service_mode',
  'area_m2',
  'budget_min',
  'budget_max',
  'ral_code',
  'status',
  'created_at',
  'updated_at',
].join(', ');

const byNewest = (a, b) => (Date.parse(b.created_at || 0) || 0) - (Date.parse(a.created_at || 0) || 0);
const isUuid = (v) => UUID_RE.test(String(v || ''));
const isDemoId = (v) => String(v || '').startsWith('demo-');
const isExplicitDemoUser = (user) =>
  Boolean(user && typeof user.id === 'string' && isDemoId(user.id));
const isPermissionError = (err) =>
  Boolean(err && (err.code === '42501' || err.status === 403 || /permission denied|row-level security/i.test(String(err.message || ''))));

// Merkezi oturum ayrımı (v1.13.1):
//   - Supabase istemcisi yoksa gerçek UUID veya belirsiz kullanıcı otomatik demo sayılmaz.
//   - Demo yazma işlemleri YALNIZCA açık demo kimliğiyle (user.isDemo === true veya id 'demo-*') çalışır.
//   - Gerçek yetkilendirme PostgreSQL RLS tarafından yapılır; istemci tarafı getSession() ek ağ isteği
//     oluşturmadan oturum-demo karışmasını engeller.
async function resolveSessionContext(passedUser, { requireUser = false } = {}) {
  // 1. Supabase istemcisi yapılandırılmamışsa: yalnızca açık demo kullanıcıya izin ver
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

  // 2. Supabase istemcisi mevcut: gerçek oturumu doğrudan Supabase'ten oku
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

  // 3. Aktif gerçek Supabase oturumu varsa ASLA localDb/demo moduna düşülmez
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

  // 4. Aktif Supabase oturumu YOK: yazma işlemlerinde YALNIZCA açık demo kullanıcı kabul edilir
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

async function fetchPublicProfileNames(userIds = []) {
  const uniqueIds = [...new Set(userIds.filter(isUuid))];
  const map = new Map();
  if (!supabase || uniqueIds.length === 0) return map;
  const { data, error } = await supabase
    .from('user_profiles')
    .select('user_id, full_name')
    .in('user_id', uniqueIds);
  if (!error && Array.isArray(data)) {
    for (const p of data) {
      map.set(p.user_id, p);
    }
  }
  return map;
}

export async function listProjects(options = {}) {
  const ctx = await resolveSessionContext(options?.user, { requireUser: false });
  if (ctx.mode === 'error') {
    return { data: [], error: ctx.error, code: ctx.code, permissionDenied: ctx.permissionDenied, source: supabase ? 'supabase' : 'error' };
  }

  if (!supabase) {
    const local = readLocalDb().projects || [];
    return { data: [...local].sort(byNewest), error: null, source: 'demo' };
  }

  // Açık demo listelemesi yalnızca gerçek Supabase oturumu YOKKEN geçerlidir
  if (ctx.mode === 'demo' && options?.demo === true) {
    const local = readLocalDb().projects || [];
    return { data: [...local].sort(byNewest), error: null, source: 'demo' };
  }

  try {
    const tableOrView = ctx.mode === 'supabase' ? 'projects' : 'public_open_projects';
    const { data, error } = await supabase
      .from(tableOrView)
      .select(SAFE_PROJECT_COLUMNS)
      .order('created_at', { ascending: false });

    if (error) {
      return {
        data: [],
        error: error.message || 'Projeler yüklenemedi.',
        code: error.code || 'SUPABASE_ERROR',
        permissionDenied: isPermissionError(error),
        source: 'supabase',
      };
    }

    const rows = Array.isArray(data) ? data : [];
    const profileMap = await fetchPublicProfileNames(rows.map((p) => p.customer_id));
    const mapped = rows.map((p) => {
      const prof = profileMap.get(p.customer_id);
      return {
        ...p,
        customer_name: prof?.full_name || 'Müşteri',
      };
    });

    return { data: mapped.sort(byNewest), error: null, source: 'supabase' };
  } catch (err) {
    return {
      data: [],
      error: err?.message || 'Projeler alınırken beklenmeyen bir hata oluştu.',
      code: 'NETWORK_OR_RUNTIME_ERROR',
      permissionDenied: false,
      source: 'supabase',
    };
  }
}

// Yetkili kullanıcılar (proje sahibi, aktif onaylı provider/architect, admin) için CAD/3B veri RPC'si
export async function getProjectCadData(projectId) {
  if (!projectId) {
    return { data: null, error: 'Geçersiz proje kimliği.', code: 'VALIDATION_ERROR', permissionDenied: false };
  }

  const ctx = await resolveSessionContext(undefined, { requireUser: false });
  if (ctx.mode === 'error') {
    return { data: null, error: ctx.error, code: ctx.code, permissionDenied: ctx.permissionDenied, source: supabase ? 'supabase' : 'error' };
  }

  // Demo CAD erişimi YALNIZCA aktif Supabase oturumu yokken VE açık demo proje kimliğiyle ('demo-*') yapılabilir
  if (ctx.mode === 'demo') {
    if (isDemoId(projectId)) {
      const found = (readLocalDb().projects || []).find((p) => p.id === projectId);
      return {
        data: found ? { project_id: found.id, cad_data: found.cad_data || null, studio_3d_data: found.studio_3d_data || null } : null,
        error: found ? null : 'Demo projesi bulunamadı.',
        source: 'demo',
      };
    }
    if (!supabase) {
      return {
        data: null,
        error: 'Supabase istemcisi yapılandırılmamış; gerçek proje CAD verisi okunamaz.',
        code: 'SUPABASE_NOT_CONFIGURED',
        permissionDenied: true,
        source: 'error',
      };
    }
    return {
      data: null,
      error: 'Gerçek proje CAD verisine erişmek için aktif Supabase oturumu gereklidir.',
      code: 'SESSION_REQUIRED',
      permissionDenied: true,
      source: 'supabase',
    };
  }

  if (!isUuid(projectId)) {
    return {
      data: null,
      error: 'Aktif oturumda yalnızca geçerli UUID proje kimliği ile CAD verisi istenebilir.',
      code: 'VALIDATION_ERROR',
      permissionDenied: true,
      source: 'supabase',
    };
  }

  try {
    const { data, error } = await supabase.rpc('get_project_cad_data', { p_project_id: projectId });
    if (error) {
      return {
        data: null,
        error: isPermissionError(error)
          ? 'Bu projenin CAD/3B verilerine erişim yetkiniz yok.'
          : (error.message || 'CAD verisi alınamadı.'),
        code: error.code || 'SUPABASE_ERROR',
        permissionDenied: isPermissionError(error),
        source: 'supabase',
      };
    }
    const row = Array.isArray(data) ? (data[0] || null) : (data || null);
    return { data: row, error: null, permissionDenied: false, source: 'supabase' };
  } catch (err) {
    return {
      data: null,
      error: err?.message || 'CAD verisi alınırken hata oluştu.',
      code: 'NETWORK_OR_RUNTIME_ERROR',
      permissionDenied: false,
      source: 'supabase',
    };
  }
}

export async function createProject(payload = {}, user) {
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

  const title = String(payload.title || '').trim();
  if (title.length < 3) {
    return { data: null, error: 'Proje başlığı en az 3 karakter olmalıdır.', code: 'VALIDATION_ERROR' };
  }

  const hasCadPayload = Boolean(payload.cad_data || payload.studio_3d_data);
  const requestedMode = String(payload.service_mode || '').trim();
  const service_mode = VALID_SERVICE_MODES.has(requestedMode)
    ? requestedMode
    : (hasCadPayload ? 'cad' : 'service');

  const rawArea = payload.area_m2 === '' || payload.area_m2 === null || payload.area_m2 === undefined
    ? (service_mode === 'cad' ? NaN : 0)
    : Number(payload.area_m2);

  if (service_mode === 'cad') {
    if (!Number.isFinite(rawArea) || rawArea <= 0 || rawArea > 99999.99) {
      return {
        data: null,
        error: 'CAD projelerinde 0 ile 99.999,99 arasında geçerli bir alan (m²) zorunludur.',
        code: 'VALIDATION_ERROR',
      };
    }
  } else if (!Number.isFinite(rawArea) || rawArea < 0 || rawArea > 99999.99) {
    return {
      data: null,
      error: 'Geçersiz alan (m²) değeri.',
      code: 'VALIDATION_ERROR',
    };
  }

  const area_m2 = Number(rawArea.toFixed(2));
  const budget_min = Math.max(0, Number(payload.budget_min) || 0);
  const budget_max = Math.max(0, Number(payload.budget_max) || 0);

  if (ctx.mode === 'supabase') {
    const row = {
      customer_id: ctx.sessionUserId,
      title,
      description: String(payload.description || '').trim(),
      category: payload.category || 'Tadilat & Dekorasyon',
      city: payload.city || 'İstanbul',
      district: payload.district || '',
      room_type: payload.room_type || 'Salon',
      service_mode,
      area_m2,
      budget_min,
      budget_max,
      ral_code: payload.ral_code || '',
      cad_data: service_mode === 'cad' ? (payload.cad_data || null) : null,
      studio_3d_data: service_mode === 'cad' ? (payload.studio_3d_data || null) : null,
      status: 'open',
    };

    try {
      const { data, error } = await supabase
        .from('projects')
        .insert(row)
        .select(SAFE_PROJECT_COLUMNS)
        .single();

      if (error || !data) {
        return {
          data: null,
          error: isPermissionError(error)
            ? 'Proje oluşturma yetkiniz yok.'
            : (error?.message || 'Proje Supabase veritabanına kaydedilemedi.'),
          code: error?.code || 'SUPABASE_ERROR',
          permissionDenied: isPermissionError(error),
          source: 'supabase',
        };
      }

      return {
        data: { ...data, customer_name: user?.full_name || 'Müşteri' },
        error: null,
        source: 'supabase',
      };
    } catch (err) {
      return {
        data: null,
        error: err?.message || 'Proje kaydedilirken ağ hatası oluştu.',
        code: 'NETWORK_OR_RUNTIME_ERROR',
        permissionDenied: false,
        source: 'supabase',
      };
    }
  }

  // Açık demo modu: yeni demo projeler her zaman 'demo-' ön ekiyle oluşturulur
  const db = readLocalDb();
  const localRow = {
    id: `demo-proj-${uid()}`,
    customer_id: isDemoId(user?.id) ? user.id : 'demo-customer-1',
    title,
    description: String(payload.description || '').trim(),
    category: payload.category || 'Tadilat & Dekorasyon',
    city: payload.city || 'İstanbul',
    district: payload.district || '',
    room_type: payload.room_type || 'Salon',
    service_mode,
    area_m2,
    budget_min,
    budget_max,
    ral_code: payload.ral_code || '',
    cad_data: service_mode === 'cad' ? (payload.cad_data || null) : null,
    studio_3d_data: service_mode === 'cad' ? (payload.studio_3d_data || null) : null,
    status: 'open',
    customer_name: user?.full_name || 'Siz',
    created_at: new Date().toISOString(),
  };
  db.projects.unshift(localRow);
  writeLocalDb(db);
  return { data: localRow, error: null, source: 'demo' };
}

export async function updateProjectStatus(projectId, status, user) {
  if (!projectId || !VALID_PROJECT_STATUSES.has(status)) {
    return { data: null, error: 'Geçersiz proje kimliği veya durum değeri.', code: 'VALIDATION_ERROR' };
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

  if (ctx.mode === 'supabase') {
    if (!isUuid(projectId)) {
      return {
        data: null,
        error: 'Aktif oturumda demo proje durumu güncellenemez.',
        code: 'VALIDATION_ERROR',
        permissionDenied: true,
        source: 'supabase',
      };
    }

    try {
      const { data, error } = await supabase
        .from('projects')
        .update({ status })
        .eq('id', projectId)
        .select(SAFE_PROJECT_COLUMNS)
        .single();

      if (error || !data) {
        const permDenied = isPermissionError(error) || error?.code === 'PGRST116';
        return {
          data: null,
          error: permDenied
            ? 'Bu projenin durumunu güncelleme yetkiniz yok.'
            : (error?.message || 'Proje durumu güncellenemedi.'),
          code: error?.code || 'SUPABASE_ERROR',
          permissionDenied: permDenied,
          source: 'supabase',
        };
      }

      return { data, error: null, source: 'supabase' };
    } catch (err) {
      return {
        data: null,
        error: err?.message || 'Proje durumu güncellenirken ağ hatası oluştu.',
        code: 'NETWORK_OR_RUNTIME_ERROR',
        permissionDenied: false,
        source: 'supabase',
      };
    }
  }

  // Demo modu: yalnızca açık demo proje kimliği ('demo-*') güncellenebilir; UUID reddedilir
  if (!isDemoId(projectId)) {
    if (!supabase) {
      return {
        data: null,
        error: 'Supabase istemcisi yapılandırılmamış; gerçek proje durumu güncellenemez.',
        code: 'SUPABASE_NOT_CONFIGURED',
        permissionDenied: true,
        source: 'error',
      };
    }
    return {
      data: null,
      error: 'Proje durumunu güncellemek için aktif Supabase oturumu gereklidir.',
      code: 'SESSION_REQUIRED',
      permissionDenied: true,
      source: 'supabase',
    };
  }

  const now = new Date().toISOString();
  const db = readLocalDb();
  const p = db.projects.find((x) => x.id === projectId);
  if (!p) {
    return { data: null, error: 'Demo projesi bulunamadı.', code: 'NOT_FOUND', source: 'demo' };
  }
  p.status = status;
  p.updated_at = now;
  writeLocalDb(db);
  return { data: p, error: null, source: 'demo' };
}
