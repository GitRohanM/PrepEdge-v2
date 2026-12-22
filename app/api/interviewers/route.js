import { publicInterviewer } from '@/lib/interviewer-visibility';
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { User, InterviewerService, TimeSlot } from '@/lib/models';
import { openSlotFilter } from '@/lib/booking-payments';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  await connectDB();
  const url = new URL(request.url);
  const expertise = url.searchParams.get('expertise');
  const query = { ...publicInterviewer };
  if (expertise) query.expertise = expertise;

  const interviewers = await User.find(query)
    .select('name expertise currentCompany yearsOfExperience city linkedin interviewerBio isApprovedInterviewer rating')
    .lean();

  const interviewerIds = interviewers.map((interviewer) => interviewer._id);
  const today = new Date().toISOString().split('T')[0];

  const [services, openSlots] = await Promise.all([
    InterviewerService.find({ interviewer: { $in: interviewerIds }, isActive: true }).lean(),
    TimeSlot.find({ interviewer: { $in: interviewerIds }, ...openSlotFilter(), date: { $gte: today } }).select('interviewer').lean(),
  ]);

  const servicesByInterviewer = services.reduce((acc, service) => {
    const key = String(service.interviewer);
    if (!acc[key]) acc[key] = [];
    acc[key].push(service);
    return acc;
  }, {});

  const openSlotCounts = openSlots.reduce((acc, slot) => {
    const key = String(slot.interviewer);
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  const visibleInterviewers = interviewers
    .map((interviewer) => {
      const interviewerServices = servicesByInterviewer[String(interviewer._id)] || [];
      return {
        ...interviewer,
        services: interviewerServices,
        openSlotCount: openSlotCounts[String(interviewer._id)] || 0,
        minPrice: interviewerServices.length ? Math.min(...interviewerServices.map((service) => service.price)) : null,
      };
    })
    .filter((interviewer) => interviewer.services.length > 0);

  return NextResponse.json({ success: true, interviewers: visibleInterviewers });
}
