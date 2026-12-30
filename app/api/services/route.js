import { publicInterviewer } from '@/lib/bookings/interviewer-visibility';
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { InterviewerService } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { applyRouteRateLimit, clampNumber, jsonError, safeJson } from '@/lib/api';
import { parseWithSchema, serviceSchema } from '@/lib/validation';
import { objectId } from '@/lib/admin/server';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  await connectDB();
  const url          = new URL(request.url);
  const interviewerId = url.searchParams.get('interviewer');
  const query = { isActive: true };
  let owner = false;
  if (interviewerId) {
    if (!/^[a-f0-9]{24}$/i.test(interviewerId)) return NextResponse.json({ success: true, services: [] });
    query.interviewer = interviewerId;
    const auth = await requireAuth(request, { accountType: 'interviewer', requireVerified: true });
    owner = !auth.error && String(auth.userId) === interviewerId;
  }
  const services = await InterviewerService.find(query).populate({
    path: 'interviewer',
    select: 'name currentCompany expertise city linkedin',
    match: owner ? {} : publicInterviewer,
  }).sort({ price: 1 });
  return NextResponse.json({ success: true, services: services.filter(service => service.interviewer) });
}

export async function POST(request) {
  const auth = await requireAuth(request, { accountType: 'interviewer', requireActive: true, requireVerified: true });
  if (auth.error) return auth.error;
  const parsed = parseWithSchema(serviceSchema, await safeJson(request));
  if (!parsed.success) return jsonError(parsed.message);
  const { type, description } = parsed.data;
  const duration = clampNumber(parsed.data.duration, 15, 180);
  const price = clampNumber(parsed.data.price, 1, 50000);
  if (!duration || !price) return jsonError('Enter a length and a price.');
  const limited = await applyRouteRateLimit(request, 'services:add', {
    subject: auth.userId, limit: 30, windowMs: 60 * 60 * 1000, message: 'You’ve added many services in the last hour. Please try again later.',
  });
  if (limited) return limited;
  await connectDB();
  const service = await InterviewerService.create({ interviewer: auth.userId, type, duration, price, description });
  return NextResponse.json({ success: true, service }, { status: 201 });
}

export async function DELETE(request) {
  const auth = await requireAuth(request, { accountType: 'interviewer', requireActive: true });
  if (auth.error) return auth.error;
  await connectDB();
  const body = await safeJson(request);
  const id = body?.id;
  const service = objectId(id) && await InterviewerService.findOneAndUpdate({ _id: id, interviewer: auth.userId, isActive: true }, { isActive: false });
  if (!service) return NextResponse.json({ success: false, message: 'Service not found' }, { status: 404 });
  return NextResponse.json({ success: true });
}
