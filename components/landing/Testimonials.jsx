"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Star, ChevronLeft, ChevronRight } from "lucide-react";

function TestimonialAvatar({ src, name }) {
  const [error, setError] = useState(false);
  const initials = name
    ? name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .slice(0, 2)
    : "";

  if (error || !src) {
    return (
      <div className="h-9 w-9 sm:h-11 sm:w-11 md:h-12 md:w-12 rounded-full border border-slate-200/60 dark:border-white/10 bg-gradient-to-br from-blue-500/80 to-violet-600/80 text-white flex items-center justify-center font-bold text-xs sm:text-sm tracking-wide shadow-sm select-none">
        {initials}
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={name}
      width={48}
      height={48}
      onError={() => setError(true)}
      className="h-9 w-9 sm:h-11 sm:w-11 md:h-12 md:w-12 rounded-full border border-slate-200/60 dark:border-white/10 object-cover"
    />
  );
}

const items = [
  {
    quote:
      "The AI feedback helped me identify mistakes I never noticed before. I landed my Google offer two weeks later.",
    name: "Priya Sharma",
    role: "Software Engineer · Google",
    avatar: "https://i.pravatar.cc/120?img=47",
  },
  {
    quote: "Three weeks of nightly PrepEdge sessions and I walked into my Stripe loop completely calm. Got the offer.",
    name: "Marcus Chen",
    role: "Product Manager · Stripe",
    avatar: "https://i.pravatar.cc/120?img=12",
  },
  {
    quote: "The speech analysis is unreal. I dropped 'um' from every other sentence to almost zero in a week.",
    name: "Ava Rodriguez",
    role: "Designer · Linear",
    avatar: "https://i.pravatar.cc/120?img=32",
  },
  {
    quote:
      "Felt like having a senior engineer on call at 2am. The system design drills changed how I think about scale.",
    name: "Daniel Okafor",
    role: "Staff Engineer · Netflix",
    avatar: "https://i.pravatar.cc/120?img=68",
  },
  {
    quote:
      "Behavioral was always my weak spot. PrepEdge rewired how I tell stories — and recruiters noticed immediately.",
    name: "Hana Tanaka",
    role: "PM · Airbnb",
    avatar: "https://i.pravatar.cc/120?img=44",
  },
];

export function Testimonials() {
  const [i, setI] = useState(0);
  const len = items.length;

  useEffect(() => {
    const id = setInterval(() => setI((x) => (x + 1) % len), 6000);
    return () => clearInterval(id);
  }, [i, len]);

  const prev = () => setI((x) => (x - 1 + len) % len);
  const next = () => setI((x) => (x + 1) % len);

  return (
    <section id="testimonials" className="relative flex flex-col justify-center overflow-hidden py-12 sm:py-16 md:py-20">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Loved by candidates</div>
          <h2 className="mt-3 text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-semibold tracking-tight">
            Real results, <span className="text-gradient">real offers</span>.
          </h2>
        </div>

        <div className="relative mx-auto mt-8 sm:mt-10 lg:mt-12 w-full max-w-5xl">
          <div className="overflow-hidden py-8 -my-8">
            <div
              className="flex"
              style={{
                transform: `translateX(-${i * 100}%)`,
                transition: "transform 850ms cubic-bezier(0.16, 1, 0.3, 1)",
                willChange: "transform",
              }}
            >
              {items.map((t) => (
                <div key={t.name} className="w-full shrink-0 px-4 sm:px-6 md:px-8">
                  <figure className="mx-auto max-w-3xl rounded-2xl sm:rounded-3xl border border-transparent bg-card px-6 py-8 sm:px-10 sm:py-10 md:px-12 md:py-12 shadow-elevated">
                    {/* Stars */}
                    <div className="flex items-center gap-0.5 sm:gap-1 text-yellow-500">
                      {Array.from({ length: 5 }).map((_, k) => (
                        <Star key={k} className="h-3.5 w-3.5 sm:h-4 sm:w-4 fill-current" />
                      ))}
                    </div>
                    {/* Quote */}
                    <blockquote className="mt-4 sm:mt-6 md:mt-7 text-sm sm:text-base md:text-lg lg:text-xl xl:text-2xl font-display leading-relaxed tracking-tight">
                      &ldquo;{t.quote}&rdquo;
                    </blockquote>
                    {/* Author */}
                    <figcaption className="mt-5 sm:mt-7 md:mt-8 flex items-center gap-3 sm:gap-4">
                      <TestimonialAvatar src={t.avatar} name={t.name} />
                      <div>
                        <div className="text-xs sm:text-sm font-semibold">{t.name}</div>
                        <div className="text-[10px] sm:text-xs text-muted-foreground">{t.role}</div>
                      </div>
                    </figcaption>
                  </figure>
                </div>
              ))}
            </div>
          </div>

          {/* Navigation controls */}
          <div className="mt-6 sm:mt-8 flex items-center justify-center gap-3 sm:gap-4">
            <button
              onClick={prev}
              aria-label="Previous testimonial"
              className="inline-flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-soft transition-all hover:-translate-y-0.5 hover:shadow-elevated"
            >
              <ChevronLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
            <div className="flex items-center gap-1.5 sm:gap-2">
              {items.map((_, k) => (
                <button
                  key={k}
                  onClick={() => setI(k)}
                  aria-label={`Go to testimonial ${k + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    k === i ? "w-6 sm:w-8 bg-brand" : "w-1.5 bg-border"
                  }`}
                />
              ))}
            </div>
            <button
              onClick={next}
              aria-label="Next testimonial"
              className="inline-flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-soft transition-all hover:-translate-y-0.5 hover:shadow-elevated"
            >
              <ChevronRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
