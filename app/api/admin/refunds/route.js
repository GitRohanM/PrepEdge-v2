import { Booking } from '@/lib/models';
import { adminRoute, ok, pageOf, searchFilter, shownRows } from '@/lib/admin/server';
import { refundsDue } from '@/lib/payments/refunds';

/** Paid sessions that won't take place. A row leaves this list when Razorpay reports that all of its money is back. */
export const GET = adminRoute(async (request, auth, params) => {
  const { user: student } = await shownRows();
  const filter = { $and: [refundsDue(), searchFilter(params, ['razorpayPaymentId']), student ? { student } : {}] };
  const { rows, pagination } = await pageOf(Booking, params, filter,
    'student interviewer date startTime amount status razorpayPaymentId paidAt refunds', { paidAt: 1, _id: 1 });
  await Booking.populate(rows, [{ path: 'student', select: 'name email' }, { path: 'interviewer', select: 'name' }]);
  return ok({
    refunds: rows.map(({ refunds = [], ...row }) => ({ ...row, returned: refunds.reduce((sum, refund) => sum + refund.amount, 0) / 100 })),
    pagination,
  });
});
