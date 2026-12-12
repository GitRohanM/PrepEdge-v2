import { NextResponse } from 'next/server';
import { applyRouteRateLimit, getRequestMeta, escapeHtml } from '@/lib/api';
import { logError, logInfo } from '@/lib/logger';
import { contactSchema, parseWithSchema } from '@/lib/validation';

export async function POST(request) {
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

    const { name, email, type, subject, message } = parsed.data;

    // Escape all user content before placing it inside HTML — prevents XSS in admin inbox
    const safeHtml = `
      <p><strong>From:</strong> ${escapeHtml(name)} (${escapeHtml(email)})</p>
      <p><strong>Type:</strong> ${escapeHtml(type)}</p>
      <p><strong>Subject:</strong> ${escapeHtml(subject || '—')}</p>
      <p><strong>Message:</strong></p>
      <p style="white-space:pre-wrap;background:#f8fafc;padding:12px;border-radius:8px;border-left:3px solid #6c47ff">${escapeHtml(message)}</p>
    `;

    try {
      const nodemailer = (await import('nodemailer')).default;
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
      });
      await transporter.sendMail({
        from:    `"PrepEdge Contact" <${process.env.EMAIL_USER}>`,
        to:      process.env.EMAIL_USER,
        subject: `[PrepEdge ${escapeHtml(type)}] ${escapeHtml(subject || 'New message')}`,
        html:    safeHtml,
      });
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
