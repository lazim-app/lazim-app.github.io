import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Home, LayoutGrid, Compass, Wrench, FileText, MessageSquare, ShieldCheck, LayoutDashboard,
  ShoppingCart, Package, Briefcase, Hammer, Store, DraftingCompass, Menu, X, User, Lock,
  LogIn, LogOut, Heart, Sparkles, Palette, ChevronRight, ChevronLeft, Settings, Headphones,
  Crown, ArrowRight, Search, ChevronDown,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getSyncStatus } from '../lib/cloudSync';
import { readLocalDb } from '../lib/localDb';
import { readMarketState } from '../services/marketService';
import NotificationBell from './NotificationBell';
import { ROOM_CATEGORIES, MEGA_MENU_SERVICES } from '../data/vitrinCategories';

const STUDIO_CARD_PHOTO = 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=420&q=80';

const CUSTOMER_NAV = [
  { group: '', items: [
    { to: '/', label: 'Ana Sayfa', short: 'Ana Sayfa', icon: Home, end: true, mobile: true, primary: true },
  ] },
  { group: 'KEŞFET', items: [
    { to: '/favoriler', label: 'Favorilerim', short: 'Favoriler', icon: Heart },
  ] },
  { group: 'TASARIM & PLANLAMA', items: [
    { to: '/studyo', label: 'Tasarım Stüdyosu', short: 'Tasarla', icon: Compass, pill: 'Yeni', featured: true, mobile: true },
    { to: '/tasarim-fikirleri', label: 'Tasarım Galerisi', short: 'Galeri', icon: Palette },
  ] },
  { group: 'HİZMETLER', items: [
    { to: '/hizmetler', label: 'Hizmet Çağır', short: 'Hizmet', icon: LayoutGrid, mobile: true },
    { to: '/ustalar', label: 'Ustalar & Mimarlar', short: 'Ustalar', icon: Wrench },
    { to: '/ilanlar', label: 'Teklif Taleplerim', short: 'Taleplerim', icon: FileText, badge: 'quotes', mobile: true },
  ] },
];

const PROVIDER_NAV = [
  { group: '', items: [
    { to: '/', label: 'Panel (Özet)', short: 'Panel', icon: LayoutDashboard, end: true, mobile: true, primary: true },
  ] },
  { group: 'İŞLER', items: [
    { to: '/is-havuzu', label: 'İş Havuzu', short: 'İşler', icon: Briefcase, badge: 'openJobs', mobile: true },
    { to: '/verdigim-teklifler', label: 'Verdiğim Teklifler', short: 'Tekliflerim', icon: FileText },
    { to: '/aktif-isler', label: 'Aktif & Biten İşler', short: 'Aktif İşler', icon: Hammer },
  ] },
  { group: 'MAĞAZA', items: [
    { to: '/magazam', label: 'Ürünlerim & Ekle', short: 'Mağazam', icon: Store },
    { to: '/gelen-siparisler', label: 'Gelen Siparişler', short: 'Sipariş', icon: Package, badge: 'incoming', mobile: true },
  ] },
  { group: 'ARAÇLAR', items: [
    { to: '/studyo', label: 'Röleve & CAD Masası', short: 'CAD', icon: DraftingCompass, pill: 'Pro', featured: true },
    { to: '/ustalar', label: 'Usta & Mimar Vitrini', short: 'Vitrin', icon: Wrench },
    { to: '/mesajlar', label: 'Müşteri Mesajları', short: 'Mesaj', icon: MessageSquare, mobile: true },
  ] },
];

function readBadges(uid) {
  const out = { quotes: 0, cart: 0, myOrders: 0, openJobs: 0, incoming: 0 };
  try {
    const db = readLocalDb();
    const projects = db.projects || [];
    const mine = new Set(projects.filter(p => p.customer_id === uid && p.status === 'open').map(p => p.id));
    out.quotes = (db.proposals || []).filter(pr => mine.has(pr.project_id) && pr.provider_id !== uid && pr.status === 'pending').length;
    out.openJobs = projects.filter(p => p.status === 'open' && p.customer_id !== uid).length;
  } catch {}
  try {
    const m = readMarketState();
    out.cart = (m.cart || []).reduce((s, c) => s + (c.qty || 0), 0);
    const active = (m.orders || []).filter(o => o.step !== 'delivered' && o.step !== 'cancelled').length;
    out.myOrders = active;
    out.incoming = active;
  } catch {}
  return out;
}

