'use client';

import { useEffect, useRef } from 'react';
import { gsap, ScrollTrigger } from '@/lib/gsap';
import ProjectCard, { Project } from './ProjectCard';

export default function ProjectsGrid({ projects }: { projects: Project[] }) {
  const introRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = introRef.current;
    if (!el) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el.querySelectorAll('[data-reveal]'),
        { opacity: 0, y: 40 },
        {
          opacity: 1,
          y: 0,
          duration: 0.9,
          stagger: 0.1,
          ease: 'power3.out',
          scrollTrigger: { trigger: el, start: 'top 75%' },
        }
      );
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <>
      <div ref={introRef} className="min-h-[70vh] flex flex-col justify-center px-6 md:px-16 py-24">
        <span data-reveal className="text-white/40 text-sm">
          From branching lines to shipped work
        </span>
        <h2 data-reveal className="mt-4 text-5xl md:text-8xl font-display leading-none">
          Selected Work
        </h2>
      </div>

      {projects.length === 0 ? (
        <p className="text-white/40 px-6 md:px-16 pb-24">No projects published yet.</p>
      ) : (
        projects.map((p, i) => <ProjectCard key={p.id} project={p} index={i} />)
      )}
    </>
  );
}
