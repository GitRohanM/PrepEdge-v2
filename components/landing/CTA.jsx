import Link from 'next/link';
import { ArrowRight, Sparkle } from 'lucide-react';

export function CTA({ user, ctaHref }) {
  return (
    <section className="wrap final-invite">
      <Sparkle aria-hidden="true" fill="#ffce44" size={54} />
      <h2>Ready for your next interview?</h2>
      <Link className="ink-button" href={ctaHref}>{user ? 'Go to dashboard' : 'Start practicing free'} <ArrowRight size={19} /></Link>
      <Sparkle aria-hidden="true" fill="#acf0c6" size={40} />
    </section>
  );
}
