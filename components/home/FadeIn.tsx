'use client';

import { motion } from 'framer-motion';
import { useMemo, type ElementType, type ReactNode } from 'react';

type Props = {
  children: ReactNode; as?: ElementType; className?: string;
  delay?: number; duration?: number; x?: number; y?: number;
};

export default function FadeIn({ children, as = 'div', className, delay = 0, duration = 0.7, x = 0, y = 30 }: Props) {
  const Component = useMemo(() => motion.create(as as 'div'), [as]);
  return (
    <Component
      className={className}
      initial={{ opacity: 0, x, y }}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={{ once: true, margin: '50px', amount: 0 }}
      transition={{ delay, duration, ease: [0.25, 0.1, 0.25, 1] }}
    >
      {children}
    </Component>
  );
}
