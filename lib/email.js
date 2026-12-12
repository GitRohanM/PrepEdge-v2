/**
 * PrepEdge Email Service
 * Primary: Resend (reliable, works on Vercel)
 * Fallback: Nodemailer + Gmail (dev only)
 */
import { logError, logInfo } from '@/lib/logger';

// ── Shared beautiful email template ───────────────────────────
function baseTemplate(title, preheader, bodyHtml) {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000';
  const logoUrl = `${baseUrl}/logo-active.png?v=21`;

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:'Segoe UI',Arial,sans-serif">
<div style="max-width:560px;margin:40px auto;background:white;border-radius:20px;overflow:hidden;box-shadow:0 4px 32px rgba(0,0,0,0.08)">
  <!-- Header -->
  <div style="background:linear-gradient(135deg,#0f172a,#1e293b);padding:36px 40px;text-align:center">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto 14px">
      <tr><td style="width:60px;height:60px;background:white;border-radius:16px;text-align:center;vertical-align:middle;box-shadow:0 4px 16px rgba(0,0,0,0.2)">
        <img src="${logoUrl}" alt="PrepEdge" width="42" height="42" style="display:inline-block;vertical-align:middle" />
      </td></tr>
    </table>
    <h1 style="color:white;font-size:22px;font-weight:900;margin:0;letter-spacing:-0.5px">PrepEdge</h1>
  </div>
  <!-- Body -->
  <div style="padding:36px 40px">
    ${bodyHtml}
  </div>
  <!-- Footer -->
  <div style="background:#f8faff;padding:20px 40px;text-align:center;border-top:1px solid #e2e8f8">
    <p style="color:#94a3b8;font-size:12px;margin:0">© 2025 PrepEdge · All rights reserved</p>
    <p style="color:#94a3b8;font-size:11px;margin:6px 0 0">If you didn't request this email, you can safely ignore it.</p>
  </div>
</div>
</body>
</html>`;
}

// ── Send function — tries Resend first, falls back to Gmail ────
async function sendEmail({ to, subject, html }) {
  // Try Resend (production)
  if (process.env.RESEND_API_KEY) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from:    process.env.EMAIL_FROM || 'PrepEdge <noreply@prepedge.com>',
        to:      [to],
        subject,
        html,
      }),
    });
    if (res.ok) return;
    const err = await res.json().catch(() => ({}));
    logError('email.resend_failed', { status: res.status, message: err?.message });
  }

  // Fallback: Nodemailer + Gmail (dev)
  if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
    try {
      const nodemailer = (await import('nodemailer')).default;
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
      });
      await transporter.sendMail({
        from: `"PrepEdge" <${process.env.EMAIL_USER}>`,
        to, subject, html,
      });
      return;
    } catch (err) {
      logError('email.nodemailer_failed', { message: err.message });
    }
  }

  // Dev: log a metadata-only stub so the developer can confirm the call,
  // but never spill the email body (PII, tokens) into the console.
  logInfo('email.no_provider_configured', { to, subject });
}

// ── 1. Verification Email ──────────────────────────────────────
export async function sendVerificationEmail(name, email, token) {
  const base = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000';
  const url  = `${base}/api/auth/verify-email?token=${token}`;

  await sendEmail({
    to:      email,
    subject: '🎯 Verify your PrepEdge account',
    html:    baseTemplate('Verify Email', 'Activate your PrepEdge account', `
      <h2 style="font-size:20px;font-weight:800;color:#0a0f1e;margin:0 0 10px">Hey ${name}! 👋</h2>
      <p style="color:#5a6580;font-size:15px;line-height:1.75;margin:0 0 28px">
        Welcome to PrepEdge! Click the button below to verify your email and start your AI-powered interview preparation journey.
      </p>
      <div style="text-align:center;margin-bottom:28px">
        <a href="${url}" style="display:inline-block;background:linear-gradient(135deg,#6366f1,#4f46e5);color:white;text-decoration:none;padding:14px 36px;border-radius:12px;font-weight:700;font-size:15px">
          Verify My Email →
        </a>
      </div>
      <div style="background:#f0f4ff;border:1px solid #c7d2fe;border-radius:10px;padding:12px 16px">
        <p style="color:#5a6580;font-size:13px;margin:0">⏰ This link expires in <strong>24 hours</strong>.</p>
      </div>
    `),
  });
}

// ── 2. Password Reset Email ────────────────────────────────────
export async function sendPasswordResetEmail(name, email, token) {
  const base = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000';
  const url  = `${base}/reset-password?token=${token}`;

  await sendEmail({
    to:      email,
    subject: '🔑 Reset your PrepEdge password',
    html:    baseTemplate('Reset Password', 'Reset your PrepEdge password', `
      <h2 style="font-size:20px;font-weight:800;color:#0a0f1e;margin:0 0 10px">Password Reset</h2>
      <p style="color:#5a6580;font-size:15px;line-height:1.75;margin:0 0 28px">
        Hi ${name}, we received a request to reset your password. Click the button below to set a new one. If you didn't request this, ignore this email.
      </p>
      <div style="text-align:center;margin-bottom:28px">
        <a href="${url}" style="display:inline-block;background:linear-gradient(135deg,#6366f1,#4f46e5);color:white;text-decoration:none;padding:14px 36px;border-radius:12px;font-weight:700;font-size:15px">
          Reset Password →
        </a>
      </div>
      <div style="background:#fef3c7;border:1px solid #fde68a;border-radius:10px;padding:12px 16px">
        <p style="color:#92400e;font-size:13px;margin:0">⏰ This link expires in <strong>1 hour</strong>. If you did not request this, your account is safe.</p>
      </div>
    `),
  });
}

// ── 3. Booking Confirmed (to student) ─────────────────────────
export async function sendBookingConfirmedEmail(studentName, studentEmail, details) {
  await sendEmail({
    to:      studentEmail,
    subject: '✅ Your PrepEdge session is confirmed!',
    html:    baseTemplate('Session Confirmed', 'Your coaching session is confirmed', `
      <h2 style="font-size:20px;font-weight:800;color:#0a0f1e;margin:0 0 10px">Session Confirmed! ✅</h2>
      <p style="color:#5a6580;font-size:15px;line-height:1.75;margin:0 0 24px">
        Hi ${studentName}, your session has been confirmed. Here are the details:
      </p>
      <div style="background:#f0fdf8;border:1px solid #a7f3d0;border-radius:12px;padding:20px;margin-bottom:24px">
        <p style="margin:0 0 8px;font-size:14px;color:#0a0f1e"><strong>📋 Service:</strong> ${details.service}</p>
        <p style="margin:0 0 8px;font-size:14px;color:#0a0f1e"><strong>👔 Interviewer:</strong> ${details.interviewer}</p>
        <p style="margin:0 0 8px;font-size:14px;color:#0a0f1e"><strong>📅 Date & Time:</strong> ${details.slot}</p>
        ${details.meetingLink ? `<p style="margin:0;font-size:14px;color:#0a0f1e"><strong>🔗 Meeting Link:</strong> <a href="${details.meetingLink}" style="color:#6366f1">${details.meetingLink}</a></p>` : ''}
      </div>
      <p style="color:#5a6580;font-size:13px">Login to PrepEdge to view full booking details.</p>
    `),
  });
}

// ── 4. New Booking (to interviewer) ───────────────────────────
export async function sendNewBookingEmail(interviewerName, interviewerEmail, details) {
  await sendEmail({
    to:      interviewerEmail,
    subject: '📅 New booking on PrepEdge!',
    html:    baseTemplate('New Booking', 'You have a new coaching session booking', `
      <h2 style="font-size:20px;font-weight:800;color:#0a0f1e;margin:0 0 10px">New Booking! 📅</h2>
      <p style="color:#5a6580;font-size:15px;line-height:1.75;margin:0 0 24px">
        Hi ${interviewerName}, you have a new session booking. Please confirm it from your dashboard.
      </p>
      <div style="background:#f0fdf8;border:1px solid #a7f3d0;border-radius:12px;padding:20px;margin-bottom:24px">
        <p style="margin:0 0 8px;font-size:14px;color:#0a0f1e"><strong>🎓 Student:</strong> ${details.student}</p>
        <p style="margin:0 0 8px;font-size:14px;color:#0a0f1e"><strong>📋 Service:</strong> ${details.service}</p>
        <p style="margin:0;font-size:14px;color:#0a0f1e"><strong>📅 Slot:</strong> ${details.slot}</p>
      </div>
      <div style="text-align:center">
        <a href="${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/interviewer/bookings" style="display:inline-block;background:linear-gradient(135deg,#059669,#10b981);color:white;text-decoration:none;padding:12px 28px;border-radius:12px;font-weight:700;font-size:14px">
          View Booking →
        </a>
      </div>
    `),
  });
}

// ── 5. Application Status Update (to student) ─────────────────
export async function sendApplicationStatusEmail(studentName, studentEmail, details) {
  const statusColor = { shortlisted:'#059669', rejected:'#dc2626', reviewed:'#d97706' };
  const statusEmoji = { shortlisted:'🎉', rejected:'😔', reviewed:'👀' };
  const color = statusColor[details.status] || '#6366f1';
  const emoji = statusEmoji[details.status] || '📋';

  await sendEmail({
    to:      studentEmail,
    subject: `${emoji} Application update — ${details.jobTitle} at ${details.company}`,
    html:    baseTemplate('Application Update', `Your application status has been updated`, `
      <h2 style="font-size:20px;font-weight:800;color:#0a0f1e;margin:0 0 10px">Application Update ${emoji}</h2>
      <p style="color:#5a6580;font-size:15px;line-height:1.75;margin:0 0 24px">
        Hi ${studentName}, the status of your application has been updated.
      </p>
      <div style="background:#f8faff;border:1px solid #e2e8f8;border-radius:12px;padding:20px;margin-bottom:24px">
        <p style="margin:0 0 8px;font-size:14px;color:#0a0f1e"><strong>💼 Job:</strong> ${details.jobTitle}</p>
        <p style="margin:0 0 12px;font-size:14px;color:#0a0f1e"><strong>🏢 Company:</strong> ${details.company}</p>
        <p style="margin:0;font-size:15px"><strong>Status: </strong><span style="color:${color};font-weight:800;text-transform:capitalize">${details.status}</span></p>
      </div>
      <div style="text-align:center">
        <a href="${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/dashboard/jobs" style="display:inline-block;background:linear-gradient(135deg,#6366f1,#4f46e5);color:white;text-decoration:none;padding:12px 28px;border-radius:12px;font-weight:700;font-size:14px">
          View Applications →
        </a>
      </div>
    `),
  });
}
