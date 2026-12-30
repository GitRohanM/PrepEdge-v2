'use client';

import { useRef, useState } from 'react';
import { loadRazorpay } from '@/lib/payments/load-razorpay';
import { fetchWithSession } from '@/lib/fetch-with-session';

const post = (url, body) => fetchWithSession(url, {
  method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});

/**
 * Pays for one expert session.
 * onSettled runs once money may have moved: { status: 'requested' | 'refund' | 'unconfirmed', message }.
 * `notice` covers everything before that, when nothing was charged.
 * `quote` is the server's price when it differs from the one on screen. The student must press pay again to accept it.
 */
export function useSessionCheckout({ user, onSettled }) {
  const [paying, setPaying] = useState(false);
  const [notice, setNotice] = useState('');
  const [quote, setQuote] = useState(null);
  const busy = useRef(false);

  function release(message = '') {
    busy.current = false;
    setPaying(false);
    setNotice(message);
  }

  // The session details were saved with the order, so only the payment reference is sent.
  async function confirm(payment) {
    let outcome;
    try {
      const data = await (await post('/api/bookings/create', payment)).json();
      if (data.success) outcome = { status: 'requested' };
      else outcome = { status: data.code === 'REFUND_DUE' ? 'refund' : 'unconfirmed', message: data.message };
    } catch {
      outcome = { status: 'unconfirmed', message: 'We couldn’t reach PrepEdge to confirm your booking.' };
    }
    release();
    onSettled(outcome);
  }

  async function pay({ service, slot, notes, expertName, price }) {
    // State updates arrive after a second fast click, so a ref does the blocking.
    if (busy.current) return;
    busy.current = true;
    setPaying(true);
    setNotice('');
    try {
      const data = await (await post('/api/razorpay/order', { serviceId: service._id, slotId: slot._id, studentNotes: notes })).json();
      if (!data.success) throw new Error(data.message || 'We couldn’t start the payment. Please try again.');

      // A plan can end, or an expert can change a price, while the page is open.
      if (data.amount !== price) {
        setQuote(data.amount);
        throw new Error('The price has changed. Check the new total, then press pay again. Nothing was charged.');
      }

      if (data.isMock) {
        await confirm({ razorpayOrderId: data.order.id, razorpayPaymentId: `pay_mock_${Date.now()}`, razorpaySignature: 'mock_signature' });
        return;
      }

      await loadRazorpay();
      const checkout = new window.Razorpay({
        key: data.keyId,
        amount: data.order.amount,
        currency: 'INR',
        name: 'PrepEdge',
        description: `${service.type} with ${expertName}`,
        order_id: data.order.id,
        prefill: { name: user?.name || '', email: user?.email || '', contact: user?.phone || '' },
        readonly: { email: true, contact: true, name: false },
        theme: { color: '#0b4cc4' },
        // Checkout closes when the slot reservation ends.
        timeout: data.holdSeconds,
        handler: response => confirm({
          razorpayOrderId: response.razorpay_order_id,
          razorpayPaymentId: response.razorpay_payment_id,
          razorpaySignature: response.razorpay_signature,
        }),
        modal: { ondismiss: () => release(`You closed the payment window. This time stays reserved for you for up to ${Math.round(data.holdSeconds / 60)} minutes. If you did pay, check My Bookings before paying again.`) },
        config: { display: { blocks: { primary: { name: 'Choose payment method', instruments: [{ method: 'upi' }, { method: 'card' }, { method: 'netbanking' }, { method: 'wallet' }] } }, sequence: ['block.primary'], preferences: { show_default_blocks: false } } },
      });
      // Checkout stays open after a failed payment, so the student can try another method there.
      checkout.on('payment.failed', () => release('That payment didn’t go through. You can try again.'));
      checkout.open();
    } catch (error) {
      release(error.message || 'We couldn’t start the payment. Please try again.');
    }
  }

  return { pay, paying, notice, quote, clear: () => { setNotice(''); setQuote(null); } };
}
