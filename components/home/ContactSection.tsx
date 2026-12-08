const LABELS: Record<string, string> = { x: 'X', instagram: 'Instagram', whatsapp: 'WhatsApp', facebook: 'Facebook' };

export default function ContactSection({ links }: { links: { platform: string; url: string }[] }) {
  return (
    <footer id="contact" className="relative z-10 flex flex-col items-center gap-6 bg-[#0C0C0C] overflow-hidden px-3 py-16 text-[#D7E2EA]">
      <h2 className="hero-heading font-black uppercase leading-none" style={{ fontSize: 'clamp(2.5rem, 8vw, 96px)' }}>
        Contact
      </h2>
      <div className="flex flex-wrap justify-center gap-6">
        {links.filter((l) => l.url).map((l) => (
          <a key={l.platform} href={l.url} target="_blank" rel="noopener noreferrer"
            className="text-sm font-medium uppercase tracking-widest hover:opacity-70">
            {LABELS[l.platform] || l.platform}
          </a>
        ))}
      </div>
      <p aria-hidden="true" className="hero-heading mt-10 w-full select-none text-center font-black uppercase leading-[0.85] tracking-tight"
        style={{ fontSize: '21.5vw' }}>
        Octopus<br />Fur
      </p>
      <span className="text-sm font-light opacity-40">© {new Date().getFullYear()} Octopus Fur</span>
    </footer>
  );
}
