import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Heart, ArrowRight, ArrowLeft, ShoppingCart, Wrench, Armchair, Palette,
  Lamp, Star, ShieldCheck, Sparkles, MapPin, UtensilsCrossed, Bath, Layers, Paintbrush,
} from 'lucide-react';
import { IDEAS, USTALAR, ideaPhoto } from '../../data/catalogData';
import { scheduleCloudPush } from '../../lib/cloudSync';
import { addToCart, getAllMarketProducts } from '../../services/marketService';
import { readLocalDesigns } from '../../services/studioDesignsService';
import SmartSearchBar from './SmartSearchBar';
import HeroPromoVideo from './HeroPromoVideo';

const SAVED_KEY = 'lazim_saved_ideas_v1';
const readSaved = () => {
  try {
    const r = localStorage.getItem(SAVED_KEY);
    return r ? JSON.parse(r) : ['i1', 'i9'];
  } catch { return ['i1', 'i9']; }
};

const HERO_SLIDES = [
  {
    eyebrow: 'TASARLA · PLANLA · GERÇEKLEŞTİR',
    titleTop: 'Hayal Et. Tasarla.',
    titleGold: 'Lazım',
    titleRest: 'ile Gerçekleştir.',
    sub: 'Modern yaşam alanlarınız için tasarım, alışveriş ve belgeli uzmanları birleştiren tek platform.',
    cta: 'Keşfet',
    to: '/studyo',
    photo: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1600&q=80',
  },
  {
    eyebrow: '360° ODA STÜDYOSU · FOTOĞRAFTAN YENİLE',
    titleTop: 'Odanı Yükle veya Çiz.',
    titleGold: 'Anında',
    titleRest: 'Renkleri Dene.',
    sub: 'Kendi odanın fotoğrafını yükle, 213 RAL boya tonunu gerçek gölgelerle dene ve tek tıkla ustadan teklif al.',
    cta: 'Stüdyoyu Aç',
    to: '/studyo?tab=photo',
    photo: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1600&q=80',
  },
  {
    eyebrow: 'BELGELİ & DOĞRULANMIŞ UZMANLAR',
    titleTop: 'Evin İçin En İyi',
    titleGold: 'Usta & Mimarları',
    titleRest: 'Keşfet.',
    sub: 'Adli sicil ve mesleki belge onaylı uzmanlardan şeffaf teklif topla, 3 aşamalı Güvenli Havuzla öde.',
    cta: 'Uzmanları Gör',
    to: '/ustalar',
    photo: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=80',
  },
  {
    eyebrow: 'KURUMSAL YAPI MARKETİ',
    titleTop: 'Tasarımına Uygun',
    titleGold: 'Ürün & Malzemeler',
    titleRest: 'Kapında.',
    sub: 'Mobilya, boya, parke, seramik ve aydınlatma ürünlerini doğrudan LAZIM Market güvencesiyle sipariş et.',
    cta: 'Mağazaya Git',
    to: '/market',
    photo: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1600&q=80',
  },
];

const POPULAR_CATEGORIES = [
  { label: 'Mobilya', icon: Armchair, to: '/market?q=kanepe' },
  { label: 'Dekorasyon', icon: Palette, to: '/tasarim-fikirleri' },
  { label: 'Aydınlatma', icon: Lamp, to: '/market?q=avize' },
  { label: 'Mutfak', icon: UtensilsCrossed, to: '/studyo?room=Mutfak' },
  { label: 'Banyo', icon: Bath, to: '/studyo?room=Banyo' },
  { label: 'Zemin', icon: Layers, to: '/market?q=parke' },
  { label: 'Boya', icon: Paintbrush, to: '/studyo?tab=photo' },
  { label: 'Hizmetler', icon: Wrench, to: '/hizmetler' },
];

const AI_QUICK_CHIPS = [
  { label: 'Oda önerisi', prompt: '25 m² salonum için modern tasarım ve mobilya yerleşimi önerir misin?' },
  { label: 'Renk önerisi', prompt: 'Aydınlık bir salon için hangi RAL boya tonlarını önerirsin?' },
  { label: 'Fiyat bilgisi', prompt: '25 m² salon boya ve parke yenileme tahmini maliyeti nedir?' },
  { label: 'Usta önerisi', prompt: 'İstanbul için güvenilir boyacı ve iç mimar nasıl seçerim?' },
];

const FALLBACK_PROJECT_PHOTO = 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=700&q=80';

