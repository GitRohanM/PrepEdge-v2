import { publicInterviewer } from '@/lib/bookings/interviewer-visibility';
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Booking, User, InterviewerService, TimeSlot } from '@/lib/models';
import { dateKey, sessionFits, startOfSession } from '@/lib/bookings/booking-time';
import { openSlotFilter } from '@/lib/bookings/booking-payments';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  await connectDB();
  const url = new URL(request.url);
  const expertise = url.searchParams.get('expertise');
  const query = { ...publicInterviewer };
  if (expertise) query.expertise = expertise;

  const interviewers = await User.find(query)
    .select('name expertise currentCompany yearsOfExperience city linkedin interviewerBio isApprovedInterviewer')
    .lean();

  const interviewerIds = interviewers.map((interviewer) => interviewer._id);
  const now = Date.now();

  const [services, openSlots, reviews] = await Promise.all([
    InterviewerService.find({ interviewer: { $in: interviewerIds }, isActive: true }).lean(),
    TimeSlot.find({ interviewer: { $in: interviewerIds }, ...openSlotFilter(), date: { $gte: dateKey(now) } }).select('interviewer date startTime endTime').lean(),
    // Ratings come only from finished sessions. New accounts have a placeholder rating that must not be shown.
    Booking.aggregate([
      // A demo visitor's own sessions don't count, or the number would grow with every visit.
      { $match: { interviewer: { $in: interviewerIds }, status: 'completed', rating: { $gt: 0 }, demoExpiresAt: null } },
      { $group: { _id: '$interviewer', average: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]),
  ]);

  const servicesByInterviewer = services.reduce((acc, service) => {
    const key = String(service.interviewer);
    if (!acc[key]) acc[key] = [];
    acc[key].push(service);
    return acc;
  }, {});

  const reviewsOf = new Map(reviews.map(review => [String(review._id), review]));
  const openSlotCounts = openSlots.filter(slot => startOfSession(slot) > now
    && servicesByInterviewer[String(slot.interviewer)]?.some(service => sessionFits(slot, service.duration))).reduce((acc, slot) => {
    const key = String(slot.interviewer);
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  const visibleInterviewers = interviewers
    .map((interviewer) => {
      const interviewerServices = servicesByInterviewer[String(interviewer._id)] || [];
      return {
        ...interviewer,
        rating: reviewsOf.get(String(interviewer._id))?.average ?? null,
        ratingCount: reviewsOf.get(String(interviewer._id))?.count ?? 0,
        services: interviewerServices,
        openSlotCount: openSlotCounts[String(interviewer._id)] || 0,
        minPrice: interviewerServices.length ? Math.min(...interviewerServices.map((service) => service.price)) : null,
      };
    })
    .filter((interviewer) => interviewer.services.length > 0);

  return NextResponse.json({ success: true, interviewers: visibleInterviewers });
}
