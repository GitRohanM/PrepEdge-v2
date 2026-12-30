import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { AI_LIMITS_NOTE, PLANS, PLAN_FEATURES } from '@/lib/payments/plans';
import { dashboardPath } from '@/lib/accounts/dashboard-path';

const includes = { free: 'No credit card needed', pro: 'Everything in Free, plus', elite: 'Everything in Pro, plus' };

export function Pricing({ user }) {
  return (
    <section id="pricing" className="wrap home-block prices" aria-labelledby="pricing-title">
      <h2 id="pricing-title">Start free. Upgrade when you need more practice.</h2>
      <p>Monthly prices in INR. <Link className="text-link" href="/pricing">Compare plans and yearly prices</Link></p>
      <div className="price-columns">
        {Object.values(PLANS).map(({ id, name, price }) => (
          <article key={id}>
            <h3>{name}</h3>
            <div className="price"><b>₹{price.monthly.toLocaleString('en-IN')}</b> a month</div>
            <p>{includes[id]}</p>
            <ul>{PLAN_FEATURES[id].map(item => <li key={item}>{item}</li>)}</ul>
            {id === 'free'
              ? <Link className="ink-button" href={user ? dashboardPath(user) : '/signup?type=student'}>{user ? 'Go to dashboard' : 'Get started free'}</Link>
              : <Link className="price-link" href="/pricing">Explore {name} <ArrowRight size={17} aria-hidden="true" /></Link>}
          </article>
        ))}
      </div>
      <p className="payment-note">{AI_LIMITS_NOTE}</p>
    </section>
  );
}
