'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Sparkles, Crown, Zap, Check, ExternalLink, AlertCircle, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { SkeletonCard } from '@/components/ui/skeleton-card';

const PLAN_BLURBS = {
  free:  { Icon: Sparkles, color: '#64748b', desc: 'Free forever — perfect for getting started.' },
  pro:   { Icon: Zap,      color: '#3b82f6', desc: 'Unlimited mock interviews, resume analysis, study plans, and AI Coach memory.' },
  elite: { Icon: Crown,    color: '#f59e0b', desc: 'Everything in Pro, plus 20% off expert sessions and priority support.' },
};

function loadRazorpayScript() {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') return reject(new Error('SSR'));
    if (window.Razorpay) return resolve();
    const existing = document.querySelector('script[data-prepedge-razorpay]');
    if (existing) {
      existing.addEventListener('load',  () => resolve());
      existing.addEventListener('error', () => reject(new Error('Failed to load Razorpay')));
      return;
    }
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.async = true;
    s.dataset.prepedgeRazorpay = '1';
    s.onload  = () => resolve();
    s.onerror = () => reject(new Error('Failed to load Razorpay'));
    document.head.appendChild(s);
  });
}

const fmtINR = (n) => new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Number(n || 0));
const fmtDate = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export default function BillingPage() {
  const router = useRouter();
  const [data, setData]       = useState(null);
  const [me,   setMe]         = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyPlan, setBusyPlan]   = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [annual, setAnnual] = useState(false);
  const [isDark, setIsDark] = useState(false);

  // Sync Dark mode state
  useEffect(() => {
    setIsDark(document.documentElement.classList.contains("dark"));
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains("dark"));
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, []);

  const refresh = useCallback(async () => {
    try {
      const [subRes, meRes] = await Promise.all([
        fetch('/api/subscriptions/me', { credentials: 'include', cache: 'no-store' }),
        fetch('/api/users/me',         { credentials: 'include', cache: 'no-store' }),
      ]);
      const subData = await subRes.json();
      const meData  = await meRes.json();
      if (!subData.success) throw new Error(subData.message || 'Failed to load billing');
      setData(subData);
      if (meData.success) {
        setMe(meData.user);
        // Dispatch the custom global event so the DashboardShell gets the updated user data instantly
        window.dispatchEvent(new CustomEvent('prepedge:user-updated', { detail: meData.user }));
      }
    } catch (err) {
      toast.error(err.message || 'Could not load billing');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const startCheckout = useCallback(async (plan, billingCycle) => {
    setBusyPlan(`${plan}:${billingCycle}`);
    try {
      await loadRazorpayScript();
      const res = await fetch('/api/subscriptions/order', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body:    JSON.stringify({ plan, billingCycle }),
      });
      const order = await res.json();
      if (!res.ok || !order.success) throw new Error(order.message || 'Could not start checkout');

      const rzp = new window.Razorpay({
        key:      order.keyId,
        order_id: order.order.id,
        amount:   order.order.amount,
        currency: order.order.currency,
        name:     'PrepEdge',
        description: `${order.planName} plan — ${billingCycle}`,
        prefill: {
          name:    me?.name  || '',
          email:   me?.email || '',
          contact: me?.phone || '',
        },
        theme: { color: '#3b82f6' },
        modal: { ondismiss: () => setBusyPlan(null) },
        handler: async (resp) => {
          try {
            const verifyRes = await fetch('/api/subscriptions/verify', {
              method:  'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
              body:    JSON.stringify(resp),
            });
            const verifyData = await verifyRes.json();
            if (!verifyRes.ok || !verifyData.success) throw new Error(verifyData.message || 'Verification failed');
            toast.success(`${verifyData.name} plan activated.`);
            await refresh();
          } catch (err) {
            toast.error(err.message || 'Could not verify payment.');
          } finally {
            setBusyPlan(null);
          }
        },
      });
      rzp.on('payment.failed', (r) => {
        toast.error(r?.error?.description || 'Payment failed.');
        setBusyPlan(null);
      });
      rzp.open();
    } catch (err) {
      toast.error(err.message || 'Could not start checkout');
      setBusyPlan(null);
    }
  }, [me, refresh]);

  const cancelPlan = useCallback(async () => {
    if (!window.confirm('Cancel your subscription? You will keep paid features until the end of the current billing period.')) return;
    setCancelling(true);
    try {
      const res = await fetch('/api/subscriptions/cancel', {
        method: 'POST',
        credentials: 'include',
      });
      const d = await res.json();
      if (!res.ok || !d.success) throw new Error(d.message || 'Could not cancel');
      toast.success(d.message || 'Plan cancelled.');
      await refresh();
    } catch (err) {
      toast.error(err.message || 'Could not cancel');
    } finally {
      setCancelling(false);
    }
  }, [refresh]);

  if (loading) {
    return (
      <div style={{ padding: 28, maxWidth: 1100, margin: '0 auto' }}>
        <SkeletonCard />
        <div style={{ height: 16 }} />
        <SkeletonCard />
      </div>
    );
  }

  const plan      = data?.plan;
  const usage     = data?.usage || {};
  const history   = data?.history || [];
  const planId    = plan?.plan || 'free';
  const blurb     = PLAN_BLURBS[planId];
  const PlanIcon  = blurb.Icon;

  return (
    <div style={{ padding: '24px 28px 60px', maxWidth: 1100, margin: '0 auto', fontFamily: "'Inter',system-ui,sans-serif" }}>
      <header style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, color: isDark ? '#ffffff' : '#0f172a', letterSpacing: '-0.025em', margin: 0 }}>
          Billing & Subscription
        </h1>
        <p style={{ color: isDark ? '#94a3b8' : '#64748b', fontSize: 14, marginTop: 6 }}>
          Manage your PrepEdge plan, see your usage, and review payment history.
        </p>
      </header>

      {plan?.expired && (
        <div style={{
          marginBottom: 16, padding: '12px 16px', borderRadius: 12,
          background: isDark ? 'rgba(245, 158, 11, 0.15)' : '#fef3c7',
          border: isDark ? '1px solid rgba(245, 158, 11, 0.25)' : '1px solid #fde68a',
          color: isDark ? '#fbbf24' : '#92400e',
          fontSize: 14, display: 'flex', alignItems: 'center', gap: 10
        }}>
          <AlertCircle size={18} />
          Your previous plan expired. You&apos;re currently on the Free plan — renew below to restore unlimited access.
        </div>
      )}

      {/* Current plan */}
      <section style={{
        background: isDark ? 'rgba(15, 23, 42, 0.45)' : 'white',
        borderRadius: 16,
        border: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid #e5e7eb',
        padding: 24,
        boxShadow: isDark ? 'none' : '0 1px 3px rgba(0,0,0,0.04)',
        marginBottom: 24,
        backdropFilter: isDark ? 'blur(24px)' : 'none',
      }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
          <div style={{
            width: 52, height: 52, borderRadius: 12,
            background: `${blurb.color}1a`, color: blurb.color,
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          }}>
            <PlanIcon size={26} />
          </div>
          <div style={{ flex: 1, minWidth: 200 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 22, fontWeight: 800, color: isDark ? '#ffffff' : '#0f172a' }}>{plan?.name}</span>
              <span style={{
                fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 99,
                textTransform: 'uppercase', letterSpacing: '0.06em',
                background: plan?.status === 'cancelled' ? (isDark ? 'rgba(239, 68, 68, 0.15)' : '#fef2f2') : (isDark ? 'rgba(16, 185, 129, 0.15)' : '#dcfce7'),
                color:      plan?.status === 'cancelled' ? '#ef4444' : '#10b981',
              }}>
                {plan?.status === 'cancelled' ? 'Cancelled' : 'Active'}
              </span>
              {plan?.billingCycle && (
                <span style={{ fontSize: 12, color: isDark ? '#94a3b8' : '#64748b' }}>· {plan.billingCycle}</span>
              )}
            </div>
            <p style={{ color: isDark ? '#cbd5e1' : '#475569', fontSize: 13.5, margin: '6px 0 0', lineHeight: 1.6 }}>{blurb.desc}</p>
            {plan?.expiresAt && (
              <p style={{ color: isDark ? '#94a3b8' : '#64748b', fontSize: 12.5, margin: '8px 0 0' }}>
                {plan.status === 'cancelled' ? 'Access until' : 'Renews / expires on'}: <strong style={{ color: isDark ? '#ffffff' : '#0f172a' }}>{fmtDate(plan.expiresAt)}</strong>
              </p>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {planId !== 'free' && plan?.status !== 'cancelled' && (
              <button onClick={cancelPlan} disabled={cancelling}
                style={{
                  padding: '10px 16px', borderRadius: 10, fontSize: 13, fontWeight: 600,
                  background: isDark ? 'rgba(239, 68, 68, 0.1)' : 'white',
                  color: '#ef4444',
                  border: isDark ? '1px solid rgba(239, 68, 68, 0.2)' : '1px solid #fecaca',
                  cursor: cancelling ? 'not-allowed' : 'pointer',
                  fontFamily: 'inherit', display: 'inline-flex', alignItems: 'center', gap: 6,
                }}>
                {cancelling && <Loader2 size={14} className="animate-spin" />}
                Cancel plan
              </button>
            )}
          </div>
        </div>

        {/* Usage */}
        <div style={{ marginTop: 22, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
          <UsageStat label="Mock interviews"     stat={usage.interviews}     suffix="/ this month" isDark={isDark} />
          <UsageStat label="Resume analyses"     stat={usage.resumeAnalyses} suffix="/ this month" isDark={isDark} />
          <UsageStat label="AI Coach messages"   stat={usage.coachMessages}  suffix="/ today" isDark={isDark} />
        </div>
      </section>

      {/* Choose / change plan */}
      <section style={{ marginBottom: 24 }}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
          <h2 style={{ fontSize: 18, fontWeight: 700, color: isDark ? '#ffffff' : '#0f172a', margin: 0 }}>
            {planId === 'free' ? 'Upgrade your plan' : 'Renew or switch plan'}
          </h2>
          {/* Billing Toggle imported from landing page */}
          <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-955/20 p-1 shadow-sm backdrop-blur-md transition-all">
            <button
              onClick={() => setAnnual(false)}
              className={`rounded-lg px-4 py-1.5 text-xs font-bold transition-all ${
                !annual
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Monthly
            </button>
            <button
              onClick={() => setAnnual(true)}
              className={`rounded-lg px-4 py-1.5 text-xs font-bold transition-all flex items-center gap-1.5 ${
                annual
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Annual
              <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[9px] font-extrabold text-emerald-600 dark:text-emerald-400">
                Save 20%
              </span>
            </button>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
          <PlanCard
            id="pro"  name="Pro"   monthly={499}  annual={4788}
            features={['Unlimited mock interviews', 'Unlimited resume analyses', 'AI Coach memory', 'Study plans + analytics']}
            current={planId === 'pro' && plan?.billingCycle === (annual ? 'annual' : 'monthly')}
            busyPlan={busyPlan}
            onBuy={startCheckout}
            isAnnual={annual}
            isDark={isDark}
          />
          <PlanCard
            id="elite" name="Elite" monthly={999} annual={9588}
            features={['Everything in Pro', '20% off expert sessions', 'Priority support']}
            featured current={planId === 'elite' && plan?.billingCycle === (annual ? 'annual' : 'monthly')}
            busyPlan={busyPlan}
            onBuy={startCheckout}
            isAnnual={annual}
            isDark={isDark}
          />
        </div>
        <p style={{ marginTop: 12, fontSize: 12, color: '#94a3b8' }}>
          Upgrades take effect immediately. Renewing the same plan extends your expiry date.
          See full feature list on the <Link href="/pricing" style={{ color: '#3b82f6', textDecoration: 'none', fontWeight: 600 }}>pricing page</Link>.
        </p>
      </section>

      {/* Payment history */}
      <section style={{
        background: isDark ? 'rgba(15, 23, 42, 0.45)' : 'white',
        borderRadius: 16,
        border: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid #e5e7eb',
        padding: 0,
        overflow: 'hidden',
        backdropFilter: isDark ? 'blur(24px)' : 'none',
      }}>
        <div style={{ padding: '16px 20px', borderBottom: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid #f1f5f9' }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: isDark ? '#ffffff' : '#0f172a', margin: 0 }}>Payment history</h2>
        </div>
        {history.length === 0 ? (
          <div style={{ padding: '32px 20px', color: isDark ? '#cbd5e1' : '#64748b', fontSize: 14, textAlign: 'center' }}>
            No payments yet. Your subscription receipts will show up here.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: isDark ? 'rgba(15, 23, 42, 0.6)' : '#f8fafc', textAlign: 'left' }}>
                  <th style={{ ...th, color: isDark ? '#94a3b8' : '#64748b' }}>Date</th>
                  <th style={{ ...th, color: isDark ? '#94a3b8' : '#64748b' }}>Plan</th>
                  <th style={{ ...th, color: isDark ? '#94a3b8' : '#64748b' }}>Cycle</th>
                  <th style={{ ...th, color: isDark ? '#94a3b8' : '#64748b' }}>Amount</th>
                  <th style={{ ...th, color: isDark ? '#94a3b8' : '#64748b' }}>Status</th>
                  <th style={{ ...th, color: isDark ? '#94a3b8' : '#64748b' }}>Order ID</th>
                </tr>
              </thead>
              <tbody>
                {history.map(row => (
                  <tr key={row.razorpayOrderId} style={{ borderTop: isDark ? '1px solid rgba(255,255,255,0.06)' : '1px solid #f1f5f9' }}>
                    <td style={{ ...td, color: isDark ? '#cbd5e1' : '#374151' }}>{fmtDate(row.paidAt || row.createdAt)}</td>
                    <td style={{ ...td, textTransform: 'capitalize', fontWeight: 600, color: isDark ? '#ffffff' : '#0f172a' }}>{row.plan}</td>
                    <td style={{ ...td, textTransform: 'capitalize', color: isDark ? '#cbd5e1' : '#374151' }}>{row.billingCycle}</td>
                    <td style={{ ...td, color: isDark ? '#cbd5e1' : '#374151' }}>₹{fmtINR(row.amount)}</td>
                    <td style={{ ...td, color: isDark ? '#cbd5e1' : '#374151' }}>
                      <span style={{
                        fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 99,
                        textTransform: 'uppercase', letterSpacing: '0.06em',
                        ...statusBadge(row.status, isDark),
                      }}>{row.status}</span>
                    </td>
                    <td style={{ ...td, fontFamily: 'ui-monospace, monospace', fontSize: 11.5, color: isDark ? '#94a3b8' : '#64748b' }}>
                      {row.razorpayOrderId}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p style={{ marginTop: 16, fontSize: 12, color: '#94a3b8', textAlign: 'center' }}>
        Need a refund or invoice? <Link href="/contact" style={{ color: '#3b82f6', textDecoration: 'none', fontWeight: 600 }}>Contact support <ExternalLink size={11} style={{ display: 'inline', verticalAlign: '-1px' }} /></Link>
      </p>
    </div>
  );
}

const th = { padding: '10px 14px', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' };
const td = { padding: '12px 14px', verticalAlign: 'middle' };

function statusBadge(status, isDark) {
  if (isDark) {
    switch (status) {
      case 'active':   return { background: 'rgba(16, 185, 129, 0.15)', color: '#10b981' };
      case 'pending':  return { background: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b' };
      case 'failed':   return { background: 'rgba(239, 68, 68, 0.15)', color: '#ef4444' };
      case 'refunded': return { background: 'rgba(99, 102, 241, 0.15)', color: '#818cf8' };
      case 'expired':  return { background: 'rgba(148, 163, 184, 0.15)', color: '#94a3b8' };
      case 'cancelled':return { background: 'rgba(239, 68, 68, 0.15)', color: '#ef4444' };
      default:         return { background: 'rgba(148, 163, 184, 0.15)', color: '#94a3b8' };
    }
  }
  switch (status) {
    case 'active':   return { background: '#dcfce7', color: '#15803d' };
    case 'pending':  return { background: '#fef3c7', color: '#92400e' };
    case 'failed':   return { background: '#fee2e2', color: '#b91c1c' };
    case 'refunded': return { background: '#e0e7ff', color: '#3730a3' };
    case 'expired':  return { background: '#f1f5f9', color: '#475569' };
    case 'cancelled':return { background: '#fef2f2', color: '#b91c1c' };
    default:         return { background: '#f1f5f9', color: '#475569' };
  }
}

function UsageStat({ label, stat, suffix, isDark }) {
  if (!stat) return null;
  const used  = stat.used ?? 0;
  const limit = stat.limit;
  const pct   = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const danger = limit && used >= limit;

  return (
    <div style={{
      background: isDark ? 'rgba(30, 41, 59, 0.45)' : '#f8fafc',
      borderRadius: 12,
      padding: 14,
      border: isDark ? '1px solid rgba(255, 255, 255, 0.05)' : 'none'
    }}>
      <div style={{ fontSize: 11.5, fontWeight: 600, color: isDark ? '#94a3b8' : '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
        {label}
      </div>
      <div style={{ marginTop: 6, display: 'flex', alignItems: 'baseline', gap: 6 }}>
        <span style={{ fontSize: 22, fontWeight: 800, color: danger ? '#ef4444' : (isDark ? '#ffffff' : '#0f172a') }}>{used}</span>
        <span style={{ fontSize: 12, color: '#94a3b8' }}>
          {limit ? `/ ${limit}` : '· unlimited'} {limit ? suffix : ''}
        </span>
      </div>
      {limit && (
        <div style={{ marginTop: 8, height: 5, background: isDark ? '#334155' : '#e2e8f0', borderRadius: 99, overflow: 'hidden' }}>
          <div style={{ width: `${pct}%`, height: '100%', background: danger ? '#ef4444' : '#3b82f6', transition: 'width 0.25s' }} />
        </div>
      )}
    </div>
  );
}

function PlanCard({ id, name, monthly, annual, features, featured, current, busyPlan, onBuy, isAnnual, isDark }) {
  const busy = busyPlan === `${id}:${isAnnual ? 'annual' : 'monthly'}`;
  const annualPerMo = Math.round(annual / 12);
  const displayPrice = isAnnual ? annualPerMo : monthly;

  return (
    <div style={{
      borderRadius: 16, padding: 20, position: 'relative',
      background: featured ? 'linear-gradient(135deg, #3b82f6, #a855f7)' : (isDark ? 'rgba(15, 23, 42, 0.45)' : 'white'),
      color:      featured ? 'white' : (isDark ? '#ffffff' : '#0f172a'),
      border:     featured ? 'none' : (isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid #e5e7eb'),
      boxShadow:  featured ? '0 16px 40px rgba(59,130,246,0.25)' : (isDark ? 'none' : '0 1px 3px rgba(0,0,0,0.04)'),
      backdropFilter: (isDark && !featured) ? 'blur(24px)' : 'none',
    }}>
      {current && (
        <span style={{
          position: 'absolute', top: 14, right: 14,
          fontSize: 10.5, fontWeight: 700, padding: '3px 9px', borderRadius: 99,
          background: featured ? 'rgba(255,255,255,0.18)' : (isDark ? 'rgba(16, 185, 129, 0.15)' : '#dcfce7'),
          color: featured ? 'white' : '#10b981',
          textTransform: 'uppercase', letterSpacing: '0.06em',
        }}>Current</span>
      )}
      <div style={{ fontSize: 13, fontWeight: 700, opacity: featured ? 0.7 : 1, color: featured ? 'rgba(255,255,255,0.7)' : (isDark ? '#94a3b8' : '#64748b') }}>{name}</div>
      <div style={{ marginTop: 4, display: 'flex', alignItems: 'baseline', gap: 4 }}>
        <span style={{ fontSize: 32, fontWeight: 900, letterSpacing: '-0.03em' }}>₹{fmtINR(displayPrice)}</span>
        <span style={{ fontSize: 13, color: featured ? 'rgba(255,255,255,0.7)' : '#94a3b8' }}>/ month</span>
      </div>
      {isAnnual && (
        <div style={{ marginTop: 2, fontSize: 11, color: featured ? 'rgba(255,255,255,0.8)' : (isDark ? '#94a3b8' : '#64748b') }}>
          Billed ₹{fmtINR(annual)}/year
        </div>
      )}
      <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {features.map(f => (
          <div key={f} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
            <Check size={14} color={featured ? 'white' : '#3b82f6'} />
            <span style={{ color: featured ? 'rgba(255,255,255,0.92)' : (isDark ? '#cbd5e1' : '#374151') }}>{f}</span>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 16 }}>
        <button onClick={() => onBuy(id, isAnnual ? 'annual' : 'monthly')} disabled={!!busyPlan}
          style={{
            width: '100%', padding: '10px 12px', borderRadius: 10, fontSize: 13, fontWeight: 700,
            border: featured ? 'none' : (isDark ? '1px solid rgba(59, 130, 246, 0.3)' : 'none'),
            cursor: busyPlan ? 'not-allowed' : 'pointer', fontFamily: 'inherit',
            background: featured ? 'white' : (isDark ? 'rgba(59, 130, 246, 0.15)' : '#3b82f6'),
            color: featured ? '#3b82f6' : (isDark ? '#3b82f6' : 'white'),
            opacity: busy ? 0.7 : 1,
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
          }}>
          {busy && <Loader2 size={14} className="animate-spin" />}
          {current ? `Renew ${isAnnual ? 'annual' : 'monthly'}` : `${isAnnual ? 'Pay annual' : 'Pay monthly'}`}
        </button>
      </div>
    </div>
  );
}
