import { supabase } from '../lib/supabaseClient';
import { readLocalDb, writeLocalDb, uid } from '../lib/localDb';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (v) => UUID_RE.test(String(v || ''));
const isDemoId = (v) => String(v || '').startsWith('demo-');
const isExplicitDemoUser = (user) =>
  Boolean(user && typeof user.id === 'string' && isDemoId(user.id));
const isPermissionError = (err) =>
  Boolean(err && (err.code === '42501' || err.status === 403 || /permission denied|row-level security/i.test(String(err.message || ''))));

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

export async function listReviews(providerId = null, projectId = null, options = {}) {
  const ctx = await resolveSessionContext(options?.user, { requireUser: false });
  if (ctx.mode === 'error') {
    return {
      data: [],
      error: ctx.error,
      code: ctx.code,
      permissionDenied: ctx.permissionDenied,
      source: supabase ? 'supabase' : 'error',
    };
  }

  if (!supabase) {
    let all = readLocalDb().reviews || [];
    if (providerId) all = all.filter(r => r.provider_id === providerId);
    if (projectId) all = all.filter(r => r.project_id === projectId);
    return { data: all, error: null, source: 'demo' };
  }

  // Açık demo değerlendirmeleri yalnızca gerçek Supabase oturumu YOKKEN okunabilir
  if (ctx.mode === 'demo' && (options?.demo === true || isDemoId(providerId) || isDemoId(projectId))) {
    let all = readLocalDb().reviews || [];
    if (providerId) all = all.filter(r => r.provider_id === providerId);
    if (projectId) all = all.filter(r => r.project_id === projectId);
    return { data: all, error: null, source: 'demo' };
  }

  if ((providerId && !isUuid(providerId)) || (projectId && !isUuid(projectId))) {
    return {
      data: [],
      error: 'Geçersiz sağlayıcı veya proje kimliği.',
      code: 'VALIDATION_ERROR',
      permissionDenied: true,
      source: 'supabase',
    };
  }

  try {
    let q = supabase
      .from('reviews')
      .select('id, project_id, reviewer_id, provider_id, rating, comment, created_at')
      .order('created_at', { ascending: false });
    if (providerId) q = q.eq('provider_id', providerId);
    if (projectId) q = q.eq('project_id', projectId);

    const { data, error } = await q;
    if (error) {
      return {
        data: [],
        error: isPermissionError(error)
          ? 'Değerlendirmeleri görüntüleme yetkiniz yok.'
          : (error.message || 'Değerlendirmeler yüklenemedi.'),
        code: error.code || 'SUPABASE_ERROR',
        permissionDenied: isPermissionError(error),
        source: 'supabase',
      };
    }

    const rows = Array.isArray(data) ? data : [];
    const reviewerIds = [...new Set(rows.map(r => r.reviewer_id).filter(isUuid))];
    const nameMap = new Map();
    if (reviewerIds.length > 0) {
      const { data: profiles } = await supabase
        .from('user_profiles')
        .select('user_id, full_name')
        .in('user_id', reviewerIds);
      if (Array.isArray(profiles)) {
        profiles.forEach(p => nameMap.set(p.user_id, p.full_name));
      }
    }

    return {
      data: rows.map(r => ({ ...r, reviewer_name: nameMap.get(r.reviewer_id) || 'Müşteri' })),
      error: null,
      source: 'supabase',
    };
  } catch (err) {
    return {
      data: [],
      error: err?.message || 'Değerlendirmeler alınırken beklenmeyen bir hata oluştu.',
      code: 'NETWORK_OR_RUNTIME_ERROR',
      permissionDenied: false,
      source: 'supabase',
    };
  }
}

