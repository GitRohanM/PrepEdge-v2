"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Footer } from "@/components/landing/Footer";
import { Navbar } from "@/components/landing/Navbar";
import { useState, useEffect, useCallback, useRef } from "react";
import { UnifiedBackground } from "@/components/ui/unified-background";
import { Card3D } from "@/components/ui/card-3d";
import { motion, AnimatePresence } from "framer-motion";
import { Check, X, ChevronDown, ShieldCheck, Sparkles, Star } from "lucide-react";
import toast from "react-hot-toast";
import { PLANS } from "@/lib/plans";

const PLAN_CARDS = [
  {
    id: "free",
    name: "Free",
    price: { monthly: 0, annual: 0 },
    badge: null,
    desc: "Perfect for getting started and exploring the platform.",
    cta: "Get Started Free",
    highlight: false,
    features: [
      { label: "5 mock interviews / month", yes: true },
      { label: "Basic AI feedback", yes: true },
      { label: "Resume upload (3 / month)", yes: true },
      { label: "AI Coach (10 messages/day)", yes: true },
      { label: "Job board access", yes: true },
      { label: "Community access", yes: true },
      { label: "Unlimited mock interviews", yes: false },
      { label: "Unlimited resume analyses", yes: false },
      { label: "AI Coach with memory", yes: false },
      { label: "AI-generated study plans", yes: false },
      { label: "Performance analytics", yes: false },
      { label: "Expert session booking", yes: false },
      { label: "Priority support", yes: false },
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: { monthly: PLANS.pro.price.monthly, annual: Math.round(PLANS.pro.price.annual / 12) },
    annualTotal: PLANS.pro.price.annual,
    badge: "Most Popular",
    desc: "For serious job seekers who want the full preparation experience.",
    cta: "Get Pro",
    highlight: true,
    features: [
      { label: "5 mock interviews / month", yes: true },
      { label: "Basic AI feedback", yes: true },
      { label: "Resume upload (3 / month)", yes: true },
      { label: "AI Coach (10 messages/day)", yes: true },
      { label: "Job board access", yes: true },
      { label: "Community access", yes: true },
      { label: "Unlimited mock interviews", yes: true },
      { label: "Unlimited resume analyses", yes: true },
      { label: "AI Coach with memory", yes: true },
      { label: "AI-generated study plans", yes: true },
      { label: "Performance analytics", yes: true },
      { label: "Expert session booking", yes: false },
      { label: "Priority support", yes: false },
    ],
  },
  {
    id: "elite",
    name: "Elite",
    price: { monthly: PLANS.elite.price.monthly, annual: Math.round(PLANS.elite.price.annual / 12) },
    annualTotal: PLANS.elite.price.annual,
    badge: "Best Results",
    desc: "For those who want expert guidance and maximum placement success.",
    cta: "Get Elite Access",
    highlight: false,
    features: [
      { label: "5 mock interviews / month", yes: true },
      { label: "Basic AI feedback", yes: true },
      { label: "Resume upload (3 / month)", yes: true },
      { label: "AI Coach (10 messages/day)", yes: true },
      { label: "Job board access", yes: true },
      { label: "Community access", yes: true },
      { label: "Unlimited mock interviews", yes: true },
      { label: "Unlimited resume analyses", yes: true },
      { label: "AI Coach with memory", yes: true },
      { label: "AI-generated study plans", yes: true },
      { label: "Performance analytics", yes: true },
      { label: "20% off expert session bookings", yes: true },
      { label: "Priority support", yes: true },
    ],
  },
];

const faqs = [
  {
    q: "Can I switch plans anytime?",
    a: "Yes — you can upgrade at any time. The new plan starts immediately, and any remaining time on your current plan is added to your new expiry date.",
  },
  {
    q: "How does billing work?",
    a: "Pro and Elite are paid one-time per cycle (monthly or annual). When your plan expires, you simply renew — there are no automatic charges to worry about.",
  },
  {
    q: "What payment methods do you accept?",
    a: "We accept all major credit/debit cards, UPI, net banking, and wallets via Razorpay (India's leading payment gateway).",
  },
  {
    q: "What happens if I cancel?",
    a: "You'll keep full access to your paid features until the end of your current billing period. After that, your account moves back to the Free plan automatically.",
  },
  {
    q: "Is the resume analysis really unlimited on Pro?",
    a: "Yes. Free users get 3 resume analyses per month; Pro and Elite users have no monthly cap.",
  },
  {
    q: "What's the difference between Pro and Elite?",
    a: "Pro unlocks unlimited interviews, resume analyses, study plans and AI Coach memory. Elite adds priority support and 20% off all expert mock-interview sessions.",
  },
];

function loadRazorpayScript() {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") return reject(new Error("SSR"));
    if (window.Razorpay) return resolve();
    const existing = document.querySelector("script[data-prepedge-razorpay]");
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("Failed to load Razorpay")));
      return;
    }
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.async = true;
    s.dataset.prepedgeRazorpay = "1";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Failed to load Razorpay"));
    document.head.appendChild(s);
  });
}

