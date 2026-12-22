import { mailConfigured, sendVerificationEmail } from '@/lib/email';
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { User } from '@/lib/models';
import crypto from 'crypto';
import { applyRouteRateLimit, getRequestMeta, isValidEmail, normalizeEmail, safeJson } from '@/lib/api';
import { logError, logInfo } from '@/lib/logger';
import { parseWithSchema, registerSchema } from '@/lib/validation';

export async function POST(request) {
  if (!mailConfigured()) {
    return NextResponse.json({ success: false, message: 'Email delivery is temporarily unavailable. Please try again later.' }, { status: 503 });
  }
  try {
    const body = await safeJson(request);
    if (!body) {
      return NextResponse.json({ success: false, message: 'Invalid request body' }, { status: 400 });
    }
    const parsed = parseWithSchema(registerSchema, body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.message, issues: parsed.issues },
        { status: 400 }
      );
    }

    const {
      name, password, accountType,
      // student
      role, phone, experience, college, degree, graduationYear, city, skills, github, linkedin, portfolio,
      // interviewer
      expertise, currentCompany, yearsOfExperience, interviewerBio,
      // company
      companyName, companyWebsite, companySize, industry, companyDescription,
    } = parsed.data;
    const email = normalizeEmail(parsed.data.email);
    const trimmedName = String(name || '').trim();

    if (!trimmedName || !email || !password)
      return NextResponse.json({ success: false, message: 'Name, email and password are required' }, { status: 400 });
    if (!isValidEmail(email))
      return NextResponse.json({ success: false, message: 'Enter a valid email address' }, { status: 400 });
    if (password.length < 8)
      return NextResponse.json({ success: false, message: 'Password must be at least 8 characters' }, { status: 400 });
    if (!/[A-Z]/.test(password))
      return NextResponse.json({ success: false, message: 'Password must contain at least one uppercase letter' }, { status: 400 });
    if (!/[a-z]/.test(password))
      return NextResponse.json({ success: false, message: 'Password must contain at least one lowercase letter' }, { status: 400 });
    if (!/[0-9]/.test(password))
      return NextResponse.json({ success: false, message: 'Password must contain at least one number' }, { status: 400 });
    if (!/[^A-Za-z0-9]/.test(password))
      return NextResponse.json({ success: false, message: 'Password must contain at least one special character (!@#$%^&* etc.)' }, { status: 400 });

    const rateLimitResponse = await applyRouteRateLimit(request, 'auth:register', {
      subject: email,
      limit: 5,
      networkLimit: 60,
      windowMs: 60 * 60 * 1000,
      message: 'Too many signup attempts. Please try again later.',
    });
    if (rateLimitResponse) return rateLimitResponse;

    await connectDB();
    const exists = await User.findOne({ email });
    if (exists)
      return NextResponse.json({ success: false, message: 'An account with this email already exists' }, { status: 409 });

    const verificationToken   = crypto.randomBytes(32).toString('hex');
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const type = accountType || 'student';

    await User.create({
      name: trimmedName, email, password,
      accountType: type,
      // student fields
      role:           role           || 'Full Stack Developer',
      phone:          phone          || '',
      experience:     experience     || 'Fresher',
      college:        college        || '',
      degree:         degree         || '',
      graduationYear: graduationYear || '',
      city:           city           || '',
      skills:         skills         || '',
      github:         github         || '',
      linkedin:       linkedin       || '',
      portfolio:      portfolio      || '',
      // interviewer fields
      expertise:         expertise         || '',
      currentCompany:    currentCompany    || '',
      yearsOfExperience: yearsOfExperience || '',
      interviewerBio:    interviewerBio    || '',
      isApprovedInterviewer: false,
      // company fields
      companyName:        companyName        || '',
      companyWebsite:     companyWebsite     || '',
      companySize:        companySize        || '',
      industry:           industry           || '',
      companyDescription: companyDescription || '',
      // auth
      isVerified: false,
      verificationToken,
      verificationExpires,
      // Interviewers need admin approval before they can accept bookings
      isActive: true,
    });

    try {
      await sendVerificationEmail(trimmedName, email, verificationToken);
    } catch (e) {
      logError('auth.register_email_failed', { ...getRequestMeta(request), message: e.message });
      return NextResponse.json({ success: false, message: 'Account created, but email delivery failed. Request a new verification email from sign-in.' }, { status: 502 });
    }

    logInfo('auth.register_success', { ...getRequestMeta(request), email, accountType: type });
    return NextResponse.json({
      success: true,
      message: 'Account created! Please check your email to verify before logging in.',
    }, { status: 201 });
  } catch (err) {
    logError('auth.register_error', { ...getRequestMeta(request), message: err.message });
    return NextResponse.json({ success: false, message: 'We couldn’t create your account right now. Please try again in a few minutes.' }, { status: 500 });
  }
}
