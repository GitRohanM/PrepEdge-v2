import { Sparkles, MessagesSquare, Brain, BarChart3, ShieldCheck, Award } from "lucide-react";

const benefits = [
  { icon: Sparkles, title: "Real-time guidance", desc: "Get hints and tips in the middle of a mock interview." },
  { icon: MessagesSquare, title: "Custom feedback", desc: "Tailored to the role, level, and company you're targeting." },
  { icon: Brain, title: "Realistic mock rounds", desc: "Voice & text round simulation with no latency." },
  { icon: BarChart3, title: "Advanced analytics", desc: "Detailed score breakdown across 12+ dimensions." },
  { icon: ShieldCheck, title: "Adaptive learning", desc: "Drills adjust dynamically based on your performance." },
  { icon: Award, title: "Expert content", desc: "Curated question banks verified by actual tech interviewers." },
];

export function Benefits() {
  return (
    <section id="benefits" className="flex flex-col justify-center py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-brand animate-badge-float">Why candidates choose us</div>
          <h2 className="mt-3 text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-semibold tracking-tight">
            Built for the moments that <span className="text-gradient">decide your career</span>.
          </h2>
        </div>

        <div className="mt-8 sm:mt-10 grid gap-4 sm:gap-5 sm:grid-cols-2 lg:mt-12 lg:grid-cols-3">
          {benefits.map((b, i) => (
            <div
              key={b.title}
              className="group relative overflow-hidden glass-mesh-card p-6 shadow-soft transition-all duration-500 hover:-translate-y-1 hover:shadow-elevated"
              style={{ animation: "fade-up 0.7s ease-out both", animationDelay: `${i * 0.05}s` }}
            >
              <div className="absolute -right-12 -top-12 h-32 w-32 rounded-full bg-brand-gradient opacity-0 blur-3xl transition-opacity group-hover:opacity-25" />
              <div className="flex items-start gap-4">
                <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent text-brand transition-transform group-hover:scale-110">
                  <b.icon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold">{b.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{b.desc}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

