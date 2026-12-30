import { DEMO } from './demo/mode.js';
import { endsWithVisit } from './demo/visits.js';
import { applicationStages, jobTypes } from './hiring/hiring.js';
import { logError } from './logger.js';
import { isUnscored, wasAnswered } from './practice/practice-answers.js';
import { roundNumbers, skills } from './practice/student-progress.js';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// ── USER
const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, minlength: 6, select: false },
  accountType: { type: String, enum: ['student','interviewer','company'], default: 'student' },
  role: { type: String, default: 'Full Stack Developer' },
  studyPlan: { type: mongoose.Schema.Types.Mixed, default: null },
  // Interviewer-specific
  expertise: { type: String, default: '' },
  currentCompany: { type: String, default: '' },
  yearsOfExperience: { type: String, default: '' },
  interviewerBio: { type: String, default: '' },
  isApprovedInterviewer: { type: Boolean, default: false },
  // Company-specific
  isApprovedCompany: Boolean, // accounts from before this rule have none, see lib/hiring/company-approval.js
  companyName: { type: String, default: '' },
  companyWebsite: { type: String, default: '' },
  companySize: { type: String, default: '' },
  industry: { type: String, default: '' },
  companyDescription: { type: String, default: '' },
  phone: { type: String, default: '' },
  college: { type: String, default: '' },
  degree: { type: String, default: '' },
  graduationYear: { type: String, default: '' },
  city: { type: String, default: '' },
  experience: { type: String, default: 'Fresher' },
  skills: { type: String, default: '' },
  bio: { type: String, default: '' },
  profilePhoto: { type: String, default: '' },
  github: { type: String, default: '' },
  linkedin: { type: String, default: '' },
  portfolio: { type: String, default: '' },
  targetCompanies: { type: String, default: '' },
  isAdmin: { type: Boolean, default: false },
  provider:   { type: String, default: 'local' },   // 'local' | 'google' | 'github'
  providerId: { type: String, default: '' },
  isVerified: { type: Boolean, default: false },
  verificationToken: { type: String, select: false },
  verificationExpires:   { type: Date,   select: false },
  resetPasswordToken:    { type: String, select: false },
  resetPasswordExpires:  { type: Date,   select: false },
  isActive: { type: Boolean, default: true },
  lastLogin: Date,
  calendarRevision: { type: Number, select: false }, // changes with every change to an expert's times
  loginsValidFrom: { type: Date }, // logins older than this no longer work
  // —— Subscription plan ————————————————————————————————————————————————
  // The *intent* of the user. Whether the plan is currently active depends
  // on `planExpiresAt` — see lib/payments/plans.js → getEffectivePlan().
  plan:             { type: String, enum: ['free','pro','elite'], default: 'free', index: true },
  planStatus:       { type: String, enum: ['active','expired','cancelled'], default: 'active' },
  planBillingCycle: { type: String, enum: ['monthly','annual'], default: null },
  planStartedAt:    { type: Date,    default: null },
  planExpiresAt:    { type: Date,    default: null },
  // Orders already added to the plan. Stops a repeated payment event adding time twice.
  activatedOrders:  { type: [String], default: undefined, select: false },
  // —— Per-month usage counters (used to enforce Free-tier quotas) ————————
  usage: {
    period:         { type: String, default: '' },   // 'YYYY-MM' (UTC)
    interviews:     { type: Number, default: 0 },
    resumeAnalyses: { type: Number, default: 0 },
  },
  // —— Per-day usage counters (coach messages reset every UTC midnight) ——
  usageDay: {
    period:         { type: String, default: '' },   // 'YYYY-MM-DD' (UTC)
    coachMessages:  { type: Number, default: 0 },
  },
}, { timestamps: true });

/** Updates that skip save() must hash a new password themselves. */
export const hashPassword = password => bcrypt.hash(password, 12);

userSchema.pre('save', async function() {
  if (!this.isModified('password')) return;
  this.password = await hashPassword(this.password);
});
userSchema.methods.matchPassword = async function(p) { return bcrypt.compare(p, this.password); };
userSchema.methods.toJSON = function() {
  const o = this.toObject(); delete o.password; delete o.__v; return o;
};
userSchema.plugin(endsWithVisit);

// Append-only administrative history. Keep credentials and request bodies out of this collection.
const adminEventSchema = new mongoose.Schema({
  actorId: { type: mongoose.Schema.Types.ObjectId, default: null },
  actor: { type: String, required: true },
  area: { type: String, enum: ['users', 'questions', 'jobs', 'resources', 'community'], required: true },
  action: { type: String, required: true },
  targetId: { type: mongoose.Schema.Types.ObjectId, required: true },
  target: { type: String, required: true },
}, { timestamps: { createdAt: true, updatedAt: false } });
adminEventSchema.index({ createdAt: -1, _id: -1 });
export const AdminEvent = mongoose.models.AdminEvent || mongoose.model('AdminEvent', adminEventSchema);

