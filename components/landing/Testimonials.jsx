'use client';

import { useState } from 'react';
import { ArrowLeft, ArrowRight, Quote } from 'lucide-react';

const items = [
  {
    quote:
      "The AI feedback helped me identify mistakes I never noticed before. I landed my Google offer two weeks later.",
    name: "Priya Sharma",
    role: "Software Engineer · Google",
  },
  {
    quote: "Three weeks of nightly PrepEdge sessions and I walked into my Stripe loop completely calm. Got the offer.",
    name: "Marcus Chen",
    role: "Product Manager · Stripe",
  },
  {
    quote: "The speech analysis is unreal. I dropped 'um' from every other sentence to almost zero in a week.",
    name: "Ava Rodriguez",
    role: "Designer · Linear",
  },
  {
    quote:
      "Felt like having a senior engineer on call at 2am. The system design drills changed how I think about scale.",
    name: "Daniel Okafor",
    role: "Staff Engineer · Netflix",
  },
  {
    quote:
      "Behavioral was always my weak spot. PrepEdge rewired how I tell stories — and recruiters noticed immediately.",
    name: "Hana Tanaka",
    role: "PM · Airbnb",
  },
];

export function Testimonials() {
  const [index, setIndex] = useState(0);
  const { quote, name, role } = items[index];
  const move = step => setIndex((index + step + items.length) % items.length);
  return (
    <section className="wrap reviews section-block" id="testimonials" aria-label="Candidate reviews">
      <Quote fill="currentColor" size={36} />
      <figure aria-live="polite">
        <blockquote>“{quote}”</blockquote>
        <figcaption><b>{name}</b> · {role}</figcaption>
      </figure>
      <div>
        <button className="icon-action" aria-label="Previous review" onClick={() => move(-1)}><ArrowLeft size={19}/></button>
        {index + 1} / {items.length}
        <button className="icon-action" aria-label="Next review" onClick={() => move(1)}><ArrowRight size={19}/></button>
      </div>
    </section>
  );
}
