import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Compass, Pause, Play, Volume2, VolumeX, Wrench,
  Camera, Palette, ShoppingBag, ShieldCheck, Sparkles,
} from 'lucide-react';

// 6 Sahnelik LAZIM Kurumsal Sinematik Tanıtım Filmi (Altın-Şampanya · Siyah · Krem)
const FILM_SCENES = [
  {
    id: 'intro',
    step: '01',
    tag: 'Lazım · DİJİTAL VİTRİN',
    titleTop: 'Lüks Yaşam Alanları',
    titleGold: 'Lazım',
    titleRest: 'ile Başlar.',
    desc: 'Şık bir ev hayali, modern mor ışık dokunuşlu kurumsal mimari deneyimiyle tek platformda hayat buluyor.',
    photo: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1600&q=80',
    showLogoGlow: true,
    badge: 'Mor Işık · Yeni Nesil Platform',
    icon: Sparkles,
  },
  {
    id: 'photo-to-3d',
    step: '02',
    tag: 'FOTOĞRAFTAN 3B TASARIMA',
    titleTop: 'Odanı Yükle,',
    titleGold: '3B Tasarıma',
    titleRest: 'Dönüştür.',
    desc: 'Kendi odanın fotoğrafını yükle veya 360° 3B stüdyoda gerçek ölçülerle anında mekânını kur.',
    photo: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1600&q=80',
    badge: '360° 3B Stüdyo & Fotoğraf Motoru',
    icon: Camera,
  },
  {
    id: 'paint-floor',
    step: '03',
    tag: 'MOBİLYA · 213 RAL BOYA · PARKE',
    titleTop: 'Mobilya, Boya ve',
    titleGold: 'Parkeyi',
    titleRest: 'Canlı Değiştir.',
    desc: '37+ 3B mobilyayı yerleştir, 213 RAL duvar rengi ve 12 zemin kaplamasını gerçek gölgelerle dene.',
    photo: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1600&q=80',
    badge: 'RAL 6021 · Balıksırtı Meşe · 3B Mobilya',
    icon: Palette,
  },
  {
    id: 'store',
    step: '04',
    tag: 'LAZIM MAĞAZA',
    titleTop: 'Tasarımdaki Ürünleri',
    titleGold: 'Mağazadan',
    titleRest: 'Seç.',
    desc: 'Beğendiğin koltuk, aydınlatma, boya ve yapı malzemelerini tasarım listenden tek tıkla sepete ekle.',
    photo: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=1600&q=80',
    badge: 'Tek Tıkla Oda Alışveriş Listesi',
    icon: ShoppingBag,
  },
  {
    id: 'pros',
    step: '05',
    tag: 'BELGELİ MİMAR & USTALAR',
    titleTop: 'Uzmanları Bul,',
    titleGold: 'Teklifleri',
    titleRest: 'Karşılaştır.',
    desc: 'Doğrulanmış iç mimar ve ustalardan şeffaf teklif topla, 3 aşamalı Güvenli Havuzla güvenle öde.',
    photo: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=80',
    badge: 'Güvenli Havuz · Belgeli Uzman Ağı',
    icon: ShieldCheck,
  },
  {
    id: 'outro',
    step: '06',
    tag: 'LAZIM',
    titleTop: 'Hayal Et. Tasarla.',
    titleGold: 'Gerçekleştir.',
    titleRest: '',
    desc: 'Tasarımdan alışverişe, ustadan mimara. Evin için ihtiyacın olan her şey tek yerde.',
    photo: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1600&q=80',
    showLogoGlow: true,
    badge: 'Tamamlanmış Yaşam Alanları',
    icon: Sparkles,
  },
];

const SCENE_MS = 6800;

// Web Audio API ile iOS/Android uyumlu, duyulabilir sıcak kurumsal ambient müzik
// Yalnızca kullanıcı "Sesi Aç" dediğinde ve video ekranda görünürken çalar; kaydırınca / sekme değişince otomatik susar.
function createCorporateAmbientEngine() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  const ctx = new AudioCtx();
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.24, ctx.currentTime);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1650, ctx.currentTime);
  filter.connect(master);
  master.connect(ctx.destination);

  // Sıcak kurumsal piyano/pad akor yürüyüşü: Cmaj9 -> Am9 -> Fmaj9 -> G6
  const chords = [
    [261.63, 329.63, 392.0, 493.88, 587.33],
    [220.0, 261.63, 329.63, 392.0, 493.88],
    [174.61, 220.0, 261.63, 329.63, 392.0],
    [196.0, 246.94, 293.66, 329.63, 440.0],
  ];
  let idx = 0;
  let timer = null;

  const playChord = () => {
    if (ctx.state === 'closed') return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const notes = chords[idx % chords.length];
    idx += 1;
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.0001, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(i === 0 ? 0.28 : 0.14, now + i * 0.08 + 0.45);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 4.4);
      osc.connect(gain);
      gain.connect(filter);
      osc.start(now + i * 0.08);
      osc.stop(now + 4.5);
    });
  };

  playChord();
  timer = setInterval(playChord, 4200);

  return {
    stop() {
      if (timer) clearInterval(timer);
      try {
        master.gain.setValueAtTime(master.gain.value || 0.2, ctx.currentTime);
        master.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.22);
        setTimeout(() => { ctx.close().catch(() => {}); }, 260);
      } catch {}
    },
  };
}

