'use client';

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

// Registering more than once is harmless (GSAP no-ops on repeat registration)
// but this keeps every component importing from one place instead of each
// pulling in ScrollTrigger separately.
if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

export { gsap, ScrollTrigger };
