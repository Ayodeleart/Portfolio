'use client';

import {
  animate,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type AnimationPlaybackControls,
} from 'framer-motion';
import type * as THREE from 'three';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Project } from '@/lib/types';
import FadeIn from './FadeIn';

/* ------------------------------------------------------------------ */
/* data: every project with a live URL becomes a panel. Nothing here   */
/* is hard-coded, add or replace projects in /admin.                    */
/* ------------------------------------------------------------------ */

type Panel = { id: string; title: string; url: string; poster: string | null; tag: string };

const toPanels = (projects: Project[]): Panel[] =>
  projects
    .filter((p) => /^https?:\/\//i.test(p.live_url || ''))
    .map((p) => ({
      id: p.id,
      title: p.title,
      url: p.live_url,
      poster: p.screenshot_url,
      tag: (p.tech || []).join(' · '),
    }));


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
/* the slider: real 3D cards on a concave cylinder (three.js)           */
/* ------------------------------------------------------------------ */

const FOV = 65;
const ASPECT = 1.35; // card width / height
const PW = 0.96; // card width in world units; neighbouring cards are 1 apart
const ARC = 1.1; // radians between neighbouring cards: a tight, strongly curved cylinder
const MAX_ARC = 1.6; // cards past this angle are hidden
const SPRING = { type: 'spring', stiffness: 160, damping: 26 } as const;

const wrap = (v: number, n: number) => ((((v + n / 2) % n) + n) % n) - n / 2;
const mod = (v: number, n: number) => ((v % n) + n) % n;

/** Cover-fit poster (or a title card when there is none) with the label baked in. */
function paintCard(ctx: CanvasRenderingContext2D, w: number, h: number, panel: Panel, no: string, img: HTMLImageElement | null) {
  ctx.fillStyle = '#12141a';
  ctx.fillRect(0, 0, w, h);
  if (img) {
    const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * k, dh = img.naturalHeight * k;
    ctx.drawImage(img, (w - dw) / 2, 0, dw, dh);
  } else {
    ctx.fillStyle = '#D7E2EA';
    ctx.font = `900 ${h * 0.16}px Kanit, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText(panel.title.toUpperCase().slice(0, 14), w * 0.07, h * 0.42);
  }
  const g = ctx.createLinearGradient(0, h * 0.68, 0, h);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,.85)');
  ctx.fillStyle = g;
  ctx.fillRect(0, h * 0.68, w, h * 0.32);
  ctx.fillStyle = 'rgba(215,226,234,.75)';
  ctx.font = `300 ${h * 0.034}px Kanit, sans-serif`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(no, w * 0.05, h * 0.9);
  ctx.fillStyle = '#D7E2EA';
  ctx.font = `500 ${h * 0.062}px Kanit, sans-serif`;
  ctx.fillText(panel.title.toUpperCase().slice(0, 26), w * 0.05, h * 0.96);
}

type Api = { project: (i: number) => [number, number] | null; hit: (clientX: number, clientY: number) => number };

export default function ProjectsSection({ projects }: { projects: Project[] }) {
  const reduced = !!useReducedMotion();
  const base = useMemo(() => toPanels(projects), [projects]);
  // a ring needs enough cards to wrap around, so short lists repeat
  const n = base.length ? Math.max(8, Math.ceil(8 / base.length) * base.length) : 0;

  const viewRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const api = useRef<Api | null>(null);
  const [vw, setVw] = useState(390);
  useEffect(() => {
    const el = viewRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setVw(el.clientWidth));
    ro.observe(el); setVw(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const frac = vw < 640 ? 0.5 : 0.32; // how much of the width the centre card takes
  const viewH = Math.round(((vw * frac) / ASPECT) * 2.05);

  const pos = useMotionValue(0);
  const ctl = useRef<AnimationPlaybackControls | null>(null);
  const [near, setNear] = useState(0);
  useEffect(() => pos.on('change', (v) => setNear(mod(Math.round(v), n || 1))), [pos, n]);
  const step = vw * 0.3; // pixels of drag per card

  /* --- three.js scene ------------------------------------------------ */
  useEffect(() => {
    const el = viewRef.current, canvas = canvasRef.current;
    if (!el || !canvas || n === 0) return;
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      const T = await import('three');
      if (disposed) return;
      const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setClearColor(0x000000, 0);
      const scene = new T.Scene();
      const camera = new T.PerspectiveCamera(FOV, 1, 0.1, 100);
      const R = 1 / ARC;
      const PH = PW / ASPECT;

      // one texture per project, shared by repeats
      const cards = base.map((panel, i) => {
        const c = document.createElement('canvas');
        c.width = 900; c.height = Math.round(900 / ASPECT);
        const ctx = c.getContext('2d')!;
        const no = String(i + 1).padStart(2, '0');
        paintCard(ctx, c.width, c.height, panel, no, null);
        const tex = new T.CanvasTexture(c);
        tex.colorSpace = T.SRGBColorSpace;
        tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        const load = (src: string, onFail?: () => void) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => { paintCard(ctx, c.width, c.height, panel, no, img); tex.needsUpdate = true; schedule(); };
          img.onerror = onFail || (() => {});
          img.src = src;
        };
        if (panel.poster) load(panel.poster);
        // no screenshot saved: try a live capture of the site, else the title card stays
        else load(`https://image.thum.io/get/width/900/crop/667/${panel.url}`);
        return tex;
      });

      const geo = new T.PlaneGeometry(PW, PH, 1, 1);
      const meshes = Array.from({ length: n }, (_, i) => {
        const mat = new T.MeshBasicMaterial({ map: cards[i % base.length], transparent: true, toneMapped: false });
        const m = new T.Mesh(geo, mat);
        scene.add(m);
        return m;
      });

      let w = 1, h = 1, Dc = 3;
      const resize = () => {
        w = el.clientWidth; h = el.clientHeight;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        // pull the camera back so the centre card fills `frac` of the width
        Dc = PW / (frac * 2 * Math.tan((FOV * Math.PI) / 360) * camera.aspect);
        camera.position.set(0, 0, Dc - R);
        camera.lookAt(0, 0, -R);
        camera.updateProjectionMatrix();
        schedule();
      };

      let raf = 0;
      const render = () => {
        raf = 0;
        const p = pos.get();
        meshes.forEach((m, i) => {
          const th = wrap(i - p, n) * ARC;
          const a = Math.abs(th);
          m.visible = a < MAX_ARC;
          // the cylinder is concave toward the viewer: the sides swing forward and face the middle
          m.position.set(R * Math.sin(th), 0, -R * Math.cos(th));
          m.rotation.y = -th;
          (m.material as THREE.MeshBasicMaterial).opacity = a < 1.25 ? 1 : Math.max(0, 1 - (a - 1.25) / (MAX_ARC - 1.25));
        });
        renderer.render(scene, camera);
      };
      function schedule() { if (!raf && !disposed) raf = requestAnimationFrame(render); }

      const ray = new T.Raycaster();
      const v = new T.Vector3();
      api.current = {
        project: (i) => {
          meshes[i].updateMatrixWorld();
          v.copy(meshes[i].position).project(camera);
          const r = canvas.getBoundingClientRect();
          return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height];
        },
        hit: (cx, cy) => {
          const r = canvas.getBoundingClientRect();
          ray.setFromCamera(new T.Vector2(((cx - r.left) / r.width) * 2 - 1, -(((cy - r.top) / r.height) * 2 - 1)), camera);
          const hits = ray.intersectObjects(meshes.filter((m) => m.visible));
          return hits.length ? meshes.indexOf(hits[0].object as (typeof meshes)[number]) : -1;
        },
      };

      const off = pos.on('change', schedule);
      const ro = new ResizeObserver(resize);
      ro.observe(el);
      resize();

      cleanup = () => {
        off(); ro.disconnect(); if (raf) cancelAnimationFrame(raf);
        meshes.forEach((m) => (m.material as THREE.Material).dispose());
        geo.dispose(); cards.forEach((t) => t.dispose()); renderer.dispose();
        api.current = null;
      };
    })();

    return () => { disposed = true; cleanup(); };
  }, [base, n, frac, pos]);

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
    const target = Math.round(pos.get() + v * 0.12);
    snapTo(Math.max(d.p - 2, Math.min(d.p + 2, target)), v); // a flick travels at most two cards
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
  const openIndex = (i: number) => {
    if (suppress.current || open || i < 0) return;
    const at = api.current?.project(i);
    if (!at) return;
    const [cx, cy] = at;
    const maxR = Math.hypot(Math.max(cx, window.innerWidth - cx), Math.max(cy, window.innerHeight - cy));
    setOpen({ panel: base[i % base.length], cx, cy, maxR });
  };
  const onClick = (e: React.MouseEvent) => {
    if (suppress.current) return;
    openIndex(api.current?.hit(e.clientX, e.clientY) ?? -1);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); snapTo(Math.round(pos.get()) + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); snapTo(Math.round(pos.get()) - 1); }
    if (e.key === 'Enter' && !open) openIndex(near);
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
            onClick={onClick}
            className="relative mx-auto w-full cursor-grab touch-pan-y select-none overflow-hidden outline-none active:cursor-grabbing"
            style={{ height: viewH }}
          >
            <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
          </div>

          <p className="mt-6 px-5 text-center text-[11px] font-light uppercase tracking-[0.2em] text-[#D7E2EA]/50">
            Drag or scroll · tap a card to open the live site
          </p>
        </>
      )}

      {open && <Blast open={open} reduced={reduced} onDone={() => setOpen(null)} />}
    </section>
  );
}
