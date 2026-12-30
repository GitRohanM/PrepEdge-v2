import * as models from '../models';
import { HOLD } from '../bookings/booking-payments';
import { dateKey } from '../bookings/booking-time';
import { GOES_WITH_ACCOUNT } from '../demo/visits';
import { eraseApplications } from '../hiring/job-applications';
import { refundsDue } from '../payments/refunds';
import { transaction } from '../transaction';

const { AdminEvent, Booking, CommunityPost, InterviewerService, JobApplication, JobListing, Notification, Resource, Subscription, TimeSlot, User } = models;

/** A payment can arrive some minutes after the checkout was opened. */
const PAYMENT_MS = 30 * 60 * 1000;

/** Why this account can't be deleted right now, in words for its owner, or null. */
export async function deletionBlocked({ _id, isAdmin }, session = null) {
  if (isAdmin) return 'You’re an admin. Ask another admin to remove your admin access first.';
  const mine = { $or: [{ student: _id }, { interviewer: _id }] };
  const now = new Date();
  if (await Booking.exists({ ...mine, status: { $in: ['paid', 'confirmed'] }, date: { $gte: dateKey(now) } }).session(session)) {
    return 'You have a paid session coming up. You can delete your account the day after it.';
  }
  if (await Booking.exists({ student: _id, ...refundsDue(now) }).session(session)) {
    return 'We still owe you a refund. You can delete your account once it has been sent.';
  }
  const recently = { $gt: new Date(now.getTime() - PAYMENT_MS) };
  if (await Booking.exists({ ...mine, status: 'pending_payment', createdAt: recently }).session(session)
    || await Subscription.exists({ user: _id, status: 'pending', createdAt: recently }).session(session)) {
    return 'A payment may still be on its way. Please try again in half an hour.';
  }
  return null;
}

/**
 * Deletes an account and everything that says something about its owner, all of it or nothing.
 * Payments and paid sessions stay, but only as numbers and dates: nothing in them leads to a person.
 * Returns { refused } with the reason, or { deleted } with the account as it was.
 */
export const deleteAccount = userId => transaction(async session => {
  const user = await User.findById(userId).select('name email isAdmin profilePhoto').session(session).lean();
  if (!user) return { refused: 'This account is already deleted.' };
  const refused = await deletionBlocked(user, session);
  if (refused) return { refused };
  const { _id } = user;
  const quietly = { session, timestamps: false };

  // Applications the companies still count.
  const jobs = await JobApplication.find({ student: _id, removedJob: null, withdrawnAt: null }).session(session).distinct('job');
  await JobListing.updateMany({ _id: { $in: jobs }, applicants: { $gt: 0 } }, { $inc: { applicants: -1 } }, quietly);
  for (const [name, owner] of GOES_WITH_ACCOUNT) await models[name].deleteMany({ [owner]: _id }, { session });

  // Messages to other people about these sessions hold the name. These updates also write to every booking,
  // so a payment that is being saved at this moment makes one of the two start again.
  const bookings = await Booking.find({ $or: [{ student: _id }, { interviewer: _id }] }).session(session).distinct('_id');
  await Notification.deleteMany({ $or: [{ 'data.bookingId': { $in: bookings } }, { 'data.studentId': _id }] }, { session });
  await Booking.updateMany({ student: _id }, { $set: { studentNotes: '', interviewerNotes: '', cancelReason: '', meetingLink: '' } }, { session });
  await Booking.updateMany({ interviewer: _id }, { $set: { meetingLink: '' } }, { session });
  await TimeSlot.updateMany({ heldBy: _id }, { $unset: HOLD }, quietly);
  await TimeSlot.deleteMany({ interviewer: _id }, { session });
  await InterviewerService.deleteMany({ interviewer: _id }, { session });

  const listings = await JobListing.find({ company: _id }).select('title companyName').session(session).lean();
  for (const job of listings) await eraseApplications({ job: job._id }, job, session);
  await JobListing.deleteMany({ company: _id }, { session });

  await CommunityPost.deleteMany({ author: _id }, { session });
  await CommunityPost.updateMany({ 'replies.author': _id }, { $pull: { replies: { author: _id } } }, quietly);
  await CommunityPost.updateMany({ upvotedBy: _id }, { $pull: { upvotedBy: _id }, $inc: { upvotes: -1 } }, quietly);

  // What an admin did stays in the log. The names go.
  await Resource.updateMany({ addedBy: _id }, { $unset: { addedBy: 1 } }, quietly);
  await AdminEvent.updateMany({ targetId: _id }, { $set: { target: 'Deleted account' } }, { session });
  await AdminEvent.updateMany({ actorId: _id }, { $set: { actor: 'Former admin' } }, { session });

  await User.deleteOne({ _id }, { session });
  return { deleted: user };
});