// One row for the whole site, from the moment it has had its first admin.
const adminSetupSchema = new mongoose.Schema({
  _id: { type: String, enum: ['first-admin'], required: true },
  grants: { type: Number, default: 0 },
}, { timestamps: true });
export const AdminSetup = mongoose.models.AdminSetup || mongoose.model('AdminSetup', adminSetupSchema);

// ── QUESTION
const questionSchema = new mongoose.Schema({
  text: { type: String, required: true },
  role: { type: String, required: true, index: true },
  category: { type: String, required: true },
  difficulty: { type: String, enum: ['Easy','Medium','Hard'], required: true },
  keyConcepts: [String],
  sampleAnswer: { type: String, default: '' },
  isActive: { type: Boolean, default: true },
  isAIGenerated: { type: Boolean, default: false },
}, { timestamps: true });

// ── ANSWER (subdoc)
const evaluationFields = {
  score: { type: Number, default: 0 },
  clarity: { type: Number, default: 0 },
  depth: { type: Number, default: 0 },
  relevance: { type: Number, default: 0 },
  conceptUnderstanding: { type: Number, default: 0 },
  communicationClarity: { type: Number, default: 0 },
  realWorldApplication: { type: Number, default: 0 },
  problemSolvingApproach: { type: Number, default: 0 },
  sentiment: String, feedback: String,
  strengths: [String], improvements: [String],
  keywordsMatched: [String], keywordsMissed: [String],
  followUpQuestion: String, modelAnswerHint: String,
  suggestedTopics: [String],
  modelUsed: String, evaluatedAt: Date,
};
const answerSchema = new mongoose.Schema({
  questionId: mongoose.Schema.Types.ObjectId,
  questionText: String, category: String, difficulty: String,
  keyConcepts: { type: [String], default: undefined }, // what scoring looks for
  userAnswer: { type: String, default: '' },
  evaluation: evaluationFields,
  timeSpent: { type: Number, default: 0 },
  skipped: { type: Boolean, default: false },
  // The latest extra try. Scores, averages and history keep using the first answer above.
  retry: {
    type: new mongoose.Schema({ userAnswer: String, evaluation: evaluationFields, timeSpent: Number }, { _id: false }),
    default: undefined,
  },
});

// ── SESSION
const sessionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  role: String, difficulty: String, mode: { type: String, default: 'text' },
  questionType: String,
  status: { type: String, enum: ['in_progress','completed'], default: 'in_progress' },
  answers: [answerSchema],
  summary: {
    totalQuestions: { type: Number, default: 0 },
    answeredQuestions: { type: Number, default: 0 },
    avgScore: { type: Number, default: 0 },
    avgClarity: { type: Number, default: 0 },
    avgDepth: { type: Number, default: 0 },
    avgRelevance: { type: Number, default: 0 },
    avgConceptUnderstanding: { type: Number, default: 0 },
    avgCommunicationClarity: { type: Number, default: 0 },
    avgRealWorldApplication: { type: Number, default: 0 },
    avgProblemSolvingApproach: { type: Number, default: 0 },
    grade: String, passed: { type: Boolean, default: false },
    totalTimeSpent: { type: Number, default: 0 },
    // What this round adds to the student's averages. See roundNumbers in lib/practice/student-progress.js.
    version: Number, scored: Boolean, scoredByAI: Boolean, estimated: Boolean,
    skills: Object.fromEntries(skills.map(({ key }) => [key, { sum: Number, count: Number }])),
  },
  completedAt: Date,
}, { timestamps: true });

// The history lists a student's rounds by when they began.
sessionSchema.index({ user: 1, createdAt: -1 });

// Analytics reads one student's finished rounds, newest first.
sessionSchema.index({ user: 1, status: 1, completedAt: -1 });
sessionSchema.plugin(endsWithVisit);

