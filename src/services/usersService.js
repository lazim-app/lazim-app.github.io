import { supabase } from '../lib/supabaseClient';
import { readLocalDb, writeLocalDb } from '../lib/localDb';

const PUBLIC_PROFILE_COLUMNS = [
  'user_id',
  'primary_role',
  'full_name',
  'city',
  'district',
  'trade',
  'company_name',
  'bio',
  'years_exp',
  'price_range',
  'verified',
  'avatar_url',
  'rating_avg',
  'review_count',
  'is_on_duty',
].join(', ');

const SAFE_SELF_UPDATE_FIELDS = [
  'full_name',
  'phone',
  'city',
  'district',
  'trade',
  'company_name',
  'bio',
  'years_exp',
  'price_range',
  'avatar_url',
];

const REQUESTABLE_ROLES = new Set(['provider', 'seller', 'architect']);
const isDemoId = (v) => String(v || '').startsWith('demo-');
const isPermissionError = (err) =>
  Boolean(err && (err.code === '42501' || err.status === 403 || /permission denied|row-level security/i.test(String(err.message || ''))));

export async function listProviders() {
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select(PUBLIC_PROFILE_COLUMNS)
        .in('primary_role', ['provider', 'architect'])
        .order('rating_avg', { ascending: false });
      if (!error && Array.isArray(data) && data.length > 0) {
        return {
          data: data.map(p => ({ ...p, id: p.user_id, role: p.primary_role })),
          source: 'supabase',
        };
      }
    } catch {}
  }
  return { data: readLocalDb().users.filter(u => u.role === 'provider' || u.role === 'architect'), source: 'local' };
}

export async function upsertUserProfile(profile) {
  if (supabase && profile?.id && !String(profile.id).startsWith('demo-')) {
    try {
      const { data: sessData } = await supabase.auth.getSession();
      const sessionUserId = sessData?.session?.user?.id || null;
      if (sessionUserId && sessionUserId === profile.id) {
        const safePatch = {};
        for (const key of SAFE_SELF_UPDATE_FIELDS) {
          if (profile[key] !== undefined) {
            if (key === 'years_exp') {
              const n = parseInt(profile[key], 10);
              safePatch[key] = Number.isFinite(n) ? Math.max(0, Math.min(70, n)) : 0;
            } else {
              safePatch[key] = profile[key];
            }
          }
        }
        if (Object.keys(safePatch).length > 0) {
          const { data, error } = await supabase
            .from('users')
            .update(safePatch)
            .eq('id', sessionUserId)
            .select()
            .single();
          if (!error && data) return { data, source: 'supabase' };
          return { data: null, error: error || { message: 'Profil güncellenemedi.' }, source: 'supabase' };
        }
        return { data: null, error: null, source: 'supabase' };
      }
    } catch (err) {
      return { data: null, error: { message: err?.message || 'Oturum doğrulanamadı.' }, source: 'supabase' };
    }
    return { data: null, error: { message: 'Aktif Supabase oturumu doğrulanamadı.' }, source: 'supabase' };
  }
  const db = readLocalDb();
  const idx = db.users.findIndex(u => u.id === profile.id);
  const next = { ...profile, updated_at: new Date().toISOString() };
  if (idx >= 0) db.users[idx] = { ...db.users[idx], ...next };
  else db.users.push(next);
  writeLocalDb(db);
  return { data: next, source: 'local' };
}

export async function listMyRoles(user) {
  if (!user?.id || isDemoId(user.id) || user.isDemo) {
    const activeRole = user?.role === 'provider' ? 'provider' : 'customer';
    return {
      data: [
        { role_code: 'customer', status: 'active', is_primary: activeRole === 'customer' },
        { role_code: 'provider', status: 'active', is_primary: activeRole === 'provider' },
      ],
      error: null,
      source: 'demo',
    };
  }
  if (!supabase) {
    return { data: [], error: 'Supabase yapılandırılmamış.', source: 'error' };
  }
  try {
    const { data: sessData } = await supabase.auth.getSession();
    const sessionUserId = sessData?.session?.user?.id || null;
    if (!sessionUserId || sessionUserId !== user.id) {
      return { data: [], error: 'Aktif oturum doğrulanamadı.', source: 'supabase' };
    }
    const { data, error } = await supabase
      .from('user_roles')
      .select('role_code, status, is_primary, verified_at, created_at')
      .eq('user_id', sessionUserId)
      .order('created_at', { ascending: true });
    if (error) {
      return {
        data: [],
        error: isPermissionError(error) ? 'Rol bilgilerinize erişim izni yok.' : (error.message || 'Roller alınamadı.'),
        source: 'supabase',
      };
    }
    return { data: Array.isArray(data) ? data : [], error: null, source: 'supabase' };
  } catch (err) {
    return { data: [], error: err?.message || 'Roller alınırken hata oluştu.', source: 'supabase' };
  }
}

export async function requestRoleApplication(roleCode, user) {
  if (!REQUESTABLE_ROLES.has(roleCode)) {
    return { data: null, error: 'Yalnızca hizmet veren, satıcı veya mimar rollerine başvurulabilir.', code: 'INVALID_ROLE' };
  }
  if (!user?.id || isDemoId(user.id) || user.isDemo) {
    return {
      data: null,
      error: 'Demo modunda gerçek rol başvurusu açılmaz. Gerçek hesapla giriş yaparak başvuru oluşturabilirsiniz.',
      code: 'DEMO_MODE',
      source: 'demo',
    };
  }
  if (!supabase) {
    return { data: null, error: 'Supabase yapılandırılmamış.', code: 'SUPABASE_NOT_CONFIGURED', source: 'error' };
  }
  try {
    const { data: sessData } = await supabase.auth.getSession();
    const sessionUserId = sessData?.session?.user?.id || null;
    if (!sessionUserId || sessionUserId !== user.id) {
      return { data: null, error: 'Rol başvurusu için aktif oturum doğrulanmalıdır.', code: 'SESSION_MISMATCH', source: 'supabase' };
    }
    const { data, error } = await supabase
      .from('user_roles')
      .insert({
        user_id: sessionUserId,
        role_code: roleCode,
        status: 'pending',
        is_primary: false,
      })
      .select('role_code, status, is_primary, created_at')
      .single();

    if (error || !data) {
      if (error?.code === '23505') {
        return { data: null, error: 'Bu rol için zaten mevcut bir kaydınız veya başvurunuz bulunuyor.', code: '23505', source: 'supabase' };
      }
      return {
        data: null,
        error: isPermissionError(error)
          ? 'Bu rol başvurusu güvenlik kuralları gereği reddedildi.'
          : (error?.message || 'Rol başvurusu oluşturulamadı.'),
        code: error?.code || 'SUPABASE_ERROR',
        source: 'supabase',
      };
    }
    return { data, error: null, source: 'supabase' };
  } catch (err) {
    return { data: null, error: err?.message || 'Başvuru sırasında ağ hatası oluştu.', code: 'NETWORK_ERROR', source: 'supabase' };
  }
}