export default function Navbar() {
  const { user, userRoles, membership, signOut } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [syncSt, setSyncSt] = useState(getSyncStatus);
  const uid = user?.id;
  const [badges, setBadges] = useState(() => readBadges(uid));
  const [sheetOpen, setSheetOpen] = useState(false);
  const [catMenuOpen, setCatMenuOpen] = useState(false);
  const catMenuRef = useRef(null);

  useEffect(() => {
    document.body.style.overflow = sheetOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [sheetOpen]);

  useEffect(() => {
    if (!catMenuOpen) return undefined;
    const onPointerDown = (e) => {
      if (catMenuRef.current && !catMenuRef.current.contains(e.target)) {
        setCatMenuOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setCatMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [catMenuOpen]);
  const [headerQuery, setHeaderQuery] = useState('');

  const handleHeaderSearch = (e) => {
    e.preventDefault();
    const s = headerQuery.trim().toLocaleLowerCase('tr-TR');
    if (!s) { navigate('/lazim-ai'); return; }
    if (/3b|cad|tasar|oda|plan|röleve|studio/.test(s)) navigate('/studyo');
    else if (/fikir|ilham|dekorasyon|aydınlatma|mobilya|bahçe|perde/.test(s)) navigate('/tasarim-fikirleri');
    else if (/çilingir|nakliyat|temizlik|kombi|klima|acil|tesisat|elektrik|boya|parke|fayans|seramik|tadilat/.test(s)) navigate('/hizmetler');
    else if (/mimar|usta/.test(s)) navigate(`/ustalar?q=${encodeURIComponent(headerQuery.trim())}`);
    else navigate(`/ustalar?q=${encodeURIComponent(headerQuery.trim())}`);
    setHeaderQuery('');
  };

  const isPro = user?.role === 'provider' || user?.role === 'architect' || user?.role === 'seller';
  const isRealUser = Boolean(user && !user.isDemo && !String(user.id || '').startsWith('demo-'));
  const isAdmin = Boolean(
    isRealUser && (user?.role === 'admin' || (userRoles || []).some(r => r.role_code === 'admin' && r.status === 'active'))
  );

  const desktopNavItems = isPro
    ? [
        { to: '/', label: 'Panel', end: true },
        { to: '/is-havuzu', label: 'İş Havuzu' },
        { to: '/verdigim-teklifler', label: 'Tekliflerim' },
        { to: '/aktif-isler', label: 'Aktif İşler' },
        { to: '/studyo', label: 'CAD Masası' },
        { to: '/ustalar', label: 'Vitrin' },
      ]
    : [
        { to: '/', label: 'Ana Sayfa', end: true },
        { to: '/studyo', label: 'Tasarım Stüdyosu' },
        { to: '/tasarim-fikirleri', label: 'Tasarım Galerisi' },
        { to: '/hizmetler', label: 'Hizmet Çağır' },
        { to: '/ustalar', label: 'Ustalar & Mimarlar' },
      ];
  const fullDesktopNav = isAdmin
    ? [...desktopNavItems, { to: '/admin', label: 'Admin' }]
    : desktopNavItems;
  const baseNav = isPro ? PROVIDER_NAV : CUSTOMER_NAV;
  const nav = isAdmin
    ? [...baseNav, { group: 'YÖNETİM', items: [{ to: '/admin', label: 'Yönetici Paneli', short: 'Admin', icon: ShieldCheck }] }]
    : baseNav;
  const allItems = nav.flatMap(g => g.items);
  const mobileItems = allItems.filter(i => i.mobile);

  useEffect(() => {
    const onSt = (e) => setSyncSt(e.detail || 'live');
    const onSync = () => {
      const next = readBadges(uid);
      setBadges(prev => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    };
    onSync();
    const evs = ['lazim-cloud-sync', 'lazim-local-change', 'storage'];
    window.addEventListener('lazim-sync-status', onSt);
    evs.forEach(e => window.addEventListener(e, onSync));
    return () => {
      window.removeEventListener('lazim-sync-status', onSt);
      evs.forEach(e => window.removeEventListener(e, onSync));
    };
  }, [uid]);

  useEffect(() => {
    setSheetOpen(false);
    setCatMenuOpen(false);
  }, [pathname]);

  const syncDot = syncSt === 'live' ? '#22C55E' : syncSt === 'saving' ? '#38BDF8' : '#EAB308';
  const syncText = syncSt === 'live' ? 'Senkron' : syncSt === 'saving' ? 'Eşitleniyor…' : 'Yerel';
  const badgeOf = (item) => (item.badge ? badges[item.badge] || 0 : 0);

  const handleAuthAction = async () => {
    setSheetOpen(false);
    if (isRealUser) {
      try { await signOut?.(); } catch {}
      navigate('/giris');
    } else {
      navigate('/giris');
    }
  };

  const renderMenuBody = (isDrawer = false) => (
    <div className="lz-lux-nav-inner">
      {/* 1. MARKA ÜST ALANI (Kendi LAZIM logomuz + slogan + geri/kapat ikonu) */}
      <div className="lz-lux-nav-brand">
        <Link to="/" className="lz-lux-nav-brand-left" onClick={() => setSheetOpen(false)}>
          <img src={`${import.meta.env.BASE_URL}assets/lazim-mark.png`} alt="Lazım" className="lz-lux-nav-logo" />
          <div style={{ minWidth: 0 }}>
            <div className="lz-lux-nav-title">
              Lazım {isPro && <span className="lz-lux-pro-tag">PRO</span>}
            </div>
            <div className="lz-lux-nav-sub">Tasarla • Hizmet Bul • Yönet</div>
          </div>
        </Link>
        {isDrawer && (
          <button
            type="button"
            className="lz-lux-nav-collapse"
            onClick={() => setSheetOpen(false)}
            aria-label="Menüyü kapat"
          >
            <ChevronLeft size={16} />
          </button>
        )}
      </div>

      {/* 2. KULLANICI PROFİL KARTI */}
      <Link
        to={isRealUser ? '/profil' : '/giris'}
        className="lz-lux-user-pill"
        onClick={() => setSheetOpen(false)}
      >
        <div className="lz-lux-user-av">
          {user?.avatar_url ? (
            <img src={user.avatar_url} alt={user?.full_name || 'Profil'} style={{ width: '100%', height: '100%', borderRadius: 'inherit', objectFit: 'cover' }} />
          ) : (
            <User size={18} />
          )}
          {isRealUser && <i style={{ background: '#22C55E' }} title="Çevrimiçi" />}
        </div>
        <div className="lz-lux-user-info">
          <strong>{user?.full_name || 'Misafir Kullanıcı'}</strong>
          <span className="lz-lux-user-tier">
            {isRealUser ? (membership?.label || 'Standart Üye') : 'Giriş Yap / Kayıt Ol'}
          </span>
        </div>
        <ChevronRight size={16} className="lz-lux-user-chev" />
      </Link>

      {/* 3. KATEGORİZE MENÜ LİNKLERİ */}
      <nav className="lz-lux-nav-list">
        {nav.map((g, gi) => (
          <div key={gi} className="lz-lux-nav-group">
            {g.group && (
              <div className="lz-lux-nav-ghead">
                <span>{g.group}</span>
                <i />
              </div>
            )}
            {g.items.map((item) => {
              const Icon = item.icon;
              const n = badgeOf(item);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setSheetOpen(false)}
                  className={({ isActive }) =>
                    `lz-lux-nav-item ${isActive ? 'active' : ''} ${item.featured ? 'is-featured' : ''}`
                  }
                >
                  <span className="lz-lux-nav-indicator" aria-hidden="true" />
                  <Icon size={17} className="lz-lux-nav-ic" />
                  <span className="lz-lux-nav-lbl">{item.label}</span>
                  {item.pill && <span className="lz-lux-nav-pill">{item.pill}</span>}
                  {n > 0 && <span className="lz-lux-nav-cnt">{n}</span>}
                  {(item.primary || item.featured) && <ChevronRight size={15} className="lz-lux-nav-arr" />}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      {/* 4. 3B TASARIM STÜDYOSU MİNİ VİTRİN KARTI */}
      <Link to="/studyo" className="lz-lux-nav-promo" onClick={() => setSheetOpen(false)}>
        <img src={STUDIO_CARD_PHOTO} alt="3B Tasarım Stüdyosu" className="lz-lux-nav-promo-img" loading="lazy" />
        <div className="lz-lux-nav-promo-body">
          <strong>3B Tasarım Stüdyosu</strong>
          <small>Hayalindeki mekanı tasarla</small>
        </div>
        <span className="lz-lux-nav-promo-go" aria-hidden="true">
          <ArrowRight size={14} />
        </span>
      </Link>

      {/* 5. ALT HIZLI İŞLEM ÇUBUĞU (Ayarlar | Destek | Çıkış / Giriş) */}
      <div className="lz-lux-nav-foot">
        <Link to="/hesap" onClick={() => setSheetOpen(false)}>
          <Settings size={14} /> <span>Ayarlar</span>
        </Link>
        <i />
        <Link to="/mesajlar" onClick={() => setSheetOpen(false)}>
          <Headphones size={14} /> <span>Destek</span>
        </Link>
        <i />
        <button type="button" onClick={handleAuthAction}>
          {isRealUser ? <><LogOut size={14} /> <span>Çıkış Yap</span></> : <><LogIn size={14} /> <span>Giriş Yap</span></>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* MASAÜSTÜ TAM GENİŞLİK 2 KATMANLI LAZIM-VİTRİN KURUMSAL ÜST BAR */}
      <header className={`lz-top-header ${isPro ? 'is-pro' : ''}`}>
        {/* 1. Ana Logo + Arama + Bildirim + Kullanıcı Satırı */}
        <div className="lz-v-mainbar">
          <div className="lz-v-mainbar-in">
            <Link to="/" className="lz-top-brand">
              <img src={`${import.meta.env.BASE_URL}assets/lazim-mark.png`} alt="Lazım" className="lz-top-logo" />
              <span className="lz-top-wordmark">
                Lazım {isPro && <span className="lz-lux-pro-tag">PRO</span>}
              </span>
            </Link>

            <form className="lz-v-search" onSubmit={handleHeaderSearch}>
              <input
                type="text"
                placeholder="Mutfak tadilatı, iç mimar, boya ustası, 3B tasarım…"
                value={headerQuery}
                onChange={(e) => setHeaderQuery(e.target.value)}
                aria-label="Hizmet, usta veya tasarım ara"
              />
              <button type="submit" className="lz-v-search-btn" aria-label="Ara">
                <Search size={18} />
              </button>
            </form>

            <div className="lz-top-utils">
              <div className="lz-v-notif-wrap">
                <NotificationBell role={isPro ? 'provider' : 'customer'} />
              </div>
              <span className="lz-v-vsep" aria-hidden="true" />
              <Link to={isRealUser ? '/profil' : '/giris'} className="lz-v-user">
                <span className="lz-v-user-av">
                  {user?.avatar_url ? (
                    <img src={user.avatar_url} alt={user?.full_name || 'Profil'} />
                  ) : (
                    <User size={18} />
                  )}
                </span>
                <span className="lz-v-user-meta">
                  <strong>{isRealUser ? (user?.full_name || 'Hesabım') : 'Giriş Yap'}</strong>
                  <small>{isRealUser ? (membership?.label || 'Standart Üye') : 'Hesap Oluştur'}</small>
                </span>
                <ChevronDown size={14} className="lz-v-user-chev" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        {/* 2. Kategori Mega Menüsü + Ortalanmış Ana Navigasyon */}
        <div className="lz-v-navbar">
          <div className="lz-v-navbar-in">
            <div className="lz-v-cat-menu-wrap" ref={catMenuRef}>
              <button
                type="button"
                className={`lz-v-cat-btn ${catMenuOpen ? 'open' : ''}`}
                aria-expanded={catMenuOpen}
                aria-haspopup="true"
                onClick={() => setCatMenuOpen((v) => !v)}
              >
                <LayoutGrid size={16} />
                <span>Tüm Kategoriler</span>
                <ChevronDown size={14} className="lz-v-cat-chev" />
              </button>

              {catMenuOpen && (
                <div className="lz-v-megamenu" role="menu" aria-label="Tüm kategoriler menüsü">
                  <div className="lz-v-mm-cols">
                    <div className="lz-v-mm-group">
                      <div className="lz-v-mm-title">Yaşam Alanları</div>
                      <div className="lz-v-mm-list">
                        {ROOM_CATEGORIES.filter((c) => c.group === 'spaces').map((c) => {
                          const Icon = c.icon;
                          return (
                            <Link
                              key={c.key}
                              to={c.to}
                              role="menuitem"
                              className="lz-v-mm-item"
                              onClick={() => setCatMenuOpen(false)}
                            >
                              <img src={c.photo} alt="" className="lz-v-mm-thumb" loading="lazy" />
                              <div className="lz-v-mm-meta">
                                <strong><Icon size={13} /> {c.label}</strong>
                                <small>{c.sub}</small>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    </div>

                    <div className="lz-v-mm-group">
                      <div className="lz-v-mm-title">Dekorasyon &amp; Yüzeyler</div>
                      <div className="lz-v-mm-list">
                        {ROOM_CATEGORIES.filter((c) => c.group === 'decor').map((c) => {
                          const Icon = c.icon;
                          return (
                            <Link
                              key={c.key}
                              to={c.to}
                              role="menuitem"
                              className="lz-v-mm-item"
                              onClick={() => setCatMenuOpen(false)}
                            >
                              <img src={c.photo} alt="" className="lz-v-mm-thumb" loading="lazy" />
                              <div className="lz-v-mm-meta">
                                <strong><Icon size={13} /> {c.label}</strong>
                                <small>{c.sub}</small>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    </div>

                    <div className="lz-v-mm-group">
                      <div className="lz-v-mm-title">Hizmet &amp; Uzmanlıklar</div>
                      <div className="lz-v-mm-list">
                        {MEGA_MENU_SERVICES.map((s) => {
                          const Icon = s.icon;
                          return (
                            <Link
                              key={s.to}
                              to={s.to}
                              role="menuitem"
                              className="lz-v-mm-item is-service"
                              onClick={() => setCatMenuOpen(false)}
                            >
                              <span className="lz-v-mm-ic" aria-hidden="true">
                                <Icon size={16} />
                              </span>
                              <div className="lz-v-mm-meta">
                                <strong>{s.label}</strong>
                                <small>{s.sub}</small>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <Link
                    to="/studyo"
                    className="lz-v-mm-promo"
                    onClick={() => setCatMenuOpen(false)}
                  >
                    <img src={STUDIO_CARD_PHOTO} alt="3B Tasarım Stüdyosu" loading="lazy" />
                    <div className="lz-v-mm-promo-scrim" aria-hidden="true" />
                    <div className="lz-v-mm-promo-body">
                      <span className="lz-v-mm-badge">3B Stüdyo</span>
                      <strong>Odanı Ölçülendir, Renkleri Canlı Dene</strong>
                      <span className="lz-v-mm-cta">
                        Tasarıma Başla <ArrowRight size={14} />
                      </span>
                    </div>
                  </Link>
                </div>
              )}
            </div>

            <nav className="lz-v-nav-links" aria-label="Ana menü">
              {fullDesktopNav.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => `lz-v-nav-link ${isActive ? 'active' : ''}`}
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>

            <div className="lz-v-nav-spacer" aria-hidden="true" />
          </div>
        </div>
      </header>

      {/* MOBİL ÜST BAR */}
      <header className="mobile-top">
        <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 8, textDecoration: 'none' }}>
          <img src={`${import.meta.env.BASE_URL}assets/lazim-mark.png`} alt="Lazım" style={{ width: 30, height: 30, borderRadius: 8 }} />
          <strong style={{ letterSpacing: '.04em', fontSize: 15, color: '#2B0862' }}>Lazım {isPro ? 'PRO' : ''}</strong>
        </Link>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <NotificationBell role={isPro ? 'provider' : 'customer'} compact />
          <Link to={isRealUser ? '/hesap' : '/giris'} className="badge brand" style={{ fontSize: 11 }}>
            {isRealUser ? 'Hesabım' : 'Giriş Yap'}
          </Link>
        </div>
      </header>

      {/* MOBİL ALT SEKME ÇUBUĞU */}
      <nav className={`mobile-tabs ${isPro ? 'is-pro' : ''}`}>
        {mobileItems.map(item => {
          const Icon = item.icon;
          const n = badgeOf(item);
          return (
            <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => (isActive ? 'active' : '')} style={{ position: 'relative' }}>
              <Icon size={17} />
              <span>{item.short}</span>
              {n > 0 && <i className="mob-tab-dot">{n}</i>}
            </NavLink>
          );
        })}
        <button type="button" className={sheetOpen ? 'active' : ''} onClick={() => setSheetOpen(v => !v)}>
          {sheetOpen ? <X size={17} /> : <Menu size={17} />}
          <span>Menü</span>
        </button>
      </nav>

      {/* MOBİL LÜKS SOL ÇEKMECE MENÜ (Aynı Şampanya-Altın Obsidyen Tasarım) */}
      {sheetOpen && (
        <div className="lz-lux-drawer-bg" onClick={() => setSheetOpen(false)}>
          <aside className={`lz-lux-drawer ${isPro ? 'is-pro' : ''}`} onClick={e => e.stopPropagation()}>
            {renderMenuBody(true)}
          </aside>
        </div>
      )}
    </>
  );
}
