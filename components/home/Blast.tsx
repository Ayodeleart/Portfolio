'use client';

import { animate, motion, useMotionTemplate, useMotionValue, useTransform, type AnimationPlaybackControls } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/* ------------------------------------------------------------------ */
/* liquid-glass blast + full-screen project                             */
/* ------------------------------------------------------------------ */

export type Open = { panel: { title: string; url: string }; cx: number; cy: number; maxR: number };

export function Blast({ open, reduced, onDone }: { open: Open; reduced: boolean; onDone: () => void }) {
  const { panel, cx, cy, maxR } = open;
  const r = useMotionValue(reduced ? maxR : 0);
  const fade = useMotionValue(reduced ? 0 : 1);
  const [settled, setSettled] = useState(false);
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const ctl = useRef<AnimationPlaybackControls | null>(null);
  const dispRef = useRef<SVGFEDisplacementMapElement>(null);
  const turbRef = useRef<SVGFETurbulenceElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const clip = useMotionTemplate`circle(${r}px at ${cx}px ${cy}px)`;
  const ringScale = useTransform(r, (v) => (v * 1.035 + 4) / maxR);
  const ringScaleCyan = useTransform(ringScale, (v) => v * 1.012);
  const ringScaleMagenta = useTransform(ringScale, (v) => v * 0.988);
  const ringOpacity = useTransform(r, [0, 24, maxR * 0.96, maxR * 1.02], [0, 1, 1, 0]);

  // fluid wobble: strongest mid-flight, gone at both ends
  useEffect(
    () =>
      r.on('change', (v) => {
        const p = Math.min(1, Math.max(0, v / maxR));
        const amp = reduced ? 0 : 55 * Math.sin(Math.PI * p);
        const t = performance.now() / 1000;
        dispRef.current?.setAttribute('scale', amp.toFixed(1));
        turbRef.current?.setAttribute('baseFrequency', `${(0.006 + 0.002 * Math.sin(t * 3)).toFixed(4)} ${(0.011 + 0.003 * Math.cos(t * 2.4)).toFixed(4)}`);
      }),
    [r, maxR, reduced]
  );

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (reduced) {
      ctl.current = animate(fade, 1, { duration: 0.25, onComplete: () => setSettled(true) });
      fade.set(0);
    } else {
      ctl.current = animate(r, maxR, { duration: 1.0, ease: [0.7, 0, 0.2, 1], onComplete: () => setSettled(true) });
    }
    return () => { document.body.style.overflow = prev; ctl.current?.stop(); };
  }, [r, fade, maxR, reduced]);

  const close = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    setSettled(false);
    ctl.current?.stop();
    ctl.current = reduced
      ? animate(fade, 0, { duration: 0.2, onComplete: onDone })
      : animate(r, 0, { duration: 0.85, ease: [0.5, 0, 0.3, 1], onComplete: onDone });
  }, [r, fade, reduced, onDone]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);

  useEffect(() => { if (settled) closeRef.current?.focus(); }, [settled]);

  const ringBase = {
    left: cx - maxR, top: cy - maxR, width: maxR * 2, height: maxR * 2,
    scale: ringScale, opacity: ringOpacity, borderRadius: '50%',
  } as const;
  const mask = 'radial-gradient(circle closest-side, transparent 87%, #000 90%, #000 99%, transparent 100%)';

  return createPortal(
    <div className="fixed inset-0 z-[200]" role="dialog" aria-modal="true" aria-label={panel.title}>
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <defs>
          <filter id="rv-liquid" x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence ref={turbRef} type="fractalNoise" baseFrequency="0.006 0.011" numOctaves="2" seed="7" result="noise" />
            <feDisplacementMap ref={dispRef} in="SourceGraphic" in2="noise" scale="0" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>

      {/* the project, revealed through a rippling circle. The filter is only on while it moves */}
      <div className="absolute inset-0" style={{ filter: settled ? 'none' : 'url(#rv-liquid)' }}>
        <motion.div
          className="absolute inset-0 bg-[#0C0C0C]"
          style={reduced ? { opacity: fade } : { clipPath: clip, WebkitClipPath: clip }}
        >
          <iframe
            src={panel.url}
            title={panel.title}
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
            allow="fullscreen; clipboard-write"
            className="absolute inset-0 h-full w-full border-0 bg-white"
          />
        </motion.div>
      </div>

      {/* glass rim: frosted, bright-edged and fringed like bent light */}
      {!reduced && (
        <>
          <motion.div aria-hidden className="pointer-events-none absolute" style={{
            ...ringBase, mixBlendMode: 'screen', border: '2px solid rgba(0,255,240,.45)', scale: ringScaleCyan,
          }} />
          <motion.div aria-hidden className="pointer-events-none absolute" style={{
            ...ringBase, mixBlendMode: 'screen', border: '2px solid rgba(255,0,170,.4)', scale: ringScaleMagenta,
          }} />
          <motion.div aria-hidden className="pointer-events-none absolute" style={{
            ...ringBase,
            backdropFilter: 'blur(9px) saturate(190%) brightness(1.18)',
            WebkitBackdropFilter: 'blur(9px) saturate(190%) brightness(1.18)',
            background: 'radial-gradient(circle closest-side, rgba(255,255,255,0) 84%, rgba(255,255,255,.34) 93%, rgba(255,255,255,.08) 100%)',
            boxShadow: 'inset 0 0 26px rgba(255,255,255,.35)',
            WebkitMaskImage: mask, maskImage: mask,
          }} />
        </>
      )}

      {/* controls */}
      <div className={`absolute right-4 top-4 flex items-center gap-2 transition-opacity duration-300 ${settled ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        style={{ top: 'max(1rem, env(safe-area-inset-top))' }}>
        <a href={panel.url} target="_blank" rel="noopener noreferrer"
          className="rounded-full border border-white/20 bg-black/55 px-4 py-2 text-[11px] font-medium uppercase tracking-widest text-white backdrop-blur-md">
          Open site ↗
        </a>
        <button ref={closeRef} onClick={close} aria-label="Close project"
          className="rounded-full border border-white/25 bg-black/65 px-5 py-2 text-[11px] font-medium uppercase tracking-widest text-white backdrop-blur-md">
          Close ✕
        </button>
      </div>
      {closing && <span className="sr-only">Closing</span>}
    </div>,
    document.body
  );
}

/* ------------------------------------------------------------------ */
/* the slider                                                           */
/* ------------------------------------------------------------------ */

