'use client';

import { motion, useScroll, useTransform, type MotionValue } from 'framer-motion';
import { useRef } from 'react';
import { Project, projectScreenshots } from '@/lib/types';
import FadeIn from './FadeIn';
import { LiveProjectButton } from './Buttons';

const RADIUS = 'rounded-[40px] sm:rounded-[50px] md:rounded-[60px]';

function Shot({ url, alt, className = '', height }: { url: string; alt: string; className?: string; height?: string }) {
  // Tapping a screenshot opens it full size.
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={`block overflow-hidden ${RADIUS} ${className}`} style={{ height }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={alt} loading="lazy" className="h-full w-full object-cover object-top" />
    </a>
  );
}

function Gallery({ shots, title }: { shots: string[]; title: string }) {
  const alt = (i: number) => `${title} screenshot ${i + 1}`;
  const tall = 'clamp(302px, 38vw, 586px)';

  if (shots.length === 0) return null;
  if (shots.length < 3) {
    return (
      <div className={`grid gap-3 md:gap-4 ${shots.length === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {shots.map((url, i) => <Shot key={url} url={url} alt={alt(i)} height={tall} />)}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-[2fr_3fr] gap-3 md:gap-4">
      <div className="flex flex-col gap-3 md:gap-4">
        <Shot url={shots[0]} alt={alt(0)} height="clamp(130px, 16vw, 230px)" />
        <Shot url={shots[1]} alt={alt(1)} height="clamp(160px, 22vw, 340px)" />
      </div>
      <div className="relative">
        <Shot url={shots[2]} alt={alt(2)} className="absolute inset-0 h-full w-full" />
      </div>
    </div>
  );
}

function Card({ project, index, total, progress }: {
  project: Project; index: number; total: number; progress: MotionValue<number>;
}) {
  const targetScale = 1 - (total - 1 - index) * 0.03;
  const scale = useTransform(progress, [index / total, 1], [1, targetScale]);
  // Capped so a long project list doesn't push later cards off screen.
  const offset = Math.min(index, 4) * 28;

  return (
    <div className="sticky top-24 md:top-32 h-[85vh]">
      <motion.article
        className={`relative origin-top border-2 border-[#D7E2EA] bg-[#0C0C0C] p-4 sm:p-6 md:p-8 ${RADIUS}`}
        style={{ scale, top: `${offset}px` }}
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4 md:mb-6">
          <div className="flex min-w-0 items-center gap-4 text-[#D7E2EA] md:gap-8">
            <span className="font-black leading-none" style={{ fontSize: 'clamp(3rem, 10vw, 140px)' }}>
              {String(index + 1).padStart(2, '0')}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-light uppercase tracking-widest opacity-60 sm:text-sm">{(project.tech || []).join(' · ')}</p>
              <h3 className="break-words font-medium uppercase" style={{ fontSize: 'clamp(1rem, 2.2vw, 2.1rem)' }}>{project.title}</h3>
              {project.description && (
                <p className="mt-1 line-clamp-2 max-w-xl text-sm font-light opacity-60">{project.description}</p>
              )}
            </div>
          </div>
          {project.live_url && <LiveProjectButton href={project.live_url} />}
        </div>
        <Gallery shots={projectScreenshots(project)} title={project.title} />
      </motion.article>
    </div>
  );
}

export default function ProjectsSection({ projects }: { projects: Project[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });

  return (
    <section id="projects" className="relative z-10 -mt-10 rounded-t-[40px] bg-[#0C0C0C] px-5 py-20 sm:-mt-12 sm:rounded-t-[50px] sm:px-8 sm:py-24 md:-mt-14 md:rounded-t-[60px] md:px-10 md:py-32">
      <FadeIn y={40}>
        <h2 className="hero-heading mb-16 text-center font-black uppercase leading-none tracking-tight sm:mb-20 md:mb-28"
          style={{ fontSize: 'clamp(3rem, 12vw, 160px)' }}>
          Project
        </h2>
      </FadeIn>
      <div ref={ref} className="mx-auto max-w-7xl">
        {projects.length === 0 ? (
          <p className="text-center font-light text-[#D7E2EA]/60">No projects published yet.</p>
        ) : (
          projects.map((p, i) => <Card key={p.id} project={p} index={i} total={projects.length} progress={scrollYProgress} />)
        )}
      </div>
    </section>
  );
}
