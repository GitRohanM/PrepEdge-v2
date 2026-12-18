'use client';

import { useState } from 'react';
import { ArrowLeft, ArrowRight, Quote } from 'lucide-react';
import { testimonials } from './testimonialData';

export function Testimonials() {
  const [index, setIndex] = useState(0);
  if (!testimonials.length) return null;
  const { quote, attribution, placeholder } = testimonials[index];
  const move = step => setIndex(i => (i + step + testimonials.length) % testimonials.length);
  return (
    <section className="wrap reviews section-block" id="testimonials" aria-label="Testimonials">
      <Quote fill="currentColor" size={36} aria-hidden="true" />
      <figure aria-live="polite" aria-atomic="true">
        {placeholder && <span className="kicker">Placeholder testimonial</span>}
        <blockquote>“{quote}”</blockquote>
        <figcaption>{attribution}</figcaption>
      </figure>
      {testimonials.length > 1 && (
        <div>
          <button className="icon-action" aria-label="Previous testimonial" onClick={() => move(-1)}><ArrowLeft size={19}/></button>
          {index + 1} / {testimonials.length}
          <button className="icon-action" aria-label="Next testimonial" onClick={() => move(1)}><ArrowRight size={19}/></button>
        </div>
      )}
    </section>
  );
}
