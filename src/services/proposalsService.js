import { supabase } from '../lib/supabaseClient';
import { readLocalDb, writeLocalDb, uid } from '../lib/localDb';

const byNewest = (a, b) => (Date.parse(b.updated_at || b.created_at || 0) || 0) - (Date.parse(a.updated_at || a.created_at || 0) || 0);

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

export async function listProposals(projectId = null, options = {}) {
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
    const allLocal = readLocalDb().proposals || [];
    const local = projectId ? allLocal.filter(x => x.project_id === projectId) : allLocal;
    return { data: [...local].sort(byNewest), error: null, source: 'demo' };
  }

  // Açık demo listelemesi yalnızca gerçek Supabase oturumu YOKKEN geçerlidir
  if (ctx.mode === 'demo') {
    if (options?.demo === true || isDemoId(projectId)) {
      const allLocal = readLocalDb().proposals || [];
      const local = projectId ? allLocal.filter(x => x.project_id === projectId) : allLocal;
      return { data: [...local].sort(byNewest), error: null, source: 'demo' };
    }
    if (projectId && !isUuid(projectId)) {
      return {
        data: [],
        error: 'Geçersiz proje kimliği.',
        code: 'VALIDATION_ERROR',
        permissionDenied: true,
        source: 'supabase',
      };
    }
    if (projectId && isUuid(projectId)) {
      return {
        data: [],
        error: 'Teklifleri görüntülemek için aktif Supabase oturumu gereklidir.',
        code: 'SESSION_REQUIRED',
        permissionDenied: true,
        source: 'supabase',
      };
    }
    // Oturum yok ve demo flag yoksa localDb demo verisi sızdırılmaz
    return { data: [], error: null, source: 'supabase' };
  }

  if (projectId && !isUuid(projectId)) {
    return {
      data: [],
      error: 'Aktif oturumda yalnızca geçerli UUID proje kimliği sorgulanabilir.',
      code: 'VALIDATION_ERROR',
      permissionDenied: true,
      source: 'supabase',
    };
  }

  try {
    let q = supabase
      .from('proposals')
      .select('id, project_id, provider_id, price, duration_days, note, status, created_at, updated_at')
      .order('created_at', { ascending: false });
    if (projectId) q = q.eq('project_id', projectId);
    const { data, error } = await q;

    if (error) {
      return {
        data: [],
        error: isPermissionError(error)
          ? 'Teklifleri görüntüleme yetkiniz yok.'
          : (error.message || 'Teklifler yüklenemedi.'),
        code: error.code || 'SUPABASE_ERROR',
        permissionDenied: isPermissionError(error),
        source: 'supabase',
      };
    }

    const rows = Array.isArray(data) ? data : [];
    const providerIds = [...new Set(rows.map(x => x.provider_id).filter(isUuid))];
    const profileMap = new Map();
    if (providerIds.length > 0) {
      const { data: profiles } = await supabase
        .from('user_profiles')
        .select('user_id, full_name, trade, verified, rating_avg')
        .in('user_id', providerIds);
      if (Array.isArray(profiles)) {
        profiles.forEach(p => profileMap.set(p.user_id, p));
      }
    }

    const mapped = rows.map(x => {
      const prof = profileMap.get(x.provider_id);
      return {
        ...x,
        provider_name: prof?.full_name || 'Hizmet Veren',
        provider_trade: prof?.trade || '',
        provider_verified: !!prof?.verified,
        provider_rating_avg: prof?.rating_avg ?? 0,
      };
    });

    return { data: mapped.sort(byNewest), error: null, source: 'supabase' };
  } catch (err) {
    return {
      data: [],
      error: err?.message || 'Teklifler alınırken beklenmeyen bir hata oluştu.',
      code: 'NETWORK_OR_RUNTIME_ERROR',
      permissionDenied: false,
      source: 'supabase',
    };
  }
}

