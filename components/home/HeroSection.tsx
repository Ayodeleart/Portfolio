'use client';

/* The hero is a self-contained page (public/hero.html): a swinging split line over two pictures,
   the developer / artist write-up, and the About (Raven badge) and Contact pages behind its two chips.
   It is shown full-screen in an iframe so its canvas, physics and styles stay isolated from the site. */

export default function HeroSection(_props: { portraitUrl?: string | null; shots?: string[] }) {
  return (
    <section
      id="top"
      style={{ position: 'relative', width: '100%', height: '100svh', minHeight: 480, background: '#0C0C0C', overflow: 'hidden' }}
    >
      <iframe
        src="/hero.html"
        title="Raven — developer and artist"
        loading="eager"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0, display: 'block' }}
      />
    </section>
  );
}
