import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase, isSupabaseConfigured, getSupabasePublicConfig, upsertUserProfile, checkSchemaHealth } from '../lib/supabase';
import { listMyRoles, requestRoleApplication } from '../services/usersService';
import { buildOAuthRedirectUrl, startOAuthSignIn } from '../services/oauthService';
import {
  buildSyntheticEmailForUsername,
  isValidEmail,
  isValidUsername,
  normalizeUsername,
  parseLoginIdentifier,
} from '../services/authIdentifier';

const AuthContext = createContext(null);
const DEMO_USER_KEY = 'lazim_demo_user_v1';

const DEFAULT_DEMO_USER = {
  id: 'demo-customer-1',
  role: 'customer',
  full_name: 'Misafir Kullanıcı',
  email: 'misafir@lazim.app',
  phone: '',
  city: 'İstanbul',
  district: 'Kadıköy',
  trade: '',
  company_name: '',
  bio: '',
  years_exp: 0,
  price_range: '',
  avatar_url: '',
  verified: false,
  isDemo: true,
};

function readDemoUser() {
  try {
    return { ...DEFAULT_DEMO_USER, ...(JSON.parse(localStorage.getItem(DEMO_USER_KEY) || '{}')) };
  } catch {
    return DEFAULT_DEMO_USER;
  }
}