export async function createProposal(payload = {}, user) {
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

  if (!payload?.project_id) {
    return { data: null, error: 'Geçersiz proje kimliği.', code: 'VALIDATION_ERROR' };
  }

  const price = Math.max(100, Number(payload.price) || 0);
  const duration_days = Math.max(1, Math.min(365, parseInt(payload.duration_days, 10) || 1));
  const note = String(payload.note || '').trim();

  if (ctx.mode === 'supabase') {
    if (!isUuid(payload.project_id)) {
      return {
        data: null,
        error: 'Aktif oturumda yalnızca geçerli UUID projeye teklif verilebilir.',
        code: 'VALIDATION_ERROR',
        permissionDenied: true,
        source: 'supabase',
      };
    }

    const row = {
      project_id: payload.project_id,
      provider_id: ctx.sessionUserId,
      price,
      duration_days,
      note,
      status: 'pending',
    };

    try {
      const { data, error } = await supabase
        .from('proposals')
        .upsert(row, { onConflict: 'project_id,provider_id' })
        .select('id, project_id, provider_id, price, duration_days, note, status, created_at, updated_at')
        .single();

      if (error || !data) {
        const permDenied = isPermissionError(error) || error?.code === 'PGRST116';
        return {
          data: null,
          error: permDenied
            ? 'Teklif verme yetkiniz yok veya onaylı hizmet veren rolünüz bulunmuyor.'
            : (error?.message || 'Teklif Supabase veritabanına kaydedilemedi.'),
          code: error?.code || 'SUPABASE_ERROR',
          permissionDenied: permDenied,
          source: 'supabase',
        };
      }

      return {
        data: {
          ...data,
          provider_name: user?.full_name || 'Hizmet Veren',
          provider_trade: user?.trade || '',
          provider_verified: !!user?.verified,
        },
        error: null,
        source: 'supabase',
      };
    } catch (err) {
      return {
        data: null,
        error: err?.message || 'Teklif gönderilirken ağ hatası oluştu.',
        code: 'NETWORK_OR_RUNTIME_ERROR',
        permissionDenied: false,
        source: 'supabase',
      };
    }
  }

  // Açık demo modu: yalnızca demo-* projelere teklif verilebilir
  if (!isDemoId(payload.project_id)) {
    if (!supabase) {
      return {
        data: null,
        error: 'Supabase istemcisi yapılandırılmamış; gerçek projeye teklif verilemez.',
        code: 'SUPABASE_NOT_CONFIGURED',
        permissionDenied: true,
        source: 'error',
      };
    }
    return {
      data: null,
      error: 'Gerçek projeye teklif vermek için aktif Supabase oturumu gereklidir.',
      code: 'SESSION_REQUIRED',
      permissionDenied: true,
      source: 'supabase',
    };
  }

  const now = new Date().toISOString();
  const providerId = isDemoId(user?.id) ? user.id : 'demo-provider-1';
  const db = readLocalDb();
  const prev = db.proposals.find(x => x.project_id === payload.project_id && x.provider_id === providerId);
  const localRow = {
    id: prev?.id || `demo-prop-${uid()}`,
    project_id: payload.project_id,
    provider_id: providerId,
    price,
    duration_days,
    note,
    status: 'pending',
    eta_label: payload.eta_label || prev?.eta_label || null,
    provider_name: user?.full_name || prev?.provider_name || 'Hizmet Veren',
    provider_trade: user?.trade || prev?.provider_trade || 'Uzman Hizmet Veren',
    provider_verified: user ? !!user.verified : !!prev?.provider_verified,
    created_at: prev?.created_at || now,
    updated_at: now,
  };
  db.proposals = db.proposals.filter(x => !(x.project_id === payload.project_id && x.provider_id === providerId));
  db.proposals.unshift(localRow);
  writeLocalDb(db);
  return { data: localRow, error: null, source: 'demo', updated: !!prev };
}

