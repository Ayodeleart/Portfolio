'use client';

import FadeIn from './FadeIn';
import AnimatedText from './AnimatedText';
import { ContactButton } from './Buttons';

const BASE = 'https://shrug-person-78902957.figma.site/_components/v2/ebb2b8f25d8e24d5f0a5ca8af4c950de81aa2fd7/';
const DECOR = [
  { file: 'moon_icon.11395d36.png', pos: 'top-[4%] left-[1%] sm:left-[2%] md:left-[4%]', size: 'w-[120px] sm:w-[160px] md:w-[210px]', delay: 0.1, x: -80 },
  { file: 'p59_1.4659672e.png', pos: 'bottom-[8%] left-[3%] sm:left-[6%] md:left-[10%]', size: 'w-[100px] sm:w-[140px] md:w-[180px]', delay: 0.25, x: -80 },
  { file: 'lego_icon-1.703bb594.png', pos: 'top-[4%] right-[1%] sm:right-[2%] md:right-[4%]', size: 'w-[120px] sm:w-[160px] md:w-[210px]', delay: 0.15, x: 80 },
  { file: 'Group_134-1.2e04f3ce.png', pos: 'bottom-[8%] right-[3%] sm:right-[6%] md:right-[10%]', size: 'w-[130px] sm:w-[170px] md:w-[220px]', delay: 0.3, x: 80 },
];

const TEXT = "I'm a professional artist — art meets development. When I see a design, I don't see one use case, I see ten. That's the edge: creativity that turns ordinary work into something nobody else is building. I lean on AI to move faster, the same way it's made everything else in my life easier.";

export default function AboutSection() {
  return (
    <section id="about" className="relative flex min-h-screen flex-col items-center justify-center px-5 sm:px-8 md:px-10 py-20">
      {DECOR.map((d) => (
        <div key={d.file} className={`pointer-events-none absolute ${d.pos} ${d.size}`}>
          <FadeIn delay={d.delay} x={d.x} y={0} duration={0.9}>
            <img src={BASE + d.file} alt="" className="w-full" />
          </FadeIn>
        </div>
      ))}

      <div className="relative z-10 flex flex-col items-center gap-16 sm:gap-20 md:gap-24">
        <div className="flex flex-col items-center gap-10 sm:gap-14 md:gap-16">
          <FadeIn delay={0} y={40}>
            <h2 className="hero-heading text-center font-black uppercase leading-none tracking-tight" style={{ fontSize: 'clamp(3rem, 12vw, 160px)' }}>
              About me
            </h2>
          </FadeIn>
          <h3 className="max-w-[560px] text-center font-semibold uppercase leading-tight text-[#D7E2EA]" style={{ fontSize: 'clamp(1.4rem, 3.2vw, 2.4rem)' }}>
            Artist first. Developer by extension.
          </h3>
          <AnimatedText text={TEXT} className="max-w-[560px] text-center font-medium leading-relaxed text-[#D7E2EA]"
            style={{ fontSize: 'clamp(1rem, 2vw, 1.35rem)' }} />
        </div>
        <ContactButton />
      </div>
    </section>
  );
}
