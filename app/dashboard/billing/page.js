'use client';

import { DemoNote } from '@/components/demo/DemoNote';
import { MainSiteLink } from '@/components/ui/main-site-link';
import { DEMO, problemClass } from '@/lib/demo/mode';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { usePlanCheckout } from '@/components/billing/use-plan-checkout';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { Confirm } from '@/components/practice/Confirm';
import { ErrorCard } from '@/components/ui/error-card';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { AI_LIMITS_NOTE, cycleDurationDays, PLAN_FEATURES, PLANS, priceFor } from '@/lib/payments/plans';
import { fetchWithSession } from '@/lib/fetch-with-session';
import '../connect.css';
import '../account.css';

const rupees = amount => '₹' + Number(amount).toLocaleString('en-IN');
const dates = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
const day = value => dates.format(new Date(value));
const saving = Math.round(100 - PLANS.pro.price.annual / PLANS.pro.price.monthly / 12 * 100);
const statuses = { active: 'Paid', pending: 'Not completed', failed: 'Failed', refunded: 'Refunded', expired: 'Ended', cancelled: 'Cancelled' };
const offers = [['pro', 'Everything in Free'], ['elite', 'Everything in Pro']];

function Usage({ name, usage }) {
  if (!usage) return null;
  const { used, limit, period } = usage;
  return (
    <li>
      <span>{name}</span>
      <b>{limit === null ? 'No plan cap' : `${used} of ${limit} used ${period === 'day' ? 'today' : 'this month'}`}</b>
      {limit !== null && <i aria-hidden="true"><i style={{ width: Math.min(100, used / limit * 100) + '%' }} /></i>}
    </li>
  );
}

function CurrentPlan({ plan, usage }) {
  return (
    <section className="score-band plan-now" aria-labelledby="plan-title">
      <div>
        <h2 id="plan-title">{plan.name}</h2>
        {plan.isPaid ? <p>{plan.expiresAt ? `Yours until ${day(plan.expiresAt)}. ` : ''}Plans never renew by themselves, so there is nothing to cancel.</p>
          : plan.expired ? <p>Your {PLANS[plan.rawPlan]?.name} plan ended{plan.expiresAt && ' on ' + day(plan.expiresAt)}. You’re back on Free.</p>
          : <p>Free for as long as you like.</p>}
      </div>
      <ul className="plan-usage" aria-label="Your usage">
        <Usage name="Mock interviews" usage={usage.interviews} />
        <Usage name="Resume checks" usage={usage.resumeAnalyses} />
        <Usage name="AI Coach messages" usage={usage.coachMessages} />
      </ul>
    </section>
  );
}

function Payments({ history }) {
  if (!history.length) return <p>No payments yet.</p>;
  return (
    <ul className="payments">
      {history.map(row => (
        <li key={row.razorpayOrderId}>
          <span><b>{PLANS[row.plan]?.name || row.plan}, {row.billingCycle === 'annual' ? '1 year' : '1 month'}</b>{day(row.paidAt || row.createdAt)}{row.status === 'active' && row.refundedAmount > 0 && `, ${rupees(row.refundedAmount)} refunded`}</span>
          <span className="payment-id">{row.razorpayOrderId}</span>
          <strong>{rupees(row.amount)}</strong>
          <b className="stage" data-stage={row.status}>{statuses[row.status] || row.status}</b>
        </li>
      ))}
    </ul>
  );
}

