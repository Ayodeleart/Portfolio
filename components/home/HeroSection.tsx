'use client';

import { motion, stagger, useAnimate, useReducedMotion, type AnimationSequence } from 'framer-motion';
import { useEffect, useMemo } from 'react';
import FadeIn from './FadeIn';
import { ContactButton } from './Buttons';
import { parseFrames } from '@/lib/frames';

/* Rollout intro. A thin band opens like a scroll into a collage of app screenshots, the collage splits into two
   columns that slide apart, and the headline fades up line by line between them. Everything animates with
   transform, opacity and a one-time clip-path, then stops: nothing keeps running after the intro. */

const LINKS = [
  ['About', '#about'], ['Price', '#services'], ['Projects', '#projects'], ['Contact', '#contact'],
];
const EASE = [0.7, 0, 0.2, 1] as const;
const TILES_PER_COLUMN = 3;

function Column({ side, urls }: { side: 'l' | 'r'; urls: string[] }) {
  return (
    <div
      data-col={side}
      className={`absolute inset-y-0 w-[26vw] md:w-[20vw] ${side === 'l' ? 'right-1/2' : 'left-1/2'}`}
      style={{ transformOrigin: side === 'l' ? 'left center' : 'right center' }}
    >
      <div className="flex h-full flex-col gap-2 p-1 sm:gap-3 sm:p-1.5">
        {urls.map((u, i) => (
          <div key={i} className="relative min-h-0 flex-1 overflow-hidden rounded-xl bg-[#16181d] sm:rounded-2xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img data-img src={u} alt="" decoding="async" loading="eager" draggable={false}
              className="absolute inset-0 h-full w-full object-cover object-top" style={{ transform: 'scale(1.3)' }} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function HeroSection({ portraitUrl, shots = [] }: { portraitUrl?: string | null; shots?: string[] }) {
  const reduced = !!useReducedMotion();
  const [scope, animate] = useAnimate();

  // app screenshots first; fall back to the old hero pictures, then the app icon
  const tiles = useMemo(() => {
    const pool = shots.length ? shots : parseFrames(portraitUrl).length ? parseFrames(portraitUrl) : ['/raven-512.png'];
    const need = TILES_PER_COLUMN * 2;
    return Array.from({ length: need }, (_, i) => pool[i % pool.length]);
  }, [shots, portraitUrl]);
  const left = tiles.filter((_, i) => i % 2 === 0);
  const right = tiles.filter((_, i) => i % 2 === 1);

  useEffect(() => {
    const vw = window.innerWidth;
    const col = vw * (vw >= 768 ? 0.2 : 0.26);
    const dx = vw / 2 - col; // each column slides from the centre to its edge
    const lines = '[data-line]';
    if (reduced) {
      animate('[data-strip]', { opacity: 1, clipPath: 'inset(0% 0% 0% 0%)' }, { duration: 0.4 });
      animate('[data-img]', { scale: 1 }, { duration: 0 });
      animate('[data-band]', { opacity: 0 }, { duration: 0 });
      animate('[data-col="l"]', { x: -dx }, { duration: 0 });
      animate('[data-col="r"]', { x: dx }, { duration: 0 });
      animate('[data-body]', { opacity: 1, y: 0, filter: 'blur(0px)' }, { duration: 0.5 });
      animate(lines, { opacity: 1, y: 0, filter: 'blur(0px)' }, { duration: 0.5 });
      return;
    }
    const controls = animate([
      // 1. a thin band appears at the centre
      ['[data-strip]', { opacity: 1, clipPath: 'inset(49.5% 0% 49.5% 0%)' }, { duration: 0.3, ease: 'easeOut', at: 0 }],
      // 2. it unrolls into the collage while the pictures settle from 1.3 to 1
      ['[data-strip]', { clipPath: 'inset(0% 0% 0% 0%)' }, { duration: 0.9, ease: EASE, at: 0.45 }],
      ['[data-img]', { scale: 1 }, { duration: 0.9, ease: EASE, at: 0.45 }],
      ['[data-band]', { opacity: 0 }, { duration: 0.9, ease: EASE, at: 0.45 }],
      // 3. the strip splits into two columns that slide apart, edges tilted like an open scroll
      ['[data-col="l"]', { x: -dx, rotateY: 7 }, { duration: 0.85, ease: EASE, at: 1.5 }],
      ['[data-col="r"]', { x: dx, rotateY: -7 }, { duration: 0.85, ease: EASE, at: 1.5 }],
      // 4. headline line by line, then the body text and button
      [lines, { opacity: 1, y: 0, filter: 'blur(0px)' }, { duration: 0.7, ease: [0.25, 0.1, 0.25, 1], delay: stagger(0.06), at: 2.15 }],
      ['[data-body]', { opacity: 1, y: 0, filter: 'blur(0px)' }, { duration: 0.6, ease: [0.25, 0.1, 0.25, 1], delay: stagger(0.08), at: 2.45 }],
    ] as unknown as AnimationSequence);
    return () => controls.stop(); // leaving the page mid-intro cancels it cleanly
  }, [animate, reduced]);

  const hidden = { opacity: 0, y: 24, filter: 'blur(6px)' } as const;

  return (
    <section className="relative h-screen supports-[height:100svh]:h-[100svh] overflow-hidden" style={{ overflowX: 'clip' }}>
      <div ref={scope} className="absolute inset-0">
        {/* the collage strip: clipped to a band first, then unrolled */}
        <div className="absolute inset-0 [perspective:1100px]">
          <div data-strip className="absolute inset-0" style={{ opacity: 0, clipPath: 'inset(50% 0% 50% 0%)' }}>
            <Column side="l" urls={left} />
            <Column side="r" urls={right} />
            <div data-band className="absolute inset-y-0 left-1/2 w-[52vw] -translate-x-1/2 bg-[#D7E2EA] md:w-[40vw]" />
            <div className="pointer-events-none absolute inset-0 bg-[#0C0C0C]/30" />
          </div>
        </div>
        <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#0C0C0C]/85 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#0C0C0C] to-transparent" />

        {/* content between the columns */}
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center px-[27vw] text-center md:px-[22vw]">
          <h1 className="leading-[0.95] text-[15vw] md:text-[min(9vw,9rem)]">
            <motion.span data-line className="raven-word hero-heading block" style={hidden}>Hi, I&apos;m</motion.span>
            <motion.span data-line className="raven-word hero-heading block" style={hidden}>Raven</motion.span>
          </h1>
          <motion.p data-body style={hidden}
            className="mt-5 max-w-[320px] font-light uppercase leading-snug tracking-wide text-[#D7E2EA] [font-size:clamp(0.62rem,1.3vw,1.1rem)]">
            a 3d creator driven by crafting striking and unforgettable projects
          </motion.p>
          <motion.div data-body style={hidden} className="mt-6"><ContactButton /></motion.div>
        </div>
      </div>

      <FadeIn as="nav" delay={0.2} y={-20} className="absolute inset-x-0 top-0 z-20 flex justify-between px-6 pt-6 md:px-10 md:pt-8">
        {LINKS.map(([label, href]) => (
          <a key={label} href={href}
            className="text-sm font-medium uppercase tracking-wider text-[#D7E2EA] transition-opacity duration-200 hover:opacity-70 md:text-lg lg:text-[1.4rem]">
            {label}
          </a>
        ))}
      </FadeIn>
    </section>
  );
}