export async function acceptProposal(proposalId, projectId, user) {
  if (!proposalId || !projectId) {
    return { ok: false, data: null, error: 'Geçersiz teklif veya proje kimliği.', code: 'VALIDATION_ERROR' };
  }

  const ctx = await resolveSessionContext(user, { requireUser: true });
  if (ctx.mode === 'error') {
    return {
      ok: false,
      data: null,
      error: ctx.error,
      code: ctx.code,
      permissionDenied: ctx.permissionDenied,
      source: supabase ? 'supabase' : 'error',
    };
  }

  if (ctx.mode === 'supabase') {
    if (!isUuid(proposalId) || !isUuid(projectId)) {
      return {
        ok: false,
        data: null,
        error: 'Aktif oturumda yalnızca geçerli UUID teklif ve proje kabul edilebilir.',
        code: 'VALIDATION_ERROR',
        permissionDenied: true,
        source: 'supabase',
      };
    }

    try {
      // Adım 1: Seçilen teklifi kabul et (0 satır RLS reddini tespit etmek için select() zorunlu)
      const { data: accData, error: accErr } = await supabase
        .from('proposals')
        .update({ status: 'accepted' })
        .eq('id', proposalId)
        .eq('project_id', projectId)
        .select('id, project_id, provider_id, status, updated_at')
        .maybeSingle();

      if (accErr || !accData) {
        const permDenied = isPermissionError(accErr) || (!accErr && !accData);
        return {
          ok: false,
          partialFailure: false,
          failedStep: 'accept_proposal',
          data: null,
          error: permDenied
            ? 'Bu teklifi kabul etme yetkiniz yok veya teklif artık beklemede değil.'
            : (accErr?.message || 'Teklif kabul edilemedi.'),
          code: accErr?.code || (permDenied ? 'RLS_OR_ROW_NOT_UPDATED' : 'SUPABASE_ERROR'),
          permissionDenied: permDenied,
          source: 'supabase',
        };
      }

      // Adım 2: Aynı projedeki diğer bekleyen teklifleri reddet
      const { error: rejErr } = await supabase
        .from('proposals')
        .update({ status: 'rejected' })
        .eq('project_id', projectId)
        .neq('id', proposalId)
        .eq('status', 'pending');

      if (rejErr) {
        return {
          ok: false,
          partialFailure: true,
          failedStep: 'reject_other_proposals',
          data: null,
          error: rejErr.message || 'Diğer teklifler güncellenemedi (kısmi işlem).',
          code: rejErr.code || 'SUPABASE_ERROR',
          permissionDenied: isPermissionError(rejErr),
          source: 'supabase',
        };
      }

      // Adım 3: Projeyi in_progress durumuna al
      const { data: projData, error: projErr } = await supabase
        .from('projects')
        .update({ status: 'in_progress' })
        .eq('id', projectId)
        .select('id, status, updated_at')
        .maybeSingle();

      if (projErr || !projData) {
        const permDenied = isPermissionError(projErr) || (!projErr && !projData);
        return {
          ok: false,
          partialFailure: true,
          failedStep: 'update_project_status',
          data: null,
          error: permDenied
            ? 'Proje durumunu güncelleme yetkiniz yok (teklif kabul edildi ancak proje durumu güncellenemedi).'
            : (projErr?.message || 'Proje durumu güncellenemedi (kısmi işlem).'),
          code: projErr?.code || (permDenied ? 'RLS_OR_ROW_NOT_UPDATED' : 'SUPABASE_ERROR'),
          permissionDenied: permDenied,
          source: 'supabase',
        };
      }

      return {
        ok: true,
        data: { proposal: accData, project: projData },
        error: null,
        source: 'supabase',
      };
    } catch (err) {
      return {
        ok: false,
        partialFailure: false,
        data: null,
        error: err?.message || 'Teklif kabul edilirken ağ hatası oluştu.',
        code: 'NETWORK_OR_RUNTIME_ERROR',
        permissionDenied: false,
        source: 'supabase',
      };
    }
  }

  // Açık demo modu
  if (!isDemoId(projectId) || !isDemoId(proposalId)) {
    if (!supabase) {
      return {
        ok: false,
        data: null,
        error: 'Supabase istemcisi yapılandırılmamış; gerçek teklif kabul edilemez.',
        code: 'SUPABASE_NOT_CONFIGURED',
        permissionDenied: true,
        source: 'error',
      };
    }
    return {
      ok: false,
      data: null,
      error: 'Gerçek teklifi kabul etmek için aktif Supabase oturumu gereklidir.',
      code: 'SESSION_REQUIRED',
      permissionDenied: true,
      source: 'supabase',
    };
  }

  const now = new Date().toISOString();
  const db = readLocalDb();
  const targetProp = db.proposals.find(p => p.id === proposalId && p.project_id === projectId);
  const targetProj = db.projects.find(x => x.id === projectId);
  if (!targetProp || !targetProj) {
    return { ok: false, data: null, error: 'Demo teklif veya proje bulunamadı.', code: 'NOT_FOUND', source: 'demo' };
  }

  db.proposals.forEach(p => {
    if (p.project_id === projectId) {
      p.status = p.id === proposalId ? 'accepted' : 'rejected';
      p.updated_at = now;
    }
  });
  targetProj.status = 'in_progress';
  targetProj.updated_at = now;
  writeLocalDb(db);
  return { ok: true, data: { proposal: targetProp, project: targetProj }, error: null, source: 'demo' };
}

