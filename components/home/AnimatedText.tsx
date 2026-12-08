'use client';

import { motion, useScroll, useTransform, type MotionValue } from 'framer-motion';
import { useRef, type CSSProperties } from 'react';

function Char({ char, progress, range }: { char: string; progress: MotionValue<number>; range: [number, number] }) {
  const opacity = useTransform(progress, range, [0.2, 1]);
  return (
    <span className="relative inline-block">
      <span className="invisible">{char}</span>
      <motion.span className="absolute left-0 top-0" style={{ opacity }}>{char}</motion.span>
    </span>
  );
}

export default function AnimatedText({ text, className, style }: { text: string; className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.8', 'end 0.2'] });
  const words = text.split(' ');
  let index = 0;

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
                <Char key={i} char={c} progress={scrollYProgress}
                  range={[(start + i) / text.length, (start + i + 1) / text.length]} />
              ))}
            </span>{' '}
          </span>
        );
      })}
    </p>
  );
}
