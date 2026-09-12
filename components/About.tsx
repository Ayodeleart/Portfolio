'use client';

import { useEffect, useRef } from 'react';
import { gsap, ScrollTrigger } from '@/lib/gsap';

export default function About() {
  const sectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { opacity: 0, y: 60 },
        {
          opacity: 1,
          y: 0,
          duration: 0.8,
          ease: 'power3.out',
          scrollTrigger: { trigger: el, start: 'top 70%' },
        }
      );
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <section className="relative min-h-screen w-full bg-black text-white flex items-center px-6 md:px-16 py-24">
      <div ref={sectionRef} className="max-w-3xl">
        <span className="text-xs tracking-[0.3em] text-white/50 uppercase">About</span>
        <h2 className="mt-6 text-4xl md:text-6xl font-display leading-tight">
          Artist first. Developer by extension.
        </h2>
        <p className="mt-8 text-white/70 text-lg leading-relaxed">
          I'm a professional artist — art meets development. When I see a
          design, I don't see one use case, I see ten. That's the edge:
          creativity that turns ordinary work into something nobody else is
          building. I lean on AI to move faster, the same way it's made
          everything else in my life easier.
        </p>
      </div>
    </section>
  );
}
