import { supabase } from '../lib/supabaseClient';
import { readLocalDb, writeLocalDb } from '../lib/localDb';
import { SAFE_PROJECT_COLUMNS, getProjectCadData } from './projectsService';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (v) => UUID_RE.test(String(v || ''));
const isDemoId = (v) => String(v || '').startsWith('demo-');
const isExplicitDemoUser = (user) =>
  Boolean(user && typeof user.id === 'string' && isDemoId(user.id));
const isPermissionError = (err) =>
  Boolean(err && (err.code === '42501' || err.status === 403 || /permission denied|row-level security/i.test(String(err.message || ''))));

async function resolveSessionContext(passedUser, { requireUser = true } = {}) {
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
    }
    return { mode: 'supabase', sessionUserId, error: null };
  }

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

function buildInitialEscrow(project, proposal) {
  const total = Math.max(100, Math.round(Number(proposal?.price) || Number(project?.budget_max) || 50000));
  const m1 = Math.round(total * 0.30);
  const m2 = Math.round(total * 0.40);
  const m3 = total - m1 - m2;
  const ts = project?.cad_data?.tech_sheet || project?.cad_data || {};
  const serviceMode = project?.service_mode || project?.cad_data?.service_mode || ts.serviceMode || 'cad';
  const isCad = serviceMode === 'cad' && (Number(project?.area_m2) > 0 || Number(ts.netM2) > 0);
  const dims = isCad ? (ts.dimensions || (ts.w && ts.d ? { w: ts.w, d: ts.d, h: ts.h || 280 } : null)) : null;
  const codeNum = String(Date.now()).slice(-5);

  return {
    contractNo: `LZM-2026-${codeNum}`,
    createdAt: new Date().toISOString(),
    serviceMode,
    category: project?.category || 'Hizmet & Uygulama',
    etaLabel: proposal?.eta_label || '',
    poolStatus: 'awaiting_deposit',
    totalAmount: total,
    durationDays: Number(proposal?.duration_days) || (serviceMode === 'urgent' ? 1 : 5),
    customerName: project?.customer_name || 'Müşteri (İşveren)',
    providerId: proposal?.provider_id || '',
    providerName: proposal?.provider_name || 'Doğrulanmış Hizmet Veren',
    providerTrade: proposal?.provider_trade || project?.category || 'Uzman Hizmet Veren',
    scopeNote: proposal?.note || project?.description || '',
    roomType: project?.room_type || project?.category || 'Hizmet Alanı',
    areaM2: isCad ? (Number(project?.area_m2) || Number(ts.netM2) || 25) : 0,
    wallM2: isCad ? (Number(ts.wallM2) || +(Number(project?.area_m2 || 25) * 2.4).toFixed(1)) : 0,
    dimensions: dims,
    ralCode: isCad ? (project?.ral_code || ts.ralPrimary || '') : '',
    city: project?.city || 'İstanbul',
    district: project?.district || '',
    warrantyYears: isCad ? 2 : 1,
    customerSignedAt: new Date().toISOString(),
    providerSignedAt: new Date().toISOString(),
    fundedAt: null,
    disputeNote: '',
    milestones: isCad
      ? [
          { id: 'ms-1', step: 1, pct: 30, title: 'Malzeme & İş Başlangıç Avansı', amount: m1, status: 'locked' },
          { id: 'ms-2', step: 2, pct: 40, title: 'Ara Kontrol & Kaba Uygulama', amount: m2, status: 'locked' },
          { id: 'ms-3', step: 3, pct: 30, title: 'Kesin Teslim, Temizlik & Garanti Onayı', amount: m3, status: 'locked' },
        ]
      : [
          { id: 'ms-1', step: 1, pct: 30, title: 'Servis Başlangıç & Randevu Onayı', amount: m1, status: 'locked' },
          { id: 'ms-2', step: 2, pct: 40, title: 'Hizmet / İşlem Uygulama Aşaması', amount: m2, status: 'locked' },
          { id: 'ms-3', step: 3, pct: 30, title: 'Kesin Teslim & Müşteri Memnuniyet Onayı', amount: m3, status: 'locked' },
        ],
  };
}

export function getOrInitEscrow(project, proposals = []) {
  if (!project) return null;
  if (project.cad_data?.escrow) return project.cad_data.escrow;
  if (project.status !== 'in_progress' && project.status !== 'completed') return null;
  const accepted = proposals.find(p => p.status === 'accepted') || proposals[0];
  return buildInitialEscrow(project, accepted);
}

