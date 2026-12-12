"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, User, Sparkles } from "lucide-react";
import { Card3D } from "@/components/ui/card-3d";

const fullAnswer =
  "Sure — I'm a product engineer with 4 years scaling React platforms. At Acme I led a checkout rebuild that lifted conversion 22%. I love turning ambiguous problems into measurable outcomes.";

const scores = [
  { label: "Communication", value: 8 },
  { label: "Confidence", value: 7 },
  { label: "Technical Accuracy", value: 9 },
];

const suggestions = ["Mention specific achievements", "Be more concise", "Project more confidence"];

export function InteractiveDemo() {
  const ref = useRef(null);
  const [typed, setTyped] = useState("");
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setStarted(true), { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!started) return;
    let i = 0;
    const id = setInterval(() => {
      i++;
      setTyped(fullAnswer.slice(0, i));
      if (i >= fullAnswer.length) clearInterval(id);
    }, 22);
    return () => clearInterval(id);
  }, [started]);

  return (
    <section id="demo" ref={ref} className="relative flex flex-col justify-center overflow-hidden py-16 sm:py-20">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute left-1/2 top-10 h-[420px] w-[760px] -translate-x-1/2 rounded-full bg-brand/10 blur-[120px]" />
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-brand animate-badge-float">Live demo</div>
          <h2 className="mt-3 text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-semibold tracking-tight">
            Watch the AI coach <span className="text-gradient">in action</span>.
          </h2>
          <p className="mt-3 sm:mt-4 text-sm sm:text-base text-muted-foreground">A real interview turn — question, answer, and tactical feedback in seconds.</p>
        </div>

        <div className="mt-8 sm:mt-10 grid items-stretch gap-4 sm:gap-6 lg:mt-12 lg:grid-cols-2">
          {/* Chat */}
          <Card3D className="flex h-full flex-col glass-mesh-card p-6 shadow-elevated">
            <div className="flex items-center justify-between border-b border-border/50 pb-4">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-red-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-yellow-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
              </div>
              <div className="text-xs text-muted-foreground">Behavioral · Round 1</div>
            </div>

            <div className="mt-6 flex-1 space-y-5">
              {/* AI bubble */}
              <div className="flex items-start gap-3">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-gradient text-brand-foreground shadow-soft">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="max-w-[80%] rounded-2xl rounded-tl-sm border border-border bg-background/70 px-4 py-3 text-sm leading-relaxed shadow-soft">
                  <span className="font-semibold text-foreground">AI Coach:</span>{" "}
                  <span className="text-muted-foreground">Tell me about yourself.</span>
                </div>
              </div>

              {/* User bubble with typing */}
              <div className="flex items-start justify-end gap-3">
                <div className="max-w-[80%] rounded-2xl rounded-tr-sm bg-brand-gradient px-4 py-3 text-sm leading-relaxed text-brand-foreground shadow-soft">
                  {typed}
                  {typed.length < fullAnswer.length && (
                    <span className="ml-0.5 inline-block h-4 w-[2px] translate-y-0.5 animate-pulse bg-brand-foreground" />
                  )}
                </div>
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-border bg-card text-foreground shadow-soft">
                  <User className="h-4 w-4" />
                </div>
              </div>
            </div>
          </Card3D>

          {/* Feedback */}
          <Card3D className="flex h-full flex-col glass-mesh-card p-6 shadow-elevated">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Sparkles className="h-4 w-4 text-brand" />
              Instant AI Feedback
            </div>

            <div className="mt-6 space-y-4">
              {scores.map((s, i) => (
                <div key={s.label}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">{s.label}</span>
                    <span className="font-semibold text-foreground">{s.value}/10</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-brand-gradient transition-[width] duration-1000 ease-out"
                      style={{ width: started ? `${s.value * 10}%` : "0%", transitionDelay: `${i * 0.15}s` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 glass-mesh-card p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Suggestions</div>
              <ul className="mt-3 space-y-2 text-sm">
                {suggestions.map((sg) => (
                  <li key={sg} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                    <span className="text-foreground/90">{sg}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Card3D>
        </div>
      </div>
    </section>
  );
}

