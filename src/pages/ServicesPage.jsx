import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Zap, Truck, GraduationCap, MapPin, Star, ShieldCheck, Clock, MessageSquare, Search, X, PlusCircle, FileCheck2 } from 'lucide-react';
import { ILLER, SAMPLE_REVIEWS, avColor, initials } from '../data/catalogData';
import { EXTRA_SERVICE_PROVIDERS, readOnDutyMap } from '../data/serviceCategories';
import { listReviews } from '../services/reviewsService';

const TABS = [
  {
    id: 'acil',
    label: '7/24 Acil Servis',
    sub: 'Çilingir, elektrik/su arıza, kombi & oto çekici',
    icon: Zap,
    accent: '#DC2626',
    quickActions: [
      { label: '🔑 Acil Çilingir Çağır', category: 'Acil Çilingir & Kapı Açma', urgent: true },
      { label: '🔧 Su Kaçağı & Tesisat', category: 'Su Kaçağı & Tesisat Tamiri', urgent: true },
      { label: '⚡ Elektrik Arıza', category: 'Elektrik Arıza & Sigorta', urgent: true },
      { label: '🔥 Kombi & Klima Servisi', category: 'Kombi & Klima Servisi', urgent: true },
      { label: '🚗 Oto Çekici & Yol Yardım', category: 'Oto Çekici & Yol Yardım', urgent: true },
    ],
  },
  {
    id: 'yasam',
    label: 'Ev & Yaşam',
    sub: 'Temizlik, nakliyat, koltuk yıkama & montaj',
    icon: Truck,
    accent: '#0284C7',
    quickActions: [
      { label: '🧹 Ev & Ofis Temizliği', category: 'Ev & Ofis Temizliği', urgent: false },
      { label: '🚚 Evden Eve Nakliyat', category: 'Evden Eve Nakliyat', urgent: false },
      { label: '🛋️ Koltuk & Halı Yıkama', category: 'Koltuk & Halı Yıkama', urgent: false },
      { label: '🛠️ Mobilya & Avize Montaj', category: 'Mobilya & Avize Montaj', urgent: false },
      { label: '🌿 Bahçe & İlaçlama', category: 'Böcek & Haşere İlaçlama', urgent: false },
    ],
  },
  {
    id: 'profesyonel',
    label: 'Uzman & Özel Ders',
    sub: 'Özel ders, fotoğraf/video, organizasyon & dijital',
    icon: GraduationCap,
    accent: '#7C3AED',
    quickActions: [
      { label: '📚 Özel Ders & Sınav Koçluğu', category: 'Özel Ders & Yabancı Dil', urgent: false },
      { label: '📸 Fotoğraf & Video Çekimi', category: 'Fotoğraf & Video Çekimi', urgent: false },
      { label: '🎉 Organizasyon & İkram', category: 'Organizasyon & İkram', urgent: false },
      { label: '💻 Grafik, Web & Dijital', category: 'Grafik, Web & Dijital Hizmet', urgent: false },
    ],
  },
];
// Not: Market & malzeme artık ayrı "Sipariş Ver" sekmesinde (/market)

