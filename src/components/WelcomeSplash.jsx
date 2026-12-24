import React, { useEffect, useRef, useState } from 'react';

export const SPLASH_HOLD_AND_ANIM_MS = 3200;
export const SPLASH_FADE_MS = 650;
export const SPLASH_TOTAL_MS = SPLASH_HOLD_AND_ANIM_MS + SPLASH_FADE_MS;

export default function WelcomeSplash({ onBeforeExit, onComplete }) {
  const [leaving, setLeaving] = useState(false);
  const beforeExitRef = useRef(onBeforeExit);
  const completeRef = useRef(onComplete);
  const exitedRef = useRef(false);
  const completedRef = useRef(false);

  useEffect(() => {
    beforeExitRef.current = onBeforeExit;
    completeRef.current = onComplete;
  }, [onBeforeExit, onComplete]);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);

    const holdMs = reduced ? 1200 : SPLASH_HOLD_AND_ANIM_MS;
    const fadeMs = reduced ? 300 : SPLASH_FADE_MS;

    const exitTimer = setTimeout(() => {
      if (!exitedRef.current) {
        exitedRef.current = true;
        beforeExitRef.current?.();
      }
      setLeaving(true);
    }, holdMs);

    const doneTimer = setTimeout(() => {
      if (!completedRef.current) {
        completedRef.current = true;
        completeRef.current?.();
      }
    }, holdMs + fadeMs);

    return () => {
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
    };
  }, []);

  return (
    <div
      className={`lz-brand-splash ${leaving ? 'is-leaving' : ''}`}
      role="presentation"
      aria-label="Lazım"
    >
      <div className="lz-brand-splash-bg" aria-hidden="true">
        {/* Derin mor ortam ışıkları ve merkez halesi */}
        <span className="lz-brand-light lz-brand-light-1" />
        <span className="lz-brand-light lz-brand-light-2" />
        <span className="lz-brand-light lz-brand-light-3" />

        {/* Sol üst köşeden akan parlak mor-beyaz ışık şeridi (referansla birebir) */}
        <svg
          className="lz-brand-streak lz-brand-streak-tl"
          viewBox="0 0 600 380"
          fill="none"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="lzStreakTlGlow" x1="0" y1="300" x2="480" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#9333EA" stopOpacity="0" />
              <stop offset="32%" stopColor="#C084FC" stopOpacity="0.6" />
              <stop offset="68%" stopColor="#F5EEFF" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#A855F7" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="lzStreakTlRibbon" x1="0" y1="240" x2="420" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#7C3AED" stopOpacity="0" />
              <stop offset="48%" stopColor="#A855F7" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#E9D5FF" stopOpacity="0" />
            </linearGradient>
            <filter id="lzGlowBlurTl" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="8" />
            </filter>
            <filter id="lzCoreBlurTl" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="1.8" />
            </filter>
          </defs>
          <path
            d="M-30,275 C110,205 225,115 390,-20 L510,-20 C320,145 190,235 -30,320 Z"
            fill="url(#lzStreakTlRibbon)"
          />
          <path
            d="M-20,270 C120,192 225,110 385,-18"
            stroke="url(#lzStreakTlGlow)"
            strokeWidth="16"
            strokeLinecap="round"
            filter="url(#lzGlowBlurTl)"
            opacity="0.72"
          />
          <path
            d="M-20,270 C120,192 225,110 385,-18"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinecap="round"
            filter="url(#lzCoreBlurTl)"
            opacity="0.92"
          />
        </svg>

        {/* Sağ alt köşeden geçen çift katmanlı akışkan mor ışık şeridi (referansla birebir) */}
        <svg
          className="lz-brand-streak lz-brand-streak-br"
          viewBox="0 0 680 420"
          fill="none"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="lzStreakBrRibbon" x1="120" y1="420" x2="680" y2="80" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#7C3AED" stopOpacity="0" />
              <stop offset="35%" stopColor="#9333EA" stopOpacity="0.46" />
              <stop offset="68%" stopColor="#D8B4FE" stopOpacity="0.58" />
              <stop offset="100%" stopColor="#6D28D9" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="lzStreakBrCore" x1="160" y1="420" x2="680" y2="110" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#A855F7" stopOpacity="0" />
              <stop offset="40%" stopColor="#E9D5FF" stopOpacity="0.95" />
              <stop offset="72%" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#C084FC" stopOpacity="0" />
            </linearGradient>
            <filter id="lzGlowBlurBr" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="10" />
            </filter>
            <filter id="lzCoreBlurBr" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="1.6" />
            </filter>
          </defs>
          <path
            d="M110,435 C280,350 430,275 700,85 L700,190 C465,335 320,395 160,445 Z"
            fill="url(#lzStreakBrRibbon)"
          />
          <path
            d="M140,430 C300,342 470,285 690,175"
            stroke="url(#lzStreakBrCore)"
            strokeWidth="15"
            strokeLinecap="round"
            filter="url(#lzGlowBlurBr)"
            opacity="0.78"
          />
          <path
            d="M160,435 C340,335 510,275 695,125"
            stroke="url(#lzStreakBrCore)"
            strokeWidth="2.6"
            strokeLinecap="round"
            filter="url(#lzCoreBlurBr)"
            opacity="0.95"
          />
          <path
            d="M195,438 C375,355 520,305 695,220"
            stroke="#E9D5FF"
            strokeWidth="2.2"
            strokeLinecap="round"
            filter="url(#lzCoreBlurBr)"
            opacity="0.76"
          />
        </svg>
      </div>

      {/* Koyu mor zeminden beyaz-lila giriş ekranına logonun ARKASINDA açılan akıcı geçiş katmanı */}
      <div className="lz-brand-morph-bg" aria-hidden="true" />

      {/* Ortada yalnızca orijinal parlak Lazım logosu */}
      <div className="lz-brand-splash-stage">
        <img
          src={`${import.meta.env.BASE_URL}assets/lazim-splash-logo.png`}
          alt="Lazım"
          className="lz-brand-splash-logo"
          decoding="sync"
          fetchPriority="high"
          draggable={false}
        />
      </div>
    </div>
  );
}
