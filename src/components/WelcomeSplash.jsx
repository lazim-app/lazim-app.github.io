import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight, Compass, ShieldCheck, Lock, Sparkles,
  LogIn, UserPlus, CheckCircle2, Star,
} from 'lucide-react';

const ONBOARDING_SLIDES = [
  {
    id: 'studio',
    kicker: '01 · 3B STÜDYO & FOTOĞRAFTAN YENİLE',
    title: 'Hayal Et.',
    accent: '3B Tasarla.',
    desc: 'Odanı 3B Stüdyo’da baştan kurgula ya da fotoğrafını yükleyip 213 RAL boya, parke ve mobilyaları anında dene.',
    image: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1400&q=85',
    badgeIcon: Compass,
    badgeTitle: '360° Canlı 3B Stüdyo',
    badgeSub: '213 RAL Kartela · 37 Gerçek Model',
  },
  {
    id: 'pros',
    kicker: '02 · DOĞRULANMIŞ UZMAN PAZARYERİ',
    title: 'Belgeli Usta',
    accent: '& Mimar Bul.',
    desc: 'Tasarımını veya ihtiyacını tek tıkla paylaş; adli sicil ve belge onaylı ustalar ile iç mimarlardan şeffaf teklif al.',
    image: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1400&q=85',
    badgeIcon: Star,
    badgeTitle: 'Doğrulanmış Profesyoneller',
    badgeSub: '★ 4.9 Ortalama · Şeffaf Teklifler',
  },
  {
    id: 'escrow',
    kicker: '03 · GÜVENLİ HAVUZ & YAPI MARKET',
    title: 'Güvenle',
    accent: 'Gerçekleştir.',
    desc: 'Tasarımdaki mobilya ve yapı malzemelerini sepete ekle; ödemelerin iş teslim edilene kadar 3 aşamalı Güvenli Havuz’da korunsun.',
    image: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1400&q=85',
    badgeIcon: ShieldCheck,
    badgeTitle: '3 Aşamalı Güvenli Havuz',
    badgeSub: '%100 Teslimat & Ödeme Güvencesi',
  },
];

const BRAND_LETTERS = ['L', 'A', 'Z', 'İ', 'M'];