export default function ServicesPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const initialTab = TABS.some(t => t.id === params.get('tab')) ? params.get('tab') : 'acil';
  const [tab, setTab] = useState(initialTab);
  const [city, setCity] = useState('');
  const [q, setQ] = useState('');
  const [onlyDuty, setOnlyDuty] = useState(params.get('duty') === '1');
  const [onDutyMap, setOnDutyMap] = useState(readOnDutyMap);
  const [liveReviews, setLiveReviews] = useState([]);
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    const refresh = () => {
      setOnDutyMap(readOnDutyMap());
      listReviews().then(r => setLiveReviews(r.data || []));
    };
    refresh();
    window.addEventListener('lazim-cloud-sync', refresh);
    return () => window.removeEventListener('lazim-cloud-sync', refresh);
  }, []);

  const currentTab = TABS.find(t => t.id === tab) || TABS[0];

  const selectTab = (id) => {
    setTab(id);
    setOnlyDuty(false);
    setParams({ tab: id }, { replace: true });
  };

  const providers = EXTRA_SERVICE_PROVIDERS.map(u => {
    const cleanName = u.name.trim();
    const isMarket = /market|nalbur/i.test(u.trade);
    const bucket = isMarket ? 'market' : u.vertical;
    const matched = liveReviews.filter(r => r.provider_id === u.id || (r.provider_name && r.provider_name.toLowerCase() === cleanName.toLowerCase()));
    const isOnDuty = onDutyMap[u.id] !== undefined ? onDutyMap[u.id] : !!u.onDuty;
    const liveRating = matched.length
      ? +(((u.rating * u.reviews) + matched.reduce((s, r) => s + (Number(r.rating) || 5), 0)) / (u.reviews + matched.length)).toFixed(2)
      : u.rating;
    return {
      ...u,
      name: cleanName,
      bucket,
      isOnDuty,
      liveRating,
      liveReviewCount: u.reviews + matched.length,
    };
  });

  const filtered = providers
    .filter(u =>
      u.bucket === tab &&
      (!city || u.city === city) &&
      (!onlyDuty || u.isOnDuty) &&
      (!q.trim() || `${u.name} ${u.trade} ${u.city} ${u.district}`.toLocaleLowerCase('tr-TR').includes(q.toLocaleLowerCase('tr-TR')))
    )
    .sort((a, b) => Number(b.isOnDuty) - Number(a.isOnDuty));

  const openWizardForAction = (act) => {
    try {
      sessionStorage.setItem('lazim_preset_need', JSON.stringify({
        vertical: tab,
        category: act.category,
        urgent: !!act.urgent,
      }));
    } catch {}
    navigate('/ilanlar?new=1');
  };

  const askProvider = (u) => {
    try {
      sessionStorage.setItem('lazim_target_usta', JSON.stringify({
        id: u.id, name: u.name, trade: u.trade, city: u.city, district: u.district,
      }));
    } catch {}
    navigate('/ilanlar?new=1');
  };

  const getProviderReviews = (u) => {
    const matched = liveReviews
      .filter(r => r.provider_id === u.id || (r.provider_name && r.provider_name.toLowerCase() === u.name.toLowerCase()))
      .map(r => ({ name: r.reviewer_name || 'Müşteri', rating: Number(r.rating) || 5, text: r.comment, isLive: true }));
    return [...matched, ...SAMPLE_REVIEWS];
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Hizmet Çağır</h1>
          <p>Acil servis, ev &amp; yaşam ve uzman hizmetleri. Kategori seç, esnafı bul, çağır veya teklif iste.</p>
        </div>
        <button
          type="button"
          className="btn btn-brand btn-sm"
          onClick={() => openWizardForAction(currentTab.quickActions[0])}
        >
          <PlusCircle size={15} /> Hızlı Talep Oluştur
        </button>
      </div>

      {/* 3 Net Alt Sekme */}
      <div className="grid-3" style={{ marginBottom: 18 }}>
        {TABS.map(t => {
          const Icon = t.icon;
          const active = t.id === tab;
          const count = providers.filter(p => p.bucket === t.id).length;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => selectTab(t.id)}
              className="card"
              style={{
                padding: '14px 16px', textAlign: 'left', cursor: 'pointer',
                border: active ? `1.5px solid ${t.accent}` : '1px solid var(--line)',
                background: active ? 'rgba(213, 176, 129, .16)' : 'rgba(255, 255, 255, .04)',
                boxShadow: active ? '0 10px 24px -12px rgba(213,176,129,.45)' : 'none',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ width: 34, height: 34, borderRadius: 10, background: active ? t.accent : 'rgba(213,176,129,.18)', color: active ? '#fff' : '#F4DEC0', display: 'grid', placeItems: 'center' }}>
                  <Icon size={18} />
                </span>
                <span className="badge">{count} Esnaf</span>
              </div>
              <strong style={{ display: 'block', fontSize: 15, color: 'var(--ink)' }}>{t.label}</strong>
              <small style={{ fontSize: 12, color: 'var(--ink-2)', lineHeight: 1.35, display: 'block', marginTop: 2 }}>{t.sub}</small>
            </button>
          );
        })}
      </div>

      {(
        <>
          {/* Seçili Kategori Hızlı İşlem Çubuğu */}
          <div className="card" style={{ padding: 14, marginBottom: 16 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 8 }}>
              {currentTab.label} — Tek Tıkla Hizmet / Teklif İste
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {currentTab.quickActions.map(act => (
                <button key={act.label} type="button" className="btn btn-sm" onClick={() => openWizardForAction(act)}>
                  {act.label}
                </button>
              ))}
            </div>
          </div>

          {/* Sade Arama ve İl Filtresi */}
          <div className="card" style={{ padding: 12, marginBottom: 16, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ position: 'relative', flex: '1 1 220px' }}>
              <Search size={15} style={{ position: 'absolute', left: 11, top: 11, color: 'var(--ink-3)' }} />
              <input
                style={{ width: '100%', padding: '9px 12px 9px 34px', borderRadius: 10, border: '1px solid var(--line)', fontSize: 13.5 }}
                placeholder={`${currentTab.label} içinde esnaf veya ilçe ara...`}
                value={q}
                onChange={e => setQ(e.target.value)}
              />
            </div>
            <select className="select-ctrl" value={city} onChange={e => setCity(e.target.value)}>
              <option value="">Tüm Şehirler (81 İl)</option>
              {ILLER.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            {tab === 'acil' && (
              <button type="button" className={`btn btn-sm ${onlyDuty ? 'btn-ok' : ''}`} onClick={() => setOnlyDuty(v => !v)}>
                <Zap size={14} /> Sadece 7/24 Nöbetçiler
              </button>
            )}
          </div>

          {/* Seçili Sekmeye Ait Esnaf Kartları */}
          <div className="grid-3">
            {filtered.map(u => (
              <article key={u.id} className="card" style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', borderColor: u.isOnDuty ? '#6EE7B7' : 'var(--line)' }}>
                <div
                  onClick={() => setDetail(u)}
                  style={{
                    height: 112, background: u.coverGrad, color: '#fff', padding: 14, cursor: 'pointer',
                    display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 10, fontFamily: 'var(--mono)', fontWeight: 800, letterSpacing: '.06em', background: 'rgba(0,0,0,.28)', padding: '3px 8px', borderRadius: 99 }}>
                      {u.coverLabel}
                    </span>
                    {u.isOnDuty && (
                      <span style={{ fontSize: 10.5, fontWeight: 800, background: '#10B981', color: '#052E16', padding: '3px 8px', borderRadius: 99 }}>
                        ⚡ NÖBETÇİ
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 12.5, fontWeight: 700, opacity: .94 }}>
                    Yanıt: {u.response} · {u.jobs}+ Hizmet
                  </div>
                </div>

                <div style={{ padding: 15, display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ width: 38, height: 38, borderRadius: 11, background: avColor(u.name), color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 13.5, flex: 'none' }}>
                      {initials(u.name)}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 14.5, display: 'flex', alignItems: 'center', gap: 4 }}>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.name}</span>
                        {u.verified && <ShieldCheck size={14} color="#10B981" />}
                      </div>
                      <div style={{ fontSize: 12, fontWeight: 600, color: '#C2410C' }}>{u.trade}</div>
                    </div>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontWeight: 700, fontSize: 13 }}>
                      <Star size={13} fill="#F59E0B" color="#F59E0B" /> {u.liveRating.toFixed(1)}
                    </div>
                  </div>

                  <div style={{ fontSize: 12, color: 'var(--ink-2)', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <span><MapPin size={12} style={{ verticalAlign: -2 }} /> {u.district}, {u.city}</span>
                    <span><Clock size={12} style={{ verticalAlign: -2 }} /> {u.response}</span>
                    <span>{u.liveReviewCount} yorum</span>
                  </div>

                  <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.45, flex: 1 }}>{u.bio}</p>

                  <div style={{ paddingTop: 10, borderTop: '1px solid var(--line)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 12.5, fontWeight: 700 }}>{u.price}</span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button type="button" className="btn btn-sm" onClick={() => navigate(`/mesajlar?usta=${encodeURIComponent(u.id)}`)} title="Mesaj Yaz">
                        <MessageSquare size={14} />
                      </button>
                      <button type="button" className="btn btn-brand btn-sm" onClick={() => askProvider(u)}>
                        {u.isOnDuty ? '⚡ Hemen Çağır' : 'Teklif İste'}
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}

            {!filtered.length && (
              <div className="card" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 28 }}>
                <h3 style={{ margin: '0 0 6px' }}>{city ? `${city} ilinde bu kategoride henüz kayıtlı esnaf yok` : 'Bu aramada sonuç bulunamadı'}</h3>
                <p style={{ color: 'var(--ink-2)', fontSize: 13.5, margin: '0 0 14px' }}>
                  Doğrudan talep bırakarak {city || 'bölgenizdeki'} hizmet verenlerden teklif toplayabilirsiniz.
                </p>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
                  <button type="button" className="btn btn-sm" onClick={() => { setCity(''); setQ(''); setOnlyDuty(false); }}>Filtreyi Temizle</button>
                  <button type="button" className="btn btn-brand btn-sm" onClick={() => openWizardForAction(currentTab.quickActions[0])}>Talep Aç</button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {detail && (
        <div className="modal-bg" onClick={() => setDetail(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <div style={{ width: 50, height: 50, borderRadius: 14, background: avColor(detail.name), color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 17 }}>
                  {initials(detail.name)}
                </div>
                <div>
                  <h2 style={{ margin: 0, fontSize: 20, display: 'flex', alignItems: 'center', gap: 6 }}>
                    {detail.name} {detail.verified && <ShieldCheck size={17} color="#10B981" />}
                  </h2>
                  <div style={{ color: '#C2410C', fontWeight: 700, fontSize: 13 }}>
                    {detail.trade} · {detail.district}, {detail.city} {detail.isOnDuty ? '· ⚡ Nöbetçi' : ''}
                  </div>
                </div>
              </div>
              <button type="button" className="btn btn-sm" onClick={() => setDetail(null)}><X size={16} /></button>
            </div>

            <p style={{ fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.55 }}>{detail.bio}</p>

            <h4 style={{ margin: '14px 0 8px' }}>Müşteri Yorumları</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
              {getProviderReviews(detail).slice(0, 4).map((r, i) => (
                <div key={i} style={{ padding: 10, borderRadius: 11, background: r.isLive ? '#F0FDF4' : '#FAF8F4', border: `1px solid ${r.isLive ? '#BBF7D0' : 'var(--line)'}`, fontSize: 12.5 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                    <strong>{r.name}</strong>
                    <span style={{ color: '#D97706' }}>{'★'.repeat(r.rating)}</span>
                  </div>
                  <span style={{ color: 'var(--ink-2)' }}>{r.text}</span>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="btn" style={{ flex: 1 }} onClick={() => { setDetail(null); navigate(`/mesajlar?usta=${encodeURIComponent(detail.id)}`); }}>
                <MessageSquare size={15} /> Mesaj Gönder
              </button>
              <button type="button" className="btn btn-brand" style={{ flex: 1 }} onClick={() => { setDetail(null); askProvider(detail); }}>
                <FileCheck2 size={15} /> {detail.isOnDuty ? '⚡ Hemen Çağır' : 'Teklif İste'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
