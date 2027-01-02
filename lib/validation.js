import { z } from 'zod';
import { jobTypes } from './hiring/hiring';
import { MAX_LOGIN_PASSWORD, passwordProblem } from './accounts/password';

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

const currentPassword = z.string('Enter your current password.').min(1, 'Enter your current password.').max(MAX_LOGIN_PASSWORD, 'That isn’t your current password.');
export const changePasswordSchema = z.object({ currentPassword, password: newPassword });

// Sent by app/error.js. Anybody can send this, so it is cut to a size that is safe to log.
const cut = max => z.string().transform(value => value.slice(0, max)).optional();
export const crashSchema = z.object({ page: z.string('Say which page crashed.').regex(/^\/[\w/-]{0,120}$/, 'Say which page crashed.'), message: cut(300), digest: cut(60) });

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
  .string('Invalid id')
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
// lib/payments/plans.js so the client cannot tamper with it.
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
  profilePhoto:   z.literal('', 'Upload the photo instead.').optional(), // removes it; only an upload sets one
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
  const result = schema.safeParse(payload ?? {}); // no body at all is reported like an empty form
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

/** Text from a form. The forms use the same limits, so only a request made by hand gets to see these messages. */
const text = (name, max, min = 0) => z.string(`Enter ${name}.`).trim()
  .min(min, min > 1 ? `Use at least ${min} characters for ${name}.` : `Enter ${name}.`)
  .max(max, `Keep ${name} to ${max} characters or fewer.`);

export const communityPostSchema = z.object({
  title:    text('the title', 200, 5),
  body:     text('the post', 5000, 10),
  category: z.string('Choose a topic from the list.').optional(),
  tags:     z.array(text('each tag', 30), 'Send the tags as a list.').max(5, 'Use up to 5 tags.').optional().default([]),
});
export const communityReplySchema = z.object({ postId: objectIdString, body: text('the reply', 2000, 3) });

const place = z.number('Choose a task from your plan.').int('Choose a task from your plan.').min(0, 'Choose a task from your plan.').max(99, 'Choose a task from your plan.');
export const studyTaskSchema = z.object({
  day: place, task: place, text: z.string('Choose a task from your plan.').min(1, 'Choose a task from your plan.').max(2000, 'Choose a task from your plan.'),
  done: z.boolean('Say whether the task is done.'),
});

export const applicationSchema = z.object({
  jobId: objectIdString, message: text('the cover note', 2000).nullish(), shareScore: z.unknown().optional(), shownScore: z.unknown().optional(),
});

export const jobListingSchema = z.object({
  title:       text('the job title', 120, 1),
  location:    text('the location', 120).optional().default(''),
  type:        z.enum(jobTypes, 'Choose a job type from the list.').optional().default('Full-time'),
  skills:      text('the skills', 300).optional().default(''),
  description: text('the description', 6000).optional().default(''),
  salary:      text('the salary', 80).optional().default(''),
  isDraft:     z.boolean('Say whether this is a draft.').optional().default(false),
});

export const serviceSchema = z.object({
  type: text('the session name', 80, 1), description: text('the description', 600).optional().default(''),
  duration: z.unknown().optional(), price: z.unknown().optional(),
});

export const bookingUpdateSchema = z.object({
  id: objectIdString, status: z.enum(['confirmed', 'cancelled', 'completed'], 'Choose what to do with this session.').optional(),
  meetingLink: text('the meeting link', 500).optional(), interviewerNotes: text('the note', 2000).optional(),
});