sessionSchema.methods.computeSummary = function() {
  const answered = this.answers.filter(wasAnswered);
  this.summary.totalQuestions = this.answers.length;
  this.summary.answeredQuestions = answered.length;
  this.summary.totalTimeSpent = this.answers.reduce((a,b) => a+(b.timeSpent||0),0);
  if (answered.length) { // finished without answers means there is no score
    const scored = answered.filter(answer => !isUnscored(answer.evaluation));
    // Null says "no score yet". A zero would be a bad score.
    const avg = key => scored.length ? Math.round(scored.reduce((a,b) => a + (b.evaluation[key]||0), 0) / scored.length) : null;
    this.summary.avgScore = avg('score');
    this.summary.avgClarity = avg('clarity');
    this.summary.avgDepth = avg('depth');
    this.summary.avgRelevance = avg('relevance');
    this.summary.avgConceptUnderstanding = avg('conceptUnderstanding');
    this.summary.avgCommunicationClarity = avg('communicationClarity');
    this.summary.avgRealWorldApplication = avg('realWorldApplication');
    this.summary.avgProblemSolvingApproach = avg('problemSolvingApproach');
    const s = this.summary.avgScore;
    this.summary.passed = s !== null && s >= 60;
    this.summary.grade = s===null?undefined:s>=90?'A+':s>=80?'A':s>=70?'B':s>=60?'C':s>=50?'D':'F';
  }
  Object.assign(this.summary, roundNumbers(this));
};

// ── RESUME
const resumeSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  originalFilename: String, fileSize: Number, targetRole: { type: String, required: true },
  scores: {
    ats: { type: Number, default: 0 }, skills: { type: Number, default: 0 },
    format: { type: Number, default: 0 }, content: { type: Number, default: 0 },
    overall: { type: Number, default: 0 },
  },
  matchedSkills: [String], missingSkills: [String],
  recommendations: [String], aiSummary: String,
  hiringRecommendation: String, topStrengths: [String], criticalGaps: [String],
  sectionFeedback: {
    summary: String, experience: String, skills: String,
    education: String, formatting: String,
  },
  analyzedAt: { type: Date, default: Date.now },
}, { timestamps: true });
resumeSchema.index({ user: 1, createdAt: -1 });
resumeSchema.plugin(endsWithVisit);

const UserModel = mongoose.models.User || mongoose.model('User', userSchema);
if (!UserModel.schema.path('profilePhoto')) {
  UserModel.schema.add({ profilePhoto: { type: String, default: '' } });
}
export const User = UserModel;
export const Question = mongoose.models.Question || mongoose.model('Question', questionSchema);
export const Session = mongoose.models.Session || mongoose.model('Session', sessionSchema);
export const Resume = mongoose.models.Resume || mongoose.model('Resume', resumeSchema);

// ── INTERVIEWER SERVICE
const interviewerServiceSchema = new mongoose.Schema({
  interviewer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type:        { type: String, required: true },
  duration:    { type: Number, required: true }, // minutes
  price:       { type: Number, required: true }, // INR
  description: { type: String, default: '' },
  isActive:    { type: Boolean, default: true },
}, { timestamps: true });