const springEase = [0.16, 1, 0.3, 1];

export default function PricingPage() {
  const router = useRouter();
  const [annual, setAnnual] = useState(false);
  const [openFaq, setOpenFaq] = useState(null);
  const [me, setMe] = useState(null);
  const [busyPlan, setBusyPlan] = useState(null);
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

  useEffect(() => {
    fetch("/api/users/me", { credentials: "include", cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d?.success) setMe(d.user);
      })
      .catch(() => {});
  }, []);

  const handleCheckout = useCallback(
    async (planId) => {
      if (planId === "free") {
        router.push("/signup");
        return;
      }

      if (!me) {
        router.push(`/login?next=${encodeURIComponent("/pricing")}`);
        return;
      }
      if (me.accountType && me.accountType !== "student") {
        toast.error("Subscription plans are available for student accounts only.");
        return;
      }

      const billingCycle = annual ? "annual" : "monthly";
      setBusyPlan(planId);

      try {
        await loadRazorpayScript();

        const res = await fetch("/api/subscriptions/order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ plan: planId, billingCycle }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.message || "Could not start checkout");

        const rzp = new window.Razorpay({
          key: data.keyId,
          order_id: data.order.id,
          amount: data.order.amount,
          currency: data.order.currency,
          name: "PrepEdge",
          description: `${data.planName} plan — ${billingCycle}`,
          prefill: {
            name: me.name || "",
            email: me.email || "",
            contact: me.phone || "",
          },
          theme: { color: "#3b82f6" },
          modal: {
            ondismiss: () => setBusyPlan(null),
          },
          handler: async (response) => {
            try {
              const verifyRes = await fetch("/api/subscriptions/verify", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                }),
              });
              const verifyData = await verifyRes.json();
              if (!verifyRes.ok || !verifyData.success) {
                throw new Error(verifyData.message || "Verification failed");
              }
              toast.success(`${verifyData.name} plan activated. Welcome aboard!`);
              router.push("/dashboard/billing");
            } catch (err) {
              toast.error(err.message || "Could not verify payment.");
            } finally {
              setBusyPlan(null);
            }
          },
        });
        rzp.on("payment.failed", (resp) => {
          toast.error(resp?.error?.description || "Payment failed. Please try again.");
          setBusyPlan(null);
        });
        rzp.open();
      } catch (err) {
        toast.error(err.message || "Could not start checkout.");
        setBusyPlan(null);
      }
    },
    [annual, me, router]
  );

  const isCurrent = (planId) => {
    if (!me) return false;
    return (me?.planSummary?.plan || "free") === planId;
  };

  const content = (
    <div className="w-full flex flex-col justify-start min-h-screen">
      <Navbar user={me} />

      {/* Hero */}
      <section className="px-6 pt-12 pb-6 text-center relative z-10">
        <div className="mb-6 inline-flex items-center gap-2.5 rounded-full border border-blue-100/80 bg-white/60 px-4 py-1.5 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-white/5 animate-badge-float">
          <span className="text-[11px] font-bold uppercase tracking-widest text-brand">
            Simple, transparent pricing
          </span>
        </div>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-[44px] dark:text-white leading-tight">
          Invest in your career.<br />
          <span className="text-gradient">Land your dream job.</span>
        </h1>
        <p className="mt-4 text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
          Start free, upgrade when you&apos;re ready. No hidden fees, cancel anytime.
        </p>

        {/* Billing Toggle */}
        <div className="mt-6 mb-2 inline-flex items-center gap-2 rounded-xl border border-border bg-white/40 p-1 shadow-soft backdrop-blur-md dark:border-white/10 dark:bg-white/[0.02] transition-all">
          <button
            onClick={() => setAnnual(false)}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-all ${
              !annual
                ? "bg-white text-slate-900 shadow-soft dark:bg-white/15 dark:text-white"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Monthly
          </button>
          <button
            onClick={() => setAnnual(true)}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-all flex items-center gap-1.5 ${
              annual
                ? "bg-white text-slate-900 shadow-soft dark:bg-white/15 dark:text-white"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Annual
            <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[9px] font-bold text-emerald-600 dark:text-emerald-400">
              Save 20%
            </span>
          </button>
        </div>
      </section>

      {/* Pricing Cards Grid */}
      <section className="w-full border-t border-border/30 pt-8 pb-10 sm:pt-10 sm:pb-12 relative z-10">
        <div className="max-w-6xl mx-auto px-6 w-full">
          <div className="grid gap-8 md:grid-cols-3 items-stretch w-full">
            {PLAN_CARDS.map((plan) => {
              const current = isCurrent(plan.id);
              const isBusy = busyPlan === plan.id;
              const ctaLabel = current ? "Current plan" : isBusy ? "Opening checkout…" : plan.cta;

              return (
                <div key={plan.id} className="h-full">
                  <Card3D
                    className={`glass-mesh-card p-6 flex flex-col relative h-full w-full ${
                      plan.highlight
                        ? "border-2 border-brand bg-brand/[0.03] dark:bg-brand/[0.05] shadow-glow"
                        : "border-border bg-card/60 shadow-elevated"
                    }`}
                  >
                    {plan.badge && (
                      <span
                        className={`absolute top-5 right-6 rounded-full px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                          plan.highlight
                            ? "bg-brand/10 text-brand dark:bg-brand/20"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {plan.badge}
                      </span>
                    )}

                    <div className="mb-6">
                      <div
                        className={`text-[11px] font-bold uppercase tracking-wider ${
                          plan.highlight ? "text-brand" : "text-muted-foreground"
                        }`}
                      >
                        {plan.name}
                      </div>

                      <div className="mt-3 flex items-baseline gap-1">
                        {plan.price.monthly === 0 ? (
                          <span className="text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
                            Free
                          </span>
                        ) : (
                          <>
                            <span className="text-lg font-semibold text-slate-400 dark:text-slate-500">₹</span>
                            <span className="text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
                              {annual ? plan.price.annual : plan.price.monthly}
                            </span>
                            <span className="text-xs font-medium text-muted-foreground">/mo</span>
                          </>
                        )}
                      </div>

                      {annual && plan.price.monthly > 0 && (
                        <div className="mt-1 text-[11px] text-muted-foreground">
                          Billed ₹{plan.annualTotal}/year
                        </div>
                      )}
                      <p className="mt-3 text-[13px] text-muted-foreground leading-relaxed min-h-[40px]">
                        {plan.desc}
                      </p>
                    </div>

                    <button
                      onClick={() => !current && !isBusy && handleCheckout(plan.id)}
                      disabled={current || isBusy}
                      className={`w-full py-2.5 px-5 rounded-full font-bold text-[13px] transition-all shadow-md ${
                        current
                          ? "bg-slate-200/50 text-slate-400 dark:bg-white/5 dark:text-zinc-600 cursor-not-allowed"
                          : plan.highlight
                          ? "glass-mesh-btn bg-brand text-white hover:bg-blue-600 shadow-lg hover:shadow-blue-500/20"
                          : "glass-mesh-btn bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:scale-[1.03]"
                      }`}
                    >
                      {ctaLabel}
                    </button>

                    <div className="my-6 border-t border-border/50" />

                    <ul className="space-y-3.5 text-[13px] flex-1">
                      {plan.features.map((f) => (
                        <li key={f.label} className="flex items-start gap-3">
                          <span
                            className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] ${
                              f.yes
                                ? "bg-brand/10 text-brand dark:bg-brand/20"
                                : "bg-muted text-muted-foreground/30"
                            }`}
                          >
                            {f.yes ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                          </span>
                          <span className={f.yes ? "text-foreground font-medium" : "text-muted-foreground/50"}>
                            {f.label}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </Card3D>
                </div>
              );
            })}
          </div>

          {/* Payment secure notice */}
          <div className="mt-8 text-center text-xs text-muted-foreground">
            Secure payments via Razorpay · UPI, cards, net banking & wallets supported
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="w-full border-t border-border/30 py-10 sm:py-12 relative z-10">
        <div className="max-w-3xl mx-auto px-6 w-full">
          <div className="text-center mb-8">
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand animate-badge-float">
              FAQ
            </div>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-[32px]">
              Frequently asked <span className="text-gradient">questions</span>.
            </h2>
          </div>

          <div className="flex flex-col items-center gap-3 w-full">
            {faqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <motion.div
                  key={faq.q}
                  layout
                  animate={{
                    width: isOpen ? "100%" : "92%",
                    boxShadow: isOpen ? "var(--shadow-elevated)" : "var(--shadow-soft)",
                  }}
                  transition={{
                    layout: { duration: 0.4, ease: springEase },
                    width: { duration: 0.4, ease: springEase },
                    boxShadow: { duration: 0.35 },
                  }}
                  className="overflow-hidden glass-mesh-card px-6"
                  style={{ width: isOpen ? "100%" : "92%" }}
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between py-4 text-left text-sm font-semibold hover:no-underline focus:outline-none cursor-pointer"
                  >
                    <span className="text-slate-900 dark:text-white">{faq.q}</span>
                    <motion.span
                      animate={{ rotate: isOpen ? 180 : 0 }}
                      transition={{ duration: 0.3, ease: springEase }}
                      className="flex shrink-0 text-muted-foreground"
                    >
                      <ChevronDown className="h-4 w-4" />
                    </motion.span>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{
                          height: "auto",
                          opacity: 1,
                          transition: {
                            height: { duration: 0.35, ease: springEase },
                            opacity: { duration: 0.25, delay: 0.05 },
                          },
                        }}
                        exit={{
                          height: 0,
                          opacity: 0,
                          transition: {
                            height: { duration: 0.3, ease: springEase },
                            opacity: { duration: 0.15 },
                          },
                        }}
                      >
                        <div className="pb-4 text-[13px] leading-relaxed text-slate-600 dark:text-zinc-400">
                          {faq.a}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bottom CTA Card */}
      <section className="w-full border-t border-border/30 py-10 sm:py-12 relative z-10">
        <div className="max-w-4xl mx-auto px-6 w-full">
          <div className="glass-mesh-card p-8 md:p-10 text-center shadow-glow">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-4xl text-slate-900 dark:text-white leading-tight">
              Start preparing today — it&apos;s <span className="text-gradient">free</span>.
            </h2>
            <p className="mt-3 text-sm text-muted-foreground max-w-md mx-auto">
              No credit card required. Upgrade anytime as you grow.
            </p>
            <div className="mt-6">
              <Link
                href="/signup"
                className="inline-flex items-center justify-center glass-mesh-btn bg-[#3b82f6] text-white hover:bg-blue-600 font-bold px-6 py-2.5 rounded-full transition-all shadow-lg hover:shadow-blue-500/20 text-sm"
              >
                Get Started Free →
              </Link>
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
