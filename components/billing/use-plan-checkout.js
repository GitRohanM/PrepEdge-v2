'use client';

import { useRef, useState } from 'react';
import { loadRazorpay } from '@/lib/payments/load-razorpay';
import { sendJson } from '@/lib/send-json';

/**
 * Pays for one plan period. onPaid runs after Razorpay reports a payment:
 * { name } when the plan is active, or { orderId, message } when we could not confirm it.
 * `notice` covers everything before that.
 */
export function usePlanCheckout({ user, onPaid }) {
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const active = useRef(false);

  function release(message = '') {
    active.current = false;
    setBusy('');
    setNotice(message);
  }

  async function confirm(payment) {
    let result;
    try {
      const { name } = await sendJson('/api/subscriptions/verify', 'POST', payment);
      result = { name };
    } catch (problem) {
      result = { orderId: payment.razorpay_order_id, message: problem.message };
    }
    await onPaid(result);
    release();
  }

  async function pay(plan, billingCycle) {
    // State updates arrive after a second fast click, so a ref does the blocking.
    if (active.current) return;
    active.current = true;
    setBusy(plan);
    setNotice('');
    try {
      await loadRazorpay();
      const data = await sendJson('/api/subscriptions/order', 'POST', { plan, billingCycle });
      const checkout = new window.Razorpay({
        key: data.keyId,
        order_id: data.order.id,
        amount: data.order.amount,
        currency: data.order.currency,
        name: 'PrepEdge',
        description: `${data.planName} plan, ${billingCycle}`,
        prefill: { name: user?.name || '', email: user?.email || '', contact: user?.phone || '' },
        theme: { color: '#0b4cc4' },
        modal: { ondismiss: () => release('You closed the payment window. If you did pay, refresh this page before paying again.') },
        handler: ({ razorpay_order_id, razorpay_payment_id, razorpay_signature }) => confirm({ razorpay_order_id, razorpay_payment_id, razorpay_signature }),
      });
      // Checkout stays open after a failed payment, so another method can be tried there.
      checkout.on('payment.failed', () => release('That payment didn’t go through. You can try again.'));
      checkout.open();
    } catch (problem) {
      release(problem.message);
    }
  }

  return { pay, busy, notice };
}
