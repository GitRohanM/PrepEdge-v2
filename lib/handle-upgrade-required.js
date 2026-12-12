'use client';
import toast from 'react-hot-toast';

/**
 * Handles a 402 UPGRADE_REQUIRED response from any plan-gated API route.
 *
 * Returns true if the response was an upgrade prompt (caller should stop),
 * or false if the response is something else and the caller should continue
 * with its normal error handling.
 *
 * Usage:
 *   const res = await fetch(...);
 *   const data = await res.json();
 *   if (handleUpgradeRequired(res, data, router)) return;
 */
export function handleUpgradeRequired(res, data, router) {
  if (res?.status !== 402 || data?.code !== 'UPGRADE_REQUIRED') return false;

  const planName = data.requiredPlan === 'elite' ? 'Elite' : 'Pro';
  const reason   = data.usage && data.usage.limit
    ? `You've used ${data.usage.used}/${data.usage.limit} on the Free plan this period.`
    : `This feature requires the ${planName} plan.`;

  toast(
    (t) => (
      <span style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 320 }}>
        <strong style={{ color: '#3b82f6' }}>Upgrade to {planName}</strong>
        <span style={{ fontSize: 12.5, lineHeight: 1.55 }}>{reason}</span>
        <button
          onClick={() => { toast.dismiss(t.id); router?.push?.(data.upgradeUrl || '/dashboard/billing'); }}
          style={{
            marginTop: 4, padding: '7px 12px', borderRadius: 8, border: 'none',
            background: 'linear-gradient(135deg,#3b82f6,#a855f7)', color: 'white',
            fontWeight: 700, fontSize: 12.5, cursor: 'pointer', alignSelf: 'flex-start',
          }}>
          See plans →
        </button>
      </span>
    ),
    { duration: 8000, icon: '⚡' }
  );
  return true;
}
