import { sendContactEmail } from '@/lib/email/email';
import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/accounts/auth';
import { connectDB } from '@/lib/db';
import { User } from '@/lib/models';
import { getEffectivePlan, planAllows, PLANS } from '@/lib/payments/plans';
import { applyRouteRateLimit, getRequestMeta } from '@/lib/api';
import { logError, logInfo } from '@/lib/logger';
import { contactSchema, parseWithSchema } from '@/lib/validation';
import { refuseInDemo } from '@/lib/demo/rules';

/** Who is logged in while writing, so that a message from somebody with priority support stands out. The form works without it. */
async function senderAccount() {
  try {
    const login = await getAuthUser();
    if (!login) return null;
    await connectDB();
    const user = await User.findById(login.id).select('email plan planStatus planExpiresAt').lean();
    return user && { email: user.email, plan: PLANS[getEffectivePlan(user)].name, priority: planAllows(user, 'prioritySupport') };
  } catch (err) {
    logError('contact.account_failed', { message: err.message });
    return null;
  }
}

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
      await sendContactEmail(inbox, parsed.data, await senderAccount());
    } catch (emailErr) {
      logError('contact.email_failed', { ...getRequestMeta(request), email, message: emailErr.message });
      return NextResponse.json({ success: false, message: 'Unable to send message right now. Please try again later.' }, { status: 502 });
    }

    logInfo('contact.submitted', { ...getRequestMeta(request), email, type });
    return NextResponse.json({ success: true, message: 'Message sent. Thank you for writing.' });
  } catch (err) {
    logError('contact.error', { ...getRequestMeta(request), message: err.message });
    return NextResponse.json({ success: false, message: 'Something went wrong. Please try again.' }, { status: 500 });
  }
}
