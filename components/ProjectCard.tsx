'use client';

import { useEffect, useRef } from 'react';
import { gsap, ScrollTrigger } from '@/lib/gsap';
import { Project, projectScreenshots } from '@/lib/types';

export type { Project };

export default function ProjectCard({ project, index }: { project: Project; index: number }) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);

  const shots = projectScreenshots(project);

  useEffect(() => {
    const section = sectionRef.current;
    const track = trackRef.current;
    if (!section || !track || shots.length === 0) return;

    const ctx = gsap.context(() => {
      // The filmstrip is `shots.length` viewport-widths wide; scrubbing it
      // across the pinned section is what turns vertical scroll into the
      // "examining each screenshot" motion the spec asks for, without ever
      // touching layout-triggering properties (translateX only).
      const totalShift = (shots.length - 1) * 100;

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: () => `+=${Math.max(shots.length, 1) * 90}%`,
          pin: true,
          scrub: 0.6,
          anticipatePin: 1,
        },
      });

      if (shots.length > 1) {
        tl.to(track, { xPercent: -totalShift, ease: 'none' });
      }

      // Advance the "01 / 03" style label in lockstep with the filmstrip.
      if (labelRef.current) {
        const label = labelRef.current;
        tl.eventCallback('onUpdate', () => {
          const shot = Math.min(shots.length - 1, Math.round(tl.progress() * (shots.length - 1)));
          label.textContent = `${String(shot + 1).padStart(2, '0')} / ${String(shots.length).padStart(2, '0')}`;
        });
      }
    }, section);

    return () => ctx.revert();
  }, [shots.length]);

  return (
    <section
      ref={sectionRef}
      className="relative h-screen w-full overflow-hidden bg-black text-white flex flex-col justify-center"
    >
      <div className="px-6 md:px-16 mb-8 md:mb-12 flex items-end justify-between gap-6">
        <div className="max-w-xl">
          <span className="text-white/40 text-sm tabular-nums">
            Project {String(index + 1).padStart(2, '0')}
          </span>
          <h3 className="mt-2 text-3xl md:text-5xl font-display leading-tight">{project.title}</h3>
          <p className="mt-4 text-white/70 leading-relaxed">{project.description}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            {project.tech.map((t) => (
              <span
                key={t}
                className="text-[11px] tracking-wide text-white/50 border border-white/20 rounded-full px-3 py-1"
              >
                {t}
              </span>
            ))}
          </div>
          <a
            href={project.live_url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-block text-sm text-white border-b border-white/40 hover:border-white transition-colors"
          >
            View live
          </a>
        </div>
        {shots.length > 1 && (
          <span ref={labelRef} className="hidden md:block text-white/40 text-sm tabular-nums shrink-0">
            01 / {String(shots.length).padStart(2, '0')}
          </span>
        )}
      </div>

      <div className="relative w-full h-[52vh] md:h-[62vh] overflow-hidden">
        <div ref={trackRef} className="flex h-full" style={{ width: `${Math.max(shots.length, 1) * 100}%` }}>
          {shots.length === 0 ? (
            <div className="w-full h-full flex items-center justify-center bg-white/5 text-white/30 text-sm">
              No screenshots yet
            </div>
          ) : (
            shots.map((url, i) => (
              <div key={url + i} className="relative h-full shrink-0 px-6 md:px-16" style={{ width: `${100 / shots.length}%` }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt={`${project.title} screenshot ${i + 1}`}
                  className="w-full h-full object-cover object-top rounded-md border border-white/10"
                  loading={i === 0 ? 'eager' : 'lazy'}
                />
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
