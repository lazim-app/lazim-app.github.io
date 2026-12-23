import { supabase } from '../lib/supabaseClient';
import { readLocalDb } from '../lib/localDb';
import { readMarketState } from './marketService';

export async function fetchAdminOverview(user) {
  const isRealAdmin = Boolean(user && !user.isDemo && !String(user.id || '').startsWith('demo-'));
  const market = readMarketState();

  if (!isRealAdmin || !supabase) {
    const db = readLocalDb();
    return {
      mode: 'demo',
      error: null,
      stats: {
        usersCount: (db.users || []).length,
        projectsCount: (db.projects || []).length,
        openProjectsCount: (db.projects || []).filter(p => p.status === 'open').length,
        proposalsCount: (db.proposals || []).length,
        pendingRolesCount: 0,
        ordersCount: (market.orders || []).length,
        customProductsCount: (market.customProducts || []).length,
      },
      pendingRoles: [],
      recentProjects: (db.projects || []).slice(0, 10),
      recentOrders: (market.orders || []).slice(0, 10),
    };
  }

  try {
    const [profilesRes, projectsRes, proposalsRes, pendingRolesRes] = await Promise.all([
      supabase.from('user_profiles').select('user_id, full_name, primary_role, city, verified', { count: 'exact' }).limit(50),
      supabase.from('projects').select('id, title, category, city, status, service_mode, created_at', { count: 'exact' }).order('created_at', { ascending: false }).limit(20),
      supabase.from('proposals').select('id, status', { count: 'exact' }).limit(50),
      supabase.from('user_roles').select('user_id, role_code, status, is_primary, created_at').eq('status', 'pending').order('created_at', { ascending: false }),
    ]);

    const firstErr = profilesRes.error || projectsRes.error || proposalsRes.error || pendingRolesRes.error;
    if (firstErr) {
      return {
        mode: 'supabase',
        error: firstErr.message || 'Yönetici verileri okunamadı (aktif admin rolü gereklidir).',
        stats: null,
        pendingRoles: [],
        recentProjects: [],
        recentOrders: [],
      };
    }

    const profMap = new Map((profilesRes.data || []).map(p => [p.user_id, p]));
    const pendingRoles = (pendingRolesRes.data || []).map(r => ({
      ...r,
      full_name: profMap.get(r.user_id)?.full_name || 'Kullanıcı',
      city: profMap.get(r.user_id)?.city || '',
    }));

    return {
      mode: 'supabase',
      error: null,
      stats: {
        usersCount: profilesRes.count ?? (profilesRes.data || []).length,
        projectsCount: projectsRes.count ?? (projectsRes.data || []).length,
        openProjectsCount: (projectsRes.data || []).filter(p => p.status === 'open').length,
        proposalsCount: proposalsRes.count ?? (proposalsRes.data || []).length,
        pendingRolesCount: pendingRoles.length,
        ordersCount: (market.orders || []).length,
        customProductsCount: (market.customProducts || []).length,
      },
      pendingRoles,
      recentProjects: projectsRes.data || [],
      recentOrders: (market.orders || []).slice(0, 10),
    };
  } catch (err) {
    return {
      mode: 'supabase',
      error: err?.message || 'Yönetici verileri alınırken hata oluştu.',
      stats: null,
      pendingRoles: [],
      recentProjects: [],
      recentOrders: [],
    };
  }
}

export async function approvePendingUserRole(targetUserId, roleCode, makePrimary = true) {
  if (!supabase) {
    return { ok: false, error: 'Supabase yapılandırılmamış.' };
  }
  try {
    const { error } = await supabase.rpc('admin_approve_user_role', {
      p_target_user_id: targetUserId,
      p_role_code: roleCode,
      p_make_primary: Boolean(makePrimary),
    });
    if (error) {
      return { ok: false, error: error.message || 'Rol onaylanamadı (yetki veya veri hatası).' };
    }
    return { ok: true, error: null };
  } catch (err) {
    return { ok: false, error: err?.message || 'Rol onaylama sırasında ağ hatası oluştu.' };
  }
}
