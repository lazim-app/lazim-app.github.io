import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { MapPin, Star, ShieldCheck, Clock, MessageSquare, FileCheck2, Search, X } from 'lucide-react';
import { USTALAR, ILLER, IDEAS, ideaPhoto, SAMPLE_REVIEWS, avColor, initials } from '../data/catalogData';
import { listProviders } from '../services/usersService';
import { listReviews } from '../services/reviewsService';

const ARCH_TRADES = [
  'İç Mimar', 'Boya & Badana', 'Parke', 'Fayans & Seramik',
  'Elektrik', 'Su Tesisatı', 'Alçıpan & Asma Tavan',
  'Marangoz & Mobilya', 'Mutfak & Banyo Dolabı',
];

export default function UstalarPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [dbProviders, setDbProviders] = useState([]);
  const [liveReviews, setLiveReviews] = useState([]);
  const [trade, setTrade] = useState('');
  const [city, setCity] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [q, setQ] = useState(() => searchParams.get('q') || '');
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    const nextQ = searchParams.get('q');
    if (nextQ !== null) setQ(nextQ);
  }, [searchParams]);

  const refreshData = () => {
    listReviews().then(r => setLiveReviews(r.data || []));
    listProviders().then(res => {
      const extras = (res.data || [])
        .filter(u => !String(u.id).startsWith('demo-'))
        .map(u => ({
          id: u.id, name: u.full_name, trade: u.trade || 'İç Mimar & Tadilat',
          city: u.city || 'İstanbul', district: u.district || 'Merkez',
          rating: Number(u.rating_avg || 5), reviews: u.review_count || 1,
          years: u.years_exp || 5, jobs: (u.review_count || 1) * 4,
          response: '~1 saat', verified: !!u.verified, available: true,
          price: u.price_range || 'Teklife göre', bio: u.bio || 'Doğrulanmış hizmet veren profili.',
          photos: ['i1', 'i3', 'i4'],
        }));
      setDbProviders(extras);
    });
  };

  useEffect(() => {
    refreshData();
    window.addEventListener('lazim-cloud-sync', refreshData);
    return () => window.removeEventListener('lazim-cloud-sync', refreshData);
  }, []);

  const getProviderReviews = (u) => {
    const matched = liveReviews
      .filter(r => r.provider_id === u.id || (r.provider_name && r.provider_name.toLowerCase() === u.name.toLowerCase()))
      .map(r => ({ name: r.reviewer_name || 'Müşteri', rating: Number(r.rating) || 5, text: r.comment, isLive: true }));
    return [...matched, ...SAMPLE_REVIEWS];
  };

  // Sadece Mimari & Tadilat portfolyolu ustalar (diğer günlük hizmetler /hizmetler sekmesinde)
  const archOnly = [...dbProviders, ...USTALAR.filter(u => !u.coverGrad)].map(u => {
    const matched = liveReviews.filter(r => r.provider_id === u.id || (r.provider_name && r.provider_name.toLowerCase() === u.name.toLowerCase()));
    const extraCount = matched.length;
    const computedRating = extraCount
      ? +(((u.rating * u.reviews) + matched.reduce((s, r) => s + (Number(r.rating) || 5), 0)) / (u.reviews + extraCount)).toFixed(2)
      : u.rating;
    return { ...u, liveReviewCount: u.reviews + extraCount, liveRating: computedRating };
  });

  const activeCityCounts = archOnly.reduce((acc, u) => { acc[u.city] = (acc[u.city] || 0) + 1; return acc; }, {});
  const citiesWithUsta = ILLER.filter(c => activeCityCounts[c]);
  const otherCities = ILLER.filter(c => !activeCityCounts[c]);

  const filtered = archOnly.filter(u =>
    (!trade || u.trade === trade) &&
    (!city || u.city === city) &&
    (!onlyAvailable || u.available) &&
    (!q.trim() || `${u.name} ${u.trade} ${u.city} ${u.district}`.toLocaleLowerCase('tr-TR').includes(q.toLocaleLowerCase('tr-TR')))
  );

  const getIdea = (id) => IDEAS.find(x => x.id === id) || IDEAS[0];

  const askQuote = (u) => {
    try {
      sessionStorage.setItem('lazim_target_usta', JSON.stringify({ id: u.id, name: u.name, trade: u.trade, city: u.city, district: u.district }));
    } catch {}
    navigate('/ilanlar?new=1');
  };

  const openChat = (u) => navigate(`/mesajlar?usta=${encodeURIComponent(u.id)}`);

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Ustalar &amp; İç Mimarlar</h1>
          <p>Tadilat, boya, parke, fayans, marangoz ve iç mimarlık uzmanlarının portfolyolarını inceleyin.</p>
        </div>
      </div>

      <div className="card" style={{ padding: 14, marginBottom: 18, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 220px' }}>
          <Search size={15} style={{ position: 'absolute', left: 11, top: 11, color: 'var(--ink-3)' }} />
          <input
            style={{ width: '100%', padding: '9px 12px 9px 34px', borderRadius: 10, border: '1px solid var(--line)', fontSize: 13.5 }}
            placeholder="Usta adı, uzmanlık veya ilçe ara..."
            value={q}
            onChange={e => setQ(e.target.value)}
          />
        </div>
        <select className="select-ctrl" value={trade} onChange={e => setTrade(e.target.value)}>
          <option value="">Tüm Tadilat Uzmanlıkları</option>
          {ARCH_TRADES.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
        <select className="select-ctrl" value={city} onChange={e => setCity(e.target.value)}>
          <option value="">Tüm Şehirler (81 İl)</option>
          <optgroup label="Ustası Olan İller">
            {citiesWithUsta.map(c => <option key={c} value={c}>{c} ({activeCityCounts[c]} usta)</option>)}
          </optgroup>
          <optgroup label="Diğer Tüm İller (81 İl)">
            {otherCities.map(c => <option key={c} value={c}>{c}</option>)}
          </optgroup>
        </select>
        <button type="button" className={`btn btn-sm ${onlyAvailable ? 'btn-brand' : ''}`} onClick={() => setOnlyAvailable(v => !v)}>
          Bu Hafta Müsait
        </button>
      </div>

      <div className="grid-3">
        {filtered.map(u => (
          <article key={u.id} className="card" style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <div
              onClick={() => setDetail(u)}
              style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gridTemplateRows: '78px 78px', gap: 3, cursor: 'pointer', background: '#E6E0D5' }}
            >
              {(u.photos || ['i1', 'i2', 'i3']).slice(0, 3).map((pid, idx) => (
                <img
                  key={pid + idx}
                  src={ideaPhoto(getIdea(pid), idx === 0 ? 520 : 280)}
                  alt={u.name}
                  loading="lazy"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', gridRow: idx === 0 ? '1 / span 2' : 'auto' }}
                />
              ))}
            </div>

            <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 9, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 40, height: 40, borderRadius: 12, background: avColor(u.name), color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 14, flex: 'none' }}>
                  {initials(u.name)}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 15, display: 'flex', alignItems: 'center', gap: 5 }}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.name}</span>
                    {u.verified && <ShieldCheck size={15} color="#10B981" title="Belgeleri Doğrulandı" />}
                  </div>
                  <div style={{ fontSize: 12.5, fontWeight: 600, color: '#C2410C' }}>{u.trade}</div>
                </div>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontWeight: 700, fontSize: 13.5 }}>
                  <Star size={14} fill="#F59E0B" color="#F59E0B" /> {u.liveRating.toFixed(1)}
                </div>
              </div>

              <div style={{ fontSize: 12.5, color: 'var(--ink-2)', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <span><MapPin size={12} style={{ verticalAlign: -2 }} /> {u.district}, {u.city}</span>
                <span>{u.years} yıl</span>
                <span>{u.liveReviewCount} yorum</span>
              </div>

              <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.45, flex: 1 }}>{u.bio}</p>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <span className={`badge ${u.available ? 'ok' : ''}`}>{u.available ? 'Bu hafta müsait' : 'Gelecek hafta'}</span>
                <span className="badge"><Clock size={11} /> Yanıt {u.response}</span>
              </div>

              <div style={{ paddingTop: 10, borderTop: '1px solid var(--line)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12.5, fontWeight: 700 }}>{u.price}</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="btn btn-sm" onClick={() => openChat(u)} title="Mesaj Yaz"><MessageSquare size={14} /></button>
                  <button type="button" className="btn btn-brand btn-sm" onClick={() => askQuote(u)}>Teklif İste</button>
                </div>
              </div>
            </div>
          </article>
        ))}

        {!filtered.length && (
          <div className="card" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 28 }}>
            <h3 style={{ margin: '0 0 6px' }}>{city ? `${city} ilinde bu filtrede henüz kayıtlı usta yok` : 'Bu filtreye uygun usta bulunamadı'}</h3>
            <p style={{ color: 'var(--ink-2)', fontSize: 13.5, margin: '0 0 14px' }}>
              Tüm 81 ildeki ustalara göz atabilir veya {city || 'şehriniz'} için doğrudan iş ilanı bırakabilirsiniz.
            </p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-sm" onClick={() => { setCity(''); setTrade(''); setOnlyAvailable(false); setQ(''); }}>
                Tüm Şehirleri Göster
              </button>
              <button type="button" className="btn btn-brand btn-sm" onClick={() => navigate('/ilanlar?new=1')}>
                {city ? `${city} İçin İlan Aç` : 'Yeni İlan Aç'}
              </button>
            </div>
          </div>
        )}
      </div>

      {detail && (
        <div className="modal-bg" onClick={() => setDetail(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <div style={{ width: 52, height: 52, borderRadius: 15, background: avColor(detail.name), color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 18 }}>
                  {initials(detail.name)}
                </div>
                <div>
                  <h2 style={{ margin: 0, fontSize: 21, display: 'flex', alignItems: 'center', gap: 6 }}>
                    {detail.name} {detail.verified && <ShieldCheck size={18} color="#10B981" />}
                  </h2>
                  <div style={{ color: '#C2410C', fontWeight: 700, fontSize: 13.5 }}>{detail.trade} · {detail.district}, {detail.city}</div>
                </div>
              </div>
              <button type="button" className="btn btn-sm" onClick={() => setDetail(null)}><X size={16} /></button>
            </div>

            <div className="grid-3" style={{ marginBottom: 14 }}>
              <div style={{ padding: 10, borderRadius: 12, background: 'rgba(213, 176, 129, .08)', border: '1px solid rgba(213, 176, 129, .2)', textAlign: 'center' }}>
                <strong style={{ fontSize: 18 }}>★ {detail.liveRating.toFixed(1)}</strong>
                <div style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>{detail.liveReviewCount} Değerlendirme</div>
              </div>
              <div style={{ padding: 10, borderRadius: 12, background: 'rgba(213, 176, 129, .08)', border: '1px solid rgba(213, 176, 129, .2)', textAlign: 'center' }}>
                <strong style={{ fontSize: 18 }}>{detail.jobs}+</strong>
                <div style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>Tamamlanan İş</div>
              </div>
              <div style={{ padding: 10, borderRadius: 12, background: 'rgba(213, 176, 129, .08)', border: '1px solid rgba(213, 176, 129, .2)', textAlign: 'center' }}>
                <strong style={{ fontSize: 18 }}>{detail.years} Yıl</strong>
                <div style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>Mesleki Deneyim</div>
              </div>
            </div>

            <p style={{ fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.55 }}>{detail.bio}</p>

            <h4 style={{ margin: '14px 0 8px' }}>Müşteri Yorumları</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
              {getProviderReviews(detail).slice(0, 5).map((r, i) => (
                <div key={i} style={{ padding: 10, borderRadius: 11, background: r.isLive ? '#F0FDF4' : '#FAF8F4', border: `1px solid ${r.isLive ? '#BBF7D0' : 'var(--line)'}`, fontSize: 12.5 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                    <strong>{r.name} {r.isLive && <span className="badge ok" style={{ fontSize: 10, marginLeft: 4 }}>Yeni</span>}</strong>
                    <span style={{ color: '#D97706' }}>{'★'.repeat(r.rating)}</span>
                  </div>
                  <span style={{ color: 'var(--ink-2)' }}>{r.text}</span>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="btn" style={{ flex: 1 }} onClick={() => { setDetail(null); openChat(detail); }}>
                <MessageSquare size={15} /> Mesaj Gönder
              </button>
              <button type="button" className="btn btn-brand" style={{ flex: 1 }} onClick={() => { setDetail(null); askQuote(detail); }}>
                <FileCheck2 size={15} /> Teknik Föyle Teklif İste
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
