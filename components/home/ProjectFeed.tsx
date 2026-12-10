'use client';

import { useReducedMotion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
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

function FeedCard({ item, mounted, reduced, onOpen, register }: { item: Item; mounted: boolean; reduced: boolean; onOpen: (el: HTMLElement, item: Item) => void; register: (id: string, el: HTMLElement | null) => void }) {
  const cardRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [alive, setAlive] = useState(false); // the frame exists in the page
  const [visible, setVisible] = useState(false); // actually on screen: let it scroll
  const [loaded, setLoaded] = useState(false);
  const [ready, setReady] = useState(0);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const origin = (() => { try { return new URL(item.url).origin; } catch { return ''; } })();

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const vis = new IntersectionObserver(([e]) => setVisible(e.isIntersecting && e.intersectionRatio >= 0.35), { threshold: [0, 0.35, 0.6] });
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    vis.observe(el); ro.observe(el); register(item.id, el);
    setBox({ w: el.clientWidth, h: el.clientHeight });
    return () => { vis.disconnect(); ro.disconnect(); register(item.id, null); };
  }, [item.id, register]);

  // load / unload. Unloading first points the frame at a blank page so the phone really frees the site's memory.
  useEffect(() => {
    if (mounted) {
      setAlive(true);
      const f = frameRef.current;
      if (f && f.src === 'about:blank') f.src = item.url;
      return;
    }
    const f = frameRef.current;
    if (!f) return;
    f.src = 'about:blank';
    const t = window.setTimeout(() => { setAlive(false); setLoaded(false); setReady(0); }, 200);
    return () => window.clearTimeout(t);
  }, [mounted, item.url]);

  // the site announces itself; the portfolio only asks it to start or stop (postMessage, no cross-origin access)
  useEffect(() => {
    if (!alive || !origin) return;
    const on = (e: MessageEvent) => {
      if (e.origin !== origin || e.source !== frameRef.current?.contentWindow) return;
      const d = e.data;
      if (d && d.ns === 'raven-showcase' && d.type === 'ready') setReady((t) => t + 1);
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, [alive, origin]);

  const go = ready > 0 && visible && !reduced && mounted && alive;
  useEffect(() => {
    if (!ready || !origin) return;
    frameRef.current?.contentWindow?.postMessage({ ns: 'raven-showcase', type: go ? 'start' : 'stop', speed: 230 }, origin);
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
          {alive && box.w > 0 && (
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

  /* Only the few cards nearest the middle of the screen keep a live site loaded. Full desktop pages are
     heavy, and phones crash when many load at once. */
  const els = useRef(new Map<string, HTMLElement>());
  const [live, setLive] = useState<Set<string>>(new Set());
  const ioRef = useRef<IntersectionObserver | null>(null);
  const nearIds = useRef(new Set<string>());
  const MAX_LIVE = 2;
  const recompute = useRef(() => {});
  recompute.current = () => {
    const mid = window.innerHeight / 2;
    const ranked = Array.from(nearIds.current)
      .map((id) => {
        const el = els.current.get(id);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { id, d: Math.abs(r.top + r.height / 2 - mid) };
      })
      .filter((x): x is { id: string; d: number } => !!x)
      .sort((a, b) => a.d - b.d)
      .slice(0, MAX_LIVE)
      .map((x) => x.id);
    setLive((prev) => (prev.size === ranked.length && ranked.every((id) => prev.has(id)) ? prev : new Set(ranked)));
  };
  useEffect(() => {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const id = (e.target as HTMLElement).dataset.feedId!;
        if (e.isIntersecting) nearIds.current.add(id); else nearIds.current.delete(id);
      }
      recompute.current();
    }, { rootMargin: '90% 0px' });
    ioRef.current = io;
    els.current.forEach((el) => io.observe(el));
    return () => { io.disconnect(); ioRef.current = null; };
  }, []);
  const register = useCallback((id: string, el: HTMLElement | null) => {
    const prev = els.current.get(id);
    if (prev && prev !== el) ioRef.current?.unobserve(prev);
    if (el) { el.dataset.feedId = id; els.current.set(id, el); ioRef.current?.observe(el); }
    else { els.current.delete(id); nearIds.current.delete(id); }
  }, []);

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
            <FeedCard key={item.id} item={item} mounted={live.has(item.id)} reduced={reduced} onOpen={openAt} register={register} />
          ))}
        </div>
      )}

      {open && <Blast open={open} reduced={reduced} onDone={() => setOpen(null)} />}
    </section>
  );
}