function deriveMembership(profile) {
  // Yalnızca veritabanından gelen gerçek abonelik alanı aktifse yükseltilmiş plan gösterilir.
  // Abonelik tablosu/alanı yoksa veya standartsa her zaman 'Standart Üye' döner.
  const rawTier = String(profile?.subscription_tier || profile?.membership_tier || '').trim().toLowerCase();
  const status = String(profile?.subscription_status || '').trim().toLowerCase();
  if (rawTier && rawTier !== 'standard' && rawTier !== 'free' && status === 'active') {
    const labelMap = { pro: 'Pro Üye', business: 'Kurumsal Üye', enterprise: 'Kurumsal Üye' };
    return {
      tier: rawTier,
      label: labelMap[rawTier] || 'Standart Üye',
      isPaid: Boolean(labelMap[rawTier]),
      source: 'supabase',
    };
  }
  return {
    tier: 'standard',
    label: 'Standart Üye',
    isPaid: false,
    source: 'default',
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readDemoUser);
  const [userRoles, setUserRoles] = useState([
    { role_code: 'customer', status: 'active', is_primary: true },
    { role_code: 'provider', status: 'active', is_primary: false },
  ]);
  const [loading, setLoading] = useState(true);
  const [schemaHealth, setSchemaHealth] = useState({ connected: isSupabaseConfigured, tablesReady: false, missing: [] });

  const refreshRoles = useCallback(async (targetUser) => {
    const u = targetUser || user;
    const res = await listMyRoles(u);
    if (!res.error) setUserRoles(res.data || []);
    return res;
  }, [user]);

  const loadProfile = useCallback(async (authUser) => {
    if (!authUser || !supabase) {
      const demo = readDemoUser();
      setUser(demo);
      const r = await listMyRoles(demo);
      setUserRoles(r.data || []);
      return;
    }
    const meta = authUser.user_metadata || {};
    const fallback = {
      id: authUser.id,
      email: authUser.email || '',
      username: meta.username || '',
      full_name: meta.full_name || meta.name || authUser.email?.split('@')[0] || 'Kullanıcı',
      role: 'customer',
      phone: meta.phone || '',
      city: meta.city || 'İstanbul',
      district: meta.district || '',
      trade: meta.trade || '',
      company_name: meta.company_name || '',
      bio: '',
      years_exp: 0,
      price_range: '',
      avatar_url: meta.avatar_url || meta.picture || '',
      verified: false,
      isDemo: false,
    };
    let loaded = fallback;
    try {
      const { data, error } = await supabase.from('users').select('*').eq('id', authUser.id).maybeSingle();
      if (!error && data) {
        loaded = {
          ...fallback,
          ...data,
          full_name: data.full_name || fallback.full_name,
          avatar_url: data.avatar_url || fallback.avatar_url,
          isDemo: false,
        };
      }
    } catch {}
    setUser(loaded);
    const r = await listMyRoles(loaded);
    if (!r.error) setUserRoles(r.data || []);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const health = await checkSchemaHealth();
        if (active) setSchemaHealth(health);
        if (supabase) {
          const { data } = await supabase.auth.getSession();
          if (active && data?.session?.user) {
            await loadProfile(data.session.user);
          } else if (active) {
            const demo = readDemoUser();
            const r = await listMyRoles(demo);
            if (active) setUserRoles(r.data || []);
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    if (!supabase) return () => { active = false; };
    const { data: sub } = supabase.auth.onAuthStateChange((_ev, session) => {
      if (session?.user) loadProfile(session.user);
      else loadProfile(null);
    });
    return () => {
      active = false;
      sub?.subscription?.unsubscribe();
    };
  }, [loadProfile]);

  const signUp = async ({
    email = '',
    password,
    full_name,
    username = '',
    phone = '',
    role = 'customer',
    city = 'İstanbul',
    district = '',
    trade = '',
    company_name = '',
    years_exp = 0,
    onboardingMeta = null,
  }) => {
    if (!supabase) return { error: { message: 'Supabase yapılandırılmamış (.env.local / Vercel Env).' } };

    const cleanUsername = normalizeUsername(username);
    const cleanEmail = String(email || '').trim().toLowerCase();

    if (!cleanEmail && !cleanUsername) {
      return { error: { message: 'Kayıt olmak için en az bir Kullanıcı Adı veya E-posta adresi girmelisiniz.' } };
    }
    if (cleanUsername && !isValidUsername(cleanUsername)) {
      return { error: { message: 'Kullanıcı adı 3–24 karakter olmalı; yalnızca küçük harf, rakam, nokta, tire veya alt çizgi içerebilir.' } };
    }
    if (cleanEmail && !isValidEmail(cleanEmail)) {
      return { error: { message: 'Geçerli bir e-posta adresi girin.' } };
    }

    if (cleanUsername) {
      try {
        const { data: available, error: availErr } = await supabase.rpc('is_username_available', { p_username: cleanUsername });
        if (!availErr && available === false) {
          return { error: { message: 'Bu kullanıcı adı zaten kullanılıyor. Lütfen başka bir kullanıcı adı seçin.' } };
        }
      } catch {}
    }

    const authEmail = cleanEmail || buildSyntheticEmailForUsername(cleanUsername);

    const { data, error } = await supabase.auth.signUp({
      email: authEmail,
      password,
      options: {
        data: {
          full_name: full_name.trim(),
          username: cleanUsername,
          phone: phone.trim(),
          role: 'customer',
          requested_role: role,
          city,
          district: district.trim(),
          trade: trade.trim(),
          company_name: company_name.trim(),
          onboarding: onboardingMeta || null,
        },
      },
    });
    if (error) return { error: formatAuthError(error) };
    let roleRequestNote = null;
    if (data?.user && data?.session) {
      await upsertUserProfile({
        id: data.user.id,
        full_name: full_name.trim(),
        phone: phone.trim(),
        city: city || 'İstanbul',
        district: district.trim(),
        trade: trade.trim(),
        company_name: company_name.trim(),
        years_exp: Math.max(0, Math.min(70, parseInt(years_exp, 10) || 0)),
      });
      if (['provider', 'seller', 'architect'].includes(role)) {
        const reqRes = await requestRoleApplication(role, { id: data.user.id, isDemo: false });
        if (!reqRes.error) {
          roleRequestNote = 'Profesyonel rol ve belge başvurunuz alındı (yönetici onayı bekliyor).';
        }
      }
      await loadProfile(data.user);
    }
    return { data, needsEmailConfirm: Boolean(data?.user && !data?.session), roleRequestNote };
  };

  const formatAuthError = (error) => {
    const msg = String(error?.message || '').trim();
    const lower = msg.toLowerCase();
    if (lower.includes('email not confirmed')) {
      return {
        ...error,
        code: 'email_not_confirmed',
        message: 'Bu e-posta adresi daha önce onaylanmamış. E-posta kutunuzdaki (Spam dahil) onay bağlantısına tıklayın veya aşağıdan onay e-postasını tekrar gönderin.',
      };
    }
    if (lower.includes('invalid login credentials')) {
      return { ...error, message: 'Kullanıcı adı / e-posta veya şifre hatalı.' };
    }
    if (lower.includes('user already registered')) {
      return { ...error, message: 'Bu e-posta veya kullanıcı adıyla zaten bir hesap kayıtlı. Giriş Yap sekmesinden devam edebilirsiniz.' };
    }
    if (lower.includes('rate limit') || lower.includes('too many requests')) {
      return { ...error, message: 'Çok fazla deneme yapıldı. Lütfen birkaç dakika sonra tekrar deneyin.' };
    }
    return error;
  };

  const signIn = async ({ identifier, email, password }) => {
    if (!supabase) return { error: { message: 'Supabase yapılandırılmamış.' } };
    const parsed = parseLoginIdentifier(identifier ?? email);
    if (parsed.kind === 'empty') {
      return { error: { message: 'Lütfen kullanıcı adınızı veya e-posta adresinizi girin.' } };
    }

    let resolvedEmail = parsed.value;
    if (parsed.kind === 'username') {
      let rpcEmail = '';
      try {
        const { data: found, error: rpcErr } = await supabase.rpc('resolve_login_email', {
          p_identifier: parsed.value,
        });
        if (!rpcErr && typeof found === 'string' && found.includes('@')) {
          rpcEmail = found.trim().toLowerCase();
        }
      } catch {}
      resolvedEmail = rpcEmail || parsed.fallbackEmail;
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email: resolvedEmail, password });
    if (error) return { error: formatAuthError(error) };
    if (data?.user) await loadProfile(data.user);
    return { data };
  };

  const resendConfirmationEmail = async (email) => {
    if (!supabase) return { error: { message: 'Supabase yapılandırılmamış.' } };
    const clean = String(email || '').trim();
    if (!clean) return { error: { message: 'Geçerli bir e-posta adresi girin.' } };
    const { data, error } = await supabase.auth.resend({
      type: 'signup',
      email: clean,
      options: typeof window !== 'undefined' ? { emailRedirectTo: `${window.location.origin}/` } : undefined,
    });
    if (error) return { error: formatAuthError(error) };
    return { data, error: null };
  };

  const signInWithOAuth = async (provider) => {
    const { supabaseUrl, anonKey } = getSupabasePublicConfig();
    const redirectTo = typeof window !== 'undefined'
      ? buildOAuthRedirectUrl(window.location.origin, import.meta.env.BASE_URL || '/')
      : '';
    return startOAuthSignIn({
      provider,
      supabaseClient: supabase,
      supabaseUrl,
      anonKey,
      redirectTo,
    });
  };

  const signOut = async () => {
    if (supabase) await supabase.auth.signOut();
    await loadProfile(null);
  };

  const updateProfile = async (patch) => {
    const prev = user;
    const merged = { ...user, ...patch };
    if (merged.isDemo) {
      setUser(merged);
      try { localStorage.setItem(DEMO_USER_KEY, JSON.stringify(merged)); } catch {}
      return { data: merged, error: null };
    }
    const { isDemo, ...dbRow } = merged;
    const res = await upsertUserProfile(dbRow);
    if (res?.error || !res?.data) {
      setUser(prev);
      return { data: null, error: res?.error || { message: 'Profil güncellenemedi.' } };
    }
    setUser({ ...res.data, isDemo: false });
    return { data: res.data, error: null };
  };

  const updatePassword = async (newPassword) => {
    if (user?.isDemo) {
      return { error: { message: 'Demo modunda şifre değiştirilemez. Gerçek hesabınızla giriş yapın.' } };
    }
    if (!supabase) return { error: { message: 'Supabase yapılandırılmamış.' } };
    if (!newPassword || newPassword.length < 6) {
      return { error: { message: 'Yeni şifre en az 6 karakter olmalıdır.' } };
    }
    const { data, error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { error };
    return { data, error: null };
  };

  const resetPassword = async (email) => {
    if (!supabase) return { error: { message: 'Supabase yapılandırılmamış.' } };
    const clean = String(email || '').trim();
    if (!clean) return { error: { message: 'Geçerli bir e-posta adresi girin.' } };
    const redirectTo = typeof window !== 'undefined' ? `${window.location.origin}/hesap` : undefined;
    const { data, error } = await supabase.auth.resetPasswordForEmail(clean, redirectTo ? { redirectTo } : undefined);
    if (error) return { error };
    return { data, error: null };
  };

  const applyForRole = async (roleCode) => {
    const res = await requestRoleApplication(roleCode, user);
    if (!res.error) await refreshRoles(user);
    return res;
  };

  const switchDemoRole = async (role) => {
    if (user.isDemo) {
      const next = {
        ...user,
        role,
        id: role === 'provider' ? 'demo-provider-1' : 'demo-customer-1',
        full_name: role === 'provider' ? 'Mimar Oğuz Uzun' : 'Misafir Müşteri',
        trade: role === 'provider' ? (user.trade || 'İç Mimar & Tadilat') : user.trade,
      };
      setUser(next);
      try { localStorage.setItem(DEMO_USER_KEY, JSON.stringify(next)); } catch {}
      await refreshRoles(next);
      return { data: next, error: null };
    }
    if (!supabase) return { error: { message: 'Supabase yapılandırılmamış.' } };
    try {
      const { error } = await supabase.rpc('set_primary_role', { p_role_code: role });
      if (error) return { error };
      const next = { ...user, role };
      setUser(next);
      await refreshRoles(next);
      return { data: { role }, error: null };
    } catch (err) {
      return { error: { message: err?.message || 'Rol değiştirilemedi.' } };
    }
  };

  const membership = deriveMembership(user);

  return (
    <AuthContext.Provider
      value={{
        user,
        userRoles,
        membership,
        loading,
        schemaHealth,
        isSupabaseConfigured,
        signUp,
        signIn,
        resendConfirmationEmail,
        signInWithOAuth,
        signOut,
        updateProfile,
        updatePassword,
        resetPassword,
        applyForRole,
        refreshRoles,
        switchDemoRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
