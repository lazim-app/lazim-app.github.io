import React, { useEffect, useRef, useState } from 'react';

export const SPLASH_HOLD_AND_ANIM_MS = 2250;
export const SPLASH_FADE_MS = 400;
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
        <span className="lz-brand-light lz-brand-light-1" />
        <span className="lz-brand-light lz-brand-light-2" />
        <span className="lz-brand-light lz-brand-light-3" />
        <span className="lz-brand-sweep lz-brand-sweep-a" />
        <span className="lz-brand-sweep lz-brand-sweep-b" />
      </div>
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
