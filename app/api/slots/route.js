import { publicInterviewer } from '@/lib/interviewer-visibility';
import { dateKey, formatDay, formatTime, startOfSession } from '@/lib/booking-time';
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { TimeSlot, User } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { getAuthUser } from '@/lib/auth';
import { openSlotFilter } from '@/lib/booking-payments';
import { jsonError, safeJson } from '@/lib/api';
import { objectId } from '@/lib/admin/server';

export const dynamic = 'force-dynamic';

const LOCK_MS = 10 * 1000; // frees itself if a save is cut off
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Saves for one expert take turns. Otherwise two requests can both check for overlaps
 * before either has saved, and then sell the same hour to two students.
 */
async function inTurn(userId, save) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const now = new Date();
    const slotsLockedUntil = new Date(now.getTime() + LOCK_MS);
    const { modifiedCount } = await User.updateOne(
      { _id: userId, $or: [{ slotsLockedUntil: null }, { slotsLockedUntil: { $lte: now } }] },
      { $set: { slotsLockedUntil } }
    );
    if (modifiedCount) {
      try {
        return await save();
      } finally {
        await User.updateOne({ _id: userId, slotsLockedUntil }, { $unset: { slotsLockedUntil: 1 } }).catch(() => {});
      }
    }
    await pause(100);
  }
  return jsonError('Your other times are still being saved. Please try again in a moment.', 409);
}

export async function GET(request) {
  await connectDB();
  const url = new URL(request.url);
  const requestedInterviewerId = url.searchParams.get('interviewer');
  const today = dateKey();

  let interviewerId = requestedInterviewerId;
  let includeBooked = false;

  if (!interviewerId) {
    const auth = await requireAuth(request, { accountType: 'interviewer', requireActive: true, requireVerified: true });
    if (auth.error) return auth.error;
    interviewerId = auth.userId;
    includeBooked = true;
  } else if (!/^[a-f0-9]{24}$/i.test(interviewerId) ||
    !await User.exists({ ...publicInterviewer, _id: interviewerId })) {
    return NextResponse.json({ success: true, slots: [] });
  }

  const query = {
    interviewer: interviewerId,
    date: { $gte: today },
    // Students still see a slot they are holding, so they can return to checkout.
    ...(includeBooked ? {} : openSlotFilter((await getAuthUser())?.id)),
  };

  const slots = await TimeSlot.find(query).select('-heldBy -bookedBy').sort({ date: 1, startTime: 1 });
  const now = Date.now();
  return NextResponse.json({ success: true, slots: slots.filter(s => s.isBooked || startOfSession(s) > now) });
}

export async function POST(request) {
  const auth = await requireAuth(request, { accountType: 'interviewer', requireActive: true, requireVerified: true });
  if (auth.error) return auth.error;
  await connectDB();
  const body = await safeJson(request);
  if (!Array.isArray(body?.slots) || !body.slots.length || body.slots.length > 50) return jsonError('Choose at least one time.');

  const slots = body.slots.map(slot => ({
    date: String(slot?.date || '').trim(),
    startTime: String(slot?.startTime || '').trim(),
    endTime: String(slot?.endTime || '').trim(),
    interviewer: auth.userId,
  }));
  const now = Date.now();
  const valid = slot => startOfSession(slot) > now && startOfSession({ ...slot, startTime: slot.endTime }) > startOfSession(slot);
  if (!slots.every(valid)) return jsonError('Choose a future date, and an end time after the start time.');

  return inTurn(auth.userId, () => saveSlots(auth.userId, slots));
}

async function saveSlots(userId, slots) {
  // Two overlapping times could be booked by two students for the same hour.
  const taken = await TimeSlot.find({ interviewer: userId, date: { $in: slots.map(slot => slot.date) } }).select('date startTime endTime').lean();
  for (const slot of slots) {
    const clash = taken.find(other => other.date === slot.date && other.startTime < slot.endTime && slot.startTime < other.endTime);
    if (clash) return jsonError(`This overlaps your ${formatTime(clash.startTime)} to ${formatTime(clash.endTime)} time on ${formatDay(clash.date)}.`, 409);
    taken.push(slot);
  }

  try {
    const created = await TimeSlot.insertMany(slots);
    return NextResponse.json({ success: true, slots: created }, { status: 201 });
  } catch (err) {
    if (err.code !== 11000) throw err;
    return jsonError('You already have a time that starts then. Refresh to see your times.', 409);
  }
}

export async function DELETE(request) {
  const auth = await requireAuth(request, { accountType: 'interviewer', requireActive: true });
  if (auth.error) return auth.error;
  await connectDB();
  const body = await safeJson(request);
  const id = body?.id;
  const removed = objectId(id) && await TimeSlot.findOneAndDelete({ _id: id, interviewer: auth.userId, ...openSlotFilter() });
  if (!removed) return jsonError('This slot is booked or a student is paying for it.', 409);
  return NextResponse.json({ success: true });
}
