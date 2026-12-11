'use client';

import { useEffect, useRef, useState } from 'react';

/** The GIF only exists while the footer is near the screen, so it never animates (or blends) in the background. */
export default function FlightGif() {
  const box = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { rootMargin: '150px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={box} className="mt-6 w-full max-w-[640px]" style={{ aspectRatio: '433 / 300' }}>
      {on && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/raven-flight.gif" alt="" width={433} height={300} decoding="async"
          className="pointer-events-none h-auto w-full mix-blend-screen" />
      )}
    </div>
  );
}
