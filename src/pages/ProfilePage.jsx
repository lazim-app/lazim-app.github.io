import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  User, Mail, Phone, MapPin, Pencil, CheckCircle2, AlertTriangle,
  Lock, Crown, Bell, Camera, Trash2, Upload, Briefcase, Compass, Store,
  Home, ShieldCheck, KeyRound, LogOut, Clock, X, ArrowUpRight, Check,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ILLER } from '../data/catalogData';
import { isSyntheticEmail } from '../services/authIdentifier';

const TABS = [
  { id: 'profile', label: 'Profil Bilgilerim', icon: User },
  { id: 'security', label: 'Hesap Güvenliği', icon: Lock },
  { id: 'membership', label: 'Üyelik & Plan', icon: Crown },
  { id: 'notifications', label: 'Bildirim Ayarları', icon: Bell },
];

const ROLE_CARDS = [
  {
    code: 'customer',
    label: 'Hizmet Alan',
    desc: 'Tasarım, tadilat ve diğer hizmetler için teklif alır, projelerimi yönetirim.',
    icon: Home,
    requestable: false,
  },
  {
    code: 'provider',
    label: 'Hizmet Veren / Usta',
    desc: 'Tadilat, montaj, uygulama ve benzeri hizmetler sunarım.',
    icon: Briefcase,
    requestable: true,
  },
  {
    code: 'architect',
    label: 'Mimar / Tasarımcı',
    desc: 'Tasarım, 3B modelleme, proje ve danışmanlık hizmeti veririm.',
    icon: Compass,
    requestable: true,
  },
  {
    code: 'seller',
    label: 'Satıcı / Firma',
    desc: 'Kurumsal tedarik ve yapı malzemesi çözümleri sunarım.',
    icon: Store,
    requestable: true,
  },
];

const STATUS_META = {
  active: { text: 'Aktif', tone: 'ok' },
  pending: { text: 'Onay Bekliyor', tone: 'warn' },
  suspended: { text: 'Askıda', tone: 'muted' },
  rejected: { text: 'Reddedildi', tone: 'err' },
};

const PRO_ROLE_CODES = new Set(['provider', 'architect', 'seller']);

function readNotifPrefs(userId) {
  const defaults = {
    quotes: true,
    messages: true,
    security: true,
    announcements: false,
  };
  try {
    const raw = localStorage.getItem(`lazim_notif_prefs_${userId || 'guest'}`);
    if (!raw) return defaults;
    return { ...defaults, ...JSON.parse(raw) };
  } catch {
    return defaults;
  }
}

function resizeAvatarToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Fotoğraf okunamadı.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Geçersiz görsel dosyası.'));
      img.onload = () => {
        const size = 240;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export default function ProfilePage({ initialTab = 'profile' }) {
  const {
    user,
    userRoles,
    membership,
    updateProfile,
    updatePassword,
    signOut,
    applyForRole,
    switchDemoRole,
  } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const fileInputRef = useRef(null);

  const isRealUser = Boolean(user && !user.isDemo && !String(user.id || '').startsWith('demo-'));
  const membershipLabel = membership?.label || 'Standart Üye';

  const resolveInitialTab = () => {
    const q = searchParams.get('tab');
    if (q === 'guvenlik' || q === 'security') return 'security';
    if (q === 'uyelik' || q === 'membership') return 'membership';
    if (q === 'bildirimler' || q === 'notifications') return 'notifications';
    if (TABS.some(t => t.id === initialTab)) return initialTab;
    return 'profile';
  };

  const [activeTab, setActiveTab] = useState(resolveInitialTab);
  const [busy, setBusy] = useState(false);
  const [roleBusy, setRoleBusy] = useState('');
  const [notice, setNotice] = useState(null);

  // Profil formu
  const buildFormFromUser = (u) => ({
    full_name: u?.full_name || '',
    phone: u?.phone || '',
    city: u?.city || 'İstanbul',
    district: u?.district || '',
    bio: u?.bio || '',
    avatar_url: u?.avatar_url || '',
    trade: u?.trade || '',
    company_name: u?.company_name || '',
    years_exp: u?.years_exp ?? 0,
    price_range: u?.price_range || '',
  });

  const [form, setForm] = useState(() => buildFormFromUser(user));

  // Güvenlik formu
  const [newPass, setNewPass] = useState('');
  const [newPass2, setNewPass2] = useState('');

  // Bildirim tercihleri
  const [notifPrefs, setNotifPrefs] = useState(() => readNotifPrefs(user?.id));

  useEffect(() => {
    setForm(buildFormFromUser(user));
    setNotifPrefs(readNotifPrefs(user?.id));
  }, [user]);

  useEffect(() => {
    const q = searchParams.get('tab');
    if (q === 'guvenlik' || q === 'security') setActiveTab('security');
    else if (q === 'uyelik' || q === 'membership') setActiveTab('membership');
    else if (q === 'bildirimler' || q === 'notifications') setActiveTab('notifications');
    else if (q === 'profil' || q === 'profile') setActiveTab('profile');
  }, [searchParams]);

  const roleMap = useMemo(() => new Map((userRoles || []).map(r => [r.role_code, r])), [userRoles]);

  // Mesleki alanlar yalnızca kullanıcının aktif birincil rolü profesyonel ise gösterilir
  const hasActiveProRole = useMemo(() => {
    const currentRole = user?.role || 'customer';
    if (!PRO_ROLE_CODES.has(currentRole)) return false;
    const entry = roleMap.get(currentRole);
    return !entry || entry.status === 'active';
  }, [user?.role, roleMap]);

  const switchTab = (tabId) => {
    setActiveTab(tabId);
    setNotice(null);
    const paramMap = {
      profile: 'profil',
      security: 'guvenlik',
      membership: 'uyelik',
      notifications: 'bildirimler',
    };
    setSearchParams({ tab: paramMap[tabId] || 'profil' }, { replace: true });
  };

  const setField = (key, value) => setForm(prev => ({ ...prev, [key]: value }));

  const handleAvatarFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setNotice(null);
    if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
      setNotice({ type: 'err', text: 'Yalnızca JPG, PNG veya WebP formatında fotoğraf yükleyebilirsiniz.' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setNotice({ type: 'err', text: 'Profil fotoğrafı en fazla 5 MB olabilir.' });
      return;
    }
    try {
      const dataUrl = await resizeAvatarToDataUrl(file);
      setField('avatar_url', dataUrl);
      setNotice({ type: 'ok', text: 'Fotoğraf hazırlandı. Kaydetmek için "Değişiklikleri Kaydet" butonuna basın.' });
    } catch (err) {
      setNotice({ type: 'err', text: err?.message || 'Fotoğraf işlenemedi.' });
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setNotice(null);
    if (form.full_name.trim().length < 2) {
      setNotice({ type: 'err', text: 'Ad Soyad en az 2 karakter olmalıdır.' });
      return;
    }
    if (form.bio.length > 500) {
      setNotice({ type: 'err', text: 'Hakkımda alanı en fazla 500 karakter olabilir.' });
      return;
    }

    const payload = {
      full_name: form.full_name.trim(),
      phone: form.phone.trim(),
      city: form.city,
      district: form.district.trim(),
      bio: form.bio.trim(),
      avatar_url: form.avatar_url.trim(),
    };

    if (hasActiveProRole) {
      payload.trade = form.trade.trim();
      payload.company_name = form.company_name.trim();
      payload.years_exp = Math.max(0, Math.min(70, parseInt(form.years_exp, 10) || 0));
      payload.price_range = form.price_range.trim();
    }

    setBusy(true);
    try {
      const res = await updateProfile(payload);
      if (res?.error) {
        setNotice({ type: 'err', text: res.error.message || 'Profil güncellenemedi.' });
      } else {
        setNotice({
          type: 'ok',
          text: isRealUser
            ? 'Profil bilgileriniz güvenli şekilde veritabanına kaydedildi.'
            : 'Misafir önizleme profiliniz yerel olarak güncellendi.',
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResetProfile = () => {
    setForm(buildFormFromUser(user));
    setNotice(null);
  };

  const handleRoleAction = async (roleCode) => {
    setNotice(null);
    const existing = roleMap.get(roleCode);
    const isPrimary = user?.role === roleCode || Boolean(existing?.is_primary);

    if (existing?.status === 'active') {
      if (isPrimary) return;
      setRoleBusy(roleCode);
      try {
        const res = await switchDemoRole(roleCode);
        if (res?.error) {
          setNotice({ type: 'err', text: res.error.message || 'Aktif rol değiştirilemedi.' });
        } else {
          const label = ROLE_CARDS.find(r => r.code === roleCode)?.label || roleCode;
          setNotice({ type: 'ok', text: `Aktif görünüm "${label}" olarak güncellendi.` });
        }
      } finally {
        setRoleBusy('');
      }
      return;
    }

    if (existing?.status === 'pending') {
      setNotice({ type: 'ok', text: 'Bu rol başvurunuz yönetici incelemesinde bekliyor.' });
      return;
    }

    if (!isRealUser) {
      setNotice({ type: 'err', text: 'Profesyonel rol başvurusu için gerçek hesabınızla giriş yapmalısınız.' });
      return;
    }

    setRoleBusy(roleCode);
    try {
      const res = await applyForRole(roleCode);
      if (res?.error) {
        setNotice({ type: 'err', text: typeof res.error === 'string' ? res.error : (res.error.message || 'Başvuru oluşturulamadı.') });
      } else {
        const label = ROLE_CARDS.find(r => r.code === roleCode)?.label || roleCode;
        setNotice({ type: 'ok', text: `${label} başvurunuz alındı. Yönetici onayından sonra aktifleşecektir.` });
      }
    } finally {
      setRoleBusy('');
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setNotice(null);
    if (newPass.length < 6) {
      setNotice({ type: 'err', text: 'Yeni şifre en az 6 karakter olmalıdır.' });
      return;
    }
    if (newPass !== newPass2) {
      setNotice({ type: 'err', text: 'Girilen yeni şifreler birbiriyle eşleşmiyor.' });
      return;
    }
    setBusy(true);
    try {
      const res = await updatePassword(newPass);
      if (res?.error) {
        setNotice({ type: 'err', text: res.error.message || 'Şifre güncellenemedi.' });
      } else {
        setNotice({ type: 'ok', text: 'Şifreniz başarıyla güncellendi.' });
        setNewPass('');
        setNewPass2('');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    try {
      await signOut();
      navigate('/giris', { replace: true });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleNotif = (key) => {
    const next = { ...notifPrefs, [key]: !notifPrefs[key] };
    setNotifPrefs(next);
    try {
      localStorage.setItem(`lazim_notif_prefs_${user?.id || 'guest'}`, JSON.stringify(next));
      setNotice({ type: 'ok', text: 'Bildirim tercihiniz bu cihaz için kaydedildi.' });
    } catch {
      setNotice({ type: 'err', text: 'Tercih tarayıcıda saklanamadı.' });
    }
  };

  const initials = (form.full_name || user?.full_name || 'K')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase())
    .join('');

  return (
    <div className="lz-prof-page">
      {/* Üst Başlık & Dekoratif Lila Dalga */}
      <header className="lz-prof-head">
        <div>
          <h1>Hesap &amp; Profil</h1>
          <p>Kişisel bilgilerinizi, rollerinizi ve hesap ayarlarınızı buradan yönetin.</p>
        </div>
      </header>

      {/* 4 Sekmeli Üst Çubuk */}
      <div className="lz-prof-tabs" role="tablist" aria-label="Hesap ve Profil sekmeleri">
        {TABS.map(tab => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`lz-prof-tab ${active ? 'is-active' : ''}`}
              onClick={() => switchTab(tab.id)}
            >
              <Icon size={16} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Durum Bildirimi */}
      {notice && (
        <div className={`lz-prof-alert ${notice.type}`} role="status">
          {notice.type === 'ok' ? <CheckCircle2 size={17} /> : <AlertTriangle size={17} />}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Misafir Uyarısı */}
      {!isRealUser && (
        <div className="lz-prof-guest-bar">
          <div>
            <strong>Misafir modundasınız.</strong> Bilgilerinizin kalıcı olarak hesabınıza kaydedilmesi ve profesyonel rol başvurusu için giriş yapın.
          </div>
          <Link to="/giris" className="lz-prof-btn-primary">Giriş Yap / Kayıt Ol</Link>
        </div>
      )}

      {/* ==================== SEKME 1: PROFİL BİLGİLERİM ==================== */}
      {activeTab === 'profile' && (
        <div className="lz-prof-grid">
          {/* Sol Kart: Kişisel Bilgiler (+ yalnızca aktif profesyonel rollerde mesleki alanlar) */}
          <form className="lz-prof-card" onSubmit={handleSaveProfile}>
            <div className="lz-prof-card-head">
              <span className="lz-prof-card-ic"><User size={18} /></span>
              <div>
                <h2>Kişisel Bilgiler</h2>
                <p>Temel profil bilgilerinizi güncelleyin.</p>
              </div>
            </div>

            {/* Avatar Yükleme / Kaldırma */}
            <div className="lz-prof-avatar-row">
              <div className="lz-prof-avatar-box">
                {form.avatar_url ? (
                  <img src={form.avatar_url} alt={form.full_name || 'Profil'} />
                ) : (
                  <span className="lz-prof-avatar-init">{initials || 'L'}</span>
                )}
                <button
                  type="button"
                  className="lz-prof-avatar-cam"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Profil fotoğrafı seç"
                >
                  <Camera size={13} />
                </button>
              </div>
              <div className="lz-prof-avatar-actions">
                <div className="lz-prof-avatar-btns">
                  <button
                    type="button"
                    className="lz-prof-btn-ghost"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload size={14} /> Fotoğraf Yükle
                  </button>
                  {form.avatar_url && (
                    <button
                      type="button"
                      className="lz-prof-btn-ghost is-danger"
                      onClick={() => setField('avatar_url', '')}
                    >
                      <Trash2 size={14} /> Kaldır
                    </button>
                  )}
                </div>
                <small>JPG, PNG (Maks. 5 MB) · Opsiyonel</small>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  style={{ display: 'none' }}
                  onChange={handleAvatarFile}
                />
              </div>
            </div>

            {/* Temel Alanlar */}
            <div className="lz-prof-form-grid">
              <div className="lz-prof-field">
                <label htmlFor="prof-fullname">Ad Soyad *</label>
                <div className="lz-prof-input-wrap">
                  <User size={16} className="lz-prof-input-ic" />
                  <input
                    id="prof-fullname"
                    type="text"
                    required
                    placeholder="Adınız Soyadınız"
                    value={form.full_name}
                    onChange={e => setField('full_name', e.target.value)}
                  />
                </div>
              </div>

              <div className="lz-prof-field">
                <label htmlFor="prof-email">{user?.username ? `E-posta / @${user.username}` : 'E-posta *'}</label>
                <div className="lz-prof-input-wrap is-readonly">
                  <Mail size={16} className="lz-prof-input-ic" />
                  <input
                    id="prof-email"
                    type="text"
                    readOnly
                    value={isSyntheticEmail(user?.email) ? `@${user?.username || user?.email?.split('@')[0]}` : (user?.email || '')}
                    aria-readonly="true"
                  />
                </div>
              </div>

              <div className="lz-prof-field">
                <label htmlFor="prof-phone">Telefon</label>
                <div className="lz-prof-input-wrap">
                  <Phone size={16} className="lz-prof-input-ic" />
                  <input
                    id="prof-phone"
                    type="tel"
                    placeholder="+90 5XX XXX XX XX"
                    value={form.phone}
                    onChange={e => setField('phone', e.target.value)}
                  />
                </div>
              </div>

              <div className="lz-prof-field">
                <label htmlFor="prof-city">Şehir</label>
                <div className="lz-prof-input-wrap">
                  <MapPin size={16} className="lz-prof-input-ic" />
                  <select
                    id="prof-city"
                    value={form.city}
                    onChange={e => setField('city', e.target.value)}
                  >
                    {ILLER.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>

              <div className="lz-prof-field lz-prof-span-2">
                <label htmlFor="prof-district">İlçe</label>
                <div className="lz-prof-input-wrap">
                  <MapPin size={16} className="lz-prof-input-ic" />
                  <input
                    id="prof-district"
                    type="text"
                    placeholder="Örn: Kadıköy / Şehzadeler"
                    value={form.district}
                    onChange={e => setField('district', e.target.value)}
                  />
                </div>
              </div>

              <div className="lz-prof-field lz-prof-span-2">
                <label htmlFor="prof-bio">Hakkımda (Opsiyonel)</label>
                <div className="lz-prof-textarea-wrap">
                  <Pencil size={15} className="lz-prof-textarea-ic" />
                  <textarea
                    id="prof-bio"
                    rows={3}
                    maxLength={500}
                    placeholder="Kendinizden, ilgi alanlarınızdan veya platformdaki amacınızdan bahsedin..."
                    value={form.bio}
                    onChange={e => setField('bio', e.target.value)}
                  />
                </div>
                <span className="lz-prof-char-cnt">{form.bio.length} / 500</span>
              </div>
            </div>

            {/* Yalnızca Aktif Profesyonel Roller İçin Mesleki Bilgiler */}
            {hasActiveProRole && (
              <div className="lz-prof-pro-block">
                <div className="lz-prof-pro-head">
                  <Briefcase size={16} />
                  <strong>Mesleki &amp; Uzmanlık Bilgileri</strong>
                  <span>Aktif profesyonel rolünüz için vitrin bilgileri</span>
                </div>
                <div className="lz-prof-form-grid">
                  <div className="lz-prof-field">
                    <label htmlFor="prof-trade">Uzmanlık / Meslek</label>
                    <div className="lz-prof-input-wrap">
                      <Briefcase size={16} className="lz-prof-input-ic" />
                      <input
                        id="prof-trade"
                        type="text"
                        placeholder="Örn: İç Mimar, Tadilat & Boya"
                        value={form.trade}
                        onChange={e => setField('trade', e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="lz-prof-field">
                    <label htmlFor="prof-company">Firma / Ofis Adı</label>
                    <div className="lz-prof-input-wrap">
                      <Store size={16} className="lz-prof-input-ic" />
                      <input
                        id="prof-company"
                        type="text"
                        placeholder="Opsiyonel"
                        value={form.company_name}
                        onChange={e => setField('company_name', e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="lz-prof-field">
                    <label htmlFor="prof-exp">Deneyim Yılı (0–70)</label>
                    <div className="lz-prof-input-wrap">
                      <Clock size={16} className="lz-prof-input-ic" />
                      <input
                        id="prof-exp"
                        type="number"
                        min={0}
                        max={70}
                        value={form.years_exp}
                        onChange={e => setField('years_exp', e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="lz-prof-field">
                    <label htmlFor="prof-price">Fiyat Aralığı</label>
                    <div className="lz-prof-input-wrap">
                      <Pencil size={16} className="lz-prof-input-ic" />
                      <input
                        id="prof-price"
                        type="text"
                        placeholder="Örn: 350 – 750 ₺ / m²"
                        value={form.price_range}
                        onChange={e => setField('price_range', e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Kaydet & İptal */}
            <div className="lz-prof-actions">
              <button type="submit" className="lz-prof-btn-primary" disabled={busy}>
                <CheckCircle2 size={16} />
                <span>{busy ? 'Kaydediliyor…' : 'Değişiklikleri Kaydet'}</span>
              </button>
              <button type="button" className="lz-prof-btn-ghost" disabled={busy} onClick={handleResetProfile}>
                <X size={15} />
                <span>İptal</span>
              </button>
            </div>
          </form>

          {/* Sağ Sütun: Üyelik Durumu + Hesap Türü & Roller */}
          <div className="lz-prof-side">
            {/* Gerçek Üyelik Durumu Kartı */}
            <section className="lz-prof-tier-card" aria-label="Üyelik Durumu">
              <div className="lz-prof-tier-left">
                <span className="lz-prof-tier-ic"><Crown size={22} /></span>
                <div>
                  <span className="lz-prof-tier-eyebrow">Üyelik Durumu</span>
                  <strong>{membershipLabel}</strong>
                  <small>
                    {membership?.isPaid
                      ? 'Aktif ücretli plan avantajlarınız tanımlıdır.'
                      : 'Temel özelliklere erişim sağlayabilirsiniz.'}
                  </small>
                </div>
              </div>
              <button
                type="button"
                className="lz-prof-tier-cta"
                onClick={() => switchTab('membership')}
              >
                <ArrowUpRight size={15} />
                <span>{membership?.isPaid ? 'Planı Yönet' : 'Üyeliği Yükselt'}</span>
              </button>
            </section>

            {/* Hesap Türü & Roller */}
            <section className="lz-prof-card" aria-label="Hesap Türü ve Roller">
              <div className="lz-prof-card-head">
                <span className="lz-prof-card-ic"><ShieldCheck size={18} /></span>
                <div>
                  <h2>Hesap Türü &amp; Roller</h2>
                  <p>Yetkili rolleriniz arasında geçiş yapın veya profesyonel rol başvurusu oluşturun.</p>
                </div>
              </div>

              <div className="lz-prof-role-list">
                {ROLE_CARDS.map(item => {
                  const Icon = item.icon;
                  const record = roleMap.get(item.code);
                  const isActiveRole = record?.status === 'active' || (item.code === 'customer' && !record);
                  const isPrimary = user?.role === item.code || Boolean(record?.is_primary);
                  const statusMeta = record ? (STATUS_META[record.status] || { text: record.status, tone: 'muted' }) : null;
                  const isPending = record?.status === 'pending';

                  return (
                    <div
                      key={item.code}
                      className={`lz-prof-role-row ${isPrimary ? 'is-selected' : ''}`}
                    >
                      <span className="lz-prof-role-ic"><Icon size={18} /></span>
                      <div className="lz-prof-role-body">
                        <div className="lz-prof-role-title-row">
                          <strong>{item.label}</strong>
                          {isPrimary && <span className="lz-prof-pill ok">Aktif Rol</span>}
                          {!isPrimary && statusMeta && (
                            <span className={`lz-prof-pill ${statusMeta.tone}`}>{statusMeta.text}</span>
                          )}
                        </div>
                        <small>{item.desc}</small>
                      </div>
                      <div className="lz-prof-role-ctrl">
                        {isActiveRole ? (
                          <button
                            type="button"
                            className={`lz-prof-check ${isPrimary ? 'is-checked' : ''}`}
                            disabled={isPrimary || roleBusy === item.code}
                            onClick={() => handleRoleAction(item.code)}
                            aria-label={`${item.label} rolünü aktif yap`}
                            title={isPrimary ? 'Aktif birincil rolünüz' : 'Bu role geç'}
                          >
                            {isPrimary && <Check size={14} strokeWidth={3} />}
                          </button>
                        ) : isPending ? (
                          <span className="lz-prof-pill warn"><Clock size={11} /> İnceleniyor</span>
                        ) : (
                          <button
                            type="button"
                            className="lz-prof-btn-mini"
                            disabled={roleBusy === item.code || !isRealUser}
                            title={!isRealUser ? 'Başvuru için giriş yapmalısınız' : 'Yönetici onayına başvur'}
                            onClick={() => handleRoleAction(item.code)}
                          >
                            {roleBusy === item.code ? 'Gönderiliyor…' : 'Başvur'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="lz-prof-role-note">
                Profesyonel roller güvenlik gereği yönetici onayından sonra aktifleşir; onaylanmamış roller kullanılamaz.
              </p>
            </section>
          </div>
        </div>
      )}

      {/* ==================== SEKME 2: HESAP GÜVENLİĞİ ==================== */}
      {activeTab === 'security' && (
        <div className="lz-prof-grid">
          <form className="lz-prof-card" onSubmit={handleChangePassword}>
            <div className="lz-prof-card-head">
              <span className="lz-prof-card-ic"><KeyRound size={18} /></span>
              <div>
                <h2>Şifre Değiştir</h2>
                <p>Hesabınız için güçlü ve benzersiz bir şifre belirleyin.</p>
              </div>
            </div>

            <div className="lz-prof-form-grid">
              <div className="lz-prof-field lz-prof-span-2">
                <label htmlFor="sec-pass1">Yeni Şifre *</label>
                <div className="lz-prof-input-wrap">
                  <Lock size={16} className="lz-prof-input-ic" />
                  <input
                    id="sec-pass1"
                    type="password"
                    required
                    minLength={6}
                    placeholder="En az 6 karakter"
                    value={newPass}
                    onChange={e => setNewPass(e.target.value)}
                  />
                </div>
              </div>

              <div className="lz-prof-field lz-prof-span-2">
                <label htmlFor="sec-pass2">Yeni Şifre (Tekrar) *</label>
                <div className="lz-prof-input-wrap">
                  <Lock size={16} className="lz-prof-input-ic" />
                  <input
                    id="sec-pass2"
                    type="password"
                    required
                    minLength={6}
                    placeholder="Yeni şifrenizi tekrar yazın"
                    value={newPass2}
                    onChange={e => setNewPass2(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="lz-prof-actions">
              <button type="submit" className="lz-prof-btn-primary" disabled={busy || !isRealUser}>
                <KeyRound size={15} />
                <span>{busy ? 'Güncelleniyor…' : 'Şifreyi Güncelle'}</span>
              </button>
            </div>
          </form>

          <section className="lz-prof-card">
            <div className="lz-prof-card-head">
              <span className="lz-prof-card-ic"><ShieldCheck size={18} /></span>
              <div>
                <h2>Oturum &amp; Hesap Durumu</h2>
                <p>Aktif oturumunuzu ve hesap güvenlik bilgilerinizi görüntüleyin.</p>
              </div>
            </div>

            <div className="lz-prof-kv-list">
              <div>
                <span>Oturum Türü</span>
                <strong>{isRealUser ? 'Doğrulanmış Supabase Oturumu' : 'Misafir Önizleme'}</strong>
              </div>
              <div>
                <span>Kayıtlı E-posta</span>
                <strong>{user?.email || 'Belirtilmedi'}</strong>
              </div>
              <div>
                <span>Hesap Kimliği</span>
                <strong style={{ fontFamily: 'var(--mono)' }}>…{String(user?.id || '').slice(-8)}</strong>
              </div>
              <div>
                <span>Üyelik Seviyesi</span>
                <strong>{membershipLabel}</strong>
              </div>
            </div>

            <div className="lz-prof-actions" style={{ marginTop: 18 }}>
              {isRealUser ? (
                <button type="button" className="lz-prof-btn-danger" disabled={busy} onClick={handleSignOut}>
                  <LogOut size={15} />
                  <span>Güvenli Çıkış Yap</span>
                </button>
              ) : (
                <Link to="/giris" className="lz-prof-btn-primary">Giriş Yap</Link>
              )}
            </div>
          </section>
        </div>
      )}

      {/* ==================== SEKME 3: ÜYELİK & PLAN ==================== */}
      {activeTab === 'membership' && (
        <div className="lz-prof-grid">
          <section className="lz-prof-card">
            <div className="lz-prof-card-head">
              <span className="lz-prof-card-ic"><Crown size={18} /></span>
              <div>
                <h2>Mevcut Üyelik Planınız</h2>
                <p>Hesabınıza tanımlı gerçek üyelik seviyesi.</p>
              </div>
            </div>

            <div className="lz-prof-plan-box">
              <div className="lz-prof-plan-top">
                <span className="lz-prof-pill ok">Aktif Plan</span>
                <h3>{membershipLabel}</h3>
                <p>
                  {membership?.isPaid
                    ? 'Ücretli planınız aktif durumdadır.'
                    : 'Hesabınız şu an ücretsiz Standart Üye planındadır. Herhangi bir ücretli abonelik tanımlı değildir.'}
                </p>
              </div>
              <ul className="lz-prof-plan-list">
                <li><Check size={15} /> 3B Tasarım Stüdyosu ve Tasarım Galerisi erişimi</li>
                <li><Check size={15} /> Hizmet talebi oluşturma ve ustalarla mesajlaşma</li>
                <li><Check size={15} /> LAZIM AI Asistan ile oda &amp; tadilat rehberliği</li>
                <li><Check size={15} /> Onaylı profesyonel rol başvuru imkânı</li>
              </ul>
            </div>
          </section>

          <section className="lz-prof-card">
            <div className="lz-prof-card-head">
              <span className="lz-prof-card-ic"><ShieldCheck size={18} /></span>
              <div>
                <h2>Ücretli Paketler</h2>
                <p>Gelişmiş profesyonel planlar hakkında bilgi.</p>
              </div>
            </div>
            <p className="lz-prof-muted-p">
              Ücretli abonelik paketleri ve online ödeme entegrasyonu henüz devreye alınmamıştır. Paketler açıldığında yalnızca gerçek ödeme ve Supabase abonelik kaydı sonrası hesabınıza tanımlanacaktır.
            </p>
          </section>
        </div>
      )}

      {/* ==================== SEKME 4: BİLDİRİM AYARLARI ==================== */}
      {activeTab === 'notifications' && (
        <section className="lz-prof-card" style={{ maxWidth: 760 }}>
          <div className="lz-prof-card-head">
            <span className="lz-prof-card-ic"><Bell size={18} /></span>
            <div>
              <h2>Bildirim Ayarları</h2>
              <p>Hangi durumlarda uygulama içi bildirim almak istediğinizi seçin.</p>
            </div>
          </div>

          <div className="lz-prof-toggle-list">
            {[
              { key: 'quotes', title: 'Teklif & Talep Güncellemeleri', desc: 'Açtığınız hizmet taleplerine yeni teklif geldiğinde bildirim alın.' },
              { key: 'messages', title: 'Yeni Mesajlar', desc: 'Usta, mimar veya müşterilerden yeni mesaj geldiğinde haberdar olun.' },
              { key: 'security', title: 'Hesap & Rol Güvenliği', desc: 'Şifre değişiklikleri ve profesyonel rol onay sonuçları.' },
              { key: 'announcements', title: 'Platform Duyuruları', desc: 'Yeni özellikler ve tasarım ipuçları hakkında bilgilendirme.' },
            ].map(item => (
              <label key={item.key} className="lz-prof-toggle-row">
                <div>
                  <strong>{item.title}</strong>
                  <small>{item.desc}</small>
                </div>
                <input
                  type="checkbox"
                  className="lz-prof-switch"
                  checked={Boolean(notifPrefs[item.key])}
                  onChange={() => handleToggleNotif(item.key)}
                />
              </label>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
