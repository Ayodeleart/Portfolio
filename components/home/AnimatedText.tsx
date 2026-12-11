'use client';

import { useScroll } from 'framer-motion';
import { useEffect, useRef, type CSSProperties } from 'react';

/* Letters light up as the paragraph scrolls past. The old version gave every letter its own animated value
   (hundreds of them, all updated on every scroll tick). This one keeps plain spans and writes only the few
   letters whose brightness actually changed, and does nothing while the paragraph is off screen. */
export default function AnimatedText({ text, className, style }: { text: string; className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const chars = useRef<HTMLSpanElement[]>([]);
  const last = useRef<number[]>([]);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.8', 'end 0.2'] });
  const words = text.split(' ');
  let index = 0;

  useEffect(() => {
    const n = text.length;
    const apply = (p: number) => {
      const spans = chars.current;
      for (let i = 0; i < spans.length; i++) {
        const el = spans[i];
        if (!el) continue;
        const start = Number(el.dataset.i);
        const v = Math.min(1, Math.max(0, p * n - start)); // 0 -> 1 across this letter's slice
        const o = Math.round((0.2 + 0.8 * v) * 20) / 20;  // steps of 5%
        if (last.current[i] !== o) { last.current[i] = o; el.style.opacity = String(o); }
      }
    };
    apply(scrollYProgress.get());
    return scrollYProgress.on('change', apply);
  }, [scrollYProgress, text]);

  // Characters are grouped by word so lines never break mid-word.
  return (
    <p ref={ref} className={className} style={style} aria-label={text}>
      {words.map((word, w) => {
        const start = index;
        index += word.length + 1;
        return (
          <span key={w} aria-hidden="true">
            <span className="inline-block whitespace-nowrap">
              {word.split('').map((c, i) => (
                <span key={i} data-i={start + i} ref={(el) => { if (el) chars.current[start + i] = el; }} style={{ opacity: 0.2 }}>{c}</span>
              ))}
            </span>{' '}
          </span>
        );
      })}
    </p>
  );
}
