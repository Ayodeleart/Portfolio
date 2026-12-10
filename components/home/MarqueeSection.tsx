'use client';

import { useEffect, useRef, useState } from 'react';
import { Project, projectScreenshots } from '@/lib/types';

/** Repeat a list until it is long enough to fill a row, then triple it for the seamless loop. */
const fill = (a: string[], min: number) => {
  const out: string[] = [];
  while (out.length < min) out.push(...a);
  return [...out, ...out, ...out];
};

function Row({ images, x }: { images: string[]; x: number }) {
  // Centred so the tripled strip covers both edges in either direction.
  return (
    <div className="flex justify-center">
      <div className="flex shrink-0 gap-3" style={{ transform: `translateX(${x}px)`, willChange: 'transform' }}>
        {images.map((src, i) => (
          <img key={i} src={src} alt="" loading="lazy" width={420} height={270}
            className="h-[270px] w-[420px] shrink-0 rounded-2xl object-cover" />
        ))}
      </div>
    </div>
  );
}

export default function MarqueeSection({ projects }: { projects: Project[] }) {
  // the visitor's own work: every cover and gallery screenshot, alternating between the two rows
  const shots = Array.from(new Set(projects.flatMap(projectScreenshots)));
  const row1 = fill(shots.filter((_, i) => i % 2 === 0), 6);
  const row2 = fill(shots.filter((_, i) => i % 2 === 1).concat(shots.length < 2 ? shots : []), 6);
  const ref = useRef<HTMLElement>(null);
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      if (!ref.current) return;
      const top = ref.current.getBoundingClientRect().top + window.scrollY;
      setOffset((window.scrollY - top + window.innerHeight) * 0.3);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  if (shots.length === 0) return null;

  return (
    <section ref={ref} className="flex flex-col gap-3 overflow-hidden bg-[#0C0C0C] pb-10 pt-24 sm:pt-32 md:pt-40">
      <Row images={row1} x={offset - 200} />
      <Row images={row2} x={-(offset - 200)} />
    </section>
  );
}
