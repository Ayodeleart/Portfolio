'use client';

import {
  animate,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type AnimationPlaybackControls,
  type MotionValue,
} from 'framer-motion';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Project } from '@/lib/types';
import FadeIn from './FadeIn';

/* ------------------------------------------------------------------ */
/* data: every project with a live URL becomes a panel. Nothing here   */
/* is hard-coded, add or replace projects in /admin.                    */
/* ------------------------------------------------------------------ */

type Panel = { id: string; title: string; url: string; poster: string | null; tag: string; showcase: boolean };

const toPanels = (projects: Project[]): Panel[] =>
  projects
    .filter((p) => /^https?:\/\//i.test(p.live_url || ''))
    .map((p) => ({
      id: p.id,
      title: p.title,
      url: p.live_url,
      poster: p.screenshot_url,
      tag: (p.tech || []).filter((t) => t !== 'showcase').join(' · '),
      showcase: (p.tech || []).includes('showcase'),
    }));

/* ------------------------------------------------------------------ */
/* cylinder geometry                                                    */
/* ------------------------------------------------------------------ */

const ANGLE = 0.5; // radians between neighbouring panels
const MAX_ANGLE = 1.35; // panels past this fade out behind the curve
const SPRING = { type: 'spring', stiffness: 300, damping: 30, mass: 0.8 } as const;
const IFRAME_W = 1000;
const IFRAME_H = 1333; // 3:4, the panel's shape

const wrap = (v: number, n: number) => ((((v + n / 2) % n) + n) % n) - n / 2;
const mod = (v: number, n: number) => ((v % n) + n) % n;

function geometry(pos: number, i: number, n: number, step: number, bend: boolean) {
  const d = wrap(i - pos, n);
  if (!bend) return { x: d * step, z: 0, rotateY: 0, scaleY: 1, opacity: Math.abs(d) > 2.2 ? 0 : 1, zIndex: 100 - Math.round(Math.abs(d) * 10) };
  const R = step / ANGLE;
  const t = d * ANGLE;
  const k = Math.min(1, Math.abs(t) / MAX_ANGLE);
  return {
    x: R * Math.sin(t),
    z: R * (Math.cos(t) - 1),
    rotateY: (-t * 180) / Math.PI,
    scaleY: 1 - 0.2 * k * k, // panels compress toward the edges
    opacity: Math.abs(t) > MAX_ANGLE ? 0 : 1 - Math.max(0, (Math.abs(t) - 1.0) / (MAX_ANGLE - 1.0)),
    zIndex: 100 - Math.round(Math.abs(d) * 10),
  };
}

/* ------------------------------------------------------------------ */
/* one bending panel                                                    */
/* ------------------------------------------------------------------ */

function SlidePanel({
  panel, index, count, pos, step, width, bend, live, active, run, onOpen, onSelect, label,
}: {
  panel: Panel; index: number; count: number; pos: MotionValue<number>; step: number; width: number;
  bend: boolean; live: boolean; active: boolean; run: boolean; onOpen: (el: HTMLElement) => void; onSelect: () => void; label: string;
}) {
  const g = useTransform(pos, (p) => geometry(p, index, count, step, bend));
  const x = useTransform(g, (v) => v.x);
  const z = useTransform(g, (v) => v.z);
  const rotateY = useTransform(g, (v) => v.rotateY);
  const scaleY = useTransform(g, (v) => v.scaleY);
  const opacity = useTransform(g, (v) => v.opacity);
  const zIndex = useTransform(g, (v) => v.zIndex);
  const height = (width * 4) / 3;

  /* showcase mode: the site scrolls itself when asked. Only a postMessage, no cross-origin access */
  const frameRef = useRef<HTMLIFrameElement>(null);
  const origin = useMemo(() => { try { return new URL(panel.url).origin; } catch { return ''; } }, [panel.url]);
  const [readyTick, setReadyTick] = useState(0);
  const [interrupted, setInterrupted] = useState(false);
  useEffect(() => {
    if (!panel.showcase || !origin) return;
    const on = (e: MessageEvent) => {
      if (e.origin !== origin || e.source !== frameRef.current?.contentWindow) return;
      const d = e.data;
      if (!d || d.ns !== 'raven-showcase') return;
      if (d.type === 'ready') setReadyTick((t) => t + 1);
      if (d.type === 'interrupted') setInterrupted(true);
    };
    window.addEventListener('message', on);
    // a server-rendered frame can finish loading before this listener exists, so ask it to say hello again
    frameRef.current?.contentWindow?.postMessage({ ns: 'raven-showcase', type: 'ping' }, origin);
    return () => window.removeEventListener('message', on);
  }, [panel.showcase, origin, live]);
  useEffect(() => { if (!active) setInterrupted(false); }, [active]);
  useEffect(() => { if (!live) setReadyTick(0); }, [live]);
  const go = panel.showcase && readyTick > 0 && active && run && !interrupted;
  useEffect(() => {
    if (!panel.showcase || !origin || readyTick === 0) return;
    frameRef.current?.contentWindow?.postMessage({ ns: 'raven-showcase', type: go ? 'start' : 'stop' }, origin);
  }, [go, readyTick, panel.showcase, origin]);

  return (
    <motion.div
      data-panel
      onClick={() => { if (!active) onSelect(); }}
      className="absolute left-1/2 top-1/2 overflow-hidden rounded-[14px] bg-[#111] shadow-[0_24px_60px_-18px_rgba(0,0,0,.9),0_0_0_1px_rgba(255,255,255,.08)]"
      style={{
        width, height, marginLeft: -width / 2, marginTop: -height / 2,
        x, z, rotateY, scaleY, opacity, zIndex, willChange: 'transform, opacity',
      }}
    >
      {live && (
        <iframe
          ref={frameRef}
          onLoad={() => { if (panel.showcase && origin) frameRef.current?.contentWindow?.postMessage({ ns: 'raven-showcase', type: 'ping' }, origin); }}
          src={panel.url}
          title={`${panel.title} preview`}
          tabIndex={active ? 0 : -1}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
          className={`absolute left-0 top-0 border-0 bg-white ${active ? 'pointer-events-auto' : 'pointer-events-none'}`}
          style={{ width: IFRAME_W, height: IFRAME_H, transform: `scale(${width / IFRAME_W})`, transformOrigin: '0 0', touchAction: 'auto' }}
        />
      )}
      <div className="absolute inset-x-0 bottom-0 flex cursor-grab items-end justify-between gap-3 bg-gradient-to-t from-black/90 via-black/60 to-transparent p-3 pt-8 text-[#D7E2EA]">
        <div className="min-w-0">
          <p className="text-[10px] font-light uppercase tracking-[0.2em] opacity-70">{label}</p>
          <p className="truncate font-medium uppercase leading-tight" style={{ fontSize: 'clamp(0.85rem, 1.4vw, 1.2rem)' }}>{panel.title}</p>
        </div>
        <button
          type="button"
          aria-label={`Open ${panel.title} full screen`}
          onClick={(e) => { e.stopPropagation(); onOpen(e.currentTarget.closest('[data-panel]') as HTMLElement); }}
          className="shrink-0 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-[10px] font-medium uppercase tracking-widest text-white backdrop-blur-md"
        >
          Open ↗
        </button>
      </div>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* liquid-glass blast + full-screen project                             */
/* ------------------------------------------------------------------ */

type Open = { panel: Panel; cx: number; cy: number; maxR: number };

function Blast({ open, reduced, onDone }: { open: Open; reduced: boolean; onDone: () => void }) {
  const { panel, cx, cy, maxR } = open;
  const r = useMotionValue(reduced ? maxR : 0);
  const fade = useMotionValue(reduced ? 0 : 1);
  const [settled, setSettled] = useState(false);
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const ctl = useRef<AnimationPlaybackControls | null>(null);
  const dispRef = useRef<SVGFEDisplacementMapElement>(null);
  const turbRef = useRef<SVGFETurbulenceElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const clip = useMotionTemplate`circle(${r}px at ${cx}px ${cy}px)`;
  const ringScale = useTransform(r, (v) => (v * 1.035 + 4) / maxR);
  const ringScaleCyan = useTransform(ringScale, (v) => v * 1.012);
  const ringScaleMagenta = useTransform(ringScale, (v) => v * 0.988);
  const ringOpacity = useTransform(r, [0, 24, maxR * 0.96, maxR * 1.02], [0, 1, 1, 0]);

  // fluid wobble: strongest mid-flight, gone at both ends
  useEffect(
    () =>
      r.on('change', (v) => {
        const p = Math.min(1, Math.max(0, v / maxR));
        const amp = reduced ? 0 : 55 * Math.sin(Math.PI * p);
        const t = performance.now() / 1000;
        dispRef.current?.setAttribute('scale', amp.toFixed(1));
        turbRef.current?.setAttribute('baseFrequency', `${(0.006 + 0.002 * Math.sin(t * 3)).toFixed(4)} ${(0.011 + 0.003 * Math.cos(t * 2.4)).toFixed(4)}`);
      }),
    [r, maxR, reduced]
  );

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (reduced) {
      ctl.current = animate(fade, 1, { duration: 0.25, onComplete: () => setSettled(true) });
      fade.set(0);
    } else {
      ctl.current = animate(r, maxR, { duration: 1.0, ease: [0.7, 0, 0.2, 1], onComplete: () => setSettled(true) });
    }
    return () => { document.body.style.overflow = prev; ctl.current?.stop(); };
  }, [r, fade, maxR, reduced]);

  const close = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    setSettled(false);
    ctl.current?.stop();
    ctl.current = reduced
      ? animate(fade, 0, { duration: 0.2, onComplete: onDone })
      : animate(r, 0, { duration: 0.85, ease: [0.5, 0, 0.3, 1], onComplete: onDone });
  }, [r, fade, reduced, onDone]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);

  useEffect(() => { if (settled) closeRef.current?.focus(); }, [settled]);

  const ringBase = {
    left: cx - maxR, top: cy - maxR, width: maxR * 2, height: maxR * 2,
    scale: ringScale, opacity: ringOpacity, borderRadius: '50%',
  } as const;
  const mask = 'radial-gradient(circle closest-side, transparent 87%, #000 90%, #000 99%, transparent 100%)';

  return createPortal(
    <div className="fixed inset-0 z-[200]" role="dialog" aria-modal="true" aria-label={panel.title}>
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <defs>
          <filter id="rv-liquid" x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence ref={turbRef} type="fractalNoise" baseFrequency="0.006 0.011" numOctaves="2" seed="7" result="noise" />
            <feDisplacementMap ref={dispRef} in="SourceGraphic" in2="noise" scale="0" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>

      {/* the project, revealed through a rippling circle. The filter is only on while it moves */}
      <div className="absolute inset-0" style={{ filter: settled ? 'none' : 'url(#rv-liquid)' }}>
        <motion.div
          className="absolute inset-0 bg-[#0C0C0C]"
          style={reduced ? { opacity: fade } : { clipPath: clip, WebkitClipPath: clip }}
        >
          <iframe
            src={panel.url}
            title={panel.title}
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
            allow="fullscreen; clipboard-write"
            className="absolute inset-0 h-full w-full border-0 bg-white"
          />
        </motion.div>
      </div>

      {/* glass rim: frosted, bright-edged and fringed like bent light */}
      {!reduced && (
        <>
          <motion.div aria-hidden className="pointer-events-none absolute" style={{
            ...ringBase, mixBlendMode: 'screen', border: '2px solid rgba(0,255,240,.45)', scale: ringScaleCyan,
          }} />
          <motion.div aria-hidden className="pointer-events-none absolute" style={{
            ...ringBase, mixBlendMode: 'screen', border: '2px solid rgba(255,0,170,.4)', scale: ringScaleMagenta,
          }} />
          <motion.div aria-hidden className="pointer-events-none absolute" style={{
            ...ringBase,
            backdropFilter: 'blur(9px) saturate(190%) brightness(1.18)',
            WebkitBackdropFilter: 'blur(9px) saturate(190%) brightness(1.18)',
            background: 'radial-gradient(circle closest-side, rgba(255,255,255,0) 84%, rgba(255,255,255,.34) 93%, rgba(255,255,255,.08) 100%)',
            boxShadow: 'inset 0 0 26px rgba(255,255,255,.35)',
            WebkitMaskImage: mask, maskImage: mask,
          }} />
        </>
      )}

      {/* controls */}
      <div className={`absolute right-4 top-4 flex items-center gap-2 transition-opacity duration-300 ${settled ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        style={{ top: 'max(1rem, env(safe-area-inset-top))' }}>
        <a href={panel.url} target="_blank" rel="noopener noreferrer"
          className="rounded-full border border-white/20 bg-black/55 px-4 py-2 text-[11px] font-medium uppercase tracking-widest text-white backdrop-blur-md">
          Open site ↗
        </a>
        <button ref={closeRef} onClick={close} aria-label="Close project"
          className="rounded-full border border-white/25 bg-black/65 px-5 py-2 text-[11px] font-medium uppercase tracking-widest text-white backdrop-blur-md">
          Close ✕
        </button>
      </div>
      {closing && <span className="sr-only">Closing</span>}
    </div>,
    document.body
  );
}

/* ------------------------------------------------------------------ */
/* the slider                                                           */
/* ------------------------------------------------------------------ */

export default function ProjectsSection({ projects }: { projects: Project[] }) {
  const reduced = !!useReducedMotion();
  const base = useMemo(() => toPanels(projects), [projects]);
  // a ring needs enough panels to wrap around, so short lists repeat
  const items = useMemo(() => {
    if (base.length === 0) return [];
    const reps = Math.max(1, Math.ceil(8 / base.length));
    return Array.from({ length: reps * base.length }, (_, i) => ({ ...base[i % base.length], key: `${base[i % base.length].id}-${Math.floor(i / base.length)}` }));
  }, [base]);
  const n = items.length;

  const viewRef = useRef<HTMLDivElement>(null);
  const [vw, setVw] = useState(390);
  useEffect(() => {
    const el = viewRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setVw(el.clientWidth));
    ro.observe(el); setVw(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const width = Math.round(vw < 640 ? vw * 0.62 : Math.min(420, Math.max(260, vw * 0.3)));
  const height = Math.round((width * 4) / 3);
  const step = width * 1.08;

  const pos = useMotionValue(0);
  const ctl = useRef<AnimationPlaybackControls | null>(null);
  const [near, setNear] = useState(0);
  // few live sites at once keeps phones from running out of memory; a site stays loaded until it is two away
  const [liveSet, setLiveSet] = useState<Set<number>>(() => new Set([0]));
  useEffect(() => {
    if (!n) return;
    setLiveSet((prev) => {
      const next = new Set<number>();
      for (let i = 0; i < n; i++) {
        const dd = Math.abs(wrap(i - near, n));
        if (dd <= 1 || (prev.has(i) && dd <= 2)) next.add(i);
      }
      return next;
    });
  }, [near, n]);
  const [onScreen, setOnScreen] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  useEffect(() => {
    const el = viewRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting && e.intersectionRatio > 0.25), { threshold: [0, 0.25, 0.5] });
    io.observe(el);
    const vis = () => setTabVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', vis);
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', vis); };
  }, [n]);
  useEffect(() => pos.on('change', (v) => setNear((c) => (c === mod(Math.round(v), n || 1) ? c : mod(Math.round(v), n || 1)))), [pos, n]);

  const snapTo = useCallback((target: number, velocity = 0) => {
    ctl.current?.stop();
    ctl.current = animate(pos, target, reduced ? { duration: 0 } : { ...SPRING, velocity });
  }, [pos, reduced]);

  /* drag with momentum */
  const drag = useRef<{ x: number; p: number; lx: number; lt: number; v: number; moving: boolean } | null>(null);
  const suppress = useRef(false);
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    ctl.current?.stop();
    drag.current = { x: e.clientX, p: pos.get(), lx: e.clientX, lt: performance.now(), v: 0, moving: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moving && Math.abs(e.clientX - d.x) > 6) { d.moving = true; e.currentTarget.setPointerCapture(e.pointerId); }
    if (!d.moving) return;
    const now = performance.now();
    const inst = (-(e.clientX - d.lx) / step) / Math.max(1, now - d.lt) * 1000;
    d.v = d.v * 0.6 + inst * 0.4;
    d.lx = e.clientX; d.lt = now;
    pos.set(d.p - (e.clientX - d.x) / step);
  };
  const endDrag = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.moving) return;
    suppress.current = true;
    setTimeout(() => { suppress.current = false; }, 0);
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* already released */ }
    const v = Math.max(-6, Math.min(6, d.v));
    const target = Math.round(pos.get() + v * 0.2);
    snapTo(Math.max(d.p - 2, Math.min(d.p + 2, target)), v); // a flick travels at most two panels
  };

  /* horizontal wheel / trackpad; vertical scrolling still moves the page */
  useEffect(() => {
    const el = viewRef.current;
    if (!el) return;
    let timer = 0;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      ctl.current?.stop();
      pos.set(pos.get() + e.deltaX / (step * 1.4));
      window.clearTimeout(timer);
      timer = window.setTimeout(() => snapTo(Math.round(pos.get())), 110);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => { el.removeEventListener('wheel', onWheel); window.clearTimeout(timer); };
  }, [pos, step, snapTo]);

  /* open / close */
  const [open, setOpen] = useState<Open | null>(null);
  const openAt = (i: number, el: HTMLElement) => {
    if (suppress.current || open) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    const maxR = Math.hypot(Math.max(cx, window.innerWidth - cx), Math.max(cy, window.innerHeight - cy));
    setOpen({ panel: items[i], cx, cy, maxR });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); snapTo(Math.round(pos.get()) + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); snapTo(Math.round(pos.get()) - 1); }
    if (e.key === 'Enter' && !open) {
      const el = viewRef.current?.querySelector<HTMLElement>(`[data-index="${near}"] [data-panel]`);
      if (el) openAt(near, el);
    }
  };

  const current = n ? (near % base.length) + 1 : 0;
  const pad = (v: number) => String(v).padStart(2, '0');

  return (
    <section id="projects" className="relative z-10 -mt-10 rounded-t-[40px] bg-[#0C0C0C] py-20 sm:-mt-12 sm:rounded-t-[50px] sm:py-24 md:-mt-14 md:rounded-t-[60px] md:py-32">
      <FadeIn y={40}>
        <h2 className="hero-heading mb-10 text-center font-black uppercase leading-none tracking-tight sm:mb-14 md:mb-16"
          style={{ fontSize: 'clamp(3rem, 12vw, 160px)' }}>
          Project
        </h2>
      </FadeIn>

      {n === 0 ? (
        <p className="text-center font-light text-[#D7E2EA]/60">No projects published yet.</p>
      ) : (
        <>
          <div className="mx-auto mb-4 flex max-w-6xl items-center justify-between border-t border-[#D7E2EA]/25 px-5 pt-3 text-[11px] font-light uppercase tracking-[0.2em] text-[#D7E2EA]/70 sm:px-8 md:px-10">
            <span>Selected work · live sites</span>
            <span>{pad(current)} / {pad(base.length)}</span>
          </div>

          <div
            ref={viewRef}
            tabIndex={0}
            role="region"
            aria-roledescription="carousel"
            aria-label="Projects. Use the arrow keys, then Enter to open."
            onKeyDown={onKeyDown}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            className="relative mx-auto w-full cursor-grab touch-pan-y select-none overflow-hidden bg-[#161820] outline-none active:cursor-grabbing"
            style={{ height: Math.round(height * 1.2), perspective: 1100 }}
          >
            {items.map((p, i) => {
              const dist = Math.abs(wrap(i - near, n));
              return (
                <div key={p.key} data-index={i} className="contents">
                  <SlidePanel panel={p} index={i} count={n} pos={pos} step={step} width={width} bend={!reduced}
                    live={liveSet.has(i)} active={i === near} run={onScreen && tabVisible && !open} onSelect={() => snapTo(Math.round(pos.get()) + wrap(i - Math.round(pos.get()), n))} onOpen={(el) => openAt(i, el)} label={`${pad((i % base.length) + 1)}`} />
                </div>
              );
            })}
          </div>

          <p className="mt-6 px-5 text-center text-[11px] font-light uppercase tracking-[0.2em] text-[#D7E2EA]/50">
            Drag or scroll · scroll the site inside the card · swipe the edges to browse
          </p>
        </>
      )}

      {open && <Blast open={open} reduced={reduced} onDone={() => setOpen(null)} />}
    </section>
  );
}
