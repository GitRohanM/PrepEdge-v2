'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { PLANS, PLAN_LIMITS, PLAN_FEATURES, UNLIMITED_NOTE } from '@/lib/plans';
import { Navbar, useVisitor } from '@/components/landing/Navbar';
import { Footer } from '@/components/landing/Footer';
import { QuestionList } from '@/components/landing/FAQ';

const plans = [
  {
    ...PLANS.free, cta: 'Get started free',
    features: PLAN_FEATURES.free,
  },
  {
    ...PLANS.pro, cta: 'Get Pro',
    features: ['Everything in Free', ...PLAN_FEATURES.pro],
  },
  {
    ...PLANS.elite, cta: 'Get Elite',
    features: ['Everything in Pro', ...PLAN_FEATURES.elite],
  },
];

const faqs = [
  {
    q: "Can I switch plans anytime?",
    a: "Yes. The new plan starts immediately and replaces your current one, so time left on the old plan is not carried over. Paying again for the same plan adds to the time you have left.",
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
    q: "Do I need to cancel?",
    a: "No. Plans never renew by themselves. You keep your paid features until the end date, then your account moves back to Free.",
  },
  {
    q: "Is the resume analysis really unlimited on Pro?",
    a: "Yes. The Free plan includes " + PLAN_LIMITS.free.resumeAnalysesPerMonth + " resume analyses per month. Pro and Elite have no monthly cap, only an hourly limit that keeps the AI available for everyone.",
  },
  {
    q: "What's the difference between Pro and Elite?",
    a: "Pro unlocks unlimited interviews, resume analyses, study plans and AI Coach memory. Elite adds priority support and " + PLAN_LIMITS.elite.expertSessionDiscountPct + "% off all expert mock-interview sessions.",
  },
];

export default function PricingPage() {
  const router = useRouter();
  const [annual, setAnnual] = useState(false);
  const me = useVisitor();

  // Paying happens on the Billing page. It warns before a switch loses paid time, and it can find a payment again.
  const choose = planId => {
    const billing = '/dashboard/billing' + (annual ? '?cycle=annual' : '');
    if (planId === 'free') return router.push(me ? '/dashboard/billing' : '/signup');
    if (!me) return router.push('/login?next=' + encodeURIComponent(billing));
    if (me.accountType && me.accountType !== 'student') return toast.error('Subscription plans are available for student accounts only.');
    router.push(billing);
  };

  const isCurrent = (planId) => {
    if (!me) return false;
    return (me?.planSummary?.plan || "free") === planId;
  };


  return (
    <div className="room-theme">
      <Navbar user={me} />
      <main>
        <section className="price-hero">
          <Image src="/landing/room/seat.webp" width={1920} height={1080} alt="" unoptimized loading="eager" />
          <div className="wrap">
            <h1>Choose your practice plan.</h1>
            <p>Start free. Upgrade when you need more practice or expert help.</p>
            <div className="billing-cycle" role="group" aria-label="Billing period">
              <button type="button" aria-pressed={!annual} onClick={() => setAnnual(false)}>Monthly</button>
              <button type="button" aria-pressed={annual} onClick={() => setAnnual(true)}>Annual <small>Save 20%</small></button>
            </div>
          </div>
        </section>
        <section className="wrap home-block price-page-plans" aria-label="Plans">
          <div className="price-columns">
            {plans.map(({ id, name, price, features, cta }) => (
              <article key={id}>
                <h2>{name}</h2>
                <div className="price"><b>₹{annual ? Math.round(price.annual / 12) : price.monthly}</b> a month</div>
                <p>{id === 'free' ? 'No card needed' : annual ? '₹' + price.annual.toLocaleString('en-IN') + ' paid once per year' : 'One payment for 30 days'}</p>
                <button type="button" className={'ink-button' + (id !== 'pro' ? ' outline-button' : '')}
                  onClick={() => choose(id)} disabled={isCurrent(id)}>
                  {isCurrent(id) ? 'Current plan' : id === 'free' && me ? 'Manage plan' : cta}
                </button>
                <ul>{features.map(feature => <li key={feature}>{feature}</li>)}</ul>
              </article>
            ))}
          </div>
          <p className="payment-note">{UNLIMITED_NOTE}</p>
          <p className="payment-note"><ShieldCheck size={19} aria-hidden="true" /> Payments via Razorpay. No automatic renewals.</p>
        </section>
        <section className="wrap home-block faq-layout">
          <div><h2>Billing questions?</h2><Link href="/contact" className="text-link">Contact support</Link></div>
          <QuestionList items={faqs.map(({ q, a }) => [q, a])} />
        </section>
      </main>
      <Footer />
    </div>
  );
}
