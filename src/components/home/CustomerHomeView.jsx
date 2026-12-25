import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Heart, ArrowRight, ChevronLeft, ChevronRight, Star, ShieldCheck,
  MapPin, LayoutGrid, Clock, X,
} from 'lucide-react';
import { IDEAS, USTALAR, ideaPhoto, avColor, initials } from '../../data/catalogData';
import { ROOM_CATEGORIES, MEGA_MENU_SERVICES } from '../../data/vitrinCategories';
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
  ...ROOM_CATEGORIES,
  { key: 'all', label: 'Tümü', short: 'Tümü', icon: LayoutGrid, to: '/hizmetler', mobileOnly: true },
];

const TRADE_FALLBACK_PHOTOS = [
  [/mimar|tasarım|dekor/i, '1618221195710-dd6b41faaea6'],
  [/boya|alçı|badana/i, '1630840450974-7c7ddad8bdfe'],
  [/mutfak|dolap/i, '1652918320907-f9ec8623ab30'],
  [/banyo|fayans|seramik|tesisat/i, '1584622650111-993a426fbf0a'],
  [/parke|zemin|marangoz|mobilya/i, '1631679706909-1844bbd07221'],
  [/elektrik|aydınlatma/i, '1618221195710-dd6b41faaea6'],
  [/temizlik|yıkama/i, '1600210492486-724fe5c67fb0'],
  [/bahçe|peyzaj|balkon/i, '1600585154340-be6161a56a0c'],
  [/nakliyat|çekici|yol|çilingir|kombi|klima|beyaz/i, '1600585154340-be6161a56a0c'],
];

const getProCoverPhoto = (u) => {
  if (u?.photos?.[0]) return ideaPhoto({ id: u.photos[0] }, 480);
  const trade = String(u?.trade || '');
  const match = TRADE_FALLBACK_PHOTOS.find(([re]) => re.test(trade));
  const id = match ? match[1] : '1600210492486-724fe5c67fb0';
  return `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=480&q=80`;
};

