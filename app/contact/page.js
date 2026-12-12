"use client";

import { useState, useEffect, useRef } from "react";
import { Footer } from "@/components/landing/Footer";
import { Navbar } from "@/components/landing/Navbar";
import { UnifiedBackground } from "@/components/ui/unified-background";
import { MessageSquare, Bug, Sparkles, Users, Mail, Clock, Calendar, CheckCircle, ArrowRight } from "lucide-react";

const TYPES = [
  {
    value: "General Inquiry",
    icon: <MessageSquare className="h-4 w-4" />,
    desc: "Questions about PrepEdge",
  },
  {
    value: "Bug Report",
    icon: <Bug className="h-4 w-4" />,
    desc: "Found a technical issue?",
  },
  {
    value: "Feature Request",
    icon: <Sparkles className="h-4 w-4" />,
    desc: "Idea to improve PrepEdge?",
  },
  {
    value: "Collaboration",
    icon: <Users className="h-4 w-4" />,
    desc: "Partnership proposal",
  },
];

function validateEmail(email) {
  return /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/.test(email.trim());
}

function Field({ label, required, error, children }) {
  return (
    <div className="flex flex-col gap-1.5 w-full text-left">
      <label
        className={`text-[10px] font-bold uppercase tracking-wider ${
          error ? "text-red-500" : "text-slate-500 dark:text-zinc-400"
        }`}
      >
        {label}
        {required && <span className="text-brand ml-1">*</span>}
      </label>
      {children}
      {error && (
        <span className="text-xs text-red-500 flex items-center gap-1 mt-0.5 font-medium">
          <svg
            width="10"
            height="10"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            viewBox="0 0 24 24"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          {error}
        </span>
      )}
    </div>
  );
}