export default function CustomerHomeView({ user, projects = [] }) {
  const navigate = useNavigate();
  const [slide, setSlide] = useState(0);
  const [saved, setSaved] = useState(readSaved);
  const [products, setProducts] = useState(() => getAllMarketProducts());
  const [savedDesigns, setSavedDesigns] = useState(() => readLocalDesigns());
  const [aiInput, setAiInput] = useState('');
  const [toast, setToast] = useState('');

  const myId = user?.id || 'demo-customer-1';
  const myProjects = (projects || []).filter(p => p.customer_id === myId);
  const latestDesign = savedDesigns[0] || null;
  const latestProject = myProjects[0] || null;

  useEffect(() => {
    const onSync = () => {
      setSaved(readSaved());
      setProducts(getAllMarketProducts());
      setSavedDesigns(readLocalDesigns());
    };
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

  const quickAddCart = (prod, e) => {
    e.stopPropagation();
    addToCart(prod);
    setToast(`"${prod.name}" sepete eklendi.`);
    setTimeout(() => setToast(''), 2800);
  };

  const launchAi = (text) => {
    const q = String(text || aiInput).trim();
    navigate(q ? `/lazim-ai?q=${encodeURIComponent(q)}` : '/lazim-ai');
  };

  const totalSlides = 1 + HERO_SLIDES.length;
  const cur = slide > 0 ? HERO_SLIDES[slide - 1] : null;
  const popularIdeas = IDEAS.slice(0, 4);
  const featuredProducts = products.slice(0, 4);
  const featuredPros = [...USTALAR]
    .filter(u => u.verified)
    .sort((a, b) => (b.rating || 0) - (a.rating || 0))
    .slice(0, 4);

  const projectTitle = latestDesign?.title || latestProject?.title || 'Salon Dekorasyonu';
  const projectSub = latestDesign
    ? `${latestDesign.roomName || 'Salon'} · ${(latestDesign.items || []).length} parça`
    : latestProject
      ? `${latestProject.room_type || 'Salon'} · Aktif Talep`
      : '%70 Tamamlandı';
  const projectProgress = latestDesign ? 78 : latestProject ? 65 : 70;
  const projectPhoto = latestDesign?.thumbnail || FALLBACK_PROJECT_PHOTO;
  const projectLink = latestDesign ? '/studyo' : latestProject ? '/ilanlar' : '/studyo';

  return (
    <div className="lz-dark-home">
      {toast && <div className="toast" role="status">{toast}</div>}

      {/* ÜST CAM AKILLI ARAMA ÇUBUĞU */}
      <div className="lz-dark-home-search">
        <SmartSearchBar variant="hero" />
      </div>

      {/* 2 SÜTUNLU LÜKS ANA SAYFA DÜZENİ (SOL VİTRİN + SAĞ AI & PROJE PANELİ) */}
      <div className="lz-dark-home-grid">
        {/* SOL ANA SÜTUN */}
        <div className="lz-dark-home-main">
          {/* 1. SİNEMATİK TANITIM FİLMİ (SLAYT 1) + MEVCUT GÖRSEL SLAYTLAR (2–5) */}
          <div className="lz-hero-stage lz-dark-hero-frame">
            {slide === 0 ? (
              <HeroPromoVideo />
            ) : (
              <section className="lz-home-hero lz-home-hero-gold" style={{ backgroundImage: `url(${cur.photo})` }}>
                <div className="lz-home-hero-body">
                  <div className="lz-home-eyebrow">
                    <span /> {cur.eyebrow} <span />
                  </div>
                  <h1>
                    {cur.titleTop}<br />
                    <em>{cur.titleGold}</em> {cur.titleRest}
                  </h1>
                  <p>{cur.sub}</p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <Link to={cur.to} className="lz-btn-gold">
                      {cur.cta} <ArrowRight size={16} />
                    </Link>
                    <Link to="/ilanlar?new=1" className="lz-btn-glass" style={{ padding: '11px 20px' }}>
                      Teklif Al
                    </Link>
                  </div>
                </div>
              </section>
            )}

            <div className="lz-hero-pager" aria-label="Vitrin Slaytları">
              <span><strong>{String(slide + 1).padStart(2, '0')}</strong> / {String(totalSlides).padStart(2, '0')}</span>
              <button
                type="button"
                aria-label="Önceki slayt"
                onClick={() => setSlide(s => (s - 1 + totalSlides) % totalSlides)}
              >
                <ArrowLeft size={14} />
              </button>
              <button
                type="button"
                aria-label="Sonraki slayt"
                onClick={() => setSlide(s => (s + 1) % totalSlides)}
              >
                <ArrowRight size={14} />
              </button>
            </div>
          </div>

          {/* 2. SİZİN İÇİN ÖNERİLER */}
          <section className="lz-dark-sec">
            <div className="lz-dark-sec-head">
              <h2>Sizin İçin Öneriler</h2>
              <Link to="/tasarim-fikirleri" className="lz-dark-sec-link">
                Tümünü Gör <ArrowRight size={13} />
              </Link>
            </div>
            <div className="lz-pop-grid">
              {popularIdeas.map((item, idx) => {
                const isSaved = saved.includes(item.id);
                const badgeText = idx === 0 ? 'Trend' : idx === 1 ? 'Popüler' : null;
                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    className="lz-pop-card lz-dark-pop-card"
                    onClick={() => navigate(`/studyo?room=${encodeURIComponent(item.room)}&style=${encodeURIComponent(item.style)}`)}
                    onKeyDown={e => { if (e.key === 'Enter') navigate(`/studyo?room=${encodeURIComponent(item.room)}&style=${encodeURIComponent(item.style)}`); }}
                  >
                    <img src={ideaPhoto(item, 680)} alt={item.title} loading="lazy" />
                    {badgeText && <span className={`lz-dark-pill-tag ${idx === 0 ? 'gold' : ''}`}>{badgeText}</span>}
                    <button
                      type="button"
                      className={`lz-pop-heart ${isSaved ? 'on' : ''}`}
                      aria-label="Favorilere ekle"
                      onClick={e => toggleSave(item.id, e)}
                    >
                      <Heart size={14} fill={isSaved ? '#C084FC' : 'none'} />
                    </button>
                    <div className="lz-pop-label lz-dark-pop-foot">
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <strong>{item.title}</strong>
                        <small>{item.room} · {item.style}</small>
                      </div>
                      <span className="lz-dark-circle-go" aria-hidden="true">
                        <ArrowRight size={13} />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 3. POPÜLER KATEGORİLER (8'Lİ KOYU ŞAMPANYA İKON ŞERİDİ) */}
          <section className="lz-dark-sec">
            <div className="lz-dark-sec-head">
              <h2>Popüler Kategoriler</h2>
              <Link to="/hizmetler" className="lz-dark-sec-link">
                Tüm Kategoriler <ArrowRight size={13} />
              </Link>
            </div>
            <div className="lz-cat-strip lz-dark-cat-strip">
              {POPULAR_CATEGORIES.map((c) => {
                const Icon = c.icon;
                return (
                  <Link key={c.label} to={c.to} className="lz-cat-tile lz-dark-cat-tile">
                    <div className="lz-dark-cat-ic">
                      <Icon size={22} strokeWidth={1.6} />
                    </div>
                    <span>{c.label}</span>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* 4. POPÜLER ÜRÜNLER VE MAĞAZALAR */}
          <section className="lz-dark-sec">
            <div className="lz-dark-sec-head">
              <h2>Popüler Ürünler ve Mağazalar</h2>
              <Link to="/market" className="lz-dark-sec-link">
                Mağazaya Git <ArrowRight size={13} />
              </Link>
            </div>
            <div className="lz-prod-grid">
              {featuredProducts.map((p) => (
                <article
                  key={p.id}
                  className="lz-prod-card lz-dark-prod-card"
                  onClick={() => navigate(`/market?q=${encodeURIComponent(p.name.split(' ')[0])}`)}
                >
                  <div className="lz-prod-media" style={{ background: p.grad || 'linear-gradient(135deg,#251047,#7C3AED)' }}>
                    <span className="lz-prod-emoji">{p.emoji || '📦'}</span>
                    {p.badge && <span className="lz-prod-badge">{p.badge}</span>}
                  </div>
                  <div className="lz-prod-body">
                    <div className="lz-prod-seller">{p.seller} · {p.city}</div>
                    <strong className="lz-prod-name">{p.name}</strong>
                    <div className="lz-prod-foot">
                      <div>
                        <div className="lz-prod-price">{Number(p.price || 0).toLocaleString('tr-TR')} ₺</div>
                        <small className="lz-dark-muted">{p.delivery}</small>
                      </div>
                      <button
                        type="button"
                        className="lz-prod-add lz-dark-add-btn"
                        aria-label={`${p.name} sepete ekle`}
                        onClick={(e) => quickAddCart(p, e)}
                      >
                        <ShoppingCart size={13} /> Ekle
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* 5. ÖNE ÇIKAN USTALAR VE MİMARLAR */}
          <section className="lz-dark-sec">
            <div className="lz-dark-sec-head">
              <h2>Öne Çıkan Ustalar ve Mimarlar</h2>
              <Link to="/ustalar" className="lz-dark-sec-link">
                Tüm Uzmanlar <ArrowRight size={13} />
              </Link>
            </div>
            <div className="lz-pro-grid">
              {featuredPros.map((u) => (
                <article
                  key={u.id}
                  className="lz-pro-card lz-dark-pro-card"
                  onClick={() => navigate(`/ustalar?q=${encodeURIComponent(u.name)}`)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span className="lz-pro-av">
                      {u.name.split(' ').map(s => s[0]).slice(0, 2).join('')}
                    </span>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <strong className="lz-dark-pro-name">{u.name}</strong>
                        {u.verified && <ShieldCheck size={14} color="#34D399" style={{ flex: 'none' }} />}
                      </div>
                      <small style={{ color: '#D8B4FE', fontWeight: 700, fontSize: 11.5 }}>{u.trade}</small>
                    </div>
                  </div>
                  <div className="lz-dark-pro-meta">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <MapPin size={12} color="#C084FC" /> {u.city}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 800, color: '#F5ECFF' }}>
                      <Star size={12} fill="#C084FC" color="#C084FC" /> {u.rating} <small style={{ fontWeight: 500, opacity: .78 }}>({u.reviews})</small>
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>

        {/* SAĞ LÜKS YARDIMCI PANEL: LAZIM AI ASİSTANI + DEVAM EDEN PROJELERİM + GÜVENLİ ALIŞVERİŞ */}
        <aside className="lz-dark-home-rail">
          {/* 1. LAZIM AI ASİSTANI KARTI */}
          <div className="lz-rail-card lz-rail-ai">
            <div className="lz-rail-ai-head">
              <div className="lz-rail-ai-ic"><Sparkles size={18} color="#E9D5FF" /></div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong>Lazım AI Asistanı</strong>
                <small>Her konuda yanınızda!</small>
              </div>
              <Link to="/lazim-ai" className="lz-rail-open-link" title="Tam ekranda aç">
                <ArrowRight size={14} />
              </Link>
            </div>

            <div className="lz-rail-ai-bubble">
              Merhaba! 👋<br />
              Eviniz için nasıl bir tasarım düşünüyorsunuz?
            </div>

            <div className="lz-rail-ai-chips">
              {AI_QUICK_CHIPS.map((c) => (
                <button key={c.label} type="button" onClick={() => launchAi(c.prompt)}>
                  {c.label}
                </button>
              ))}
            </div>

            <form
              className="lz-rail-ai-form"
              onSubmit={(e) => {
                e.preventDefault();
                launchAi(aiInput);
              }}
            >
              <input
                type="text"
                value={aiInput}
                onChange={(e) => setAiInput(e.target.value)}
                placeholder="Mesaj yazın…"
                aria-label="LAZIM AI hızlı mesaj"
              />
              <button type="submit" aria-label="LAZIM AI ile devam et">
                <ArrowRight size={15} />
              </button>
            </form>
          </div>

          {/* 2. DEVAM EDEN PROJELERİM KARTI */}
          <div className="lz-rail-card lz-rail-proj">
            <div className="lz-dark-sec-head" style={{ marginBottom: 10 }}>
              <h3 style={{ margin: 0, fontSize: 14.5, fontWeight: 800, color: '#FFFFFF' }}>Devam Eden Projelerim</h3>
              <Link to="/ilanlar" className="lz-dark-sec-link" style={{ fontSize: 11.5 }}>
                Tümünü Gör <ArrowRight size={12} />
              </Link>
            </div>

            <Link to={projectLink} className="lz-rail-proj-box">
              <img src={projectPhoto} alt={projectTitle} loading="lazy" />
              <div className="lz-rail-proj-foot">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <strong>{projectTitle}</strong>
                  <small>{projectSub}</small>
                  <div className="lz-rail-progress">
                    <i style={{ width: `${projectProgress}%` }} />
                  </div>
                </div>
                <span className="lz-dark-circle-go" aria-hidden="true">
                  <ArrowRight size={14} />
                </span>
              </div>
            </Link>
          </div>

          {/* 3. GÜVENLİ ALIŞVERİŞ KARTI */}
          <Link to="/hizmetler" className="lz-rail-card lz-rail-trust">
            <div className="lz-rail-trust-ic">
              <ShieldCheck size={22} color="#FFFFFF" />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <strong>Güvenli Alışveriş</strong>
              <small>Onaylı ustalar, güvenli ödeme ve 7/24 destek.</small>
            </div>
          </Link>
        </aside>
      </div>
    </div>
  );
}
