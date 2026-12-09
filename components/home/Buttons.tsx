'use client';

import { Glass } from 'glisse';

export function ContactButton() {
  return (
    <a href="#contact" className="contact-btn inline-block shrink-0 rounded-full">
      <Glass
        interactive
        variant="clear"
        className="rounded-full px-8 py-3 sm:px-10 sm:py-3.5 md:px-12 md:py-4 text-xs sm:text-sm md:text-base text-white font-medium uppercase tracking-widest"
        style={{ borderRadius: 999 }}
      >
        Contact Me
      </Glass>
    </a>
  );
}

export function LiveProjectButton({ href }: { href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="shrink-0 rounded-full border-2 border-[#D7E2EA] px-8 py-3 sm:px-10 sm:py-3.5 text-sm sm:text-base text-[#D7E2EA] font-medium uppercase tracking-widest transition-colors hover:bg-[#D7E2EA]/10"
    >
      Live Project
    </a>
  );
}