export default function CustomerHomeView() {
  const navigate = useNavigate();
  const [slide, setSlide] = useState(0);
  const [saved, setSaved] = useState(readSaved);
  const catRailRef = useRef(null);
  const [catScroll, setCatScroll] = useState({ left: false, right: true });
  const [allCatsOpen, setAllCatsOpen] = useState(false);

  useEffect(() => {
    if (!allCatsOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') setAllCatsOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
    };
  }, [allCatsOpen]);

  const updateCatScroll = useCallback(() => {
    const el = catRailRef.current;
    if (!el) return;
    setCatScroll({
      left: el.scrollLeft > 4,
      right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
    });
  }, []);

  useEffect(() => {
    updateCatScroll();
    window.addEventListener('resize', updateCatScroll);
    return () => window.removeEventListener('resize', updateCatScroll);
  }, [updateCatScroll]);

  const scrollCats = (dir) => {
    const el = catRailRef.current;
    if (!el) return;
    el.scrollBy({
      left: dir * Math.max(260, el.clientWidth),
      behavior: 'smooth',
    });
  };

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
  const promoIdeas = IDEAS.slice(0, 4);
  const compactIdeas = IDEAS.slice(0, 8);
  const featuredPros = [...USTALAR]
    .filter(u => u.verified)
    .sort((a, b) => (b.rating || 0) - (a.rating || 0))
    .slice(0, 4);

  const renderIdeaCard = (item) => {
    if (!item) return null;
    const isSaved = saved.includes(item.id);
    return (
      <article
        key={item.id}
        role="button"
        tabIndex={0}
        className="lz-v-idea-card"
        onClick={() => navigate(`/studyo?room=${encodeURIComponent(item.room)}&style=${encodeURIComponent(item.style)}`)}
        onKeyDown={e => { if (e.key === 'Enter') navigate(`/studyo?room=${encodeURIComponent(item.room)}&style=${encodeURIComponent(item.style)}`); }}
      >
        <img src={ideaPhoto(item, 560)} alt={item.title} loading="lazy" />
        <div className="lz-v-idea-scrim" aria-hidden="true" />
        <button
          type="button"
          className={`lz-v-idea-heart ${isSaved ? 'on' : ''}`}
          aria-label="Favorilere ekle"
          onClick={e => toggleSave(item.id, e)}
        >
          <Heart size={14} fill={isSaved ? '#652CE0' : 'none'} />
        </button>
        <div className="lz-v-idea-foot">
          <strong>{item.title}</strong>
          <small>{item.room} · {item.style}</small>
        </div>
      </article>
    );
  };

  return (
    <div className="lz-v-home">
      {/* MOBİL ARAMA ÇUBUĞU (Masaüstünde üst bar arama içerir) */}
      <div className="lz-hv2-mob-search">
        <SmartSearchBar variant="hero" />
      </div>

      {/* 1. KAYDIRMALI GÖRSEL ODA KATEGORİ ŞERİDİ (Carousel) */}
      <div className={`lz-v-cats-carousel ${catScroll.left ? 'has-left' : ''} ${catScroll.right ? 'has-right' : ''}`}>
        {catScroll.left && (
          <button
            type="button"
            className="lz-v-cats-arrow is-prev"
            aria-label="Önceki kategoriler"
            onClick={() => scrollCats(-1)}
          >
            <ChevronLeft size={18} />
          </button>
        )}

        <section
          ref={catRailRef}
          onScroll={updateCatScroll}
          className="lz-v-cats is-carousel"
          aria-label="Kategoriler"
        >
          {VITRIN_CATEGORIES.map((c) => {
            const Icon = c.icon;
            if (c.key === 'all') {
              return (
                <button
                  key={c.key}
                  type="button"
                  className="lz-v-cat is-mobile-only"
                  onClick={() => setAllCatsOpen(true)}
                >
                  <span className="lz-v-cat-ic" aria-hidden="true">
                    <Icon size={22} strokeWidth={1.8} />
                  </span>
                  <span className="lz-v-cat-lbl lz-v-lbl-pc">{c.label}</span>
                  <span className="lz-v-cat-lbl lz-v-lbl-mob">{c.short}</span>
                </button>
              );
            }
            return (
              <Link
                key={c.key || c.label}
                to={c.to}
                className={`lz-v-cat ${c.photo ? 'has-photo' : ''} ${c.mobileOnly ? 'is-mobile-only' : ''}`}
              >
                {c.photo ? (
                  <span className="lz-v-cat-thumb" aria-hidden="true">
                    <img src={c.photo} alt="" loading="lazy" />
                  </span>
                ) : (
                  <span className="lz-v-cat-ic" aria-hidden="true">
                    <Icon size={22} strokeWidth={1.8} />
                  </span>
                )}
                <span className="lz-v-cat-lbl lz-v-lbl-pc">{c.label}</span>
                <span className="lz-v-cat-lbl lz-v-lbl-mob">{c.short}</span>
              </Link>
            );
          })}
        </section>

        {catScroll.right && (
          <button
            type="button"
            className="lz-v-cats-arrow is-next"
            aria-label="Sonraki kategoriler"
            onClick={() => scrollCats(1)}
          >
            <ChevronRight size={18} />
          </button>
        )}
      </div>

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
              src={ideaPhoto(promoIdeas[0], 420)}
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
              src={ideaPhoto(promoIdeas[3] || promoIdeas[1], 420)}
              alt="Usta ve Hizmet Bul"
              loading="lazy"
            />
          </Link>
        </div>
      </section>

      {/* 3. KOMPAKT İLHAM VEREN TASARIMLAR (8 Kartlık Dengeli Izgara) */}
      <section className="lz-v-sec">
        <div className="lz-v-sec-head">
          <div>
            <h2>İlham Veren Tasarımlar</h2>
            <p className="lz-v-sec-sub">Beğendiğin odaya tıkla, 3B Tasarım Stüdyosu’nda hemen aç.</p>
          </div>
          <Link to="/tasarim-fikirleri" className="lz-v-sec-link">
            <span>Tümünü Gör</span>
            <ArrowRight size={15} />
          </Link>
        </div>

        <div className="lz-v-ideas-grid">
          {compactIdeas.map(renderIdeaCard)}
        </div>
      </section>

      {/* 4. GELİŞTİRİLMİŞ ÖNE ÇIKAN USTALAR VE MİMARLAR */}
      <section className="lz-v-sec">
        <div className="lz-v-sec-head">
          <div>
            <h2>Öne Çıkan Ustalar ve Mimarlar</h2>
            <p className="lz-v-sec-sub">Portfolyosu ve uzmanlık bilgileri doğrulanmış profesyoneller.</p>
          </div>
          <Link to="/ustalar" className="lz-v-sec-link">
            <span>Tüm Uzmanlar</span>
            <ArrowRight size={15} />
          </Link>
        </div>

        <div className="lz-v-pros-grid">
          {featuredPros.map((u) => {
            const hasRealRating = Number(u.rating) > 0 && Number(u.reviews) > 0;
            const coverPhoto = getProCoverPhoto(u);
            return (
              <article
                key={u.id}
                role="button"
                tabIndex={0}
                className="lz-v-pro-card"
                onClick={() => navigate(`/ustalar?q=${encodeURIComponent(u.name)}`)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') navigate(`/ustalar?q=${encodeURIComponent(u.name)}`);
                }}
              >
                <div className="lz-v-pro-cover">
                  {coverPhoto ? (
                    <img src={coverPhoto} alt={`${u.trade} çalışma örneği`} loading="lazy" />
                  ) : (
                    <div className="lz-v-pro-cover-fallback" aria-hidden="true" />
                  )}
                  <div className="lz-v-pro-badges">
                    {u.verified && (
                      <span className="lz-v-pro-pill is-verified">
                        <ShieldCheck size={12} /> Doğrulanmış
                      </span>
                    )}
                    {u.available && (
                      <span className="lz-v-pro-pill is-avail">Müsait</span>
                    )}
                  </div>
                </div>

                <div className="lz-v-pro-body">
                  <div className="lz-v-pro-head">
                    <span
                      className="lz-v-pro-av"
                      style={u.avatar_url ? undefined : { background: avColor(u.name) }}
                    >
                      {u.avatar_url ? (
                        <img src={u.avatar_url} alt={u.name} loading="lazy" />
                      ) : (
                        initials(u.name)
                      )}
                    </span>
                    <div className="lz-v-pro-id">
                      <strong>{u.name}</strong>
                      <span className="lz-v-pro-trade">{u.trade}</span>
                    </div>
                  </div>

                  <div className="lz-v-pro-meta">
                    <span className="lz-v-pro-loc">
                      <MapPin size={13} /> {[u.district, u.city].filter(Boolean).join(', ')}
                    </span>
                    {hasRealRating && (
                      <span className="lz-v-pro-rate">
                        <Star size={13} fill="#F59E0B" color="#F59E0B" />
                        <b>{Number(u.rating).toFixed(1).replace('.', ',')}</b>
                        <small>({u.reviews})</small>
                      </span>
                    )}
                  </div>

                  <div className="lz-v-pro-foot">
                    <span className="lz-v-pro-exp">
                      {u.years ? `${u.years} yıl deneyim` : (u.response ? <><Clock size={12} /> {u.response}</> : (u.price || 'Portfolyo'))}
                    </span>
                    <span className="lz-v-pro-cta">
                      İncele <ArrowRight size={13} />
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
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

      {allCatsOpen && (
        <div
          className="lz-v-allcats-bg"
          role="dialog"
          aria-modal="true"
          aria-label="Tüm Kategoriler"
          onClick={() => setAllCatsOpen(false)}
        >
          <div className="lz-v-allcats-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="lz-v-allcats-head">
              <div>
                <h3>Tüm Kategoriler</h3>
                <p>Oda, dekorasyon ve uzman hizmet kategorileri</p>
              </div>
              <button
                type="button"
                className="lz-v-allcats-close"
                aria-label="Kapat"
                onClick={() => setAllCatsOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="lz-v-allcats-sec">
              <div className="lz-v-allcats-title">Yaşam Alanları</div>
              <div className="lz-v-allcats-grid">
                {ROOM_CATEGORIES.filter((c) => c.group === 'spaces').map((c) => {
                  const Icon = c.icon;
                  return (
                    <Link
                      key={c.key}
                      to={c.to}
                      className="lz-v-allcats-card"
                      onClick={() => setAllCatsOpen(false)}
                    >
                      <img src={c.photo} alt="" loading="lazy" />
                      <div className="lz-v-allcats-card-body">
                        <strong><Icon size={13} /> {c.label}</strong>
                        <small>{c.sub}</small>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>

            <div className="lz-v-allcats-sec">
              <div className="lz-v-allcats-title">Dekorasyon &amp; Yüzeyler</div>
              <div className="lz-v-allcats-grid">
                {ROOM_CATEGORIES.filter((c) => c.group === 'decor').map((c) => {
                  const Icon = c.icon;
                  return (
                    <Link
                      key={c.key}
                      to={c.to}
                      className="lz-v-allcats-card"
                      onClick={() => setAllCatsOpen(false)}
                    >
                      <img src={c.photo} alt="" loading="lazy" />
                      <div className="lz-v-allcats-card-body">
                        <strong><Icon size={13} /> {c.label}</strong>
                        <small>{c.sub}</small>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>

            <div className="lz-v-allcats-sec">
              <div className="lz-v-allcats-title">Hizmet &amp; Uzmanlıklar</div>
              <div className="lz-v-allcats-services">
                {MEGA_MENU_SERVICES.map((s) => {
                  const Icon = s.icon;
                  return (
                    <Link
                      key={s.to}
                      to={s.to}
                      className="lz-v-allcats-srv"
                      onClick={() => setAllCatsOpen(false)}
                    >
                      <span className="lz-v-mm-ic" aria-hidden="true"><Icon size={16} /></span>
                      <div>
                        <strong>{s.label}</strong>
                        <small>{s.sub}</small>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
