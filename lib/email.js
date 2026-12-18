import { logError } from '@/lib/logger';

import { renderEmail } from './email-template';

// Select a single sender. A delivery failure must never switch identities.
export function mailConfigured() {
  if (process.env.RESEND_API_KEY) return Boolean(process.env.EMAIL_FROM?.trim());
  return Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASS);
}

export async function sendEmail({ to, subject, html, text }) {
  if (!mailConfigured()) throw new Error('Email delivery is not configured');
  if (process.env.RESEND_API_KEY) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + process.env.RESEND_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM, to: [to], subject, html, text,
      }),
    });
    if (!res.ok) {
      logError('email.resend_failed', { status: res.status });
      throw new Error('Email provider rejected the message');
    }
    return;
  }

  const nodemailer = (await import('nodemailer')).default;
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
  });
  await transporter.sendMail({
    from: { name: 'PrepEdge', address: process.env.EMAIL_USER },
    to, subject, html, text,
  });
}

function appUrl(path) {
  return (process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '') + path;
}

function sendNotification(to, options) {
  return sendEmail({ to, subject: options.subject, ...renderEmail(options) });
}

export async function sendPasswordResetEmail(name, email, token) {
  return sendNotification(email, {
    name, subject: 'Reset your PrepEdge password', preview: 'Choose a new password within the next hour.',
    category: 'Account security', heading: 'Reset your', accent: 'password',
    message: 'We received a request to reset your PrepEdge password. Use the button below to choose a new one.',
    action: 'Reset password', url: appUrl('/reset-password?token=' + encodeURIComponent(token)),
    expiry: '1 hour', note: 'Didn’t request a reset? You can ignore this email. Your password will stay the same.',
  });
}

export async function sendVerificationEmail(name, email, token) {
  return sendNotification(email, {
    name, subject: 'Verify your PrepEdge account', preview: 'Confirm your email to start practicing.',
    category: 'Welcome to PrepEdge', heading: 'Verify your', accent: 'email',
    message: 'Thanks for joining PrepEdge! Confirm your email address to start practicing for your next interview.',
    action: 'Verify email', url: appUrl('/api/auth/verify-email?token=' + encodeURIComponent(token)),
    expiry: '24 hours', note: 'If you didn’t sign up for PrepEdge, you can ignore this email.',
  });
}

export async function sendBookingConfirmedEmail(name, email, details) {
  const meeting = /^https?:\/\//i.test(details.meetingLink) && URL.canParse(details.meetingLink);
  return sendNotification(email, {
    name, subject: 'Your PrepEdge session is confirmed', preview: 'Your interviewer confirmed your booking.',
    category: 'Your booking', heading: 'Session', accent: 'confirmed',
    message: 'Your interviewer confirmed your session. Here are the details.',
    details: [['Service', details.service], ['Interviewer', details.interviewer], ['When', details.slot]],
    action: meeting ? 'Join session' : 'View bookings',
    url: meeting ? details.meetingLink : appUrl('/dashboard/bookings'),
  });
}

export async function sendNewBookingEmail(name, email, details) {
  return sendNotification(email, {
    name, subject: 'New PrepEdge booking request', preview: 'A student is waiting for your confirmation.',
    category: 'Interviewer', heading: 'New booking', accent: 'request',
    message: 'Please review the requested time and confirm the booking in PrepEdge.',
    details: [['Student', details.student], ['Service', details.service], ['When', details.slot]],
    action: 'Review booking', url: appUrl('/interviewer/bookings'),
  });
}

export async function sendApplicationStatusEmail(name, email, details) {
  return sendNotification(email, {
    name, subject: ('Application update — ' + details.jobTitle + ' at ' + details.company).replace(/[\r\n]+/g, ' '),
    preview: 'Your application status has changed.', category: 'PrepEdge jobs',
    heading: 'Application', accent: 'update', message: 'Your application has a new status.',
    details: [['Role', details.jobTitle], ['Company', details.company], ['Status', details.status]],
    action: 'View applications', url: appUrl('/dashboard/jobs'),
  });
}