// ── TIME SLOT
const timeSlotSchema = new mongoose.Schema({
  interviewer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  date:        { type: String, required: true },  // YYYY-MM-DD
  startTime:   { type: String, required: true },  // HH:MM (24h)
  endTime:     { type: String, required: true },
  isBooked:    { type: Boolean, default: false },
  bookedBy:    { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' },
  // Short reservation while a student is in checkout. See lib/bookings/booking-payments.js.
  heldBy:      { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  holdUntil:   { type: Date },
  holdBooking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' },
}, { timestamps: true });
timeSlotSchema.index({ interviewer: 1, date: 1, startTime: 1 }, { unique: true });

// Every refund Razorpay reports for a payment, in paise. Several part refunds can add up to all of it.
const refundSchema = new mongoose.Schema({ refundId: String, amount: Number }, { _id: false, timestamps: { createdAt: true, updatedAt: false } });

// ── BOOKING
const bookingSchema = new mongoose.Schema({
  student:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  interviewer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  service:     { type: mongoose.Schema.Types.ObjectId, ref: 'InterviewerService', required: true },
  slot:        { type: mongoose.Schema.Types.ObjectId, ref: 'TimeSlot' },
  date:        { type: String, required: true },
  startTime:   { type: String, required: true },
  amount:      { type: Number, required: true }, // what the student pays, after any discount
  discount:    { type: Number, default: 0 },     // rupees taken off the expert's price
  currency:    { type: String, default: 'INR' },
  status:      { type: String, enum: ['pending_payment','paid','refund_due','confirmed','completed','cancelled','refunded'], default: 'pending_payment' },
  // RazorPay
  razorpayOrderId:   { type: String, default: '' },
  razorpayPaymentId: { type: String, default: '' },
  razorpaySignature: { type: String, default: '' },
  paidAt:            { type: Date },
  refunds:           [refundSchema],
  // Extra
  studentNotes:    { type: String, default: '' },
  meetingLink:     { type: String, default: '' },
  interviewerNotes:{ type: String, default: '' },
  cancelReason:    { type: String, default: '' },
  rating:          { type: Number, default: 0 },
}, { timestamps: true });

// Both sides read their sessions latest first.
for (const side of ['student', 'interviewer']) bookingSchema.index({ [side]: 1, date: -1, startTime: -1, _id: -1 });

// One order and one payment can each belong to only one booking. Older rows may be blank.
for (const field of ['razorpayOrderId', 'razorpayPaymentId']) {
  bookingSchema.index({ [field]: 1 }, { unique: true, partialFilterExpression: { [field]: { $gt: '' } } });
}
bookingSchema.plugin(endsWithVisit);

export const InterviewerService = mongoose.models.InterviewerService || mongoose.model('InterviewerService', interviewerServiceSchema);
export const TimeSlot            = mongoose.models.TimeSlot            || mongoose.model('TimeSlot', timeSlotSchema);
export const Booking             = mongoose.models.Booking             || mongoose.model('Booking', bookingSchema);

// Duplicate payment references or open times in old data stop a unique index from being created.
Booking.on('index', err => {
  if (err) logError('booking.index_failed', { message: err.message });
});
TimeSlot.on('index', err => {
  if (err) logError('slot.index_failed', { message: err.message });
});

// ── RESOURCE
const resourceSchema = new mongoose.Schema({
  title:       { type: String, required: true },
  description: { type: String, default: '' },
  url:         { type: String, required: true },
  type:        { type: String, enum: ['pdf','video','article','tool','github','other'], default: 'article' },
  category:    { type: String, required: true },  // DSA, System Design, Behavioural, etc.
  tags:        [String],
  addedBy:     { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  isApproved:  { type: Boolean, default: true },
}, { timestamps: true });

// ── COMMUNITY POST
const communityPostSchema = new mongoose.Schema({
  author:    { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title:     { type: String, required: true },
  body:      { type: String, required: true },
  category:  { type: String, default: 'General' },
  tags:      [String],
  upvotes:   { type: Number, default: 0 },
  upvotedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  replies: [{
    author:    { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    body:      { type: String, required: true },
    upvotes:   { type: Number, default: 0 },
    createdAt: { type: Date, default: Date.now },
  }],
  isPinned:  { type: Boolean, default: false },
}, { timestamps: true });

export const Resource      = mongoose.models.Resource      || mongoose.model('Resource', resourceSchema);
export const CommunityPost = mongoose.models.CommunityPost || mongoose.model('CommunityPost', communityPostSchema);

// ── JOB LISTINGS (Company Portal) ──────────────────────────────
const jobListingSchema = new mongoose.Schema({
  company:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  companyName: { type: String, required: true },
  title:       { type: String, required: true },
  location:    { type: String, default: 'Remote' },
  type:        { type: String, enum: jobTypes, default: 'Full-time' },
  skills:      { type: String },
  description: { type: String },
  salary:      { type: String },
  isActive:    { type: Boolean, default: true },
  isDraft:     { type: Boolean, default: false },
  publishedAt: Date,
  applicants:  { type: Number, default: 0 },
}, { timestamps: true });

jobListingSchema.index({ isActive: 1, publishedAt: -1, _id: -1 }); // the job board

export const JobListing = mongoose.models.JobListing || mongoose.model('JobListing', jobListingSchema);

// ── JOB APPLICATIONS ───────────────────────────────────────────
const jobApplicationSchema = new mongoose.Schema({
  job:       { type: mongoose.Schema.Types.ObjectId, ref: 'JobListing', required: true },
  student:   { type: mongoose.Schema.Types.ObjectId, ref: 'User',       required: true },
  name:      String,
  email:     String,
  message:   String,
  resumeUrl: String, // only older applications have one. It is erased together with the rest
  status:    { type: String, enum: applicationStages, default: 'applied' },
  stagesReached: [{ type: String, enum: applicationStages }],
  mockScore: { type: Number, min: 0, max: 100, default: null },
  withdrawnAt: Date, // the student took it back. The company no longer sees it, and what they sent is erased
  // Set when the company deletes the job. The student keeps this line; everything they sent is erased.
  removedJob: { type: new mongoose.Schema({ title: String, companyName: String }, { _id: false }), default: undefined },
}, { timestamps: true });

// Prevent duplicate applications
jobApplicationSchema.index({ job: 1, student: 1 }, { unique: true });
// The company and the student each read theirs newest first.
for (const side of ['job', 'student']) jobApplicationSchema.index({ [side]: 1, createdAt: -1, _id: -1 });
jobApplicationSchema.plugin(endsWithVisit);

export const JobApplication = mongoose.models.JobApplication || mongoose.model('JobApplication', jobApplicationSchema);

// —— PERSISTENT AI COACH MEMORY ———————————————————————————————————————————
const coachMemorySchema = new mongoose.Schema({
  user:      { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  summary:   { type: String, default: '' },
  messages:  [{
    role:    { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, default: '' },
    summarised: Boolean, // covered by the summary, so the AI no longer reads it word for word
  }],
  lastUsedAt: { type: Date, default: Date.now },
  generation: { type: Number, default: 0 }, // changes when the student clears it. A reply is only added to the one it began in
  revision:   { type: Number, default: 0 }, // changes with every change, so a summary of older messages can be noticed
}, { timestamps: true });
coachMemorySchema.plugin(endsWithVisit);

export const CoachMemory = mongoose.models.CoachMemory || mongoose.model('CoachMemory', coachMemorySchema);

// —— DISTRIBUTED RATE LIMITING —————————————————————————————————————————————
const rateLimitCounterSchema = new mongoose.Schema({
  key:     { type: String, required: true },
  bucket:  { type: Number, required: true },
  count:   { type: Number, default: 0 },
  resetAt: { type: Date, required: true },
}, { timestamps: true });

rateLimitCounterSchema.index({ key: 1, bucket: 1 }, { unique: true });
rateLimitCounterSchema.index({ resetAt: 1 }, { expireAfterSeconds: 0 });

export const RateLimitCounter = mongoose.models.RateLimitCounter || mongoose.model('RateLimitCounter', rateLimitCounterSchema);

// —— NOTIFICATION SYSTEM —————————————————————————————————————————————
const notificationSchema = new mongoose.Schema({
  user:      { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type:      { type: String, enum: ['booking_confirmed','booking_cancelled','application_status','session_completed','new_message','system'], required: true },
  title:     { type: String, required: true },
  message:   { type: String, required: true },
  data:      { type: mongoose.Schema.Types.Mixed, default: {} }, // Additional data like bookingId, jobId, etc.
  isRead:    { type: Boolean, default: false },
  actionUrl: { type: String, default: '' }, // URL to redirect when clicked
}, { timestamps: true });
notificationSchema.index({ user: 1, isRead: 1 });
notificationSchema.index({ user: 1, createdAt: -1, _id: -1 });
notificationSchema.plugin(endsWithVisit);

export const Notification = mongoose.models.Notification || mongoose.model('Notification', notificationSchema);

// —— SUBSCRIPTION (immutable payment audit trail) ——————————————————————————
// One row per successful (or failed) subscription purchase. The User document
// holds the *current* plan + expiry; this collection holds the history so we
// can show invoices, debug renewals, and reconcile with Razorpay.
const subscriptionSchema = new mongoose.Schema({
  user:          { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  plan:          { type: String, enum: ['pro','elite'], required: true },
  billingCycle:  { type: String, enum: ['monthly','annual'], required: true },
  amount:        { type: Number, required: true },   // INR rupees
  currency:      { type: String, default: 'INR' },
  startedAt:     { type: Date,   default: null },
  expiresAt:     { type: Date,   default: null },
  status:        { type: String, enum: ['pending','active','expired','refunded','failed','cancelled'], default: 'pending', index: true },
  // Razorpay
  razorpayOrderId:   { type: String, required: true, unique: true, index: true },
  razorpayPaymentId: { type: String, default: '' },
  razorpaySignature: { type: String, default: '' },
  paidAt:            { type: Date,   default: null },
  refunds:           [refundSchema],
  source:            { type: String, enum: ['checkout','webhook'], default: 'checkout' },
}, { timestamps: true });
subscriptionSchema.plugin(endsWithVisit);

export const Subscription = mongoose.models.Subscription || mongoose.model('Subscription', subscriptionSchema);

// —— HEALTH ————————————————————————————————————————————————————————————————
// One row per service: how its last uses went. See lib/site/service-health.js.
const serviceStateSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  okAt: Date,
  failedAt: Date,
  failures: Number, // in a row
  problem: String,
  checkedAt: Date,
});
export const ServiceState = mongoose.models.ServiceState || mongoose.model('ServiceState', serviceStateSchema);

// —— DEMO SITE ————————————————————————————————————————————————————————————
// One row: when the made-up data was last renewed, and who is renewing it now. See lib/demo/server.js.
const demoStateSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  renewedAt: Date,
  worker: String,
  workerUntil: Date,
}, { autoCreate: DEMO, autoIndex: DEMO });

export const DemoState = mongoose.models.DemoState || mongoose.model('DemoState', demoStateSchema);
