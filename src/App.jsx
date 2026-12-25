import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Search, User, MessageSquare, Sparkles } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { startCloudSync } from './lib/cloudSync';
import ErrorBoundary from './components/ErrorBoundary';
import Navbar from './components/Navbar';
import NotificationBell from './components/NotificationBell';
import WelcomeSplash from './components/WelcomeSplash';
import { parseOAuthCallbackParams } from './services/oauthService';

const HomePage = lazy(() => import('./pages/HomePage'));
const ServicesPage = lazy(() => import('./pages/ServicesPage'));
const StudioPage = lazy(() => import('./pages/StudioPage'));
const UstalarPage = lazy(() => import('./pages/UstalarPage'));
const ListingsPage = lazy(() => import('./pages/ListingsPage'));
const MessagesPage = lazy(() => import('./pages/MessagesPage'));
const MarketPage = lazy(() => import('./pages/MarketPage'));
const AccountPage = lazy(() => import('./pages/AccountPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const FavoritesPage = lazy(() => import('./pages/FavoritesPage'));
const AiAssistantPage = lazy(() => import('./pages/AiAssistantPage'));
const IdeasPage = lazy(() => import('./pages/IdeasPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));

// Temiz üst çubuk: küresel arama + bildirim + profil (örnek tasarımdaki gibi sade)
function PcTopQuickBar({ isPro, user }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const isRealUser = Boolean(user && !user.isDemo && !String(user.id || '').startsWith('demo-'));

  const handleSearch = (e) => {
    e.preventDefault();
    const s = q.trim().toLocaleLowerCase('tr-TR');
    if (!s) { navigate('/lazim-ai'); return; }
    if (/3b|cad|tasar|oda|plan|röleve|studio/.test(s)) navigate('/studyo');
    else if (/fikir|ilham|dekorasyon|aydınlatma|mobilya|bahçe|perde/.test(s)) navigate('/tasarim-fikirleri');
    else if (/çilingir|nakliyat|temizlik|kombi|klima|acil|tesisat|elektrik|boya|parke|fayans|seramik|tadilat/.test(s)) navigate('/hizmetler');
    else if (/mimar|usta/.test(s)) navigate(`/ustalar?q=${encodeURIComponent(q.trim())}`);
    else navigate(`/ustalar?q=${encodeURIComponent(q.trim())}`);
    setQ('');
  };

  return (
    <div className="pc-topbar">
      <form className="pc-topbar-search" onSubmit={handleSearch}>
        <Search size={16} color="#5B4B75" />
        <input
          type="text"
          placeholder="Hizmet, usta, mimar veya tasarım ara... (ör. mutfak tadilatı, iç mimar, boya ustası)"
          value={q}
          onChange={e => setQ(e.target.value)}
        />
      </form>
      <div className="pc-topbar-actions">
        <button
          type="button"
          className="pc-quick-btn"
          onClick={() => navigate('/mesajlar')}
          aria-label="Mesajlar"
        >
          <MessageSquare size={15} />
          <span>Mesajlar</span>
        </button>
        <button
          type="button"
          className="pc-quick-btn is-ai"
          onClick={() => navigate('/lazim-ai')}
          aria-label="LAZIM AI Asistan"
        >
          <Sparkles size={15} />
          <span>LAZIM AI</span>
        </button>
        <NotificationBell role={isPro ? 'provider' : 'customer'} />
        <button
          type="button"
          className="pc-user-pill"
          onClick={() => navigate(isRealUser ? '/profil' : '/giris')}
        >
          <span className="pc-user-av">
            {user?.avatar_url ? (
              <img src={user.avatar_url} alt={user?.full_name || 'Profil'} style={{ width: '100%', height: '100%', borderRadius: 'inherit', objectFit: 'cover' }} />
            ) : (
              <User size={14} />
            )}
          </span>
          <span>{isRealUser ? (user?.full_name || 'Hesabım') : 'Giriş Yap'}</span>
        </button>
      </div>
    </div>
  );
}

// Her rolün kendi sekmeleri: diğer rolün sayfasına gelinirse o rolün karşılığına yönlendir
function RoleRoute({ role, fallback = '/', children }) {
  const { user } = useAuth();
  const isPro = user?.role === 'provider' || user?.role === 'architect' || user?.role === 'seller';
  if ((role === 'provider') !== isPro) return <Navigate to={fallback} replace />;
  return children;
}

// Eski bağlantı: /hizmetler?tab=market artık ayrı "Sipariş Ver" sekmesi
function ServicesRoute() {
  const [params] = useSearchParams();
  if (params.get('tab') === 'market') return <Navigate to="/market" replace />;
  return <ServicesPage />;
}

function AppShell() {
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const isStudio = pathname.startsWith('/studyo');
  const isPro = user?.role === 'provider' || user?.role === 'architect' || user?.role === 'seller';
  const oauthCallback = parseOAuthCallbackParams(search, hash);
  const [splashOpen, setSplashOpen] = useState(() => {
    if (oauthCallback.hasCallback) return false;
    if (['/giris', '/kayit', '/hesap'].includes(pathname)) return false;
    try { return !sessionStorage.getItem('lazim_splash_seen'); } catch { return true; }
  });

  const isLoggedInRealUser = Boolean(!loading && user && !user.isDemo && !String(user.id || '').startsWith('demo-'));
  const isLoggedInRef = useRef(isLoggedInRealUser);
  useEffect(() => {
    isLoggedInRef.current = isLoggedInRealUser;
  }, [isLoggedInRealUser]);

  // OAuth callback dönüşünü (PKCE ?code=... / implicit #access_token=... / ?error=...) koru ve temizle
  useEffect(() => {
    if (!oauthCallback.hasCallback) return;
    if (oauthCallback.hasError) {
      navigate('/giris', {
        replace: true,
        state: { oauthError: oauthCallback.errorMessage },
      });
      return;
    }
    if (!loading && isLoggedInRealUser) {
      const targetPath = ['/giris', '/kayit', '/hesap'].includes(pathname) ? '/' : pathname;
      navigate(targetPath, { replace: true });
    }
  }, [oauthCallback.hasCallback, oauthCallback.hasError, oauthCallback.errorMessage, loading, isLoggedInRealUser, pathname, navigate]);

  // Splash oynarken giriş ekranını hemen altta hazırla (logo 0.0px sapmayla hedefe kilitlenir)
  useEffect(() => {
    if (!splashOpen || oauthCallback.hasCallback) return undefined;
    document.body.classList.add('lz-splash-active');
    import('./pages/AccountPage');
    if (!isLoggedInRef.current && pathname === '/') {
      navigate('/giris', { replace: true });
    }
    return () => {
      document.body.classList.remove('lz-splash-active');
    };
  }, [splashOpen, oauthCallback.hasCallback]);

  // Oturumu açık gerçek kullanıcı sonradan yüklendiyse ana sayfada kalsın
  useEffect(() => {
    if (splashOpen && isLoggedInRealUser && pathname === '/giris') {
      navigate('/', { replace: true });
    }
  }, [splashOpen, isLoggedInRealUser, pathname, navigate]);

  const handleSplashReveal = useCallback(() => {
    document.body.classList.remove('lz-splash-active');
  }, []);

  const handleSplashComplete = useCallback(() => {
    try { sessionStorage.setItem('lazim_splash_seen', '1'); } catch {}
    document.body.classList.remove('lz-splash-active');
    setSplashOpen(false);
  }, []);

  const isStandaloneAuth = !isLoggedInRealUser && ['/giris', '/kayit', '/hesap'].includes(pathname);

  useEffect(() => {
    startCloudSync();
  }, []);

  // Mobil (iOS/Android) klavye açıldığında alt menüyü gizle ve aktif arama/giriş kutusunu görünür alana hizala
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    let scrollTimer = null;
    const isTextControl = (el) => {
      if (!el) return false;
      const tag = el.tagName;
      if (tag === 'TEXTAREA') return true;
      if (tag === 'INPUT') {
        const t = String(el.type || 'text').toLowerCase();
        return !['checkbox', 'radio', 'range', 'color', 'button', 'submit', 'file'].includes(t);
      }
      return false;
    };
    const onFocusIn = (e) => {
      if (window.innerWidth > 960 || !isTextControl(e.target) || isStandaloneAuth) return;
      document.body.classList.add('lz-kb-open');
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        try {
          e.target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        } catch {}
      }, 220);
    };
    const onFocusOut = () => {
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        if (!isTextControl(document.activeElement)) {
          document.body.classList.remove('lz-kb-open');
        }
      }, 120);
    };
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      clearTimeout(scrollTimer);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      document.body.classList.remove('lz-kb-open');
    };
  }, [isStandaloneAuth]);

  useEffect(() => {
    document.body.classList.remove('lz-kb-open');
    window.scrollTo(0, 0);
  }, [pathname, isLoggedInRealUser]);

  return (
    <>
      {splashOpen && (
        <WelcomeSplash
          onReveal={handleSplashReveal}
          onComplete={handleSplashComplete}
        />
      )}
      <div className={`shell ${isPro ? 'theme-pro' : 'theme-customer'} ${isStudio ? 'is-studio' : ''} ${isStandaloneAuth ? 'is-auth-full' : ''}`}>
      {!isStandaloneAuth && <Navbar />}
      <main className={`main-area ${isStudio ? 'studio-mode' : ''} ${isStandaloneAuth ? 'auth-full-mode' : ''}`}>
        {!isStudio && !isStandaloneAuth && <PcTopQuickBar isPro={isPro} user={user} pathname={pathname} />}
        <Suspense fallback={<div className="card" style={{ textAlign: 'center', padding: 32, color: 'var(--ink-2)' }}>Sayfa yükleniyor…</div>}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/studyo" element={<StudioPage />} />
            <Route path="/ustalar" element={<UstalarPage />} />
            <Route path="/mesajlar" element={<MessagesPage />} />
            <Route path="/giris" element={<AccountPage defaultTab="login" />} />
            <Route path="/kayit" element={<AccountPage defaultTab="register" />} />
            <Route path="/hesap" element={<AccountPage />} />
            <Route path="/profil" element={<ProfilePage />} />
            <Route path="/favoriler" element={<FavoritesPage />} />
            <Route path="/lazim-ai" element={<AiAssistantPage />} />
            <Route path="/tasarim-fikirleri" element={<IdeasPage />} />
            <Route path="/admin" element={<AdminPage />} />

            {/* Hizmet Alan sekmeleri */}
            <Route path="/hizmetler" element={<RoleRoute role="customer" fallback="/is-havuzu"><ServicesRoute /></RoleRoute>} />
            <Route path="/ilanlar" element={<RoleRoute role="customer" fallback="/is-havuzu"><ListingsPage /></RoleRoute>} />
            <Route path="/market" element={<RoleRoute role="customer" fallback="/magazam"><MarketPage view="shop" /></RoleRoute>} />
            <Route path="/siparislerim" element={<RoleRoute role="customer" fallback="/gelen-siparisler"><MarketPage view="orders" /></RoleRoute>} />

            {/* Hizmet Veren sekmeleri */}
            <Route path="/is-havuzu" element={<RoleRoute role="provider" fallback="/ilanlar"><ListingsPage providerTab="open" /></RoleRoute>} />
            <Route path="/verdigim-teklifler" element={<RoleRoute role="provider" fallback="/ilanlar"><ListingsPage providerTab="bids" /></RoleRoute>} />
            <Route path="/aktif-isler" element={<RoleRoute role="provider" fallback="/ilanlar"><ListingsPage providerTab="sites" /></RoleRoute>} />
            <Route path="/magazam" element={<RoleRoute role="provider" fallback="/market"><MarketPage view="seller-products" /></RoleRoute>} />
            <Route path="/gelen-siparisler" element={<RoleRoute role="provider" fallback="/siparislerim"><MarketPage view="seller-orders" /></RoleRoute>} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
    </div>
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <AppShell />
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