async function updateSingleProposalStatus(proposalId, projectId, nextStatus, user) {
  if (!proposalId || !projectId) {
    return { ok: false, data: null, error: 'Geçersiz teklif veya proje kimliği.', code: 'VALIDATION_ERROR' };
  }
  const ctx = await resolveSessionContext(user, { requireUser: true });
  if (ctx.mode === 'error') {
    return {
      ok: false,
      data: null,
      error: ctx.error,
      code: ctx.code,
      permissionDenied: ctx.permissionDenied,
      source: supabase ? 'supabase' : 'error',
    };
  }

  if (ctx.mode === 'supabase') {
    if (!isUuid(proposalId) || !isUuid(projectId)) {
      return {
        ok: false,
        data: null,
        error: 'Aktif oturumda yalnızca geçerli UUID teklif güncellenebilir.',
        code: 'VALIDATION_ERROR',
        permissionDenied: true,
        source: 'supabase',
      };
    }
    try {
      const { data, error } = await supabase
        .from('proposals')
        .update({ status: nextStatus })
        .eq('id', proposalId)
        .eq('project_id', projectId)
        .select('id, project_id, provider_id, status, updated_at')
        .maybeSingle();

      if (error || !data) {
        const permDenied = isPermissionError(error) || (!error && !data);
        return {
          ok: false,
          data: null,
          error: permDenied
            ? (nextStatus === 'withdrawn'
                ? 'Yalnızca kendi bekleyen teklifinizi geri çekebilirsiniz.'
                : 'Yalnızca kendi projenizdeki bekleyen teklifi reddedebilirsiniz.')
            : (error?.message || 'Teklif durumu güncellenemedi.'),
          code: error?.code || (permDenied ? 'RLS_OR_ROW_NOT_UPDATED' : 'SUPABASE_ERROR'),
          permissionDenied: permDenied,
          source: 'supabase',
        };
      }
      return { ok: true, data, error: null, source: 'supabase' };
    } catch (err) {
      return {
        ok: false,
        data: null,
        error: err?.message || 'Teklif güncellenirken ağ hatası oluştu.',
        code: 'NETWORK_OR_RUNTIME_ERROR',
        permissionDenied: false,
        source: 'supabase',
      };
    }
  }

  if (!isDemoId(projectId) || !isDemoId(proposalId)) {
    return {
      ok: false,
      data: null,
      error: !supabase
        ? 'Supabase istemcisi yapılandırılmamış; gerçek teklif güncellenemez.'
        : 'Gerçek teklif güncellemek için aktif Supabase oturumu gereklidir.',
      code: !supabase ? 'SUPABASE_NOT_CONFIGURED' : 'SESSION_REQUIRED',
      permissionDenied: true,
      source: supabase ? 'supabase' : 'error',
    };
  }

  const db = readLocalDb();
  const target = db.proposals.find(p => p.id === proposalId && p.project_id === projectId);
  if (!target) {
    return { ok: false, data: null, error: 'Demo teklif bulunamadı.', code: 'NOT_FOUND', source: 'demo' };
  }
  if (target.status !== 'pending') {
    return { ok: false, data: null, error: 'Yalnızca bekleyen teklifler güncellenebilir.', code: 'INVALID_STATE', source: 'demo' };
  }
  target.status = nextStatus;
  target.updated_at = new Date().toISOString();
  writeLocalDb(db);
  return { ok: true, data: target, error: null, source: 'demo' };
}

export async function rejectProposal(proposalId, projectId, user) {
  return updateSingleProposalStatus(proposalId, projectId, 'rejected', user);
}

export async function withdrawProposal(proposalId, projectId, user) {
  return updateSingleProposalStatus(proposalId, projectId, 'withdrawn', user);
}
