'use client';

import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import { useEffect, useRef } from 'react';

const W = 600; // canvas pixels (2x of the 300px card)
const H = 840;
const PERIOD = 16; // 8 css px ridge period at 2x
const MAX_TILT = 25;
const SPRING = { stiffness: 140, damping: 18, mass: 0.6 };

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export default function LenticularCard({ frames }: { frames: string[] }) {
  const reduced = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  // -1..1 pointer position; springs retarget smoothly on every new input
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, SPRING);
  const sy = useSpring(py, SPRING);
  const rotateY = useTransform(sx, [-1, 1], [-MAX_TILT, MAX_TILT]);
  const rotateX = useTransform(sy, [-1, 1], [MAX_TILT, -MAX_TILT]);
  const sheenX = useTransform(sx, [-1, 1], ['-33%', '33%']);
  const glareX = useTransform(sx, [-1, 1], ['-45%', '45%']);
  const glareY = useTransform(sy, [-1, 1], ['-35%', '35%']);

  // input: cursor/finger anywhere on the page, or the phone's tilt sensor
  useEffect(() => {
    if (reduced) return;
    const onMove = (e: PointerEvent) => {
      px.set(clamp((e.clientX / window.innerWidth) * 2 - 1, -1, 1));
      py.set(clamp((e.clientY / window.innerHeight) * 2 - 1, -1, 1));
    };
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      px.set(clamp(e.gamma / 30, -1, 1));
      py.set(clamp((e.beta - 45) / 30, -1, 1));
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('deviceorientation', onTilt);
    // iOS only releases the sensor after a tap
    const ask = () => {
      const D = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
      D.requestPermission?.().catch(() => {});
    };
    window.addEventListener('pointerdown', ask, { once: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('deviceorientation', onTilt);
      window.removeEventListener('pointerdown', ask);
    };
  }, [reduced, px, py]);

  // lenticular strips: each 8px ridge samples the frame for its viewing angle
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || frames.length === 0) return;
    let alive = true;
    let raf = 0;
    const imgs: HTMLImageElement[] = [];

    const draw = () => {
      raf = 0;
      if (!alive || imgs.length === 0) return;
      ctx.clearRect(0, 0, W, H);
      const n = imgs.length;
      const t = reduced ? 0 : (sx.get() + 1) / 2;
      for (let x = 0; x < W; x += PERIOD) {
        const phase = (x % (PERIOD * 4)) / (PERIOD * 4); // varies strip to strip so blends look striped
        const f = n === 1 ? 0 : clamp(Math.round(t * (n - 1) + (phase - 0.5) * 0.9), 0, n - 1);
        const img = imgs[f];
        const k = Math.max(W / img.naturalWidth, H / img.naturalHeight); // cover fit
        const sw = W / k, sh = H / k;
        const sxp = (img.naturalWidth - sw) / 2, syp = (img.naturalHeight - sh) / 2;
        ctx.drawImage(img, sxp + (x / W) * sw, syp, (PERIOD / W) * sw, sh, x, 0, PERIOD, H);
      }
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(draw); };

    Promise.all(
      frames.map(
        (src) =>
          new Promise<HTMLImageElement | null>((res) => {
            const i = new Image();
            i.crossOrigin = 'anonymous';
            i.onload = () => res(i);
            i.onerror = () => res(null);
            i.src = src;
          })
      )
    ).then((loaded) => {
      if (!alive) return;
      imgs.push(...loaded.filter((i): i is HTMLImageElement => !!i));
      schedule();
    });

    const off = sx.on('change', schedule);
    return () => { alive = false; off(); if (raf) cancelAnimationFrame(raf); };
  }, [frames, reduced, sx]);

  return (
    <div className="absolute left-1/2 top-[53%] z-10 -translate-x-1/2 -translate-y-1/2 [perspective:900px]">
      <motion.div
        ref={cardRef}
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6, duration: 0.7, ease: [0.25, 0.1, 0.25, 1] }}
        style={{
          rotateX: reduced ? 0 : rotateX,
          rotateY: reduced ? 0 : rotateY,
          width: 'min(300px, 62vw, 33svh)',
          aspectRatio: '5 / 7',
          transformStyle: 'preserve-3d',
          willChange: 'transform',
        }}
        className="relative overflow-hidden rounded-[22px] bg-[#16181d] shadow-[0_30px_70px_-20px_rgba(0,0,0,.9),0_0_0_1px_rgba(255,255,255,.08)]"
      >
        <canvas ref={canvasRef} width={W} height={H} className="absolute inset-0 h-full w-full" aria-label="Portrait" role="img" />

        {!reduced && (
          <>
            {/* ridges */}
            <div className="pointer-events-none absolute inset-0"
              style={{ background: 'repeating-linear-gradient(90deg, rgba(255,255,255,.06) 0 1px, rgba(0,0,0,.06) 1px 3px, transparent 3px 8px)' }} />
            {/* rainbow sheen: a wide strip that slides with the tilt */}
            <motion.div className="pointer-events-none absolute inset-y-0 -left-full w-[300%] mix-blend-overlay opacity-25"
              style={{
                x: sheenX,
                background: 'repeating-linear-gradient(90deg, #ff2d95 0, #ffd000 2px, #00f0c0 4px, #4d7cff 6px, #ff2d95 8px)',
              }} />
            {/* specular highlight */}
            <motion.div className="pointer-events-none absolute left-1/2 top-1/2 h-[140%] w-[140%] -translate-x-1/2 -translate-y-1/2"
              style={{
                x: glareX, y: glareY,
                background: 'radial-gradient(circle at center, rgba(255,255,255,.35), rgba(255,255,255,0) 35%)',
              }} />
          </>
        )}
      </motion.div>
    </div>
  );
}
