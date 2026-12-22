import crypto from 'crypto';

/** Returns the API keys, or null when either one is missing. */
export function razorpayKeys() {
  const id = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  return id && secret ? { id, secret } : null;
}

/** Simulated booking checkout exists only in development with no keys at all. */
export function mockPaymentsAllowed() {
  return process.env.NODE_ENV === 'development'
    && !process.env.RAZORPAY_KEY_ID && !process.env.RAZORPAY_KEY_SECRET;
}

export function signatureMatches(payload, signature, secret) {
  const expected = Buffer.from(crypto.createHmac('sha256', secret).update(payload).digest('hex'));
  const received = Buffer.from(String(signature || ''));
  return expected.length === received.length && crypto.timingSafeEqual(expected, received);
}

/** Creates an order in INR. `rupees` must come from the server, never from the browser. */
export async function createRazorpayOrder({ keys, rupees, receiptPrefix, notes }) {
  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${keys.id}:${keys.secret}`).toString('base64'),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: Math.round(rupees * 100), // paise
      currency: 'INR',
      receipt: `${receiptPrefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
      notes,
    }),
  });
  const order = await response.json();
  if (!response.ok) throw new Error(order.error?.description || 'Razorpay error');
  return order;
}
