import { logError } from '@/lib/logger';

import { renderEmail } from './email-template';

// Select a single sender. A delivery failure must never switch identities.
export function mailConfigured() {
  if (process.env.RESEND_API_KEY) return Boolean(process.env.EMAIL_FROM?.trim());
  return Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASS);
}

export async function sendEmail({ to, subject, html, text, replyTo }) {
  if (!mailConfigured()) throw new Error('Email delivery is not configured');
  if (process.env.RESEND_API_KEY) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + process.env.RESEND_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM, to: [to], subject, html, text, ...(replyTo && { reply_to: replyTo }),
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
    to, subject, html, text, ...(replyTo && { replyTo }),
  });
}

function appUrl(path) {
  return (process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '') + path;
}

function sendNotification(to, name, options) {
  const greeting = name ? `Hi ${name},` : 'Hi there,';
  return sendEmail({ to, subject: options.subject, ...renderEmail({ greeting, ...options }) });
}

export async function sendPasswordResetEmail(name, email, token) {
  return sendNotification(email, name, {
    subject: 'Reset your PrepEdge password', preview: 'Choose a new password within the next hour.',
    heading: 'Choose a new password', message: 'Someone asked to reset the password for your PrepEdge account. If it was you, choose a new one here.',
    action: 'Reset password', url: appUrl('/reset-password?token=' + encodeURIComponent(token)),
    expiry: '1 hour', note: 'Wasn’t you? You can ignore this email. Your password stays the same.',
  });
}

export async function sendPasswordChangedEmail(name, email) {
  return sendNotification(email, name, {
    subject: 'Your PrepEdge password was changed', preview: 'Every other device was logged out.',
    heading: 'Your password was changed', message: 'The password for your PrepEdge account was just changed, and every other device was logged out.',
    action: 'This wasn’t me', url: appUrl('/forgot-password'), note: 'Was it you? Then there is nothing to do.',
  });
}

export async function sendAccountDeletedEmail(name, email) {
  return sendNotification(email, name, {
    subject: 'Your PrepEdge account was deleted', preview: 'Your account and your data are gone.',
    heading: 'Your account is deleted', message: 'Your PrepEdge account and the data in it are gone. If you paid for something, we keep a record of the payment without your name.',
    note: 'This is the last email about your account. Wasn’t it you? Tell us on the contact page.',
  });
}

export async function sendVerificationEmail(name, email, token) {
  return sendNotification(email, name, {
    subject: 'Verify your PrepEdge account', preview: 'Confirm your email to start practicing.',
    heading: 'Confirm your email', message: 'Thanks for joining PrepEdge. Confirm this is your email address, and you can start practicing.',
    action: 'Verify email', url: appUrl('/api/auth/verify-email?token=' + encodeURIComponent(token)),
    expiry: '24 hours', note: 'Didn’t sign up for PrepEdge? You can ignore this email.',
  });
}

export async function sendNewBookingEmail(name, email, details) {
  return sendNotification(email, name, {
    subject: 'New PrepEdge booking request', preview: details.student + ' is waiting for your answer.',
    heading: 'Someone wants to book you', message: details.student + ' has paid and is waiting for your answer. Accept or decline the session in PrepEdge.',
    details: [['Student', details.student], ['Session', details.service], ['When', details.slot]],
    action: 'Answer request', url: appUrl('/interviewer/bookings'),
  });
}

const stages = {
  reviewed: ['Your application was read', job => `${job.company} has read your application. We’ll tell you if it moves to the next stage.`],
  shortlisted: ['You’re on the shortlist', job => `${job.company} has shortlisted you. This is a good time to practice for the interview.`],
  interviewed: ['Interview stage', job => `${job.company} has moved your application to the interview stage.`],
  hired: ['Congratulations!', job => `${job.company} has marked you as hired. Well done.`],
  rejected: ['An update on your application', job => `${job.company} has decided not to go further with your application this time. Thank you for applying.`],
};

export async function sendApplicationStatusEmail(name, email, details) {
  const [heading, message] = stages[details.status] || ['An update on your application', job => `${job.company} has updated your application.`];
  return sendNotification(email, name, {
    // A line break in a job title must not reach the email headers.
    subject: `Your application for ${details.jobTitle} at ${details.company}`.replace(/[\r\n]+/g, ' '),
    preview: message(details), heading, message: message(details),
    details: [['Job', details.jobTitle], ['Company', details.company]],
    action: 'See my applications', url: appUrl('/dashboard/jobs'),
  });
}

/** Passes a contact form message to the PrepEdge inbox. Replying answers the visitor. */
export async function sendContactEmail(inbox, { name, email, type, subject, message }, account = null) {
  const title = `${account?.priority ? 'Priority: ' : ''}[PrepEdge ${type}] ${subject || 'New message'}`.replace(/[\r\n]+/g, ' ');
  return sendEmail({
    to: inbox, subject: title, replyTo: email,
    ...renderEmail({
      subject: title, preview: message.slice(0, 120), heading: 'New message', message: `${name} wrote to you from the contact page. Reply to this email to answer them.`,
      details: [['Name', name], ['Email', email], ['About', type], ...(subject ? [['Subject', subject]] : []), ...(account ? [['Account', `${account.email}, ${account.plan} plan`]] : [])], quote: message,
    }),
  });
}