export async function createReview({ project_id, provider_id, provider_name, rating, comment } = {}, user) {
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

  if (!project_id || !provider_id) {
    return { data: null, error: 'Geçersiz proje veya hizmet veren kimliği.', code: 'VALIDATION_ERROR' };
  }

  const safeRating = Math.max(1, Math.min(5, parseInt(rating, 10) || 5));
  const safeComment = String(comment || '').trim();

  if (ctx.mode === 'supabase') {
    if (!isUuid(project_id) || !isUuid(provider_id)) {
      return {
        data: null,
        error: 'Aktif oturumda yalnızca geçerli UUID proje ve hizmet veren için değerlendirme yapılabilir.',
        code: 'VALIDATION_ERROR',
        permissionDenied: true,
        source: 'supabase',
      };
    }

    const row = {
      project_id,
      reviewer_id: ctx.sessionUserId,
      provider_id,
      rating: safeRating,
      comment: safeComment,
    };

    try {
      const { data, error } = await supabase
        .from('reviews')
        .insert(row)
        .select('id, project_id, reviewer_id, provider_id, rating, comment, created_at')
        .single();

      if (error || !data) {
        const permDenied = isPermissionError(error) || error?.code === 'PGRST116';
        const isDuplicate = error?.code === '23505';
        return {
          data: null,
          error: permDenied
            ? 'Bu proje için değerlendirme yazma yetkiniz yok (iş tamamlanmış ve teklif kabul edilmiş olmalıdır).'
            : isDuplicate
              ? 'Bu proje için zaten bir değerlendirme paylaştınız.'
              : (error?.message || 'Değerlendirme Supabase veritabanına kaydedilemedi.'),
          code: error?.code || 'SUPABASE_ERROR',
          permissionDenied: permDenied,
          source: 'supabase',
        };
      }

      return {
        data: { ...data, reviewer_name: user?.full_name || 'Müşteri' },
        error: null,
        source: 'supabase',
      };
    } catch (err) {
      return {
        data: null,
        error: err?.message || 'Değerlendirme kaydedilirken ağ hatası oluştu.',
        code: 'NETWORK_OR_RUNTIME_ERROR',
        permissionDenied: false,
        source: 'supabase',
      };
    }
  }

  // Açık demo modu: yalnızca demo-* kimliklerle yazılır
  if (!isDemoId(project_id) || !isDemoId(provider_id)) {
    if (!supabase) {
      return {
        data: null,
        error: 'Supabase istemcisi yapılandırılmamış; gerçek proje için değerlendirme kaydedilemez.',
        code: 'SUPABASE_NOT_CONFIGURED',
        permissionDenied: true,
        source: 'error',
      };
    }
    return {
      data: null,
      error: 'Gerçek proje için değerlendirme yazmak üzere aktif Supabase oturumu gereklidir.',
      code: 'SESSION_REQUIRED',
      permissionDenied: true,
      source: 'supabase',
    };
  }

  const now = new Date().toISOString();
  const reviewerId = isDemoId(user?.id) ? user.id : 'demo-customer-1';
  const db = readLocalDb();
  const prev = db.reviews.find(r => r.project_id === project_id && r.reviewer_id === reviewerId);
  const localRow = {
    id: prev?.id || `demo-rev-${uid()}`,
    project_id,
    reviewer_id: reviewerId,
    provider_id,
    rating: safeRating,
    comment: safeComment,
    provider_name: provider_name || prev?.provider_name || '',
    reviewer_name: user?.full_name || prev?.reviewer_name || 'Müşteri',
    created_at: prev?.created_at || now,
    updated_at: now,
  };
  db.reviews = db.reviews.filter(r => !(r.project_id === project_id && r.reviewer_id === reviewerId));
  db.reviews.unshift(localRow);
  const prov = db.users.find(u => u.id === provider_id);
  if (prov) {
    const pRevs = db.reviews.filter(r => r.provider_id === provider_id);
    prov.review_count = pRevs.length;
    prov.rating_avg = +(pRevs.reduce((s, r) => s + r.rating, 0) / pRevs.length).toFixed(2);
    prov.updated_at = now;
  }
  writeLocalDb(db);
  return { data: localRow, error: null, source: 'demo', updated: !!prev };
}