export default function HeroPromoVideo() {
  const sectionRef = useRef(null);
  const [sceneIdx, setSceneIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const audioRef = useRef(null);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.stop();
      audioRef.current = null;
    }
    setSoundOn(false);
  };

  useEffect(() => {
    if (paused) return undefined;
    const id = setInterval(() => {
      setSceneIdx((s) => (s + 1) % FILM_SCENES.length);
    }, SCENE_MS);
    return () => clearInterval(id);
  }, [paused]);

  // Sayfayı aşağı kaydırınca, sekmeyi değiştirince veya başka sayfaya geçince müziği otomatik sustur
  useEffect(() => {
    const el = sectionRef.current;
    let obs = null;
    if (el && typeof IntersectionObserver !== 'undefined') {
      obs = new IntersectionObserver(
        (entries) => {
          if (entries[0] && !entries[0].isIntersecting) {
            stopAudio();
          }
        },
        { threshold: 0.2 }
      );
      obs.observe(el);
    }
    const onVis = () => { if (document.hidden) stopAudio(); };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      obs?.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      if (audioRef.current) {
        audioRef.current.stop();
        audioRef.current = null;
      }
    };
  }, []);

  const toggleSound = (e) => {
    e.stopPropagation();
    if (soundOn) {
      stopAudio();
    } else {
      const eng = createCorporateAmbientEngine();
      if (eng) {
        audioRef.current = eng;
        setSoundOn(true);
      }
    }
  };

  const togglePlay = (e) => {
    e.stopPropagation();
    setPaused((p) => {
      const next = !p;
      if (next) stopAudio();
      return next;
    });
  };

  const sc = FILM_SCENES[sceneIdx];
  const BadgeIcon = sc.icon;

  return (
    <section ref={sectionRef} className="lz-home-hero lz-home-hero-gold lz-hero-film" aria-label="LAZIM Tanıtım Filmi">
      {/* Sinematik çapraz geçişli iç mekân kareleri (Ken Burns kamera hareketli) */}
      {FILM_SCENES.map((item, idx) => (
        <div
          key={item.id}
          className={`lz-film-frame ${idx === sceneIdx ? 'active' : ''} ${paused ? 'paused' : ''}`}
          style={{ backgroundImage: `url(${item.photo})` }}
          aria-hidden="true"
        />
      ))}

      {/* Altın-şampanya sinematik parıltı katmanı */}
      <div className="lz-film-gold-sheen" aria-hidden="true" />

      {/* Sağ üst kullanıcı kontrollü Oynat / Kurumsal Müzik Ses butonları */}
      <div className="lz-hero-video-controls">
        <button
          type="button"
          className="lz-hero-vbtn"
          onClick={togglePlay}
          aria-label={paused ? 'Tanıtım filmini oynat' : 'Tanıtım filmini duraklat'}
          title={paused ? 'Oynat' : 'Duraklat'}
        >
          {paused ? <Play size={14} /> : <Pause size={14} />}
        </button>
        <button
          type="button"
          className={`lz-hero-vbtn ${soundOn ? 'on' : ''}`}
          onClick={toggleSound}
          aria-label={soundOn ? 'Müziği kapat' : 'Kurumsal müziği aç'}
          title={soundOn ? 'Müziği kapat' : 'Kurumsal müziği aç'}
        >
          {soundOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
        </button>
      </div>

      {/* Sahne İçeriği */}
      <div className="lz-home-hero-body lz-film-body" key={sc.id}>
        {sc.showLogoGlow && (
          <div className="lz-film-brand-glow">
            <img src={`${import.meta.env.BASE_URL}assets/lazim-mark.png`} alt="Lazım" />
            <span>Lazım</span>
          </div>
        )}

        <div className="lz-home-eyebrow">
          <span /> {sc.tag} <span />
        </div>

        <h1>
          {sc.titleTop}<br />
          <em>{sc.titleGold}</em> {sc.titleRest}
        </h1>

        <p>{sc.desc}</p>

        <div className="lz-film-scene-pill">
          <BadgeIcon size={13} color="#D8B4FE" />
          <span>{sc.badge}</span>
        </div>

        <div className="lz-film-actions">
          <Link to="/studyo" className="lz-btn-gold">
            <Compass size={15} /> 3B Stüdyoyu Aç <ArrowRight size={14} />
          </Link>
          <Link to="/hizmetler" className="lz-btn-glass">
            <Wrench size={14} /> Usta &amp; Mimar Bul
          </Link>
        </div>

        {/* 6 Sahnelik Sinematik İlerleme Çubuğu */}
        <div className="lz-film-progress" role="tablist" aria-label="Tanıtım Filmi Sahneleri">
          {FILM_SCENES.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={idx === sceneIdx}
              aria-label={`Sahne ${item.step}: ${item.tag}`}
              className={`lz-film-bar ${idx < sceneIdx ? 'done' : ''} ${idx === sceneIdx ? 'now' : ''} ${paused ? 'paused' : ''}`}
              onClick={() => setSceneIdx(idx)}
            >
              <i />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
