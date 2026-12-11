'use client';

import { motion, stagger, useAnimate, useReducedMotion, type AnimationSequence } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import FadeIn from './FadeIn';
import { ContactButton } from './Buttons';
import { parseFrames } from '@/lib/frames';

/* Rollout intro, rebuilt from the reference video:
   1. a thin band with curved ends appears at the centre,
   2. a row of narrow image tiles grows out of it to both edges of the screen, short in the middle and
      taller toward the edges, each tile turned slightly like the panels of an open scroll,
   3. the headline fades up line by line above the row, then the text and button below it.
   Only transform and opacity animate, once, then everything is still. */

const LINKS = [
  ['About', '#about'], ['Price', '#services'], ['Projects', '#projects'], ['Contact', '#contact'],
];
const EASE = [0.7, 0, 0.2, 1] as const;
const SOFT = [0.25, 0.1, 0.25, 1] as const;

export default function HeroSection({ portraitUrl, shots = [] }: { portraitUrl?: string | null; shots?: string[] }) {
  const reduced = !!useReducedMotion();
  const [scope, animate] = useAnimate();
  const [n, setN] = useState(13); // tiles across: fewer on a phone, more on wide screens

  useEffect(() => { setN(window.innerWidth >= 768 ? 21 : 13); }, []);

  // app screenshots first; fall back to the old hero pictures, then the app icon
  const pool = useMemo(() => {
    if (shots.length) return shots;
    const f = parseFrames(portraitUrl);
    return f.length ? f : ['/raven-512.png'];
  }, [shots, portraitUrl]);

  const tiles = useMemo(() => {
    const mid = (n - 1) / 2;
    return Array.from({ length: n }, (_, i) => {
      const u = (i - mid) / mid; // -1 (left edge) .. 1 (right edge)
      const a = Math.abs(u);
      return {
        i, u,
        src: pool[i % pool.length],
        h: 4.5 + 34 * Math.pow(a, 1.7), // height in vh: thin in the middle, tall at the edges
        rot: u * 15,                    // degrees of turn, mirrored left and right
        d: Math.abs(i - mid),           // distance from the centre, drives the stagger
      };
    });
  }, [n, pool]);

  useEffect(() => {
    const W = window.innerWidth;
    const tw = W / n;
    const mid = (n - 1) / 2;
    if (reduced) {
      animate('[data-band]', { opacity: 0 }, { duration: 0 });
      animate('[data-tile]', { opacity: 1, x: 0, scaleY: 1 }, { duration: 0.5 });
      animate('[data-line], [data-body]', { opacity: 1, y: 0, filter: 'blur(0px)' }, { duration: 0.5 });
      return;
    }
    const seq: unknown[] = [
      // 1. the thin band appears at the centre
      ['[data-band]', { opacity: [0, 1], scaleX: [0.5, 1] }, { duration: 0.35, ease: 'easeOut', at: 0 }],
      ['[data-band]', { opacity: 0 }, { duration: 0.7, ease: EASE, at: 0.65 }],
    ];
    // 2. tiles unroll from the middle outward (each starts piled near the centre and slides to its place)
    tiles.forEach((t) => {
      const fromX = -(t.i - mid) * tw * 0.9;
      seq.push([
        `[data-tile="${t.i}"]`,
        { opacity: [0, 1], x: [fromX, 0], scaleY: [0.12, 1] },
        { duration: 0.95, ease: EASE, at: 0.3 + t.d * 0.035 },
      ]);
    });
    // 3. headline line by line, then body text and button
    seq.push(['[data-line]', { opacity: 1, y: 0, filter: 'blur(0px)' }, { duration: 0.7, ease: SOFT, delay: stagger(0.06), at: 1.15 }]);
    seq.push(['[data-body]', { opacity: 1, y: 0, filter: 'blur(0px)' }, { duration: 0.6, ease: SOFT, delay: stagger(0.1), at: 1.5 }]);
    const controls = animate(seq as unknown as AnimationSequence);
    return () => controls.stop(); // leaving mid-intro cancels it cleanly
  }, [animate, reduced, tiles, n]);

  const hidden = { opacity: 0, y: 24, filter: 'blur(6px)' } as const;

  return (
    <section className="relative h-screen supports-[height:100svh]:h-[100svh] overflow-hidden" style={{ overflowX: 'clip' }}>
      <div ref={scope} className="absolute inset-0">
        {/* the row of tiles */}
        <div className="absolute inset-x-0 top-1/2 flex -translate-y-1/2 items-center [perspective:900px]">
          {tiles.map((t) => (
            <div
              key={t.i}
              data-tile={t.i}
              className="relative shrink-0 overflow-hidden bg-[#16181d]"
              style={{ width: `${100 / n}%`, height: `${t.h}vh`, opacity: 0, transform: `rotateY(${-t.rot}deg)`, borderRadius: 3 }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={t.src} alt="" decoding="async" loading="eager" draggable={false}
                className="absolute inset-0 h-full w-full object-cover object-top" />
            </div>
          ))}
        </div>

        {/* the opening band (curved ends) */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div data-band className="h-[5vh] w-[34vw] bg-[#D7E2EA] md:w-[22vw]"
            style={{ opacity: 0, clipPath: 'polygon(0 0, 100% 0, 96% 50%, 100% 100%, 0 100%, 4% 50%)' }} />
        </div>

        {/* headline above the row */}
        <div className="absolute inset-x-0 top-[15vh] z-10 flex justify-center px-6 text-center">
          <h1 className="leading-[0.95] text-[16vw] md:text-[min(9vw,9rem)]">
            <motion.span data-line className="raven-word hero-heading block" style={hidden}>Hi, I&apos;m</motion.span>
            <motion.span data-line className="raven-word hero-heading block" style={hidden}>Raven</motion.span>
          </h1>
        </div>

        {/* text and button below the row */}
        <div className="absolute inset-x-0 top-[70vh] z-10 flex flex-col items-center px-8 text-center">
          <motion.p data-body style={hidden}
            className="max-w-[300px] font-light uppercase leading-snug tracking-wide text-[#D7E2EA] [font-size:clamp(0.7rem,1.4vw,1.1rem)] md:max-w-[420px]">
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
