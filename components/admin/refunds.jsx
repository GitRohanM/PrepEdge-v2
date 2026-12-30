import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { formatBooking } from '@/lib/bookings/booking-time';
import { Person } from './accounts';
import { Collection, dateLabel, number } from './shared';

const reasons = {
  refund_due: 'The time was already taken when the payment arrived',
  cancelled: 'The expert declined',
  paid: 'The expert didn’t answer in time',
};

function PaymentId({ id }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* The ID is on the screen, so it can still be selected. */ }
  }
  return <div className="adm-copy">
    <code>{id}</code>
    <button type="button" className="icon-action" aria-label={'Copy payment ID ' + id} onClick={copy}>{copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}</button>
    <span className="sr-only" role="status">{copied && 'Copied'}</span>
  </div>;
}

export function Refunds() {
  return <Collection endpoint="refunds" title="Refunds to send"
    description="Students who paid for a session that won’t take place, longest wait first."
    search="Search payment ID" empty="No refunds to send"
    columns={['Student', 'Session', 'Why', 'To refund', 'Payment ID']}
    render={row => [
      <Person key="student" user={row.student || { name: 'Deleted account' }} />,
      <div key="session">{formatBooking(row)}<small>With {row.interviewer?.name || 'a deleted account'}</small></div>,
      <div key="why">{reasons[row.status]}<small>Paid {dateLabel(row.paidAt)}</small></div>,
      <div key="amount"><strong>₹{number(row.amount - row.returned)}</strong>{row.returned > 0 && <small>₹{number(row.returned)} of ₹{number(row.amount)} is back</small>}</div>,
      <PaymentId key="payment" id={row.razorpayPaymentId} />,
    ]}>
    <p className="adm-sub">Copy the payment ID, find that payment in Razorpay and refund it there. The row disappears by itself once Razorpay confirms the refund.</p>
  </Collection>;
}
