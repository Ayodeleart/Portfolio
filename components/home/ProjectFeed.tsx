'use client';

import { useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { Project } from '@/lib/types';
import FadeIn from './FadeIn';
import { Blast, type Open } from './Blast';

/* A plain vertical feed. Native page scrolling only: no gesture handlers, no drag, no WebGL.
   Each card embeds the real deployed site. The frame is mounted only while the card is near the
   viewport and the site scrolls itself (showcase mode) only while the card is actually visible. */

type Item = { id: string; title: string; url: string; category: string };

const toItems = (projects: Project[]): Item[] =>
  projects
    .filter((p) => /^https?:\/\//i.test(p.live_url || ''))
    .map((p) => ({
      id: p.id,
      title: p.title,
      url: p.live_url,
      category: (p.tech || []).filter((t) => t !== 'showcase').join(' · ') || 'Website',
    }));

function FeedCard({ item, index, reduced, onOpen }: { item: Item; index: number; reduced: boolean; onOpen: (el: HTMLElement, item: Item) => void }) {
  const cardRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [mounted, setMounted] = useState(false); // near the viewport: load the site
  const [visible, setVisible] = useState(false); // actually on screen: let it scroll
  const [loaded, setLoaded] = useState(false);
  const [ready, setReady] = useState(0);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const origin = (() => { try { return new URL(item.url).origin; } catch { return ''; } })();

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const near = new IntersectionObserver(([e]) => setMounted(e.isIntersecting), { rootMargin: '250% 0px' });
    const vis = new IntersectionObserver(([e]) => setVisible(e.isIntersecting && e.intersectionRatio >= 0.35), { threshold: [0, 0.35, 0.6] });
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    near.observe(el); vis.observe(el); ro.observe(el);
    setBox({ w: el.clientWidth, h: el.clientHeight });
    return () => { near.disconnect(); vis.disconnect(); ro.disconnect(); };
  }, []);

  useEffect(() => { if (!mounted) { setLoaded(false); setReady(0); } }, [mounted]);

  // the first cards start loading as soon as the page is idle, so they are already live when scrolled to
  useEffect(() => {
    if (index > 1) return;
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (n: number) => void };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(() => setMounted(true), { timeout: 1500 });
      return () => w.cancelIdleCallback?.(id);
    }
    const id = window.setTimeout(() => setMounted(true), 800);
    return () => window.clearTimeout(id);
  }, [index]);

  // the site announces itself; the portfolio only asks it to start or stop (postMessage, no cross-origin access)
  useEffect(() => {
    if (!mounted || !origin) return;
    const on = (e: MessageEvent) => {
      if (e.origin !== origin || e.source !== frameRef.current?.contentWindow) return;
      const d = e.data;
      if (d && d.ns === 'raven-showcase' && d.type === 'ready') setReady((t) => t + 1);
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, [mounted, origin]);

  const go = ready > 0 && visible && !reduced && mounted;
  useEffect(() => {
    if (!ready || !origin) return;
    frameRef.current?.contentWindow?.postMessage({ ns: 'raven-showcase', type: go ? 'start' : 'stop' }, origin);
  }, [go, ready, origin]);

  // always the desktop layout: the site is rendered 1280px wide and scaled down to fit the card
  const vw = 1280;
  const scale = box.w ? box.w / vw : 1;

  return (
    <FadeIn y={30}>
      <article>
        <div
          ref={cardRef}
          className="relative aspect-[4/3] w-full overflow-hidden rounded-[28px] bg-[#111] shadow-[0_30px_80px_-30px_rgba(0,0,0,.9),0_0_0_1px_rgba(255,255,255,.08)] sm:aspect-[16/10] sm:rounded-[36px]"
        >
          <div className="absolute inset-0 flex items-center justify-center text-[11px] uppercase tracking-[0.25em] text-[#D7E2EA]/35">
            Loading live site
          </div>
          {mounted && box.w > 0 && (
            <iframe
              ref={frameRef}
              src={item.url}
              title={`${item.title} live preview`}
              tabIndex={-1}
              aria-hidden="true"
              sandbox="allow-scripts allow-same-origin allow-forms"
              onLoad={() => {
                setLoaded(true);
                if (origin) frameRef.current?.contentWindow?.postMessage({ ns: 'raven-showcase', type: 'ping' }, origin);
              }}
              className="pointer-events-none absolute left-0 top-0 border-0 bg-white transition-opacity duration-500"
              style={{ width: vw, height: box.h / scale, transform: `scale(${scale})`, transformOrigin: '0 0', opacity: loaded ? 1 : 0 }}
            />
          )}
          {/* a plain button over the frame: taps open the project, touch scrolling stays with the page */}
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
          {items.map((item, i) => (
            <FeedCard key={item.id} item={item} index={i} reduced={reduced} onOpen={openAt} />
          ))}
        </div>
      )}

      {open && <Blast open={open} reduced={reduced} onDone={() => setOpen(null)} />}
    </section>
  );
}