async function updateProjectEscrow({ project, proposals = [], user = null, resolveNextProjectStatus = null, buildNext }) {
  if (!project?.id) {
    return { data: null, error: 'Geçersiz proje kimliği.', code: 'VALIDATION_ERROR', permissionDenied: false };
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
    if (!isUuid(project.id)) {
      return {
        data: null,
        error: 'Aktif oturumda yalnızca geçerli UUID projesi için escrow güncellenebilir.',
        code: 'VALIDATION_ERROR',
        permissionDenied: true,
        source: 'supabase',
      };
    }

    // projects_update_owner RLS gereği yalnızca proje sahibi (müşteri) projects.cad_data güncelleyebilir;
    // hizmet verenin yetkisi olmayan proje güncellemesi RLS'yi aşmaya çalışmadan açıkça reddedilir.
    if (project.customer_id && project.customer_id !== ctx.sessionUserId) {
      return {
        data: null,
        error: 'Hizmet veren yetkisiyle proje/escrow kaydı doğrudan güncellenemez. Bu işlem için sunucu tarafı escrow tablosu veya RPC gereklidir.',
        code: 'RLS_PROVIDER_PROJECT_UPDATE_NOT_ALLOWED',
        permissionDenied: true,
        source: 'supabase',
      };
    }

    // Mevcut CAD verisinin ezilmesini önlemek için yazmadan önce yetkili get_project_cad_data RPC ile oku
    const cadRes = await getProjectCadData(project.id);
    if (cadRes?.error) {
      return {
        data: null,
        error: cadRes.error || 'Mevcut CAD verisi okunamadığı için escrow güncellemesi durduruldu.',
        code: cadRes.code || 'CAD_FETCH_FAILED',
        permissionDenied: !!cadRes.permissionDenied,
        source: 'supabase',
      };
    }

    const baseCad = cadRes?.data?.cad_data && typeof cadRes.data.cad_data === 'object'
      ? cadRes.data.cad_data
      : {};

    const curEscrow = baseCad.escrow || getOrInitEscrow({ ...project, cad_data: baseCad }, proposals);
    const nextEscrow = buildNext(curEscrow);
    if (!nextEscrow) {
      return {
        data: null,
        error: 'Escrow durumu güncellenemedi (geçersiz veya eksik ön koşul).',
        code: 'INVALID_ESCROW_STATE',
        permissionDenied: false,
        source: 'supabase',
      };
    }

    const nextCad = { ...baseCad, escrow: nextEscrow };
    const nextProjectStatus = resolveNextProjectStatus ? resolveNextProjectStatus(nextEscrow) : null;
    const patch = { cad_data: nextCad, updated_at: new Date().toISOString() };
    if (nextProjectStatus) patch.status = nextProjectStatus;

    try {
      const { data, error } = await supabase
        .from('projects')
        .update(patch)
        .eq('id', project.id)
        .select(SAFE_PROJECT_COLUMNS)
        .maybeSingle();

      if (error || !data) {
        const permDenied = isPermissionError(error) || (!error && !data);
        return {
          data: null,
          error: permDenied
            ? 'Bu projenin escrow bilgisini güncelleme yetkiniz yok.'
            : (error?.message || 'Escrow verisi Supabase veritabanına kaydedilemedi.'),
          code: error?.code || (permDenied ? 'RLS_OR_ROW_NOT_UPDATED' : 'SUPABASE_ERROR'),
          permissionDenied: permDenied,
          source: 'supabase',
        };
      }

      return { data: nextEscrow, project: data, error: null, source: 'supabase' };
    } catch (err) {
      return {
        data: null,
        error: err?.message || 'Escrow güncellenirken ağ hatası oluştu.',
        code: 'NETWORK_OR_RUNTIME_ERROR',
        permissionDenied: false,
        source: 'supabase',
      };
    }
  }

  // Açık demo modu: yalnızca demo-* proje güncellenebilir
  if (!isDemoId(project.id)) {
    if (!supabase) {
      return {
        data: null,
        error: 'Supabase istemcisi yapılandırılmamış; gerçek proje escrow kaydı güncellenemez.',
        code: 'SUPABASE_NOT_CONFIGURED',
        permissionDenied: true,
        source: 'error',
      };
    }
    return {
      data: null,
      error: 'Gerçek proje escrow işlemi için aktif Supabase oturumu gereklidir.',
      code: 'SESSION_REQUIRED',
      permissionDenied: true,
      source: 'supabase',
    };
  }

  const db = readLocalDb();
  const p = db.projects.find(x => x.id === project.id);
  if (!p) {
    return { data: null, error: 'Demo projesi bulunamadı.', code: 'NOT_FOUND', source: 'demo' };
  }

  const baseCad = p.cad_data && typeof p.cad_data === 'object' ? p.cad_data : {};
  const curEscrow = baseCad.escrow || getOrInitEscrow(p, proposals);
  const nextEscrow = buildNext(curEscrow);
  if (!nextEscrow) {
    return { data: null, error: 'Demo escrow durumu güncellenemedi.', code: 'INVALID_ESCROW_STATE', source: 'demo' };
  }

  const nextProjectStatus = resolveNextProjectStatus ? resolveNextProjectStatus(nextEscrow) : null;
  p.cad_data = { ...baseCad, escrow: nextEscrow };
  p.updated_at = new Date().toISOString();
  if (nextProjectStatus) p.status = nextProjectStatus;
  writeLocalDb(db);
  return { data: nextEscrow, project: p, error: null, source: 'demo' };
}

