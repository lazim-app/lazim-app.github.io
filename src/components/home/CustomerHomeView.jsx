import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Heart, ArrowRight, ChevronLeft, ChevronRight, Armchair, BedDouble,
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
    eyebrow: 'LAZIM İLE',
    line1: 'Hayalindeki mekânı',
    line2: 'gerçeğe dönüştür.',
    sub: 'Tasarım, tadilat ve uzman hizmetleri tek platformda.',
    ctaLabel: 'Galeriyi Keşfet',
    ctaTo: '/tasarim-fikirleri',
    photo: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1600&q=80',
  },
  {
    eyebrow: '3B ODA STÜDYOSU',
    line1: 'Odanı 3B çiz,',
    line2: 'renkleri anında gör.',
    sub: 'Kendi odanın ölçülerini gir veya fotoğrafını yükle, 213 RAL tonunu gerçek ışıkla dene.',
    ctaLabel: 'Stüdyoyu Aç',
    ctaTo: '/studyo',
    photo: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1600&q=80',
  },
  {
    eyebrow: 'ONAYLI UZMANLAR',
    line1: 'Projen için güvenilir',
    line2: 'usta ve mimarlar.',
    sub: 'Belgeli ustalar ve mimarlardan şeffaf teklif al, projelerini tek yerden yönet.',
    ctaLabel: 'Uzmanları Gör',
    ctaTo: '/ustalar',
    photo: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=80',
  },
];

