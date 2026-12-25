import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Heart, ArrowRight, ChevronLeft, ChevronRight, Wrench, Armchair, BedDouble,
  Lamp, Star, ShieldCheck, Sparkles, MapPin, UtensilsCrossed, Bath, Layers,
  Paintbrush, Flower2, PanelTop, LayoutGrid, MessageSquare,
} from 'lucide-react';
import { IDEAS, USTALAR, ideaPhoto } from '../../data/catalogData';
import { scheduleCloudPush } from '../../lib/cloudSync';
import SmartSearchBar from './SmartSearchBar';

const SAVED_KEY = 'lazim_saved_ideas_v1';
const readSaved = () => {
  try {
    const r = localStorage.getItem(SAVED_KEY);
    return r ? JSON.parse(r) : ['i1', 'i9'];
  } catch { return ['i1', 'i9']; }
};

const HERO_SLIDES = [
  {
    eyebrow: 'LAZIM',
    titleLine1: 'Evin için ',
    titleEm: 'tasarla,',
    titleLine2: 'doğru ustayı bul.',
    sub: "Tasarım, tadilat ve yaşam alanların için ihtiyacın olan uzmanlar Lazım'da.",
    primaryLabel: 'Tasarım Stüdyosuna Başla',
    primaryTo: '/studyo',
    secondaryLabel: 'Hizmet Çağır',
    secondaryTo: '/hizmetler',
    photo: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1600&q=80',
  },
  {
    eyebrow: '3B ODA STÜDYOSU',
    titleLine1: 'Odanı ',
    titleEm: '3B çiz,',
    titleLine2: 'renkleri anında gör.',
    sub: 'Kendi odanın ölçülerini gir veya fotoğrafını yükle, 213 RAL tonunu gerçek ışıkla dene.',
    primaryLabel: 'Stüdyoyu Aç',
    primaryTo: '/studyo',
    secondaryLabel: 'Fotoğraftan Yenile',
    secondaryTo: '/studyo?tab=photo',
    photo: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1600&q=80',
  },
  {
    eyebrow: 'DOĞRULANMIŞ UZMANLAR',
    titleLine1: 'Projen için ',
    titleEm: 'güvenilir',
    titleLine2: 'usta ve mimarlar.',
    sub: 'Belgeli ustalar ve mimarlardan şeffaf teklif al, projelerini tek yerden yönet.',
    primaryLabel: 'Uzmanları İncele',
    primaryTo: '/ustalar',
    secondaryLabel: 'Teklif Talebi Aç',
    secondaryTo: '/ilanlar?new=1',
    photo: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=80',
  },
];

const HOME_CATEGORIES = [
  { label: 'Oturma Odası', icon: Armchair, to: '/studyo?room=Salon' },
  { label: 'Yatak Odası', icon: BedDouble, to: '/studyo?room=Yatak%20Odas%C4%B1' },
  { label: 'Mutfak', icon: UtensilsCrossed, to: '/studyo?room=Mutfak' },
  { label: 'Banyo', icon: Bath, to: '/studyo?room=Banyo' },
  { label: 'Aydınlatma', icon: Lamp, to: '/tasarim-fikirleri' },
  { label: 'Zemin & Duvar', icon: Layers, to: '/hizmetler' },
  { label: 'Boya', icon: Paintbrush, to: '/studyo?tab=photo' },
  { label: 'Bahçe & Dış Mekan', icon: Flower2, to: '/tasarim-fikirleri' },
  { label: 'Perde & Tekstil', icon: PanelTop, to: '/tasarim-fikirleri' },
  { label: 'Tüm Kategoriler', icon: LayoutGrid, to: '/hizmetler' },
];

