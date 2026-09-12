'use client';

import { useEffect, useRef } from 'react';
import { gsap, ScrollTrigger } from '@/lib/gsap';
import { useColor } from '@/lib/ColorContext';

// Real stack labels pulled from this project, per the brief's instruction to
// use meaningful content rather than filler "fake code" during the
// transformation - these are what this site is actually built with.
const STACK_LABELS = ['Next.js', 'React', 'Supabase', 'Tailwind', 'GSAP', 'ScrollTrigger'];

// NOTE ON THE "CLAUDE / ANTHROPIC SYMBOL": this renders as an original,
// abstract six-point spark rather than Anthropic's trademarked mark.
// Reproducing branded/trademarked logos isn't something I can do, so this is
// the closest honest equivalent - a discovered, non-website-button object
// the artist notices, per the brief's own description of it.
function SparkSymbol({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} fill="none">
      <path
        d="M50 4 L58 42 L96 50 L58 58 L50 96 L42 58 L4 50 L42 42 Z"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
        fill="currentColor"
        fillOpacity="0.08"
      />
    </svg>
  );
}

export default function HeroSequence({ heroImageUrl }: { heroImageUrl?: string | null }) {
  const { color } = useColor();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);

  const canvasRef = useRef<HTMLDivElement>(null);
  const artistRef = useRef<SVGSVGElement>(null);
  const brushArmRef = useRef<SVGGElement>(null);
  const sparkRef = useRef<HTMLDivElement>(null);
  const gazeLineRef = useRef<SVGLineElement>(null);
  const burstRef = useRef<HTMLDivElement>(null);
  const branchSvgRef = useRef<SVGSVGElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const wordmarkRef = useRef<HTMLDivElement>(null);
  const selectedWorkCueRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const pin = pinRef.current;
    if (!wrapper || !pin) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const ctx = gsap.context(() => {
      if (reduceMotion) {
        // Respect the OS preference: show the end-state composition
        // (spark discovered, brand formed) without scroll-jacking anything.
        gsap.set([sparkRef.current, wordmarkRef.current], { opacity: 1 });
        gsap.set(branchSvgRef.current, { opacity: 0 });
        gsap.set(canvasRef.current, { opacity: 0.4 });
        return;
      }

      const branchPaths = branchSvgRef.current?.querySelectorAll<SVGPathElement>('path') ?? [];
      branchPaths.forEach((p) => {
        const len = p.getTotalLength();
        p.style.strokeDasharray = `${len}`;
        p.style.strokeDashoffset = `${len}`;
      });

      const mm = gsap.matchMedia();

      mm.add(
        {
          isMobile: '(max-width: 767px)',
          isDesktop: '(min-width: 768px)',
        },
        (context) => {
          const { isMobile } = context.conditions as { isMobile: boolean };
          const scrollLength = isMobile ? '+=450%' : '+=650%';

          const tl = gsap.timeline({
            defaults: { ease: 'none' },
            scrollTrigger: {
              trigger: wrapper,
              start: 'top top',
              end: scrollLength,
              scrub: 0.7,
              pin,
              anticipatePin: 1,
            },
          });

          // PHASE 1-2: artist idle at the easel, painting.
          tl.to(brushArmRef.current, { rotate: -6, transformOrigin: '50% 90%', duration: 1, repeat: 3, yoyo: true }, 0);

          // PHASE 3: the spark is discovered.
          tl.fromTo(sparkRef.current, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 1 }, 1);
          tl.to(sparkRef.current, { y: -14, duration: 1.4, repeat: 2, yoyo: true, ease: 'sine.inOut' }, 1);

          // PHASE 4: curiosity - the artist's gaze line draws toward the spark.
          tl.fromTo(
            gazeLineRef.current,
            { strokeDashoffset: 240 },
            { strokeDashoffset: 0, duration: 1 },
            2.2
          );
          tl.to(artistRef.current, { rotate: isMobile ? 4 : 6, transformOrigin: '50% 100%', duration: 1 }, 2.2);

          // PHASE 5: the touch - contact, and the burst that starts everything.
          tl.to(burstRef.current, { scale: 1, opacity: 1, duration: 0.6 }, 3.4);
          tl.to(canvasRef.current, { opacity: 0, filter: 'blur(12px)', duration: 1.2 }, 3.4);
          tl.to([artistRef.current, sparkRef.current], { opacity: 0, duration: 1 }, 3.6);

          // PHASE 6-7: branching code system grows from the contact point.
          tl.to(branchSvgRef.current, { opacity: 1, duration: 0.4 }, 3.6);
          branchPaths.forEach((p, i) => {
            tl.to(p, { strokeDashoffset: 0, duration: 1.6 }, 3.8 + i * 0.12);
          });

          // PHASE 8: real stack labels surface along the branches.
          const labelEls = labelsRef.current?.querySelectorAll('[data-stack-label]') ?? [];
          labelEls.forEach((el, i) => {
            tl.fromTo(el, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.5 }, 5.2 + i * 0.15);
          });

          // PHASE 9: branches organize and converge into the OCTOPUSFUR reveal.
          tl.to(branchPaths, { opacity: 0.15, duration: 0.8 }, 6.6);
          tl.fromTo(
            wordmarkRef.current,
            { opacity: 0, scale: 0.85, clipPath: 'inset(0 45% 0 45%)' },
            { opacity: 1, scale: 1, clipPath: 'inset(0 0% 0 0%)', duration: 1.3 },
            6.8
          );
          labelEls.forEach((el, i) => {
            tl.to(el, { opacity: 0, duration: 0.4 }, 6.8 + i * 0.05);
          });

          // Hand off to "Selected Work" below - branch/wordmark recede as the
          // cue to keep scrolling appears, so the pin releases cleanly.
          tl.to([branchSvgRef.current, wordmarkRef.current], { opacity: 0, duration: 0.8 }, 8.6);
          tl.fromTo(selectedWorkCueRef.current, { opacity: 0 }, { opacity: 1, duration: 0.6 }, 8.7);
        }
      );
    }, wrapper);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={wrapperRef} className="relative w-full bg-black">
      <div ref={pinRef} className="relative h-screen w-full overflow-hidden">
        {/* PHASE 1: easel + canvas, holding the real hero composite as "the painting" */}
        <div ref={canvasRef} className="absolute inset-0 flex items-center justify-center">
          <div className="relative w-[62%] md:w-[34%] max-w-md aspect-[3/4] border border-white/20">
            {heroImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={heroImageUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-white/5" />
            )}
          </div>

          {/* minimal line-art artist figure at the easel */}
          <svg ref={artistRef} viewBox="0 0 120 160" className="absolute left-[16%] md:left-[30%] bottom-[10%] w-24 md:w-32 text-white/70">
            <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="60" cy="24" r="12" />
              <path d="M60 36 L60 100" />
              <path d="M60 60 L30 130" />
              <path d="M60 60 L88 130" />
              <g ref={brushArmRef}>
                <path d="M60 70 L96 84" />
              </g>
            </g>
          </svg>

          <svg className="absolute inset-0 w-full h-full pointer-events-none">
            <line ref={gazeLineRef} x1="30%" y1="40%" x2="58%" y2="30%" stroke={color} strokeWidth="1.5" strokeDasharray="4 4" opacity={0.6} />
          </svg>
        </div>

        {/* PHASE 3-5: the spark, and the contact burst */}
        <div
          ref={sparkRef}
          className="absolute top-[30%] right-[24%] md:right-[32%] w-14 md:w-16 opacity-0"
          style={{ color }}
        >
          <SparkSymbol className="w-full h-full drop-shadow-[0_0_18px_currentColor]" />
        </div>
        <div
          ref={burstRef}
          className="absolute top-[30%] right-[24%] md:right-[32%] w-14 md:w-16 rounded-full opacity-0 scale-0 pointer-events-none"
          style={{ backgroundColor: color, filter: 'blur(30px)' }}
        />

        {/* PHASE 6-7: branching code system, colored by the site's own accent */}
        <svg
          ref={branchSvgRef}
          viewBox="0 0 400 400"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full opacity-0"
          style={{ color }}
        >
          <g fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity={0.8}>
            <path d="M280 130 L120 40" />
            <path d="M280 130 L360 60" />
            <path d="M280 130 L340 200" />
            <path d="M280 130 L360 300" />
            <path d="M280 130 L220 320" />
            <path d="M280 130 L120 260" />
            <path d="M280 130 L40 180" />
            <path d="M280 130 L40 90" />
            <path d="M120 40 L60 10" />
            <path d="M340 200 L390 230" />
            <path d="M220 320 L200 380" />
            <path d="M120 260 L60 300" />
          </g>
        </svg>

        {/* PHASE 8: real stack labels riding the branches */}
        <div ref={labelsRef} className="absolute inset-0 pointer-events-none">
          {STACK_LABELS.map((label, i) => {
            const positions = [
              'top-[8%] left-[26%]',
              'top-[12%] right-[6%]',
              'top-[48%] right-[2%]',
              'bottom-[16%] right-[14%]',
              'bottom-[4%] left-[42%]',
              'top-[42%] left-[4%]',
            ];
            return (
              <span
                key={label}
                data-stack-label
                className={`absolute ${positions[i % positions.length]} opacity-0 text-[11px] md:text-xs tracking-[0.2em] uppercase text-white/70 font-mono`}
              >
                {label}
              </span>
            );
          })}
        </div>

        {/* PHASE 9: OCTOPUSFUR formed from the code system */}
        <div ref={wordmarkRef} className="absolute inset-0 flex items-center justify-center opacity-0 pointer-events-none">
          <h1 className="font-display text-white leading-none select-none whitespace-nowrap">
            <span className="md:hidden text-[15vw]">OCTOPUS</span>
            <span className="hidden md:inline text-[7rem] lg:text-[9rem]">OCTOPUSFUR</span>
          </h1>
        </div>

        {/* Hand-off cue into Selected Work */}
        <div ref={selectedWorkCueRef} className="absolute inset-x-0 bottom-16 flex justify-center opacity-0">
          <span className="text-white/50 text-xs tracking-[0.3em] uppercase">Scroll for selected work</span>
        </div>
      </div>
    </div>
  );
}
