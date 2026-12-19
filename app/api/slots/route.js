import { publicInterviewer } from '@/lib/interviewer-visibility';
import { dateKey, startOfSession } from '@/lib/booking-time';
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { TimeSlot, User } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { safeJson } from '@/lib/api';

export const dynamic = 'force-dynamic';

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
    ...(includeBooked ? {} : { isBooked: false }),
  };

  const slots = await TimeSlot.find(query).sort({ date: 1, startTime: 1 });
  const now = Date.now();
  return NextResponse.json({ success: true, slots: slots.filter(s => s.isBooked || startOfSession(s) > now) });
}

export async function POST(request) {
  const auth = await requireAuth(request, { accountType: 'interviewer', requireActive: true, requireVerified: true });
  if (auth.error) return auth.error;
  await connectDB();
  const body = await safeJson(request);
  const slots = body?.slots;
  if (!slots?.length) return NextResponse.json({ success: false, message: 'No slots provided' }, { status: 400 });

  const normalizedSlots = slots
    .map((slot) => ({
      date: String(slot?.date || '').trim(),
      startTime: String(slot?.startTime || '').trim(),
      endTime: String(slot?.endTime || '').trim(),
      interviewer: auth.userId,
    }))
    .filter((slot) => slot.date && slot.startTime && slot.endTime && slot.endTime > slot.startTime);

  if (!normalizedSlots.length) {
    return NextResponse.json({ success: false, message: 'Each slot must include a valid date, start time and end time' }, { status: 400 });
  }

  const existing = await TimeSlot.find({
    interviewer: auth.userId,
    $or: normalizedSlots.map((slot) => ({
      date: slot.date,
      startTime: slot.startTime,
      endTime: slot.endTime,
    })),
  }).lean();

  const existingKeys = new Set(existing.map((slot) => `${slot.date}|${slot.startTime}|${slot.endTime}`));
  const uniqueSlots = normalizedSlots.filter((slot) => !existingKeys.has(`${slot.date}|${slot.startTime}|${slot.endTime}`));

  if (!uniqueSlots.length) {
    return NextResponse.json({ success: false, message: 'These slots already exist' }, { status: 409 });
  }

  const created = await TimeSlot.insertMany(uniqueSlots);
  return NextResponse.json({ success: true, slots: created }, { status: 201 });
}

export async function DELETE(request) {
  const auth = await requireAuth(request, { accountType: 'interviewer', requireActive: true });
  if (auth.error) return auth.error;
  await connectDB();
  const body = await safeJson(request);
  const id = body?.id;
  await TimeSlot.findOneAndDelete({ _id: id, interviewer: auth.userId, isBooked: false });
  return NextResponse.json({ success: true });
}