export default function WelcomeSplash({ onLogin, onRegister, onGuest, autoDismiss = false }) {
  // 'splash'  = Kinetik çizim + yaylı logo zıplaması + şampanya-altın şok dalgası
  // 'leaving' = Oturumu açık kullanıcılar için yumuşak geçiş
  // 'onboard' = To Go tarzı tam ekran 3 adımlı kaydırmalı marka deneyimi
  const [phase, setPhase] = useState('splash');
  const [slideIdx, setSlideIdx] = useState(0);
  const touchStartX = useRef(null);

  useEffect(() => {
    if (autoDismiss) {
      const t1 = setTimeout(() => setPhase('leaving'), 1650);
      const t2 = setTimeout(() => onGuest?.(), 2100);
      return () => { clearTimeout(t1); clearTimeout(t2); };
    }
    const t = setTimeout(() => setPhase('onboard'), 1950);
    return () => clearTimeout(t);
  }, [autoDismiss, onGuest]);

  const skipIntro = () => {
    if (phase !== 'splash') return;
    if (autoDismiss) {
      setPhase('leaving');
      setTimeout(() => onGuest?.(), 340);
    } else {
      setPhase('onboard');
    }
  };

  const nextSlide = () => {
    if (slideIdx < ONBOARDING_SLIDES.length - 1) {
      setSlideIdx((s) => s + 1);
    }
  };

  const prevSlide = () => {
    if (slideIdx > 0) {
      setSlideIdx((s) => s - 1);
    }
  };

  const onTouchStart = (e) => {
    touchStartX.current = e.touches?.[0]?.clientX ?? null;
  };

  const onTouchEnd = (e) => {
    if (touchStartX.current == null) return;
    const endX = e.changedTouches?.[0]?.clientX ?? touchStartX.current;
    const delta = touchStartX.current - endX;
    touchStartX.current = null;
    if (Math.abs(delta) < 42) return;
    if (delta > 0) nextSlide();
    else prevSlide();
  };

  const current = ONBOARDING_SLIDES[slideIdx];
  const BadgeIcon = current.badgeIcon;
  const isLast = slideIdx === ONBOARDING_SLIDES.length - 1;

  return (
    <div
      className={`lz-togo-shell is-${phase}`}
      role="dialog"
      aria-modal="true"
      aria-label="LAZIM Marka Açılış Ekranı"
    >
      {/* =======================================================
          FAZ 1: KİNETİK MİMARİ ÇİZİM & YAYLI LOGO SPLASH
         ======================================================= */}
      <div
        className="lz-togo-splash"
        onClick={phase === 'splash' ? skipIntro : undefined}
      >
        <div className="lz-togo-ambient" aria-hidden="true" />

        {/* Merkezde Yaylı Zıplama + Şok Dalgası ile Gelen Gerçek LAZIM Logosu */}
        <div className="lz-togo-center">
          <div className="lz-togo-logo-stage">
            {/* Kinetik Mimari Çerçeve SVG (yalnızca logoyu çevreler, yazıyla asla çakışmaz) */}
            <svg className="lz-togo-blueprint" viewBox="0 0 240 240" aria-hidden="true">
              <rect
                className="lz-bp-outer"
                x="14" y="14" width="212" height="212" rx="52"
                fill="none" stroke="url(#lzGoldStroke)" strokeWidth="1.5"
              />
              <rect
                className="lz-bp-inner"
                x="34" y="34" width="172" height="172" rx="40"
                fill="none" stroke="rgba(230,199,156,0.34)" strokeWidth="1"
                strokeDasharray="6 6"
              />
              <defs>
                <linearGradient id="lzGoldStroke" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FFF2DC" />
                  <stop offset="50%" stopColor="#D5B081" />
                  <stop offset="100%" stopColor="#9E6E3B" />
                </linearGradient>
              </defs>
            </svg>
            <span className="lz-togo-ripple r1" aria-hidden="true" />
            <span className="lz-togo-ripple r2" aria-hidden="true" />
            <div className="lz-togo-logo-box">
              <img
                src={`${import.meta.env.BASE_URL}assets/lazim-mark.png`}
                alt="LAZIM"
                className="lz-togo-logo-img"
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
              <span className="lz-togo-sheen" aria-hidden="true" />
            </div>
          </div>

          <div className="lz-togo-brand-text">
            <div className="lz-togo-letters" aria-label="LAZIM">
              {BRAND_LETTERS.map((ch, idx) => (
                <span key={idx} style={{ animationDelay: `${0.46 + idx * 0.07}s` }}>
                  {ch === 'İ' ? 'I' : ch}
                </span>
              ))}
            </div>

            <div className="lz-togo-subline">
              Hayal Et · Tasarla · Gerçekleştir
            </div>
          </div>
        </div>
      </div>

      {/* =======================================================
          FAZ 2: TO GO TARZI TAM EKRAN 3 ADIMLI KAYDIRMALI DENEYİM
         ======================================================= */}
      {!autoDismiss && (
        <div
          className="lz-togo-onboard"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          {/* Tam Ekran Sinematik Arka Plan Fotoğrafları (crossfade + Ken Burns) */}
          <div className="lz-togo-bg-stack" aria-hidden="true">
            {ONBOARDING_SLIDES.map((s, i) => (
              <div
                key={s.id}
                className={`lz-togo-bg-slide ${i === slideIdx ? 'is-active' : ''}`}
                style={{ backgroundImage: `url(${s.image})` }}
              />
            ))}
            <div className="lz-togo-bg-scrim" />
          </div>

          {/* Üst Bar: Segmented Hikaye Çubukları + Marka + Atla */}
          <div className="lz-togo-top">
            <div className="lz-togo-bars" role="tablist" aria-label="Tanıtım Adımları">
              {ONBOARDING_SLIDES.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={i === slideIdx}
                  aria-label={`Adım ${i + 1}: ${s.title}`}
                  className={`lz-togo-bar ${i < slideIdx ? 'is-done' : i === slideIdx ? 'is-current' : ''}`}
                  onClick={() => setSlideIdx(i)}
                >
                  <span />
                </button>
              ))}
            </div>

            <div className="lz-togo-top-row">
              <div className="lz-togo-mini-brand">
                <img src={`${import.meta.env.BASE_URL}assets/lazim-mark.png`} alt="LAZIM" />
                <span>LAZIM</span>
              </div>
              <button
                type="button"
                className="lz-togo-skip"
                onClick={onGuest}
              >
                Atla
              </button>
            </div>
          </div>

          {/* Orta Yüzen Canlı Rozet Kartı (To Go mikro-etkileşim) */}
          <div className="lz-togo-stage-mid" key={current.id}>
            <div className="lz-togo-float-pill">
              <div className="lz-togo-float-ic">
                <BadgeIcon size={20} color="#161518" />
              </div>
              <div className="lz-togo-float-txt">
                <strong>{current.badgeTitle}</strong>
                <span>{current.badgeSub}</span>
              </div>
              <CheckCircle2 size={17} color="#E6C79C" />
            </div>
          </div>

          {/* Alt Obsidyen Cam Kart: Başlık, Açıklama ve Aksiyon Butonları */}
          <div className="lz-togo-sheet">
            <div className="lz-togo-sheet-copy" key={`copy-${current.id}`}>
              <div className="lz-togo-kicker">{current.kicker}</div>
              <h1 className="lz-togo-heading">
                {current.title} <span>{current.accent}</span>
              </h1>
              <p className="lz-togo-desc">{current.desc}</p>
            </div>

            {!isLast ? (
              <div className="lz-togo-nav-row">
                <div className="lz-togo-dots">
                  {ONBOARDING_SLIDES.map((s, i) => (
                    <button
                      key={s.id}
                      type="button"
                      aria-label={`Slayt ${i + 1}`}
                      className={i === slideIdx ? 'active' : ''}
                      onClick={() => setSlideIdx(i)}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  className="lz-togo-next-btn"
                  onClick={nextSlide}
                >
                  <span>Devam Et</span>
                  <ArrowRight size={18} />
                </button>
              </div>
            ) : (
              <div className="lz-togo-final-actions">
                <div className="lz-togo-cta-pair">
                  <button type="button" className="lz-togo-cta-gold" onClick={onLogin}>
                    <LogIn size={17} /> Giriş Yap
                  </button>
                  <button type="button" className="lz-togo-cta-glass" onClick={onRegister}>
                    <UserPlus size={17} /> Hesap Oluştur
                  </button>
                </div>
                <button type="button" className="lz-togo-guest-btn" onClick={onGuest}>
                  <Sparkles size={14} color="#E6C79C" /> Misafir Olarak Keşfet <ArrowRight size={15} />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
