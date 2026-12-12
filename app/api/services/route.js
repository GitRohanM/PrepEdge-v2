import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { InterviewerService } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { clampNumber, safeJson } from '@/lib/api';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  await connectDB();
  const url          = new URL(request.url);
  const interviewerId = url.searchParams.get('interviewer');
  const query        = interviewerId ? { interviewer: interviewerId, isActive: true } : { isActive: true };
  const services     = await InterviewerService.find(query).populate('interviewer','name currentCompany expertise city linkedin').sort({ price: 1 });
  return NextResponse.json({ success: true, services });
}

export async function POST(request) {
  const auth = await requireAuth(request, { accountType: 'interviewer', requireActive: true, requireVerified: true });
  if (auth.error) return auth.error;
  await connectDB();
  const body = await safeJson(request);
  if (!body) return NextResponse.json({ success: false, message: 'Invalid request body' }, { status: 400 });
  const type = String(body.type || '').trim();
  const duration = clampNumber(body.duration, 15, 180);
  const price = clampNumber(body.price, 1, 50000);
  const description = String(body.description || '').trim();
  if (!type || !duration || !price)
    return NextResponse.json({ success: false, message: 'Type, duration and price are required' }, { status: 400 });
  const service = await InterviewerService.create({ interviewer: auth.userId, type, duration: Number(duration), price: Number(price), description: description || '' });
  return NextResponse.json({ success: true, service }, { status: 201 });
}

export async function DELETE(request) {
  const auth = await requireAuth(request, { accountType: 'interviewer', requireActive: true });
  if (auth.error) return auth.error;
  await connectDB();
  const body = await safeJson(request);
  const id = body?.id;
  const service = await InterviewerService.findOneAndUpdate({ _id: id, interviewer: auth.userId }, { isActive: false });
  if (!service) return NextResponse.json({ success: false, message: 'Service not found' }, { status: 404 });
  return NextResponse.json({ success: true });
}
