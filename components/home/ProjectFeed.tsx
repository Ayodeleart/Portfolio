'use client';

import { useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { Project, projectScreenshots, projectVideo } from '@/lib/types';
import FadeIn from './FadeIn';
import { Blast, type Open } from './Blast';

/* A plain vertical feed. Native page scrolling only: no gesture handlers, no drag, no WebGL, no iframes.
   Each card plays a short recording of the real site (muted, looping). The recording is only attached
   while the card is near the screen, plays only while it is visible, and is released when far away.
   Tapping a card opens the actual deployed site, interactive, in the full-screen liquid-glass view. */

type Item = { id: string; title: string; url: string; category: string; video: string | null; poster: string | null };

const toItems = (projects: Project[]): Item[] =>
  projects
    .filter((p) => /^https?:\/\//i.test(p.live_url || ''))
    .map((p) => ({
      id: p.id,
      title: p.title,
      url: p.live_url,
      category: (p.tech || []).filter((t) => t !== 'showcase').join(' · ') || 'Website',
      video: projectVideo(p),
      poster: projectScreenshots(p)[0] || null,
    }));

function FeedCard({ item, reduced, paused, onOpen }: { item: Item; reduced: boolean; paused: boolean; onOpen: (el: HTMLElement, item: Item) => void }) {
  const cardRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);     // within half a screen: the file may be attached
  const [visible, setVisible] = useState(false); // on screen: play
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const nearIo = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: '50% 0px' });
    const visIo = new IntersectionObserver(([e]) => setVisible(e.isIntersecting && e.intersectionRatio >= 0.4), { threshold: [0, 0.4, 0.7] });
    nearIo.observe(el); visIo.observe(el);
    return () => { nearIo.disconnect(); visIo.disconnect(); };
  }, []);

  // pause everything while the tab is in the background
  const [tabOn, setTabOn] = useState(true);
  useEffect(() => {
    const f = () => setTabOn(!document.hidden);
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);

  const wantPlay = !!item.video && near && visible && tabOn && !reduced && !failed && !paused;

  // attach / detach the file
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !item.video) return;
    if (near && !failed) {
      if (!v.getAttribute('src')) v.src = item.video;
    } else if (v.getAttribute('src')) {
      v.pause(); v.removeAttribute('src'); v.load(); // free the decoder and buffered data
      setPlaying(false);
    }
  }, [near, failed, item.video]);

  // play only while visible, pause the moment it leaves
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (wantPlay) { v.play().catch(() => {}); } else { v.pause(); }
  }, [wantPlay]);

  useEffect(() => () => { const v = videoRef.current; if (v) { v.pause(); v.removeAttribute('src'); v.load(); } }, []);

  return (
    <FadeIn y={30}>
      <article>
        <div
          ref={cardRef}
          style={{ contain: 'layout paint' }}
          className="relative aspect-[4/3] w-full overflow-hidden rounded-[28px] bg-[#111] shadow-[0_18px_36px_-22px_rgba(0,0,0,.9),0_0_0_1px_rgba(255,255,255,.08)] sm:aspect-[16/10] sm:rounded-[36px]"
        >
          {item.poster && near && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.poster} alt="" decoding="async" className="absolute inset-0 h-full w-full object-cover object-top" />
          )}
          {!item.poster && !item.video && (
            <div className="absolute inset-0 flex items-center justify-center text-[11px] uppercase tracking-[0.25em] text-[#D7E2EA]/35">
              Preview coming soon
            </div>
          )}
          {item.video && !failed && (
            <video
              ref={videoRef}
              muted
              loop
              playsInline
              preload="none"
              disablePictureInPicture
              aria-hidden="true"
              tabIndex={-1}
              onPlaying={() => setPlaying(true)}
              onError={() => { if (videoRef.current?.getAttribute('src')) setFailed(true); }}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-top transition-opacity duration-500"
              style={{ opacity: playing ? 1 : 0 }}
            />
          )}
          {/* a plain button over the card: taps open the project, touch scrolling stays with the page */}
          <button
            type="button"
            aria-label={`Open ${item.title}`}
            onClick={(e) => onOpen(e.currentTarget.parentElement as HTMLElement, item)}
            className="absolute inset-0 z-10 cursor-pointer"
          />
        </div>
        <div className="mt-5 flex items-baseline justify-between gap-4 px-2">
          <h3 className="min-w-0 truncate font-medium uppercase leading-tight text-[#D7E2EA]" style={{ fontSize: 'clamp(1.1rem, 2.2vw, 1.75rem)' }}>
            {item.title}
          </h3>
          <p className="shrink-0 text-[11px] font-light uppercase tracking-[0.2em] text-[#D7E2EA]/60">{item.category}</p>
        </div>
      </article>
    </FadeIn>
  );
}

export default function ProjectFeed({ projects }: { projects: Project[] }) {
  const reduced = !!useReducedMotion();
  const items = toItems(projects);
  const [open, setOpen] = useState<Open | null>(null);

  const openAt = (el: HTMLElement, item: Item) => {
    if (open) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const maxR = Math.hypot(Math.max(cx, window.innerWidth - cx), Math.max(cy, window.innerHeight - cy));
    setOpen({ panel: { title: item.title, url: item.url }, cx, cy, maxR });
  };

  return (
    <section id="projects" className="relative z-10 -mt-10 rounded-t-[40px] bg-[#0C0C0C] py-20 sm:-mt-12 sm:rounded-t-[50px] sm:py-24 md:-mt-14 md:rounded-t-[60px] md:py-32">
      <FadeIn y={40}>
        <h2 className="hero-heading mb-10 text-center font-black uppercase leading-none tracking-tight sm:mb-14 md:mb-16"
          style={{ fontSize: 'clamp(3rem, 12vw, 160px)' }}>
          Project
        </h2>
      </FadeIn>

      {items.length === 0 ? (
        <p className="text-center font-light text-[#D7E2EA]/60">No projects published yet.</p>
      ) : (
        <div className="mx-auto flex max-w-5xl flex-col gap-14 px-5 sm:gap-20 sm:px-8 md:px-10">
          {items.map((item) => (
            <FeedCard key={item.id} item={item} reduced={reduced} paused={!!open} onOpen={openAt} />
          ))}
        </div>
      )}

      {open && <Blast open={open} reduced={reduced} onDone={() => setOpen(null)} />}
    </section>
  );
}
