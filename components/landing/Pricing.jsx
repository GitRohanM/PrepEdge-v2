import Link from 'next/link';
import { ArrowRight, Check, Sprout, Zap } from 'lucide-react';
import { LANDING_PRICES, PLANS, PLAN_FEATURES } from '@/lib/plans';
import { dashboardPath } from '@/lib/dashboard-path';

export function Pricing({ user }) {
  return (
    <section id="pricing" className="landing-pricing section-block" aria-labelledby="pricing-title">
      <div className="wrap">
        <div className="section-heading">
          <span className="kicker">Student pricing</span>
          <h2 id="pricing-title">Start free. <em>Practice more with Pro.</em></h2>
          <p>Example monthly prices in INR. <Link className="text-link" href="/pricing">See current prices and all plans</Link></p>
        </div>
        <div className="plan-grid">
          {['free', 'pro'].map(id => {
            const paid = id === 'pro';
            const Icon = paid ? Zap : Sprout;
            const href = paid ? '/pricing' : user ? dashboardPath(user) : '/signup?type=student';
            return (
              <article className="paper-card" key={id}>
                <header>
                  <span className="sticker"><Icon size={21} aria-hidden="true" /></span>
                  <h3>{PLANS[id].name}</h3>
                </header>
                <div className="plan-cost">₹{LANDING_PRICES[id].toLocaleString('en-IN')}<span> / month</span></div>
                <p>{paid ? 'Includes everything in Free' : 'No credit card needed'}</p>
                <ul>
                  {PLAN_FEATURES[id].map(item => <li key={item}><Check size={17} aria-hidden="true" /> {item}</li>)}
                </ul>
                <Link className={'ink-button' + (paid ? '' : ' outline-button')} href={href}>
                  {paid ? 'Explore Pro' : user ? 'Go to dashboard' : 'Get started free'} <ArrowRight size={17} />
                </Link>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
