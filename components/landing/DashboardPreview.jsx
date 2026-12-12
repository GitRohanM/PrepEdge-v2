import { MessagesSquare, BarChart3, TrendingUp, FileText, Check } from "lucide-react";
import { Card3D } from "@/components/ui/card-3d";

export function DashboardPreview() {
  return (
    <section id="product" className="relative overflow-hidden py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-brand animate-badge-float">Inside PrepEdge</div>
          <h2 className="mt-3 text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-semibold tracking-tight">
            One workspace for <span className="text-gradient">every prep moment</span>.
          </h2>
          <p className="mt-3 sm:mt-4 text-sm sm:text-base text-muted-foreground">
            Practice, analytics, progress, and resume tools — all stitched into one quiet workspace.
          </p>
        </div>

        <div className="relative mx-auto mt-12 sm:mt-20 grid max-w-6xl gap-4 sm:gap-6 lg:grid-cols-12">
          {/* Interview preview - large */}
          <Card className="col-span-12 lg:col-span-7 lg:row-span-2" delay={0}>
            <CardHeader icon={<MessagesSquare className="h-4 w-4" />} title="Interview session" subtitle="Behavioral · Round 2" />
            <div className="mt-6 space-y-3 text-sm">
              <Bubble who="ai">Walk me through a project where you owned the outcome.</Bubble>
              <Bubble who="me">At Stripe, I led the migration of our billing pipeline to event-driven workers…</Bubble>
              <Bubble who="ai">Great — quantify the impact in one line.</Bubble>
            </div>
            <div className="mt-6 flex flex-wrap gap-2 items-center justify-between rounded-2xl border border-border bg-background/60 px-4 py-3 text-xs">
              <span className="text-muted-foreground">Live transcription</span>
              <span className="flex items-center gap-1.5 font-semibold text-brand">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand" />
                Recording
              </span>
            </div>
          </Card>

          {/* Analytics */}
          <Card className="col-span-12 md:col-span-6 lg:col-span-5" delay={0.1}>
            <CardHeader icon={<BarChart3 className="h-4 w-4" />} title="Analytics" subtitle="Last 7 sessions" />
            <div className="mt-6 flex items-end gap-2">
              {[40, 55, 48, 70, 62, 82, 91].map((h, i) => (
                <div key={i} className="flex-1">
                  <div className="rounded-md bg-brand-gradient transition-all" style={{ height: `${h}px`, opacity: 0.5 + i * 0.08 }} />
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Avg. score</span>
              <span className="font-semibold text-foreground">8.4 / 10 ↑ 22%</span>
            </div>
          </Card>

          {/* Progress */}
          <Card className="col-span-12 md:col-span-6 lg:col-span-5" delay={0.2}>
            <CardHeader icon={<TrendingUp className="h-4 w-4" />} title="Progress" subtitle="Weak spots improving" />
            <ul className="mt-5 space-y-3 text-sm">
              {[
                { label: "System design", v: 86 },
                { label: "Behavioral STAR", v: 74 },
                { label: "Algorithms", v: 62 },
              ].map((p) => (
                <li key={p.label}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="text-muted-foreground">{p.label}</span>
                    <span className="font-semibold text-foreground">{p.v}%</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${p.v}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          {/* Resume upload */}
          <Card className="col-span-12" delay={0.3}>
            <CardHeader icon={<FileText className="h-4 w-4" />} title="Resume" subtitle="Auto-matched to your target role" />
            <div className="mt-6 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="grid h-12 w-12 place-items-center rounded-xl bg-accent text-brand">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-semibold">resume_2026.pdf</div>
                  <div className="text-xs text-muted-foreground">142 KB · Matched to Senior PM at Stripe</div>
                </div>
              </div>
              <div className="flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <Check className="h-3.5 w-3.5" /> 94% match
              </div>
            </div>
          </Card>
        </div>
      </div>
    </section>
  );
}

function Card({ children, className = "", delay = 0 }) {
  return (
    <div
      className={`h-full ${className}`}
      style={{ animation: "fade-up 0.8s ease-out both", animationDelay: `${delay}s` }}
    >
      <Card3D className="group glass-mesh-card p-6 shadow-elevated hover:shadow-glow h-full w-full flex flex-col">
        {children}
      </Card3D>
    </div>
  );
}

function CardHeader({ icon, title, subtitle }) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent text-brand">{icon}</span>
        <span className="text-sm font-semibold">{title}</span>
      </div>
      <span className="text-xs text-muted-foreground">{subtitle}</span>
    </div>
  );
}

function Bubble({ who, children }) {
  const isAi = who === "ai";
  return (
    <div className={`flex ${isAi ? "" : "justify-end"}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-soft ${
          isAi
            ? "rounded-tl-sm border border-border bg-background/70 text-foreground"
            : "rounded-tr-sm bg-brand-gradient text-brand-foreground"
        }`}
      >
        {children}
      </div>
    </div>
  );
}

