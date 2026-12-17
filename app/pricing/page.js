'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useCallback } from 'react';
import { Check, ShieldCheck, Sprout, Zap, Crown } from 'lucide-react';
import toast from 'react-hot-toast';
import { PLANS, PLAN_LIMITS } from '@/lib/plans';
import { Navbar, useVisitor } from '@/components/landing/Navbar';
import { Footer } from '@/components/landing/Footer';
import { QuestionList } from '@/components/landing/FAQ';

const free = PLAN_LIMITS.free;
const plans = [
  {
    ...PLANS.free, Icon: Sprout, color: '#b0eecb', cta: 'Get started free',
    features: [free.interviewsPerMonth + ' mock interviews per month', free.resumeAnalysesPerMonth + ' resume analyses per month',
      free.coachMessagesPerDay + ' AI coach messages a day', 'Feedback on each answer', 'Job board and community'],
  },
  {
    ...PLANS.pro, Icon: Zap, color: '#ffdc73', cta: 'Get Pro',
    features: ['Everything in Free', 'Unlimited mock interviews', 'Unlimited resume analyses', 'Unlimited AI coach with memory',
      'Personalized study plans', 'Advanced analytics'],
  },
  {
    ...PLANS.elite, Icon: Crown, color: '#e2c5ff', cta: 'Get Elite',
    features: ['Everything in Pro', 'Book one-on-one expert interviews', PLAN_LIMITS.elite.expertSessionDiscountPct + '% off expert sessions', 'Priority support'],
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
export default function PricingPage() {
  const router = useRouter();
  const [annual, setAnnual] = useState(false);
  const [busyPlan, setBusyPlan] = useState(null);
  const me = useVisitor();

  const handleCheckout = useCallback(
    async (planId) => {
      if (planId === "free") {
        router.push(me ? "/dashboard/billing" : "/signup");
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
          theme: { color: "#743cdd" },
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


  return (
    <>
      <Navbar user={me} />
      <main className="wrap price-page">
        <div className="section-heading">
          <span className="kicker">Pricing</span>
          <h1 className="public-title">Choose your <em>practice plan.</em></h1>
          <p className="public-lead">Start free. Upgrade when you need more practice or expert help.</p>
          <div className="billing-cycle" role="group" aria-label="Billing period">
            <button aria-pressed={!annual} onClick={() => setAnnual(false)}>Monthly</button>
            <button aria-pressed={annual} onClick={() => setAnnual(true)}>Annual <small>Save 20%</small></button>
          </div>
        </div>
        <div className="plan-grid">
          {plans.map(({ id, name, color, Icon, price, features, cta }) => (
            <article key={id} className="paper-card">
              <div className="flex items-center gap-4">
                <span className="sticker" style={{ background: color }}><Icon size={22} /></span>
                <h2>{name}</h2>
                {id === 'pro' && <small>Most popular</small>}
              </div>
              <div className="plan-cost">₹{annual ? Math.round(price.annual / 12) : price.monthly}<span> / month</span></div>
              <p>{id === 'free' ? 'No card needed' : annual ? '₹' + price.annual.toLocaleString('en-IN') + ' paid once per year' : 'One payment for 30 days'}</p>
              <button className={'ink-button' + (id !== 'pro' ? ' outline-button' : '')}
                onClick={() => handleCheckout(id)} disabled={isCurrent(id) || !!busyPlan}>
                {isCurrent(id) ? 'Current plan' : busyPlan === id ? 'Opening checkout…' : id === 'free' && me ? 'Manage plan' : cta}
              </button>
              <ul>{features.map(feature => <li key={feature}><Check size={18} /> {feature}</li>)}</ul>
            </article>
          ))}
        </div>
        <p className="payment-note"><ShieldCheck size={19} /> Payments via Razorpay. No automatic renewals.</p>
        <section className="section-block faq-layout">
          <div><h2>Billing <em>questions?</em></h2><Link href="/contact" className="text-link">Contact support</Link></div>
          <QuestionList items={faqs.map(({ q, a }) => [q, a])} />
        </section>
      </main>
      <Footer />
    </>
  );
}