export default function CustomerHomeView() {
  const navigate = useNavigate();
  const [slide, setSlide] = useState(0);
  const [saved, setSaved] = useState(readSaved);

  useEffect(() => {
    const onSync = () => setSaved(readSaved());
    window.addEventListener('lazim-cloud-sync', onSync);
    return () => window.removeEventListener('lazim-cloud-sync', onSync);
  }, []);

  const toggleSave = (id, e) => {
    e.stopPropagation();
    e.preventDefault();
    setSaved(prev => {
      const next = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id];
      try { localStorage.setItem(SAVED_KEY, JSON.stringify(next)); scheduleCloudPush(200); } catch {}
      return next;
    });
  };

  const totalSlides = HERO_SLIDES.length;
  const cur = HERO_SLIDES[slide];
  const inspiringIdeas = IDEAS.slice(0, 4);
  const featuredPros = [...USTALAR]
    .filter(u => u.verified)
    .sort((a, b) => (b.rating || 0) - (a.rating || 0))
    .slice(0, 4);

  return (
    <div className="lz-hv2">
      {/* MOBİL ARAMA ÇUBUĞU (Masaüstünde PcTopQuickBar zaten arama içerir) */}
      <div className="lz-hv2-mob-search">
        <SmartSearchBar variant="hero" />
      </div>

      {/* 1. KURUMSAL HERO SLAYT */}
      <section className="lz-hv2-hero" style={{ backgroundImage: `url(${cur.photo})` }} aria-label="Öne çıkan hizmetler">
        <div className="lz-hv2-hero-scrim" aria-hidden="true" />

        <button
          type="button"
          className="lz-hv2-hero-arrow prev"
          aria-label="Önceki slayt"
          onClick={() => setSlide(s => (s - 1 + totalSlides) % totalSlides)}
        >
          <ChevronLeft size={18} />
        </button>

        <div className="lz-hv2-hero-body">
          <div className="lz-hv2-hero-eyebrow">
            <span />
            {cur.eyebrow}
          </div>
          <h1>
            {cur.titleLine1}
            <em>{cur.titleEm}</em>
            <br />
            {cur.titleLine2}
          </h1>
          <p>{cur.sub}</p>
          <div className="lz-hv2-hero-cta">
            <Link to={cur.primaryTo} className="lz-hv2-btn-primary">
              <span>{cur.primaryLabel}</span>
              <ArrowRight size={16} />
            </Link>
            <Link to={cur.secondaryTo} className="lz-hv2-btn-outline">
              <Wrench size={15} />
              <span>{cur.secondaryLabel}</span>
            </Link>
          </div>
        </div>

        <button
          type="button"
          className="lz-hv2-hero-arrow next"
          aria-label="Sonraki slayt"
          onClick={() => setSlide(s => (s + 1) % totalSlides)}
        >
          <ChevronRight size={18} />
        </button>

        <div className="lz-hv2-hero-dots" role="tablist" aria-label="Slayt seçimi">
          {HERO_SLIDES.map((s, idx) => (
            <button
              key={s.eyebrow}
              type="button"
              role="tab"
              aria-selected={idx === slide}
              aria-label={`${idx + 1}. slayt`}
              className={idx === slide ? 'on' : ''}
              onClick={() => setSlide(idx)}
            />
          ))}
        </div>
      </section>

      {/* 2. 10'LU KATEGORİ İKON ŞERİDİ */}
      <section className="lz-hv2-cats-wrap" aria-label="Kategoriler">
        <div className="lz-hv2-cats">
          {HOME_CATEGORIES.map((c) => {
            const Icon = c.icon;
            return (
              <Link key={c.label} to={c.to} className="lz-hv2-cat">
                <span className="lz-hv2-cat-ic" aria-hidden="true">
                  <Icon size={22} strokeWidth={1.7} />
                </span>
                <span className="lz-hv2-cat-lbl">{c.label}</span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3. ÇİFT KURUMSAL ÖZELLİK KARTI (TASARIM STÜDYOSU + HİZMET BUL) */}
      <section className="lz-hv2-dual" aria-label="Ana hizmet modülleri">
        <article className="lz-hv2-feat is-studio">
          <div className="lz-hv2-feat-copy">
            <h2>Tasarım Stüdyosu</h2>
            <p>Mekanını 3B olarak tasarla, ölçülendir ve gerçekçi bir şekilde gör.</p>
            <Link to="/studyo" className="lz-hv2-feat-btn">
              <span>Tasarımına Başla</span>
              <ArrowRight size={15} />
            </Link>
          </div>
          <svg className="lz-hv2-studio-wire" viewBox="0 0 260 170" fill="none" aria-hidden="true">
            <path d="M24 142L126 102L242 138L140 166L24 142Z" stroke="#D8B4FE" strokeOpacity="0.65" strokeWidth="1.5" />
            <path d="M24 44L126 14L242 42L140 72L24 44Z" stroke="#C084FC" strokeOpacity="0.55" strokeWidth="1.4" />
            <path d="M24 44V142M126 14V102M242 42V138M140 72V166" stroke="#A855F7" strokeOpacity="0.55" strokeWidth="1.4" strokeDasharray="4 4" />
            <rect x="86" y="96" width="84" height="36" rx="8" fill="#6D28D9" fillOpacity="0.45" stroke="#E9D5FF" strokeWidth="1.3" />
            <rect x="96" y="84" width="64" height="16" rx="6" fill="#7C3AED" fillOpacity="0.55" stroke="#E9D5FF" strokeWidth="1.2" />
            <circle cx="198" cy="118" r="14" fill="#9333EA" fillOpacity="0.35" stroke="#D8B4FE" strokeWidth="1.2" />
          </svg>
        </article>

        <article className="lz-hv2-feat is-service">
          <div className="lz-hv2-feat-copy">
            <h2>Hizmet Bul</h2>
            <p>Onaylı ustalar ve mimarlardan ihtiyacına özel hizmet al.</p>
            <Link to="/ustalar" className="lz-hv2-feat-btn is-light">
              <span>Usta &amp; Mimar Bul</span>
              <ArrowRight size={15} />
            </Link>
          </div>
          <div className="lz-hv2-service-mark" aria-hidden="true">
            <img src={`${import.meta.env.BASE_URL}assets/lazim-mark.png`} alt="" />
            <span className="lz-hv2-service-badge">
              <ShieldCheck size={14} /> Onaylı Uzmanlar
            </span>
          </div>
        </article>
      </section>

      {/* 4. İLHAM VEREN PROJELER */}
      <section className="lz-hv2-sec">
        <div className="lz-hv2-sec-head">
          <div>
            <h2>İlham Veren Projeler</h2>
            <p>Gerçek yaşam alanlarından ilham al, kendi projen için fikirler keşfet.</p>
          </div>
          <Link to="/tasarim-fikirleri" className="lz-hv2-sec-link">
            <span>Tüm Projeleri Gör</span>
            <ArrowRight size={15} />
          </Link>
        </div>

        <div className="lz-hv2-projects-grid">
          {inspiringIdeas.map((item) => {
            const isSaved = saved.includes(item.id);
            return (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                className="lz-hv2-proj-card"
                onClick={() => navigate(`/studyo?room=${encodeURIComponent(item.room)}&style=${encodeURIComponent(item.style)}`)}
                onKeyDown={e => { if (e.key === 'Enter') navigate(`/studyo?room=${encodeURIComponent(item.room)}&style=${encodeURIComponent(item.style)}`); }}
              >
                <img src={ideaPhoto(item, 680)} alt={item.title} loading="lazy" />
                <button
                  type="button"
                  className={`lz-hv2-heart ${isSaved ? 'on' : ''}`}
                  aria-label="Favorilere ekle"
                  onClick={e => toggleSave(item.id, e)}
                >
                  <Heart size={15} fill={isSaved ? '#C084FC' : 'none'} />
                </button>
                <div className="lz-hv2-proj-foot">
                  <strong>{item.title}</strong>
                  <small>{item.room} · {item.style}</small>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. ÖNE ÇIKAN USTALAR VE MİMARLAR */}
      <section className="lz-hv2-sec">
        <div className="lz-hv2-sec-head">
          <div>
            <h2>Öne Çıkan Ustalar ve Mimarlar</h2>
            <p>Belge doğrulamasından geçmiş yüksek puanlı uzman profilleri.</p>
          </div>
          <Link to="/ustalar" className="lz-hv2-sec-link">
            <span>Tüm Uzmanlar</span>
            <ArrowRight size={15} />
          </Link>
        </div>

        <div className="lz-hv2-pros-grid">
          {featuredPros.map((u) => (
            <article
              key={u.id}
              className="lz-hv2-pro-card"
              onClick={() => navigate(`/ustalar?q=${encodeURIComponent(u.name)}`)}
            >
              <div className="lz-hv2-pro-top">
                <span className="lz-hv2-pro-av">
                  {u.name.split(' ').map(s => s[0]).slice(0, 2).join('')}
                </span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="lz-hv2-pro-name-row">
                    <strong>{u.name}</strong>
                    {u.verified && <ShieldCheck size={14} color="#059669" style={{ flex: 'none' }} />}
                  </div>
                  <small className="lz-hv2-pro-trade">{u.trade}</small>
                </div>
              </div>
              <div className="lz-hv2-pro-meta">
                <span>
                  <MapPin size={13} color="#7C3AED" /> {u.city}
                </span>
                <span className="lz-hv2-pro-rate">
                  <Star size={13} fill="#7C3AED" color="#7C3AED" /> {u.rating} <small>({u.reviews})</small>
                </span>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 6. ÇAKIŞMAYAN HIZLI İLETİŞİM & LAZIM AI ŞERİDİ (Normal akışta, asla fixed değil) */}
      <section className="lz-hv2-assist-bar" aria-label="Hızlı erişim">
        <div className="lz-hv2-assist-copy">
          <strong>Yardıma mı ihtiyacınız var?</strong>
          <span>Uzmanlara mesaj gönderin veya LAZIM AI asistanından tasarım ve maliyet rehberliği alın.</span>
        </div>
        <div className="lz-hv2-assist-actions">
          <Link to="/mesajlar" className="lz-hv2-assist-btn">
            <MessageSquare size={16} />
            <span>Mesajlar</span>
          </Link>
          <Link to="/lazim-ai" className="lz-hv2-assist-btn is-ai">
            <Sparkles size={16} />
            <span>LAZIM AI Asistan</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
