import Link from 'next/link';
import { ArrowRight, Play, Sparkles } from 'lucide-react';
import { InterviewPreview } from './InterviewPreview';

export function Hero({ user, ctaHref }) {
  return (
    <section className="wrap intro" aria-labelledby="intro-title">
      <div className="intro-copy">
        <span className="eyebrow"><Sparkles size={17} aria-hidden="true" /> AI-powered interview prep</span>
        <h1 id="intro-title">Ace your next<br />
          <span>interview.
            <svg viewBox="0 0 426 26" fill="none" preserveAspectRatio="none" aria-hidden="true">
              <path d="M4 19C96 -1 294 -3 420 14C427 16 426 21 419 21C262 9 138 8 6 25C-1 26 -2 21 4 19Z" fill="currentColor"/>
              <path d="M51 23Q205 6 360 20" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
            </svg>
          </span>
        </h1>
        <p>Practice real interview questions by voice or text. Get a score and a specific tip to make your next answer stronger.</p>
        <div className="intro-buttons">
          <Link className="ink-button" href={ctaHref}>{user ? 'Go to dashboard' : 'Start practicing free'} <ArrowRight size={20} /></Link>
          <a href="#demo" className="ink-button outline-button"><Play size={17} fill="currentColor" /> Try a demo</a>
        </div>
      </div>
      <InterviewPreview />
    </section>
  );
}