export async function initEscrowOnAccept(project, proposal, user = null) {
  return updateProjectEscrow({
    project,
    proposals: proposal ? [proposal] : [],
    user,
    resolveNextProjectStatus: () => 'in_progress',
    buildNext: () => buildInitialEscrow(project, proposal),
  });
}

export async function fundEscrowPool(project, proposals = [], paymentMethod = '3D Secure Korumalı Kart', user = null) {
  return updateProjectEscrow({
    project,
    proposals,
    user,
    buildNext: (cur) => {
      if (!cur) return null;
      return {
        ...cur,
        poolStatus: 'funded',
        paymentMethod,
        fundedAt: new Date().toISOString(),
        customerSignedAt: cur.customerSignedAt || new Date().toISOString(),
        milestones: cur.milestones.map((m, idx) => ({
          ...m,
          status: m.status === 'released' ? 'released' : idx === 0 ? 'ready' : 'locked',
        })),
      };
    },
  });
}

export async function requestMilestoneRelease(project, proposals = [], milestoneId, user = null) {
  return updateProjectEscrow({
    project,
    proposals,
    user,
    buildNext: (cur) => {
      if (!cur || cur.poolStatus === 'awaiting_deposit') return null;
      return {
        ...cur,
        providerSignedAt: cur.providerSignedAt || new Date().toISOString(),
        milestones: cur.milestones.map(m =>
          m.id === milestoneId && m.status !== 'released' ? { ...m, status: 'requested', requestedAt: new Date().toISOString() } : m
        ),
      };
    },
  });
}

export async function approveAndReleaseMilestone(project, proposals = [], milestoneId, user = null) {
  return updateProjectEscrow({
    project,
    proposals,
    user,
    resolveNextProjectStatus: (next) => (next.poolStatus === 'completed' ? 'completed' : null),
    buildNext: (cur) => {
      if (!cur) return null;
      const nextMilestones = cur.milestones.map(m =>
        m.id === milestoneId ? { ...m, status: 'released', releasedAt: new Date().toISOString() } : m
      );
      const firstLocked = nextMilestones.find(m => m.status === 'locked');
      if (firstLocked) firstLocked.status = 'ready';

      const allReleased = nextMilestones.every(m => m.status === 'released');
      return {
        ...cur,
        poolStatus: allReleased ? 'completed' : 'funded',
        milestones: nextMilestones,
      };
    },
  });
}

export async function raiseEscrowArbitration(project, proposals = [], note, user = null) {
  return updateProjectEscrow({
    project,
    proposals,
    user,
    buildNext: (cur) => {
      if (!cur) return null;
      return {
        ...cur,
        poolStatus: 'disputed',
        disputeNote: String(note || 'Teknik hakem incelemesi talep edildi.'),
      };
    },
  });
}

export function computeProviderEscrowTotals(projects = []) {
  let inPool = 0;
  let released = 0;
  projects.forEach(p => {
    const esc = p?.cad_data?.escrow;
    if (!esc || !Array.isArray(esc.milestones)) return;
    esc.milestones.forEach(m => {
      if (m.status === 'released') released += Number(m.amount) || 0;
      else if (esc.poolStatus === 'funded' || esc.poolStatus === 'disputed') inPool += Number(m.amount) || 0;
    });
  });
  return { inPool, released };
}