export default function BillingPage() {
  const user = useWorkspaceUser();
  const [billing, setBilling] = useState(null);
  const [failed, setFailed] = useState(false);
  const chosen = useSearchParams().get('cycle'); // from the pricing page
  const [cycle, setCycle] = useState(chosen === 'annual' ? 'annual' : 'monthly');
  const [switching, setSwitching] = useState('');
  const [active, setActive] = useState(''); // the plan that was just paid for
  const [unconfirmed, setUnconfirmed] = useState(null); // { orderId, message }
  const [checking, setChecking] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const data = await (await fetchWithSession('/api/subscriptions/me', { credentials: 'include', cache: 'no-store' })).json();
      if (!data.success || !data.plan) throw new Error();
      setBilling(data);
      return data;
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  // The sidebar and header show the plan too.
  async function activated(name) {
    setActive(name);
    setUnconfirmed(null);
    const data = await fetchWithSession('/api/users/me', { credentials: 'include', cache: 'no-store' }).then(response => response.json()).catch(() => null);
    if (data?.success) window.dispatchEvent(new CustomEvent('prepedge:user-updated', { detail: data.user }));
  }

  async function paid(result) {
    window.scrollTo?.({ top: 0 });
    if (!result.name) return setUnconfirmed(result);
    await Promise.all([load(), activated(result.name)]);
  }

  async function checkAgain() {
    setChecking(true);
    const data = await load();
    const row = data?.history.find(item => item.razorpayOrderId === unconfirmed.orderId);
    if (row?.status === 'active') await activated(PLANS[row.plan].name);
    setChecking(false);
  }

  const { pay, busy, notice } = usePlanCheckout({ user, onPaid: paid });

  if (!billing) return failed ? <ErrorCard message="We couldn’t load your plan." onRetry={load} /> : <SkeletonCard label="Loading your plan" />;
  const { plan, usage = {}, history = [] } = billing;
  const days = cycleDurationDays(cycle);
  // Only the same plan adds up. A different plan starts today and replaces the time left.
  const loses = id => plan.isPaid && plan.plan !== id;

  return (
    <div className="tool-page connect-page account-page">
      <header><h1>Billing</h1></header>
      {active && <p className="connect-notice" role="status">Payment received. Your {active} plan is active.</p>}
      {unconfirmed && (
        <section className="unconfirmed" role="alert">
          <h2>We’re checking your payment</h2>
          <p>{unconfirmed.message} Please don’t pay again yet. If money left your account, your plan should start within a few minutes.</p>
          <div><button type="button" className="ink-button small" disabled={checking} onClick={checkAgain}>{checking ? 'Checking…' : 'Check again'}</button>
            <MainSiteLink className="ink-button small outline-button" href="/contact?subject=Help%20with%20a%20plan%20payment">Contact us</MainSiteLink></div>
          <p>Order {unconfirmed.orderId}</p>
        </section>
      )}
      {failed && !unconfirmed && <p className="form-error" role="alert">We couldn’t refresh your plan. Reload the page to see the latest.</p>}
      <CurrentPlan plan={plan} usage={usage} />

      <section>
        <div className="offers-title">
          <h2>{plan.isPaid ? 'Add time or switch' : 'Upgrade'}</h2>
          <div className="cycle" role="group" aria-label="Pay for">
            <button type="button" aria-pressed={cycle === 'monthly'} onClick={() => setCycle('monthly')}>1 month</button>
            <button type="button" aria-pressed={cycle === 'annual'} onClick={() => setCycle('annual')}>1 year, save {saving}%</button>
          </div>
        </div>
        <DemoNote>Payments are switched off in the demo.</DemoNote>
        <div className="offers">
          {offers.map(([id, base]) => {
            const price = priceFor(id, cycle);
            return (
              <article key={id}>
                <h3>{PLANS[id].name}</h3>
                <p className="offer-price"><b>{rupees(price)}</b> for {days} days</p>
                <ul>{[base, ...PLAN_FEATURES[id]].map(feature => <li key={feature}>{feature}</li>)}</ul>
                <p>{plan.plan === id ? `Adds ${days} days to the time you have left.` : loses(id) ? `Starts today and replaces your ${plan.name} plan.` : 'Starts today.'}</p>
                <button type="button" className="ink-button" disabled={DEMO || !!busy || !!unconfirmed} aria-label={`Pay ${rupees(price)} for ${PLANS[id].name}`}
                  onClick={() => loses(id) ? setSwitching(id) : pay(id, cycle)}>{busy === id ? 'Opening payment…' : 'Pay ' + rupees(price)}</button>
              </article>
            );
          })}
        </div>
        <p className="billing-help">{AI_LIMITS_NOTE}</p>
        {notice && <p className={problemClass(notice)} role="alert">{notice}</p>}
      </section>

      <section>
        <h2>Payments</h2>
        <Payments history={history} />
        <p className="billing-help">Need an invoice or a refund? <MainSiteLink href="/contact?subject=Help%20with%20a%20plan%20payment">Contact us</MainSiteLink></p>
      </section>

      {switching && <Confirm title={`Switch to ${PLANS[switching].name}?`} action="Continue to payment" onClose={() => setSwitching('')} onConfirm={() => pay(switching, cycle)}
        text={`${PLANS[switching].name} starts today for ${days} days. Your ${plan.name} plan stops${plan.expiresAt ? `, and the time left until ${day(plan.expiresAt)} is not carried over` : ''}.`} />}
    </div>
  );
}
