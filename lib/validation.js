import { z } from 'zod';
import { MAX_LOGIN_PASSWORD, passwordProblem } from './password';

export const accountTypeSchema = z.enum(['student', 'interviewer', 'company']);

const optionalText = (max = 500) =>
  z.string().trim().max(max).optional().or(z.literal(''));

// A new password must also be one that the login below accepts.
const newPassword = z.string({ message: 'Choose a password' }).superRefine((password, ctx) => {
  const message = passwordProblem(password);
  if (message) ctx.addIssue({ code: 'custom', message });
});

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(160),
  password: newPassword,
  accountType: accountTypeSchema.optional(),
  role: optionalText(80),
  phone: optionalText(30),
  experience: optionalText(40),
  college: optionalText(120),
  degree: optionalText(120),
  graduationYear: optionalText(10),
  city: optionalText(80),
  skills: optionalText(500),
  github: optionalText(200),
  linkedin: optionalText(200),
  portfolio: optionalText(200),
  expertise: optionalText(80),
  currentCompany: optionalText(120),
  yearsOfExperience: optionalText(40),
  interviewerBio: optionalText(1200),
  companyName: optionalText(120),
  companyWebsite: optionalText(200),
  companySize: optionalText(40),
  industry: optionalText(80),
  companyDescription: optionalText(1200),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(160),
  password: z.string().min(1).max(MAX_LOGIN_PASSWORD),
});

export const resetPasswordSchema = z.object({
  token: z.string({ message: 'This reset link is incomplete' }).min(1, 'This reset link is incomplete').max(200),
  password: newPassword,
});

export const contactSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(160),
  type: z.string().trim().min(1).max(40).optional().default('General'),
  subject: z.string().trim().max(160).optional().default(''),
  message: z.string().trim().min(10).max(3000),
});

// The browser chooses only a service and a slot. The server sets the price, currency,
// date and interviewer from its own records.
const objectIdString = z
  .string()
  .trim()
  .regex(/^[a-f\d]{24}$/i, 'Invalid id');

export const razorpayOrderSchema = z.object({
  serviceId: objectIdString,
  slotId:    objectIdString,
  studentNotes: z.string().trim().max(1000).optional().default(''),
});

// Confirm a booking payment after the Razorpay window closes.
export const bookingPaymentSchema = z.object({
  razorpayOrderId:   z.string().min(1).max(120),
  razorpayPaymentId: z.string().min(1).max(120),
  razorpaySignature: z.string().min(1).max(256),
});

export const makeAdminSchema = z.object({
  email: z.string().trim().email().max(160),
  secret: z.string().min(1).max(200),
  recover: z.boolean().optional().default(false), // needed once the site has had an admin
});

// Subscription plan checkout. The *price* is derived server-side from
// lib/plans.js so the client cannot tamper with it.
export const subscriptionOrderSchema = z.object({
  plan:         z.enum(['pro', 'elite']),
  billingCycle: z.enum(['monthly', 'annual']).default('monthly'),
});

// Verify a Razorpay payment after the checkout modal closes.
export const subscriptionVerifySchema = z.object({
  razorpay_order_id:   z.string().min(1).max(120),
  razorpay_payment_id: z.string().min(1).max(120),
  razorpay_signature:  z.string().min(1).max(256),
});

// Profile update — allowlist of editable fields with size caps
export const profileUpdateSchema = z.object({
  // Common
  name:           z.string().trim().min(2).max(80).optional(),
  phone:          optionalText(30),
  city:           optionalText(80),
  bio:            optionalText(1200),
  profilePhoto:   optionalText(500),
  linkedin:       optionalText(200),
  github:         optionalText(200),
  portfolio:      optionalText(200),
  // Student
  role:               optionalText(80),
  experience:         optionalText(40),
  college:            optionalText(120),
  degree:             optionalText(120),
  graduationYear:     optionalText(10),
  skills:             optionalText(500),
  targetCompanies:    optionalText(500),
  // Interviewer
  expertise:          optionalText(80),
  currentCompany:     optionalText(120),
  yearsOfExperience:  optionalText(40),
  interviewerBio:     optionalText(1200),
  // Company
  companyName:        optionalText(120),
  companyWebsite:     optionalText(200),
  companySize:        optionalText(40),
  industry:           optionalText(80),
  companyDescription: optionalText(1200),
}).strict();

export function parseWithSchema(schema, payload) {
  const result = schema.safeParse(payload);
  if (result.success) return { success: true, data: result.data };

  return {
    success: false,
    message: result.error.issues[0]?.message || 'Invalid input',
    issues: result.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    })),
  };
}

// Community post schema
export const communityPostSchema = z.object({
  title:    z.string().trim().min(5).max(200),
  body:     z.string().trim().min(10).max(5000),
  category: z.string().trim().max(50).optional().default('General'),
  tags:     z.array(z.string().trim().max(30)).max(5).optional().default([]),
});
