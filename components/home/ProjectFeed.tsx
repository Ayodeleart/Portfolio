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

function FeedCard({ item, mounted, running, reduced, onOpen, register }: { item: Item; mounted: boolean; running: boolean; reduced: boolean; onOpen: (el: HTMLElement, item: Item) => void; register: (id: string, el: HTMLElement | null) => void }) {
  const cardRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [alive, setAlive] = useState(false); // the frame exists in the page
  const [shown, setShown] = useState(false); // any part of the card on screen
  const [loaded, setLoaded] = useState(false);
  const [ready, setReady] = useState(0);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const origin = (() => { try { return new URL(item.url).origin; } catch { return ''; } })();

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const vis = new IntersectionObserver(([e]) => setShown(e.isIntersecting), { threshold: 0 });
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

  const go = ready > 0 && running && !reduced && mounted && alive && shown; // only the one running card scrolls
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
          style={{ contain: 'layout paint' }}
          className="relative aspect-[4/3] w-full overflow-hidden rounded-[28px] bg-[#111] shadow-[0_18px_36px_-22px_rgba(0,0,0,.9),0_0_0_1px_rgba(255,255,255,.08)] sm:aspect-[16/10] sm:rounded-[36px]"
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
              style={{ width: vw, height: box.h / scale, transform: `scale(${scale})`, transformOrigin: '0 0', opacity: loaded ? 1 : 0, display: shown ? 'block' : 'none' }}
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

  /* Mobile-safe loading.
     - At most MAX_LIVE sites are loaded at once (the cards nearest the middle of the screen).
     - Exactly ONE of them runs its auto-scroll, and none run while the page itself is being scrolled.
     - The live set is re-ranked at most ~3 times a second during a scroll, so fast scrolling past many cards
       does not create and destroy frames; it settles on the nearest ones. */
  const els = useRef(new Map<string, HTMLElement>());
  const [live, setLive] = useState<Set<string>>(new Set());
  const [runId, setRunId] = useState<string | null>(null);
  const ioRef = useRef<IntersectionObserver | null>(null);
  const nearIds = useRef(new Set<string>());
  const scrolling = useRef(false);
  const lastY = useRef(0);

  const recompute = useRef((_allowRun: boolean) => {});
  recompute.current = (allowRun: boolean) => {
    const vh = window.innerHeight;
    const MAX_LIVE = window.innerWidth < 900 ? 2 : 3;
    const ranked = Array.from(nearIds.current)
      .map((id) => {
        const el = els.current.get(id);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const seen = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0)) / Math.max(1, r.height);
        return { id, d: Math.abs(r.top + r.height / 2 - vh / 2), seen };
      })
      .filter((x): x is { id: string; d: number; seen: number } => !!x)
      .sort((a, b) => a.d - b.d);
    const ids = ranked.slice(0, MAX_LIVE).map((x) => x.id);
    setLive((prev) => (prev.size === ids.length && ids.every((id) => prev.has(id)) ? prev : new Set(ids)));
    const top = ranked[0];
    setRunId(allowRun && top && top.seen >= 0.4 ? top.id : null);
  };

  useEffect(() => {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const id = (e.target as HTMLElement).dataset.feedId!;
        if (e.isIntersecting) nearIds.current.add(id); else nearIds.current.delete(id);
      }
      if (!scrolling.current) recompute.current(true);
    }, { rootMargin: '90% 0px' });
    ioRef.current = io;
    els.current.forEach((el) => io.observe(el));

    let settle = 0, tick = 0;
    const onScroll = () => {
      if (!scrolling.current) { scrolling.current = true; setRunId(null); } // pause the preview while the page scrolls
      if (!tick) tick = window.setTimeout(() => {
        tick = 0;
        // a fling (more than ~1 screen per tick) changes nothing; frames are only swapped once the scroll slows or stops
        const y = window.scrollY, fast = Math.abs(y - lastY.current) > window.innerHeight * 0.9;
        lastY.current = y;
        if (!fast) recompute.current(false);
      }, 350);
      window.clearTimeout(settle);
      settle = window.setTimeout(() => { scrolling.current = false; recompute.current(true); }, 180);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    const vis = () => { if (document.hidden) setRunId(null); else recompute.current(true); };
    document.addEventListener('visibilitychange', vis);
    return () => {
      io.disconnect(); ioRef.current = null;
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', vis);
      window.clearTimeout(settle); window.clearTimeout(tick);
    };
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
            <FeedCard key={item.id} item={item} mounted={!open && live.has(item.id)} running={!open && runId === item.id} reduced={reduced} onOpen={openAt} register={register} />
          ))}
        </div>
      )}

      {open && <Blast open={open} reduced={reduced} onDone={() => setOpen(null)} />}
    </section>
  );
}