export default function ContactPage() {
  const [form, setForm] = useState({ name: "", email: "", type: "General Inquiry", subject: "", message: "" });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [mounted, setMounted] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains("dark"));
    setMounted(true);
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains("dark"));
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (containerRef.current) {
        containerRef.current.style.setProperty("--spotlight-x", `${e.clientX}px`);
        containerRef.current.style.setProperty("--spotlight-y", `${e.clientY}px`);
      }
    };
    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  const set = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (fieldErrors[k]) setFieldErrors((fe) => ({ ...fe, [k]: "" }));
  };

  const validate = () => {
    const errs = {};
    if (!form.name.trim()) errs.name = "Name is required";
    if (!form.email.trim()) errs.email = "Email is required";
    else if (!validateEmail(form.email)) errs.email = "Enter a valid email";
    if (!form.message.trim()) errs.message = "Message is required";
    else if (form.message.trim().length < 10) errs.message = "Message must be at least 10 characters";
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setSending(true);
    setError("");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (data.success) setSent(true);
      else setError(data.message || "Something went wrong. Please try again.");
    } catch {
      setError("Network error. Please try again.");
    }
    setSending(false);
  };

  const content = (
    <div className="w-full flex flex-col justify-start min-h-screen">
      <Navbar />

      {/* Hero */}
      <section className="px-6 pt-12 pb-6 text-center relative z-10">
        <div className="mb-4 inline-flex items-center gap-2.5 rounded-full border border-blue-100/80 bg-white/60 px-4 py-1.5 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-white/5 animate-badge-float">
          <span className="text-[11px] font-bold uppercase tracking-widest text-brand">
            ✦ Get In Touch
          </span>
        </div>
        <h1 className="text-4xl font-semibold tracking-tight text-slate-900 sm:text-6xl dark:text-white leading-tight">
          How can we <span className="text-gradient">help</span>?
        </h1>
        <p className="mt-4 text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
          Have a question, found a bug, or want to collaborate? We respond within 24 hours.
        </p>
      </section>

      {/* Unified Contact Console */}
      <section className="w-full border-t border-border/30 py-10 sm:py-12 relative z-10">
        <div className="max-w-5xl mx-auto px-6 w-full">
          <div className="grid overflow-hidden rounded-[32px] border border-border bg-card/60 shadow-elevated backdrop-blur-md dark:border-white/10 dark:bg-slate-900/40 lg:grid-cols-12 w-full">
          
          {/* Left Panel: visual sidebar */}
          <div className="lg:col-span-5 bg-gradient-to-br from-brand/10 to-brand/5 dark:from-brand/20 dark:to-transparent p-8 sm:p-10 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-border/30 rounded-t-[32px] lg:rounded-r-none lg:rounded-l-[32px] relative overflow-hidden">
            <div className="relative z-10 space-y-8">
              <div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">Contact Info</h3>
                <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                  We look forward to hearing from you. Select a category on the right to start your message.
                </p>
              </div>

              {/* Support Info Rows */}
              <div className="space-y-5">
                {[
                  {
                    icon: <Clock className="h-4.5 w-4.5" />,
                    label: "Response time",
                    value: "Within 24 hours",
                    desc: "Usually much faster",
                  },
                  {
                    icon: <Calendar className="h-4.5 w-4.5" />,
                    label: "Support hours",
                    value: "Mon–Sat, 9am–6pm IST",
                    desc: "India Standard Time",
                  },
                  {
                    icon: <Mail className="h-4.5 w-4.5" />,
                    label: "Direct Email",
                    value: "prepedge.app@gmail.com",
                    desc: "For general inquiries",
                  },
                ].map((item, idx) => (
                  <div key={idx} className="flex gap-4">
                    <div className="h-9 w-9 rounded-xl bg-brand/10 text-brand flex items-center justify-center shrink-0 border border-brand/10 shadow-sm">
                      {item.icon}
                    </div>
                    <div>
                      <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest leading-none">
                        {item.label}
                      </div>
                      {item.label === "Direct Email" ? (
                        <a
                          href={`mailto:${item.value}`}
                          className="text-sm font-semibold text-slate-800 dark:text-slate-200 mt-1 hover:text-brand hover:underline transition-colors block"
                        >
                          {item.value}
                        </a>
                      ) : (
                        <div className="text-sm font-semibold text-slate-800 dark:text-slate-200 mt-1">
                          {item.value}
                        </div>
                      )}
                      <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                        {item.desc}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Glowing Accent Orb */}
            <div className="absolute -bottom-16 -left-16 w-44 h-44 rounded-full bg-brand/10 dark:bg-brand/20 filter blur-3xl pointer-events-none" />
          </div>

          {/* Right Panel: Form area */}
          <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center w-full">
            {sent ? (
              <div className="text-center py-6">
                <div className="w-16 h-16 rounded-full bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-500 flex items-center justify-center mx-auto mb-6 border border-emerald-500/20 shadow-glow">
                  <CheckCircle className="h-8 w-8 stroke-[2.5]" />
                </div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                  Message Sent!
                </h2>
                <p className="mt-3 text-sm text-muted-foreground leading-relaxed max-w-sm mx-auto">
                  Thank you for reaching out. We have received your message and will get back to you shortly.
                </p>
                <button
                  onClick={() => {
                    setSent(false);
                    setForm({ name: "", email: "", type: "General Inquiry", subject: "", message: "" });
                  }}
                  className="mt-8 inline-flex items-center justify-center glass-mesh-btn bg-brand text-white hover:bg-blue-600 font-bold px-8 py-3 rounded-full transition-all shadow-lg hover:shadow-blue-500/20 text-sm cursor-pointer"
                >
                  Send Another Message
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                {error && (
                  <div className="flex items-center gap-2.5 bg-red-500/10 border border-red-500/20 text-red-500 text-sm rounded-xl px-4 py-3 font-medium">
                    <svg
                      width="14"
                      height="14"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      viewBox="0 0 24 24"
                    >
                      <circle cx="12" cy="12" r="10" />
                      <line x1="12" y1="8" x2="12" y2="12" />
                      <line x1="12" y1="16" x2="12.01" y2="16" />
                    </svg>
                    {error}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                  {/* Category Chip Selector */}
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                      How can we help?
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {TYPES.map((t) => {
                        const isSelected = form.type === t.value;
                        return (
                          <button
                            key={t.value}
                            onClick={() => set("type", t.value)}
                            type="button"
                            className={`px-4 py-2 rounded-full border text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                              isSelected
                                ? "border-brand bg-brand text-white shadow-soft"
                                : "border-border bg-background/50 hover:bg-background/80 text-muted-foreground hover:text-foreground dark:border-white/10 dark:bg-zinc-900/50"
                            }`}
                          >
                            {t.icon}
                            {t.value}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field label="Your Name" required error={fieldErrors.name}>
                      <input
                        value={form.name}
                        onChange={(e) => set("name", e.target.value)}
                        placeholder="Enter name"
                        className="w-full rounded-xl border border-border/80 bg-background/50 px-4 py-2.5 text-sm outline-none transition-all focus:border-brand focus:ring-4 focus:ring-brand/10 dark:bg-slate-900/40 dark:border-white/10"
                      />
                    </Field>
                    <Field label="Email Address" required error={fieldErrors.email}>
                      <input
                        value={form.email}
                        onChange={(e) => set("email", e.target.value)}
                        placeholder="you@example.com"
                        className="w-full rounded-xl border border-border/80 bg-background/50 px-4 py-2.5 text-sm outline-none transition-all focus:border-brand focus:ring-4 focus:ring-brand/10 dark:bg-slate-900/40 dark:border-white/10"
                      />
                    </Field>
                  </div>

                  <Field label="Subject">
                    <input
                      value={form.subject}
                      onChange={(e) => set("subject", e.target.value)}
                      placeholder="What is this about?"
                      className="w-full rounded-xl border border-border/80 bg-background/50 px-4 py-2.5 text-sm outline-none transition-all focus:border-brand focus:ring-4 focus:ring-brand/10 dark:bg-slate-900/40 dark:border-white/10"
                    />
                  </Field>

                  <Field label="Message" required error={fieldErrors.message}>
                    <textarea
                      value={form.message}
                      onChange={(e) => set("message", e.target.value)}
                      placeholder={
                        form.type === "Bug Report"
                          ? "Describe the bug: what happened, what you expected, steps to reproduce..."
                          : form.type === "Feature Request"
                          ? "Describe the feature and how it would help..."
                          : form.type === "Collaboration"
                          ? "Tell us about yourself and your collaboration idea..."
                          : "How can we help you today?"
                      }
                      rows={4}
                      className="w-full rounded-xl border border-border/80 bg-background/50 px-4 py-2.5 text-sm outline-none transition-all focus:border-brand focus:ring-4 focus:ring-brand/10 dark:bg-slate-900/40 dark:border-white/10 resize-y min-h-[100px]"
                    />
                  </Field>

                  <button
                    type="submit"
                    disabled={sending}
                    className="w-full glass-mesh-btn bg-brand text-white hover:bg-blue-600 font-bold py-3.5 rounded-full transition-all shadow-lg hover:shadow-blue-500/20 text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {sending ? "Sending..." : "Send Message"}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
      </section>

      <Footer />
    </div>
  );

  if (!mounted) {
    return <div className="w-full min-h-screen bg-transparent" />;
  }

  return (
    <UnifiedBackground
      ref={containerRef}
      isDark={isDark}
      className="relative overflow-hidden pt-20 spotlight-container transition-opacity duration-300 opacity-100"
    >
      {content}
    </UnifiedBackground>
  );
}
