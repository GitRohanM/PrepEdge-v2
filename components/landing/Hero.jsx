import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Play, Sparkles, Star } from 'lucide-react';

export function Hero({ user, ctaHref }) {
  return (
    <section className="wrap intro">
      <div className="intro-copy">
        <span className="eyebrow"><Sparkles size={17} /> AI-powered interview prep</span>
        <h1>Ace your next<br />
          <span>interview.
            <svg viewBox="0 0 426 26" fill="none" preserveAspectRatio="none" aria-hidden="true">
              <path d="M4 19C96 -1 294 -3 420 14C427 16 426 21 419 21C262 9 138 8 6 25C-1 26 -2 21 4 19Z" fill="#ffc333"/>
              <path d="M51 23Q205 6 360 20" stroke="#ffc333" strokeWidth="3" strokeLinecap="round"/>
            </svg>
          </span>
        </h1>
        <p>Practice realistic mock interviews, get instant AI feedback, and walk into your next interview with confidence.</p>
        <div className="intro-buttons">
          <Link className="ink-button" href={ctaHref}>{user ? 'Go to dashboard' : 'Start practicing free'} <ArrowRight size={20} /></Link>
          <a href="#demo" className="ink-button outline-button"><Play size={17} fill="currentColor" /> Try a demo</a>
        </div>
        <div className="candidate-proof">
          <Image src="/landing/candidates.webp" width={126} height={42} alt="" unoptimized />
          <div>
            <span className="flex gap-0.5" aria-hidden="true">
              {Array.from({ length: 5 }, (_, index) => <Star key={index} size={17} strokeWidth={1.8} color="#201923" fill="#ffc331" />)}
            </span>
            <p>Join <strong>12,000+</strong> candidates</p>
          </div>
        </div>
      </div>
      <Image className="intro-art" alt="A smiling candidate answering a mock interview question at his laptop"
        src="/landing/interview-coach.webp" width={1402} height={1122} priority unoptimized />
    </section>
  );
}