const VITRIN_CATEGORIES = [
  { label: 'Oturma Odası', short: 'Salon', icon: Armchair, to: '/studyo?room=Salon' },
  { label: 'Yatak Odası', short: 'Yatak Odası', icon: BedDouble, to: '/studyo?room=Yatak%20Odas%C4%B1' },
  { label: 'Mutfak', short: 'Mutfak', icon: UtensilsCrossed, to: '/studyo?room=Mutfak' },
  { label: 'Banyo', short: 'Banyo', icon: Bath, to: '/studyo?room=Banyo' },
  { label: 'Aydınlatma', short: 'Aydınlatma', icon: Lamp, to: '/tasarim-fikirleri' },
  { label: 'Zemin & Duvar', short: 'Zemin', icon: Layers, to: '/hizmetler' },
  { label: 'Boya & Dekor', short: 'Boya', icon: Paintbrush, to: '/studyo?tab=photo' },
  { label: 'Bahçe & Dış Mekân', short: 'Bahçe', icon: Flower2, to: '/tasarim-fikirleri' },
  { label: 'Perde & Tekstil', short: 'Tekstil', icon: PanelTop, to: '/tasarim-fikirleri' },
  { label: 'Tümü', short: 'Tümü', icon: LayoutGrid, to: '/hizmetler', mobileOnly: true },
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
  const bentoIdeas = IDEAS.slice(0, 5);
  const featuredPros = [...USTALAR]
    .filter(u => u.verified)
    .sort((a, b) => (b.rating || 0) - (a.rating || 0))
    .slice(0, 4);

  const renderBentoCard = (item, extraClass = '') => {
    if (!item) return null;
    const isSaved = saved.includes(item.id);
    return (
      <div
        key={item.id}
        role="button"
        tabIndex={0}
        className={`lz-v-bento-card ${extraClass}`}
        onClick={() => navigate(`/studyo?room=${encodeURIComponent(item.room)}&style=${encodeURIComponent(item.style)}`)}
        onKeyDown={e => { if (e.key === 'Enter') navigate(`/studyo?room=${encodeURIComponent(item.room)}&style=${encodeURIComponent(item.style)}`); }}
      >
        <img src={ideaPhoto(item, 720)} alt={item.title} loading="lazy" />
        <div className="lz-v-bento-scrim" aria-hidden="true" />
        <button
          type="button"
          className={`lz-v-bento-heart ${isSaved ? 'on' : ''}`}
          aria-label="Favorilere ekle"
          onClick={e => toggleSave(item.id, e)}
        >
          <Heart size={16} fill={isSaved ? '#652CE0' : 'none'} />
        </button>
        <div className="lz-v-bento-foot">
          <strong>{item.title}</strong>
          <small>{item.room}  /  {item.style}</small>
        </div>
      </div>
    );
  };

  return (
    <div className="lz-v-home">
      {/* MOBİL ARAMA ÇUBUĞU (Masaüstünde üst bar arama içerir) */}
      <div className="lz-hv2-mob-search">
        <SmartSearchBar variant="hero" />
      </div>

      {/* 1. KATEGORİ ŞERİDİ (Masaüstü 9'lu, Mobil 5×2) */}
      <section className="lz-v-cats" aria-label="Kategoriler">
        {VITRIN_CATEGORIES.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.label}
              to={c.to}
              className={`lz-v-cat ${c.mobileOnly ? 'is-mobile-only' : ''}`}
            >
              <span className="lz-v-cat-ic" aria-hidden="true">
                <Icon size={22} strokeWidth={1.75} />
              </span>
              <span className="lz-v-cat-lbl lz-v-lbl-pc">{c.label}</span>
              <span className="lz-v-cat-lbl lz-v-lbl-mob">{c.short}</span>
            </Link>
          );
        })}
      </section>

      {/* 2. ASİMETRİK 2 SÜTUNLU VİTRİN: SOL HERO SLAYT + SAĞ 2 PROMO KART */}
      <section className="lz-v-showcase" aria-label="Öne çıkan vitrin">
        <div className="lz-v-hero" style={{ backgroundImage: `url(${cur.photo})` }}>
          <div className="lz-v-hero-scrim" aria-hidden="true" />
          <div className="lz-v-hero-body">
            <div className="lz-v-hero-eyebrow">
              <span />
              {cur.eyebrow}
            </div>
            <h1>
              {cur.line1}
              <br />
              {cur.line2}
            </h1>
            <p>{cur.sub}</p>
            <Link to={cur.ctaTo} className="lz-v-hero-cta">
              <span>{cur.ctaLabel}</span>
              <ArrowRight size={17} />
            </Link>
          </div>

          <div className="lz-v-hero-dots" role="tablist" aria-label="Slayt göstergeleri">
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

          <div className="lz-v-hero-arrows">
            <button
              type="button"
              aria-label="Önceki slayt"
              onClick={() => setSlide(s => (s - 1 + totalSlides) % totalSlides)}
            >
              <ChevronLeft size={17} />
            </button>
            <button
              type="button"
              aria-label="Sonraki slayt"
              onClick={() => setSlide(s => (s + 1) % totalSlides)}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>

        <div className="lz-v-promos">
          <Link to="/studyo" className="lz-v-promo is-studio">
            <div className="lz-v-promo-copy">
              <h2>3B Tasarım Stüdyosu</h2>
              <p>Mekânını 3 boyutlu tasarla, ölçülendir ve ön izle.</p>
              <span className="lz-v-promo-link">
                Tasarıma Başla <ArrowRight size={15} />
              </span>
            </div>
            <img
              className="lz-v-promo-img is-square"
              src={ideaPhoto(bentoIdeas[0], 420)}
              alt="3B Tasarım Stüdyosu"
              loading="lazy"
            />
          </Link>

          <Link to="/hizmetler" className="lz-v-promo is-service">
            <div className="lz-v-promo-copy">
              <h2>Usta &amp; Hizmet Bul</h2>
              <p>Doğrulanmış ustalar ve mimarlardan hizmet al.</p>
              <span className="lz-v-promo-link">
                Hizmet Çağır <ArrowRight size={15} />
              </span>
            </div>
            <img
              className="lz-v-promo-img is-circle"
              src={ideaPhoto(bentoIdeas[3] || bentoIdeas[1], 420)}
              alt="Usta ve Hizmet Bul"
              loading="lazy"
            />
          </Link>
        </div>
      </section>

      {/* 3. ASİMETRİK 5'Lİ BENTO GALERİ: İLHAM VEREN TASARIMLAR */}
      <section className="lz-v-sec">
        <div className="lz-v-sec-head">
          <h2>İlham Veren Tasarımlar</h2>
          <Link to="/tasarim-fikirleri" className="lz-v-sec-link">
            <span>Tümünü Gör</span>
            <ArrowRight size={15} />
          </Link>
        </div>

        <div className="lz-v-bento">
          {renderBentoCard(bentoIdeas[0], 'is-tall')}
          <div className="lz-v-bento-col">
            {renderBentoCard(bentoIdeas[1], 'is-short')}
            {renderBentoCard(bentoIdeas[2], 'is-med')}
          </div>
          <div className="lz-v-bento-col is-alt">
            {renderBentoCard(bentoIdeas[3], 'is-med')}
            {renderBentoCard(bentoIdeas[4], 'is-short')}
          </div>
        </div>
      </section>

      {/* 4. ÖNE ÇIKAN USTALAR VE MİMARLAR */}
      <section className="lz-v-sec">
        <div className="lz-v-sec-head">
          <h2>Öne Çıkan Ustalar ve Mimarlar</h2>
          <Link to="/ustalar" className="lz-v-sec-link">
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
                  <MapPin size={13} color="#652CE0" /> {u.city}
                </span>
                <span className="lz-hv2-pro-rate">
                  <Star size={13} fill="#652CE0" color="#652CE0" /> {Number(u.rating || 0).toFixed(2).replace('.', ',')} <small>({u.reviews})</small>
                </span>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 5. ÇAKIŞMAYAN HIZLI İLETİŞİM & Lazım AI ŞERİDİ */}
      <section className="lz-hv2-assist-bar" aria-label="Hızlı erişim">
        <div className="lz-hv2-assist-copy">
          <strong>Yardıma mı ihtiyacınız var?</strong>
          <span>Uzmanlara mesaj gönderin veya Lazım AI ile tasarım fikirleri alın.</span>
        </div>
        <div className="lz-hv2-assist-actions">
          <Link to="/mesajlar" className="lz-hv2-assist-btn">
            <MessageSquare size={16} />
            <span>Mesajlar</span>
          </Link>
          <Link to="/lazim-ai" className="lz-hv2-assist-btn is-ai">
            <Sparkles size={16} />
            <span>Lazım AI Asistan</span>
          </Link>
        </div>
      </section>

      {/* 6. KOYU KURUMSAL ALT BİLGİ (FOOTER) */}
      <footer className="lz-v-footer">
        <div className="lz-v-footer-top">
          <div className="lz-v-footer-brand">
            <div className="lz-v-footer-logo-row">
              <img src={`${import.meta.env.BASE_URL}assets/lazim-mark.png`} alt="Lazım" />
              <strong>Lazım</strong>
            </div>
            <p>Tasarla • Hizmet Bul • Yaşam Alanını Yenile</p>
          </div>

          <div className="lz-v-footer-cols">
            <div>
              <h3>Keşfet</h3>
              <Link to="/studyo">Tasarım Stüdyosu</Link>
              <Link to="/tasarim-fikirleri">Tasarım Galerisi</Link>
              <Link to="/hizmetler">Tüm Kategoriler</Link>
            </div>
            <div>
              <h3>Hizmetler</h3>
              <Link to="/hizmetler">Hizmet Çağır</Link>
              <Link to="/ustalar">Ustalar &amp; Mimarlar</Link>
              <Link to="/lazim-ai">Lazım AI</Link>
            </div>
            <div>
              <h3>Hesabım</h3>
              <Link to="/ilanlar">Taleplerim</Link>
              <Link to="/mesajlar">Mesajlar</Link>
              <Link to="/profil">Hesap &amp; Profil</Link>
            </div>
          </div>
        </div>
        <div className="lz-v-footer-bottom">© 2026 Lazım</div>
      </footer>
    </div>
  );
}
