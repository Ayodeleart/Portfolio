'use client';

import { animate, useMotionValue, useReducedMotion, type AnimationPlaybackControls } from 'framer-motion';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Project, projectScreenshots } from '@/lib/types';
import FadeIn from './FadeIn';

/* ------------------------------------------------------------------ */
/* data: every screenshot (cover + gallery) uploaded in /admin becomes  */
/* a card. Nothing is hard-coded, add or replace projects in /admin.    */
/* ------------------------------------------------------------------ */

type Panel = { id: string; title: string; poster: string };

const toPanels = (projects: Project[]): Panel[] =>
  projects.flatMap((p) => projectScreenshots(p).map((url, i) => ({ id: `${p.id}-${i}`, title: p.title, poster: url })));

/* ------------------------------------------------------------------ */
/* motion-trail carousel: one WebGL canvas, a fragment shader per card. */
/* The centred card is a crisp phone-ratio screen; its neighbours flare  */
/* into curved ribbons whose pixels are smeared away from the centre.    */
/* ------------------------------------------------------------------ */

const TW = 450; // texture size, phone ratio 9:19.5
const TH = 975;
const SPRING = { type: 'spring', stiffness: 210, damping: 26, mass: 0.9 } as const;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D t;uniform vec2 res;uniform float dpr,ex,sg,w,cw,s,base,hend,ph,op,R;
void main(){
  vec2 p=vec2(gl_FragCoord.x,res.y*dpr-gl_FragCoord.y)/dpr-res*.5;
  float tt=sg*(p.x-ex);
  if(tt<-1.||tt>w+1.)discard;
  float u0=clamp(tt/w,0.,1.);
  float hh=base+s*(hend-base)*smoothstep(.1,.95,u0);
  float e=hh-abs(p.y);
  if(e<-1.)discard;
  float al=smoothstep(-.5,.5,e);
  float de=min(tt,w-tt);
  float cr=length(vec2(max(R-de,0.),max(R-e,0.)));
  al*=1.-smoothstep(R-.5,R+.5,cr);
  float x=tt/cw;
  float cx=x<.7?x:.7+(x-.7)*.1;
  float f=mix(x,cx,s);
  float v=.5-p.y/(2.*hh);
  v+=s*.045*sin(x*3.4-sg*ph*2.+p.y*.006);
  vec4 acc=vec4(0.);float tot=0.;
  for(int i=0;i<20;i++){
    float k=float(i)/19.;
    float ff=max(f-k*k*.32*s,0.);
    float uu=sg>0.?ff:1.-ff;
    float wt=1.-k*.6;
    acc+=texture2D(t,vec2(clamp(uu,0.,1.),clamp(v+(k-.5)*.012*s,0.,1.)))*wt;tot+=wt;
  }
  vec3 col=acc.rgb/tot;
  float fr=(1.-smoothstep(0.,9.,e))*s*smoothstep(.02,.25,u0);
  vec3 rb=.55+.45*cos(6.2832*(u0*1.4+vec3(0.,.33,.67))+ph);
  col=mix(col,rb,fr*.6);
  gl_FragColor=vec4(col,1.)*al*op;
}`;

/** The card artwork: the uploaded screenshot cover-fitted to a phone screen, with the project title on it. */
function drawCard(title: string, index: number, total: number, img?: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = TW; c.height = TH;
  const g = c.getContext('2d')!;
  g.fillStyle = '#161820';
  g.fillRect(0, 0, TW, TH);
  if (img && img.naturalWidth) {
    const k = Math.max(TW / img.naturalWidth, TH / img.naturalHeight);
    const w = img.naturalWidth * k, h = img.naturalHeight * k;
    g.drawImage(img, (TW - w) / 2, (TH - h) / 2, w, h);
  }
  const fade = g.createLinearGradient(0, TH - 260, 0, TH);
  fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,.82)');
  g.fillStyle = fade; g.fillRect(0, TH - 260, TW, 260);
  g.fillStyle = '#D7E2EA';
  g.textBaseline = 'alphabetic';
  g.font = '300 17px system-ui, sans-serif';
  g.globalAlpha = 0.7;
  g.fillText(`${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`, 32, TH - 78);
  g.globalAlpha = 1;
  g.font = '600 30px system-ui, sans-serif';
  let t = title.toUpperCase();
  while (t.length > 1 && g.measureText(t).width > TW - 64) t = t.slice(0, -2) + '…';
  g.fillText(t, 32, TH - 36);
  return c;
}

type Engine = { render: () => void };

export default function ProjectsSection({ projects }: { projects: Project[] }) {
  const reduced = !!useReducedMotion();
  const panels = useMemo(() => toPanels(projects), [projects]);
  const n = panels.length;

  const viewRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [vw, setVw] = useState(390);
  const [noGL, setNoGL] = useState(false);
  useEffect(() => {
    const el = viewRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setVw(el.clientWidth));
    ro.observe(el); setVw(el.clientWidth);
    return () => ro.disconnect();
  }, [n]);

  const SH = vw < 640 ? 540 : 640; // stage height: the ribbons flare out to it
  const cw = Math.min((SH * 0.68 * TW) / TH, vw * 0.44); // centred card width (phone ratio)
  const step = cw * 1.3; // pointer pixels per card

  const geo = useRef({ cw, SH });
  geo.current = { cw, SH };

  const pos = useMotionValue(0);
  const ctl = useRef<AnimationPlaybackControls | null>(null);
  const engine = useRef<Engine | null>(null);
  const [near, setNear] = useState(0);
  useEffect(() => pos.on('change', (v) => setNear(clamp(Math.round(v), 0, Math.max(n - 1, 0)))), [pos, n]);

  /* retargeting only: a new input mid-flight redirects the spring, nothing queues */
  const snapTo = useCallback((target: number, velocity = 0) => {
    ctl.current?.stop();
    const t = clamp(Math.round(target), 0, Math.max(n - 1, 0));
    ctl.current = animate(pos, t, reduced ? { duration: 0 } : { ...SPRING, velocity });
  }, [pos, reduced, n]);

  /* ---------- WebGL ---------- */
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv || n === 0) return;
    const gl = cv.getContext('webgl', { antialias: false, premultipliedAlpha: true });
    if (!gl) { setNoGL(true); return; }

    const sh = (ty: number, src: string) => { const o = gl.createShader(ty)!; gl.shaderSource(o, src); gl.compileShader(o); return o; };
    const pr = gl.createProgram()!;
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'a');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const U: Record<string, WebGLUniformLocation | null> = {};
    ['t', 'res', 'dpr', 'ex', 'sg', 'w', 'cw', 's', 'base', 'hend', 'ph', 'op', 'R'].forEach((k) => { U[k] = gl.getUniformLocation(pr, k); });

    /* textures live only for cards near the centre, so many uploads stay light on memory */
    const tex: (WebGLTexture | null)[] = panels.map(() => null);
    const status: number[] = panels.map(() => 0); // 0 none, 1 loading, 2 loaded, 3 failed
    const upload = (i: number, canvas: HTMLCanvasElement) => {
      let t = tex[i];
      if (!t) {
        t = gl.createTexture();
        tex[i] = t;
      }
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    };
    let alive = true;
    const manage = () => {
      const c = Math.round(pos.get());
      panels.forEach((p, i) => {
        const dist = Math.abs(i - c);
        if (dist <= 3) {
          if (!tex[i]) upload(i, drawCard(p.title, i, n));
          if (status[i] === 0) {
            status[i] = 1;
            const im = new Image();
            im.crossOrigin = 'anonymous';
            im.decoding = 'async';
            im.onload = () => { if (!alive || !tex[i]) { status[i] = 0; return; } upload(i, drawCard(p.title, i, n, im)); status[i] = 2; render(); };
            im.onerror = () => { status[i] = 3; };
            im.src = p.poster;
          }
        } else if (dist > 5 && tex[i]) {
          gl.deleteTexture(tex[i]); tex[i] = null; status[i] = 0;
        }
      });
    };

    const render = () => {
      const { cw: CW, SH: H } = geo.current;
      const W = cv.clientWidth;
      if (!W) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const pw = Math.round(W * dpr), ph = Math.round(H * dpr);
      if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
      const p = pos.get();
      gl.viewport(0, 0, cv.width, cv.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1i(U.t, 0); gl.uniform2f(U.res, W, H); gl.uniform1f(U.dpr, dpr);
      gl.uniform1f(U.cw, CW); gl.uniform1f(U.R, CW / 20);
      const ch = (CW * TH) / TW;
      const order = panels.map((_, i) => i).sort((a, b) => Math.abs(b - p) - Math.abs(a - p)); // far first
      for (const i of order) {
        const d = i - p, a = Math.abs(d), sg = d < 0 ? -1 : 1;
        const op = reduced ? clamp(1 - a * 0.8, 0, 1) : clamp(1 - Math.max(0, a - 1) * 1.2, 0, 1);
        if (op <= 0 || !tex[i]) continue;
        const s = reduced ? 0 : Math.min(a, 1);
        const xc = sg * (a <= 1 ? a * 1.1 * CW : (1.1 + (a - 1) * 1.75) * CW);
        const ex = xc - (sg * CW) / 2;
        const lenFull = Math.max(W / 2 - sg * ex + 30, 60);
        const w = CW + s * (lenFull - CW);
        gl.bindTexture(gl.TEXTURE_2D, tex[i]);
        gl.uniform1f(U.ex, ex); gl.uniform1f(U.sg, sg); gl.uniform1f(U.w, w); gl.uniform1f(U.s, s);
        gl.uniform1f(U.base, (ch / 2) * (1 - 0.34 * s)); gl.uniform1f(U.hend, H / 2 + 30);
        gl.uniform1f(U.ph, d); gl.uniform1f(U.op, op);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    };

    manage(); render();
    engine.current = { render };
    let lastNear = Math.round(pos.get());
    const off = pos.on('change', () => {
      const r = Math.round(pos.get());
      if (r !== lastNear) { lastNear = r; manage(); }
      render();
    });
    const ro = new ResizeObserver(render);
    ro.observe(cv);
    return () => {
      alive = false; off(); ro.disconnect(); engine.current = null;
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, [panels, n, pos, reduced]);

  useEffect(() => { engine.current?.render(); }, [cw, SH]);

  /* ---------- input: drag with momentum, horizontal wheel, arrow keys ---------- */
  const drag = useRef<{ x: number; p: number; lx: number; lt: number; v: number; moving: boolean } | null>(null);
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
    const inst = (-(e.clientX - d.lx) / step / Math.max(1, now - d.lt)) * 1000;
    d.v = d.v * 0.6 + inst * 0.4;
    d.lx = e.clientX; d.lt = now;
    pos.set(clamp(d.p - (e.clientX - d.x) / step, 0, n - 1));
  };
  const endDrag = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (!d.moving) { // a tap on a side card brings it forward
      const rect = e.currentTarget.getBoundingClientRect();
      const dx = e.clientX - rect.left - rect.width / 2;
      if (Math.abs(dx) > cw / 2) snapTo(Math.round(pos.get()) + (dx > 0 ? 1 : -1));
      return;
    }
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* already released */ }
    const v = clamp(d.v, -6, 6);
    snapTo(clamp(Math.round(pos.get() + v * 0.2), d.p - 2, d.p + 2), v); // a flick travels at most two cards
  };

  useEffect(() => {
    const el = viewRef.current;
    if (!el) return;
    let timer = 0;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; // vertical scrolling still moves the page
      e.preventDefault();
      ctl.current?.stop();
      pos.set(clamp(pos.get() + e.deltaX / (step * 1.4), 0, n - 1));
      window.clearTimeout(timer);
      timer = window.setTimeout(() => snapTo(Math.round(pos.get())), 110);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => { el.removeEventListener('wheel', onWheel); window.clearTimeout(timer); };
  }, [pos, step, snapTo, n]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); snapTo(Math.round(pos.get()) + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); snapTo(Math.round(pos.get()) - 1); }
  };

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

      <div className="mx-auto mb-4 flex max-w-6xl items-center justify-between border-t border-[#D7E2EA]/25 px-5 pt-3 text-[11px] font-light uppercase tracking-[0.2em] text-[#D7E2EA]/70 sm:px-8 md:px-10">
        <span>Selected work · app screens</span>
        <span>{pad(near + 1)} / {pad(n)}</span>
      </div>

      {noGL ? (
        /* no WebGL: a plain swipeable row of the same screens */
        <div className="flex gap-4 overflow-x-auto px-5 pb-2 snap-x">
          {panels.map((p) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={p.id} src={p.poster} alt={`${p.title} screen`} loading="lazy"
              className="h-[420px] w-auto shrink-0 snap-center rounded-[10px] object-cover" />
          ))}
        </div>
      ) : (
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
          className="relative mx-auto w-full cursor-grab touch-pan-y select-none overflow-hidden outline-none active:cursor-grabbing"
          style={{ height: SH }}
        >
          <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
          <p className="sr-only" aria-live="polite">{panels[near]?.title}, screen {near + 1} of {n}</p>
        </div>
      )}

      <p className="mt-6 px-5 text-center text-[11px] font-light uppercase tracking-[0.2em] text-[#D7E2EA]/50">
        Drag, scroll or use ← →
      </p>
    </section>
  );
}
