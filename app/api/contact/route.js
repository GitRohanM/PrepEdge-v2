import { sendContactEmail } from '@/lib/email';
import { NextResponse } from 'next/server';
import { applyRouteRateLimit, getRequestMeta } from '@/lib/api';
import { logError, logInfo } from '@/lib/logger';
import { contactSchema, parseWithSchema } from '@/lib/validation';
import { refuseInDemo } from '@/lib/demo/rules';

export async function POST(request) {
  const refused = refuseInDemo(request);
  if (refused) return refused;
  try {
    const rateLimitResponse = await applyRouteRateLimit(request, 'contact:form', {
      limit: Number(process.env.CONTACT_RATE_LIMIT_PER_HOUR || 10),
      windowMs: 60 * 60 * 1000,
      message: 'Contact request limit reached for this hour.',
    });
    if (rateLimitResponse) return rateLimitResponse;

    const body = await request.json();
    const parsed = parseWithSchema(contactSchema, body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.message, issues: parsed.issues },
        { status: 400 }
      );
    }

    const { email, type } = parsed.data;

    try {
      const inbox = process.env.CONTACT_EMAIL || process.env.EMAIL_USER;
      if (!inbox) throw new Error('Contact inbox is not configured');
      await sendContactEmail(inbox, parsed.data);
    } catch (emailErr) {
      logError('contact.email_failed', { ...getRequestMeta(request), email, message: emailErr.message });
      return NextResponse.json({ success: false, message: 'Unable to send message right now. Please try again later.' }, { status: 502 });
    }

    logInfo('contact.submitted', { ...getRequestMeta(request), email, type });
    return NextResponse.json({ success: true, message: 'Message sent! We will get back to you within 24 hours.' });
  } catch (err) {
    logError('contact.error', { ...getRequestMeta(request), message: err.message });
    return NextResponse.json({ success: false, message: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
