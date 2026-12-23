import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  User, Save, ShieldCheck, CheckCircle2, AlertTriangle, Briefcase, Store, Compass, Clock, Lock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ILLER } from '../data/catalogData';

const ROLE_META = {
  customer: { label: 'Müşteri (Hizmet Alan)', icon: User, desc: 'Talep açma, 3B/CAD tasarlama ve alışveriş.' },
  provider: { label: 'Hizmet Veren / Usta', icon: Briefcase, desc: 'İş havuzuna teklif verme ve şantiye yönetimi.' },
  seller: { label: 'Ürün Satıcısı', icon: Store, desc: 'LAZIM Market üzerinden ürün listeleme ve sipariş alma.' },
  architect: { label: 'Mimar / İç Mimar', icon: Compass, desc: '3B/CAD röleve, proje ve uygulama teklifleri.' },
  admin: { label: 'Yönetici', icon: ShieldCheck, desc: 'Platform doğrulama ve yönetim yetkisi.' },
};

const STATUS_BADGE = {
  active: { text: 'Aktif', cls: 'ok' },
  pending: { text: 'Onay Bekliyor', cls: 'warn' },
  suspended: { text: 'Askıda', cls: 'dark' },
  rejected: { text: 'Reddedildi', cls: '' },
};

export default function ProfilePage() {
  const { user, userRoles, updateProfile, applyForRole, switchDemoRole } = useAuth();
  const isRealUser = Boolean(user && !user.isDemo && !String(user.id || '').startsWith('demo-'));

  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    phone: user?.phone || '',
    city: user?.city || 'İstanbul',
    district: user?.district || '',
    trade: user?.trade || '',
    company_name: user?.company_name || '',
    years_exp: user?.years_exp ?? 0,
    price_range: user?.price_range || '',
    bio: user?.bio || '',
    avatar_url: user?.avatar_url || '',
  });
  const [busy, setBusy] = useState(false);
  const [roleBusy, setRoleBusy] = useState('');
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    setForm({
      full_name: user?.full_name || '',
      phone: user?.phone || '',
      city: user?.city || 'İstanbul',
      district: user?.district || '',
      trade: user?.trade || '',
      company_name: user?.company_name || '',
      years_exp: user?.years_exp ?? 0,
      price_range: user?.price_range || '',
      bio: user?.bio || '',
      avatar_url: user?.avatar_url || '',
    });
  }, [user]);

  const setField = (k, v) => setForm(prev => ({ ...prev, [k]: v }));

  const handleSave = async (e) => {
    e.preventDefault();
    setNotice(null);
    if (form.full_name.trim().length < 2) {
      setNotice({ type: 'err', text: 'Ad soyad en az 2 karakter olmalıdır.' });
      return;
    }
    setBusy(true);
    try {
      const res = await updateProfile({
        full_name: form.full_name.trim(),
        phone: form.phone.trim(),
        city: form.city,
        district: form.district.trim(),
        trade: form.trade.trim(),
        company_name: form.company_name.trim(),
        years_exp: Math.max(0, Math.min(70, parseInt(form.years_exp, 10) || 0)),
        price_range: form.price_range.trim(),
        bio: form.bio.trim(),
        avatar_url: form.avatar_url.trim(),
      });
      if (res?.error) {
        setNotice({ type: 'err', text: res.error.message || 'Profil güncellenemedi.' });
      } else {
        setNotice({
          type: 'ok',
          text: isRealUser
            ? 'Profil bilgileriniz güvenli şekilde veritabanına kaydedildi.'
            : 'Demo profil bilgileriniz yerel olarak güncellendi.',
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleApplyRole = async (roleCode) => {
    setNotice(null);
    setRoleBusy(roleCode);
    try {
      const res = await applyForRole(roleCode);
      if (res?.error) {
        setNotice({ type: 'err', text: res.error });
      } else {
        setNotice({ type: 'ok', text: `${ROLE_META[roleCode]?.label || roleCode} başvurunuz alındı (onay bekliyor).` });
      }
    } finally {
      setRoleBusy('');
    }
  };

  const handleSetPrimary = async (roleCode) => {
    setNotice(null);
    setRoleBusy(roleCode);
    try {
      const res = await switchDemoRole(roleCode);
      if (res?.error) {
        setNotice({ type: 'err', text: res.error.message || 'Birincil rol değiştirilemedi.' });
      } else {
        setNotice({ type: 'ok', text: `Aktif görünüm "${ROLE_META[roleCode]?.label || roleCode}" olarak güncellendi.` });
      }
    } finally {
      setRoleBusy('');
    }
  };

  const roleMap = new Map((userRoles || []).map(r => [r.role_code, r]));
  const requestableRoles = ['provider', 'seller', 'architect'];

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Profilim &amp; Rollerim</h1>
          <p>Herkese açık vitrin profilinizi ve çoklu rol başvurularınızı tek yerden yönetin.</p>
        </div>
        <Link to="/hesap" className="btn btn-sm">
          <Lock size={14} /> Hesap &amp; Güvenlik
        </Link>
      </div>

      {notice && (
        <div
          className="card"
          role="status"
          style={{
            marginBottom: 16,
            padding: '12px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            background: notice.type === 'ok' ? '#ECFDF5' : '#FEF2F2',
            borderColor: notice.type === 'ok' ? '#A7F3D0' : '#FECACA',
            color: notice.type === 'ok' ? '#065F46' : '#991B1B',
            fontSize: 13.5,
            fontWeight: 600,
          }}
        >
          {notice.type === 'ok' ? <CheckCircle2 size={17} /> : <AlertTriangle size={17} />}
          <span>{notice.text}</span>
        </div>
      )}

      {!isRealUser && (
        <div className="card" style={{ marginBottom: 16, background: '#FFF7ED', borderColor: '#FED7AA', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ fontSize: 13, color: '#9A3412' }}>
            <strong>Misafir Demo Modundasınız:</strong> Profil değişiklikleri yalnızca tarayıcınızda saklanır. Kalıcı hesap ve gerçek rol başvurusu için giriş yapın.
          </div>
          <Link to="/giris" className="btn btn-brand btn-sm">Giriş Yap / Kayıt Ol</Link>
        </div>
      )}

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <form className="card" onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h2 style={{ margin: '0 0 6px', fontSize: 18 }}>Kişisel &amp; Mesleki Bilgiler</h2>

          <div className="grid-2" style={{ gap: 10 }}>
            <div className="field">
              <label>Ad Soyad *</label>
              <input type="text" required value={form.full_name} onChange={e => setField('full_name', e.target.value)} />
            </div>
            <div className="field">
              <label>Telefon (Gizli — yalnızca sizin hesabınızda)</label>
              <input type="tel" placeholder="05XX XXX XX XX" value={form.phone} onChange={e => setField('phone', e.target.value)} />
            </div>
          </div>

          <div className="grid-2" style={{ gap: 10 }}>
            <div className="field">
              <label>Şehir</label>
              <select value={form.city} onChange={e => setField('city', e.target.value)}>
                {ILLER.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="field">
              <label>İlçe</label>
              <input type="text" placeholder="Örn: Kadıköy" value={form.district} onChange={e => setField('district', e.target.value)} />
            </div>
          </div>

          <div className="grid-2" style={{ gap: 10 }}>
            <div className="field">
              <label>Uzmanlık / Meslek</label>
              <input type="text" placeholder="Örn: İç Mimar, Boya & Badana" value={form.trade} onChange={e => setField('trade', e.target.value)} />
            </div>
            <div className="field">
              <label>Firma / Atölye Adı</label>
              <input type="text" placeholder="Opsiyonel" value={form.company_name} onChange={e => setField('company_name', e.target.value)} />
            </div>
          </div>

          <div className="grid-2" style={{ gap: 10 }}>
            <div className="field">
              <label>Deneyim Yılı (0–70)</label>
              <input type="number" min={0} max={70} value={form.years_exp} onChange={e => setField('years_exp', e.target.value)} />
            </div>
            <div className="field">
              <label>Fiyat Aralığı</label>
              <input type="text" placeholder="Örn: 300 – 650 ₺ / m²" value={form.price_range} onChange={e => setField('price_range', e.target.value)} />
            </div>
          </div>

          <div className="field">
            <label>Hakkımda / Portfolyo Özeti</label>
            <textarea rows={3} placeholder="Yaptığınız işler, uzmanlık alanlarınız ve çalışma prensipleriniz..." value={form.bio} onChange={e => setField('bio', e.target.value)} />
          </div>

          <div className="field">
            <label>Profil Fotoğrafı URL (Opsiyonel)</label>
            <input type="url" placeholder="https://..." value={form.avatar_url} onChange={e => setField('avatar_url', e.target.value)} />
          </div>

          <button type="submit" className="btn btn-brand" disabled={busy} style={{ alignSelf: 'flex-start', marginTop: 4 }}>
            <Save size={15} /> {busy ? 'Kaydediliyor…' : 'Değişiklikleri Kaydet'}
          </button>
        </form>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card">
            <h2 style={{ margin: '0 0 10px', fontSize: 18 }}>Mevcut Rollerim</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {(userRoles || []).map(r => {
                const meta = ROLE_META[r.role_code] || { label: r.role_code, icon: User, desc: '' };
                const Icon = meta.icon;
                const st = STATUS_BADGE[r.status] || { text: r.status, cls: '' };
                const isPrimary = r.is_primary || user?.role === r.role_code;
                return (
                  <div
                    key={r.role_code}
                    style={{
                      padding: '11px 13px',
                      borderRadius: 12,
                      border: `1px solid ${isPrimary ? '#F2542D' : 'var(--line)'}`,
                      background: isPrimary ? '#FFF7ED' : '#fff',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Icon size={17} color={isPrimary ? '#F2542D' : '#4B5563'} />
                      <div>
                        <strong style={{ fontSize: 14, display: 'block' }}>{meta.label}</strong>
                        <small style={{ fontSize: 12, color: 'var(--ink-2)' }}>{meta.desc}</small>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span className={`badge ${st.cls}`}>{st.text}</span>
                      {r.status === 'active' && !isPrimary && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          disabled={roleBusy === r.role_code}
                          onClick={() => handleSetPrimary(r.role_code)}
                        >
                          Aktif Yap
                        </button>
                      )}
                      {isPrimary && <span className="badge brand">Birincil</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card">
            <h3 style={{ margin: '0 0 6px', fontSize: 16.5 }}>Yeni Profesyonel Rol Başvurusu</h3>
            <p style={{ margin: '0 0 12px', fontSize: 12.5, color: 'var(--ink-2)' }}>
              Aynı hesap altında birden fazla rol kullanabilirsiniz. Profesyonel roller güvenlik gereği yönetici onayıyla aktifleşir.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {requestableRoles.map(code => {
                const meta = ROLE_META[code];
                const Icon = meta.icon;
                const existing = roleMap.get(code);
                return (
                  <div
                    key={code}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 12,
                      border: '1px solid var(--line)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <Icon size={16} color="#059669" />
                      <div>
                        <strong style={{ fontSize: 13.5, display: 'block' }}>{meta.label}</strong>
                        <small style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>{meta.desc}</small>
                      </div>
                    </div>
                    {existing ? (
                      <span className={`badge ${STATUS_BADGE[existing.status]?.cls || ''}`}>
                        <Clock size={11} /> {STATUS_BADGE[existing.status]?.text || existing.status}
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-ok btn-sm"
                        disabled={roleBusy === code || !isRealUser}
                        title={!isRealUser ? 'Başvuru için gerçek hesabınızla giriş yapın' : ''}
                        onClick={() => handleApplyRole(code)}
                      >
                        {roleBusy === code ? 'Gönderiliyor…' : 'Başvur'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
