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
import { Project, projectScreenshots } from '@/lib/types';
import FadeIn from './FadeIn';

/* ------------------------------------------------------------------ */
/* data: every project with a live URL becomes a panel. Nothing here   */
/* is hard-coded, add or replace projects in /admin.                    */
/* ------------------------------------------------------------------ */

type Panel = { id: string; title: string; poster: string };

/** Every screenshot (cover + gallery) of every project becomes a panel: this carousel is for app screens. */
const toPanels = (projects: Project[]): Panel[] =>
  projects.flatMap((p) => projectScreenshots(p).map((url, i) => ({ id: `${p.id}-${i}`, title: p.title, poster: url })));

/* ------------------------------------------------------------------ */
/* cylinder geometry                                                    */
/* ------------------------------------------------------------------ */

const ANGLE = 0.5; // radians between neighbouring panels
const MAX_ANGLE = 1.35; // panels past this fade out behind the curve
const SPRING = { type: 'spring', stiffness: 300, damping: 30, mass: 0.8 } as const;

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
  panel, index, count, pos, step, width, bend, active, showImg, onSelect, label,
}: {
  panel: Panel; index: number; count: number; pos: MotionValue<number>; step: number; width: number;
  bend: boolean; active: boolean; showImg: boolean; onSelect: () => void; label: string;
}) {
  const g = useTransform(pos, (p) => geometry(p, index, count, step, bend));
  const x = useTransform(g, (v) => v.x);
  const z = useTransform(g, (v) => v.z);
  const rotateY = useTransform(g, (v) => v.rotateY);
  const scaleY = useTransform(g, (v) => v.scaleY);
  const opacity = useTransform(g, (v) => v.opacity);
  const zIndex = useTransform(g, (v) => v.zIndex);
  const height = (width * 4) / 3;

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
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {showImg && (
        <img src={panel.poster} alt={`${panel.title} screen`} draggable={false} decoding="async"
          className="absolute inset-0 h-full w-full select-none object-cover" />
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-3 pt-10 text-[#D7E2EA]">
        <p className="text-[10px] font-light uppercase tracking-[0.2em] opacity-70">{label}</p>
        <p className="truncate font-medium uppercase leading-tight" style={{ fontSize: 'clamp(0.85rem, 1.4vw, 1.2rem)' }}>{panel.title}</p>
      </div>
    </motion.div>
  );
}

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

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); snapTo(Math.round(pos.get()) + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); snapTo(Math.round(pos.get()) - 1); }
  };

  const current = n ? (near % base.length) + 1 : 0;
  const pad = (v: number) => String(v).padStart(2, '0');

  if (n === 0) return null;

  return (
    <section id="apps" className="relative z-10 -mt-10 rounded-t-[40px] bg-[#0C0C0C] py-20 sm:-mt-12 sm:rounded-t-[50px] sm:py-24 md:-mt-14 md:rounded-t-[60px] md:py-32">
      <FadeIn y={40}>
        <h2 className="hero-heading mb-10 text-center font-black uppercase leading-none tracking-tight sm:mb-14 md:mb-16"
          style={{ fontSize: 'clamp(3rem, 12vw, 160px)' }}>
          Apps
        </h2>
      </FadeIn>

      {n === 0 ? null : (
        <>
          <div className="mx-auto mb-4 flex max-w-6xl items-center justify-between border-t border-[#D7E2EA]/25 px-5 pt-3 text-[11px] font-light uppercase tracking-[0.2em] text-[#D7E2EA]/70 sm:px-8 md:px-10">
            <span>Selected work · app screens</span>
            <span>{pad(current)} / {pad(base.length)}</span>
          </div>

          <div
            ref={viewRef}
            tabIndex={0}
            role="region"
            aria-roledescription="carousel"
            aria-label="App screens. Use the left and right arrow keys."
            onKeyDown={onKeyDown}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            className="relative mx-auto w-full cursor-grab touch-pan-y select-none overflow-hidden bg-[#161820] outline-none active:cursor-grabbing"
            style={{ height: Math.round(height * 1.2), perspective: 1100 }}
          >
            {items.map((p, i) => {
              return (
                <div key={p.key} data-index={i} className="contents">
                  <SlidePanel panel={p} index={i} count={n} pos={pos} step={step} width={width} bend={!reduced}
                    active={i === near} showImg={Math.abs(wrap(i - near, n)) <= 2} onSelect={() => snapTo(Math.round(pos.get()) + wrap(i - Math.round(pos.get()), n))} label={`${pad((i % base.length) + 1)}`} />
                </div>
              );
            })}
          </div>

          <p className="mt-6 px-5 text-center text-[11px] font-light uppercase tracking-[0.2em] text-[#D7E2EA]/50">
            Drag or scroll sideways · tap a side screen to bring it forward
          </p>
        </>
      )}

    </section>
  );
}
