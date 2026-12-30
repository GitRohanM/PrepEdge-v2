/** @jest-environment node */
// Changing a password, deleting an account, and taking back what somebody posted or sent.
import { POST as login } from '@/app/api/auth/login/route';
import { GET as applicants, PUT as moveApplicant } from '@/app/api/company/applicants/route';
import { DELETE as deletePost, GET as posts } from '@/app/api/community/posts/route';
import { DELETE as deleteReply } from '@/app/api/community/reply/route';
import { DELETE as withdraw, GET as applications, POST as apply, PUT as share } from '@/app/api/jobs/apply/route';
import { DELETE as deleteAccount, GET as settings, PUT as changePassword } from '@/app/api/users/account/route';
import { GET as me } from '@/app/api/users/me/route';
import { generateAccessToken } from '@/lib/accounts/auth';
import { settleBookingPayment } from '@/lib/bookings/booking-payments';
import { dateKey } from '@/lib/bookings/booking-time';
import { eraseRowsWithoutAccount, rowsWithoutAccount } from '@/lib/site/data-check';
import { GOES_WITH_ACCOUNT, OWNER } from '@/lib/demo/visits';
import { sendAccountDeletedEmail, sendPasswordChangedEmail } from '@/lib/email/email';
import * as models from '@/lib/models';
import { activateSubscription } from '@/lib/payments/subscriptions';
import { withTemporaryDatabase } from '../../test-utils/database';

const { AdminEvent, Booking, CommunityPost, InterviewerService, JobApplication, JobListing, Notification, Resource, Subscription, TimeSlot, User } = models;
let mockToken;
const mockLater = [];
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/accounts/auth', () => {
  Object.assign(process.env, { JWT_ACCESS_SECRET: 'test-only', JWT_REFRESH_SECRET: 'test-only' });
  return jest.requireActual('@/lib/accounts/auth');
});
jest.mock('@/lib/email/email', () => ({ sendPasswordChangedEmail: jest.fn(async () => {}), sendAccountDeletedEmail: jest.fn(async () => {}) }));
jest.mock('next/server', () => ({ ...jest.requireActual('next/server'), after: work => mockLater.push(work) }));
jest.mock('next/headers', () => ({ cookies: async () => ({
  get: name => name === 'accessToken' && mockToken ? { value: mockToken } : undefined,
  getAll: () => [{ name: 'authjs.session-token.0' }],
}) }));

withTemporaryDatabase();

const PASSWORD = 'First!Pass1';
let calls = 0;
const request = (method, body) => new Request('https://example.invalid/api', {
  method, headers: { 'x-forwarded-for': '10.0.2.' + (++calls % 250) }, ...(body && { body: JSON.stringify(body) }),
});
const person = (name, fields) => User.create({ name, email: name.toLowerCase() + '@example.com', password: PASSWORD, isVerified: true, ...fields });
const withGoogle = name => User.create({ name, email: name.toLowerCase() + '@example.com', isVerified: true, provider: 'google', providerId: '1' });
const as = user => { mockToken = generateAccessToken(user); };
const reply = async response => ({ status: response.status, ...await response.json() });
const day = days => dateKey(new Date(Date.now() + days * 86400000));
const old = { createdAt: new Date(Date.now() - 2 * 3600000) };
const remove = body => deleteAccount(request('DELETE', body)).then(reply);

beforeEach(() => {
  mockLater.length = 0;
  jest.clearAllMocks();
  for (const name of ['log', 'warn', 'error']) jest.spyOn(console, name).mockImplementation(() => {});
});
afterEach(() => { mockToken = undefined; });

async function expert() {
  const meera = await person('Meera', { accountType: 'interviewer', isApprovedInterviewer: true });
  const service = await InterviewerService.create({ interviewer: meera._id, type: 'Mock', duration: 45, price: 500 });
  let hour = 9;
  const book = async (student, fields) => {
    const startTime = String(++hour).padStart(2, '0') + ':00';
    const slot = await TimeSlot.create({ interviewer: meera._id, date: fields.date || day(1), startTime, endTime: startTime.slice(0, 3) + '50', isBooked: fields.status === 'confirmed' });
    return Booking.create({ student: student._id, interviewer: meera._id, service: service._id, slot: slot._id, date: day(1), startTime, amount: 500, ...fields });
  };
  return { meera, book };
}

describe('changing the password', () => {
  const change = body => changePassword(request('PUT', body));

  test('needs the current one, ends every other login and keeps this one', async () => {
    const asha = await person('Asha', { resetPasswordToken: 'open-link', resetPasswordExpires: new Date(Date.now() + 60000) });
    as(asha);
    const otherDevice = mockToken;
    expect(await reply(await change({ currentPassword: 'Wrong!Pass1', password: 'Second!Pass2' }))).toMatchObject({ status: 403, message: 'That isn’t your current password.' });
    for (const body of [{}, { currentPassword: PASSWORD, password: 'short' }, { currentPassword: PASSWORD, password: PASSWORD }, { currentPassword: { $ne: 1 }, password: 'Second!Pass2' }]) {
      expect((await change(body)).status).toBe(400);
    }
    expect((await me(request('GET'))).status).toBe(200);

    const changed = await change({ currentPassword: PASSWORD, password: 'Second!Pass2' });
    expect(changed.status).toBe(200);
    expect((await me(request('GET'))).status).toBe(401); // still the old token
    mockToken = changed.headers.get('set-cookie').match(/accessToken=([^;]+)/)[1];
    expect(mockToken).not.toBe(otherDevice);
    expect((await me(request('GET'))).status).toBe(200);

    const signIn = async password => (await login(request('POST', { email: 'asha@example.com', password }))).status;
    expect([await signIn(PASSWORD), await signIn('Second!Pass2')]).toEqual([401, 200]);
    expect((await User.findById(asha._id).select('+resetPasswordToken').lean()).resetPasswordToken).toBeUndefined();
    await Promise.all(mockLater.map(work => work()));
    expect(sendPasswordChangedEmail).toHaveBeenCalledWith('Asha', 'asha@example.com');
  });

  test('of two changes at once only one is saved', async () => {
    as(await person('Asha'));
    const statuses = (await Promise.all(['Second!Pass2', 'Third!Pass3'].map(password => change({ currentPassword: PASSWORD, password })))).map(({ status }) => status);
    expect(statuses.sort()).toEqual([200, 409]);
  });

  test('somebody who logs in with Google has none to change', async () => {
    as(await withGoogle('Asha'));
    expect(await reply(await settings(request('GET')))).toMatchObject({ hasPassword: false, provider: 'google', blocked: null });
    expect((await change({ currentPassword: 'x', password: 'Second!Pass2' })).status).toBe(409);
  });
});

describe('deleting an account', () => {
  test('removes everything of a student, and nothing of anybody else', async () => {
    const [asha, ravi] = [await person('Asha'), await person('Ravi')];
    const { meera, book } = await expert();
    const company = await person('Nimbus', { accountType: 'company' });
    const job = await JobListing.create({ company: company._id, companyName: 'Nimbus', title: 'Developer', applicants: 2 });
    for (const user of [asha, ravi]) {
      await models.Session.create({ user: user._id });
      await models.Resume.create({ user: user._id, targetRole: 'Backend' });
      await models.CoachMemory.create({ user: user._id });
      await Notification.create({ user: user._id, type: 'system', title: 'Hi', message: 'Hi' });
      await JobApplication.create({ job: job._id, student: user._id, name: user.name, email: user.email });
      await CommunityPost.create({ author: user._id, title: 'By ' + user.name, body: 'A post', upvotes: 2, upvotedBy: [asha._id, ravi._id], replies: [{ author: asha._id, body: 'one' }, { author: ravi._id, body: 'two' }] });
    }
    const booking = await book(asha, { status: 'completed', date: day(-3), rating: 5, razorpayPaymentId: 'pay_1', studentNotes: 'I am nervous', interviewerNotes: 'Asha did well', meetingLink: 'https://meet.example/a' });
    await Notification.create({ user: meera._id, type: 'system', title: 'New booking request', message: 'Asha requested your session', data: { bookingId: booking._id, studentId: asha._id } });
    await Subscription.create({ user: asha._id, plan: 'pro', billingCycle: 'monthly', amount: 499, status: 'active', razorpayOrderId: 'order_1' });
    await AdminEvent.create({ actor: 'Admin', area: 'users', action: 'Reactivated account', targetId: asha._id, target: 'Asha' });
    await Resource.create({ title: 'A link', url: 'https://example.com', category: 'DSA', addedBy: asha._id });

    as(asha);
    expect((await remove({ password: 'Wrong!Pass1' })).status).toBe(403);
    expect((await remove({})).status).toBe(403);
    expect((await remove({ email: asha.email })).status).toBe(403); // the email is not enough for somebody with a password
    expect(await User.countDocuments()).toBe(4);

    const done = await deleteAccount(request('DELETE', { password: PASSWORD }));
    expect(done.status).toBe(200);
    for (const cookie of ['accessToken=;', 'refreshToken=;', 'authjs.session-token.0=;']) expect(done.headers.get('set-cookie')).toContain(cookie);
    expect((await me(request('GET'))).status).toBe(404); // a copy of the cookie opens nothing

    expect(await User.exists({ _id: asha._id })).toBeNull();
    for (const [name, owner] of GOES_WITH_ACCOUNT) {
      expect([name, await models[name].countDocuments({ [owner]: asha._id }), await models[name].countDocuments({ [owner]: ravi._id })]).toEqual([name, 0, 1]);
    }
    expect((await JobListing.findById(job._id)).applicants).toBe(1);
    const [post, ...others] = await CommunityPost.find().lean();
    expect(others).toEqual([]);
    expect(post).toMatchObject({ title: 'By Ravi', upvotes: 1, upvotedBy: [ravi._id], replies: [{ body: 'two' }] });

    // The payment and the expert's rating stay, as numbers.
    expect(await Booking.findById(booking._id).lean()).toMatchObject({ amount: 500, rating: 5, razorpayPaymentId: 'pay_1', studentNotes: '', interviewerNotes: '', meetingLink: '' });
    expect(await Subscription.countDocuments({ user: asha._id })).toBe(1);

    // No name or email is left anywhere.
    const everything = JSON.stringify(await Promise.all(Object.values(models).filter(model => model?.find).map(model => model.find().lean())));
    expect(everything).not.toMatch(/asha/i);
    await Promise.all(mockLater.map(work => work()));
    expect(sendAccountDeletedEmail).toHaveBeenCalledWith('Asha', 'asha@example.com');
  });

  test('somebody without a password types their email', async () => {
    as(await withGoogle('Asha'));
    expect((await remove({ email: 'ravi@example.com' })).status).toBe(403);
    expect((await remove({ password: '' })).status).toBe(403);
    expect((await remove({ email: ' Asha@Example.com ' })).status).toBe(200);
  });

  test('waits while money or a paid session is still open', async () => {
    const asha = await person('Asha');
    const { meera, book } = await expert();
    const refused = async (user, message) => {
      as(user);
      expect((await reply(await settings(request('GET')))).blocked).toMatch(message);
      expect(await remove({ password: PASSWORD })).toMatchObject({ status: 409, message: expect.stringMatching(message) });
    };
    const cases = [
      [{ status: 'confirmed' }, /coming up/, /coming up/],
      [{ status: 'paid', razorpayPaymentId: 'p' }, /coming up/, /coming up/],
      [{ status: 'refund_due', razorpayPaymentId: 'p' }, /owe you a refund/, null],
      [{ status: 'cancelled', razorpayPaymentId: 'p' }, /owe you a refund/, null],
      [{ status: 'paid', razorpayPaymentId: 'p', date: day(-1) }, /owe you a refund/, null],
      [{ status: 'pending_payment', razorpayOrderId: 'o' }, /on its way/, /on its way/],
    ];
    for (const [fields, student, interviewer] of cases) {
      const booking = await book(asha, fields);
      await refused(asha, student);
      if (interviewer) await refused(meera, interviewer);
      else { as(meera); expect((await reply(await settings(request('GET')))).blocked).toBeNull(); }
      await Booking.deleteOne({ _id: booking._id });
    }
    const order = await Subscription.create({ user: asha._id, plan: 'pro', billingCycle: 'monthly', amount: 499, razorpayOrderId: 'order_1' });
    await refused(asha, /on its way/);
    await Subscription.deleteOne({ _id: order._id });

    const admin = await person('Boss', { isAdmin: true });
    await refused(admin, /another admin/);
    expect(await User.countDocuments()).toBe(3);

    await book(asha, { status: 'refunded', razorpayPaymentId: 'p' });
    await book(asha, { status: 'confirmed', date: day(-1) });
    await book(asha, { status: 'pending_payment', ...old });
    as(asha);
    expect((await remove({ password: PASSWORD })).status).toBe(200);
  });

  test('a payment that arrives afterwards goes to the admins as a refund', async () => {
    const asha = await person('Asha');
    const admin = await person('Boss', { isAdmin: true });
    const { book } = await expert();
    const booking = await book(asha, { status: 'pending_payment', razorpayOrderId: 'order_b', ...old });
    await Subscription.create({ user: asha._id, plan: 'pro', billingCycle: 'monthly', amount: 499, razorpayOrderId: 'order_s', ...old });
    as(asha);
    expect((await remove({ password: PASSWORD })).status).toBe(200);

    for (let twice = 0; twice < 2; twice++) {
      expect((await settleBookingPayment({ orderId: 'order_b', paymentId: 'pay_b' })).outcome).toBe('refund_due');
      expect((await activateSubscription({ orderId: 'order_s', paymentId: 'pay_s', source: 'webhook' })).outcome).toBe('closed');
    }
    expect((await TimeSlot.findById(booking.slot)).isBooked).toBe(false);
    const notices = await Notification.find().lean();
    expect(notices.map(({ user, title }) => [String(user), title])).toEqual([[admin.id, 'Refund to send'], [admin.id, 'Refund to send']]);
    expect(notices.map(({ message }) => message).join()).toMatch(/after the student deleted their account.*pay_s/);
  });

  test('an expert’s times and sessions go, and the student keeps the history', async () => {
    const asha = await person('Asha');
    const { meera, book } = await expert();
    await book(asha, { status: 'completed', date: day(-3), studentNotes: 'My goals', interviewerNotes: 'Speak slower' });
    await Notification.create({ user: asha._id, type: 'system', title: 'Payment received', message: 'With Meera', data: { bookingId: (await Booking.findOne())._id } });
    as(meera);
    expect((await remove({ password: PASSWORD })).status).toBe(200);
    expect([await TimeSlot.countDocuments(), await InterviewerService.countDocuments(), await Notification.countDocuments()]).toEqual([0, 0, 0]);
    expect(await Booking.findOne().lean()).toMatchObject({ studentNotes: 'My goals', interviewerNotes: 'Speak slower' });
  });

  test('a company’s jobs go, and what applicants sent is erased', async () => {
    const asha = await person('Asha');
    const company = await person('Nimbus', { accountType: 'company' });
    const job = await JobListing.create({ company: company._id, companyName: 'Nimbus', title: 'Developer' });
    await JobApplication.create({ job: job._id, student: asha._id, name: 'Asha', email: asha.email, message: 'Hello', mockScore: 80 });
    as(company);
    expect((await remove({ password: PASSWORD })).status).toBe(200);
    expect(await JobListing.countDocuments()).toBe(0);
    const [left] = await JobApplication.find().lean();
    expect(left).toMatchObject({ mockScore: null, removedJob: { title: 'Developer', companyName: 'Nimbus' } });
    expect(Object.keys(left)).not.toEqual(expect.arrayContaining(['name']));
  });

  test('two clicks delete it once, and rows that slipped in later can be found', async () => {
    const asha = await person('Asha');
    as(asha);
    expect((await Promise.all([remove({ password: PASSWORD }), remove({ password: PASSWORD })])).map(({ status }) => status).filter(status => status === 200)).toHaveLength(1);

    const ravi = await person('Ravi');
    for (const user of [asha, ravi]) await models.Session.create({ user: user._id });
    expect((await rowsWithoutAccount()).map(({ name }) => name)).toEqual(['Session']);
    expect(await eraseRowsWithoutAccount()).toBe(1);
    expect(await models.Session.countDocuments({ user: ravi._id })).toBe(1);
  });

  test('every model with an owner is either deleted or kept on purpose', () => {
    const kept = Object.keys(OWNER).filter(name => !GOES_WITH_ACCOUNT.some(([gone]) => gone === name));
    expect(kept).toEqual(['User', 'Subscription', 'Booking']);
  });
});

describe('taking something back', () => {
  test('a withdrawn application is erased, and can’t be sent again', async () => {
    const [asha, ravi] = [await person('Asha'), await person('Ravi')];
    const company = await person('Nimbus', { accountType: 'company', isApprovedCompany: true });
    const job = await JobListing.create({ company: company._id, companyName: 'Nimbus', title: 'Developer', publishedAt: new Date() });
    as(asha);
    const { application } = await reply(await apply(request('POST', { jobId: job.id, message: 'Hello' })));
    const appId = application._id;

    as(ravi);
    expect((await withdraw(request('DELETE', { appId }))).status).toBe(404); // not theirs
    as(asha);
    expect((await withdraw(request('DELETE', { appId: { $ne: null } }))).status).toBe(400);
    expect((await withdraw(request('DELETE', { appId }))).status).toBe(200);
    expect((await withdraw(request('DELETE', { appId }))).status).toBe(404);

    expect((await JobListing.findById(job._id)).applicants).toBe(0);
    const saved = await JobApplication.findById(appId).lean();
    for (const field of ['name', 'email', 'message']) expect(saved[field]).toBeUndefined();
    expect((await reply(await applications(request('GET')))).applications).toMatchObject([{ job: { title: 'Developer' }, withdrawnAt: expect.any(String) }]);
    expect(await reply(await apply(request('POST', { jobId: job.id })))).toMatchObject({ status: 400, code: 'ALREADY_APPLIED' });
    expect((await share(request('PUT', { appId, shareScore: false }))).status).toBe(404);

    as(company);
    expect((await reply(await applicants(request('GET')))).applications).toEqual([]);
    expect((await moveApplicant(request('PUT', { appId, status: 'hired' }))).status).toBe(404);

    // A later deletion of the account must not count it a second time.
    await JobListing.updateOne({ _id: job._id }, { applicants: 3 });
    as(asha);
    expect((await remove({ password: PASSWORD })).status).toBe(200);
    expect((await JobListing.findById(job._id)).applicants).toBe(3);
  });

  test('people delete only their own posts and replies', async () => {
    const [asha, ravi] = [await person('Asha'), await person('Ravi')];
    const post = await CommunityPost.create({ author: asha._id, title: 'My question', body: 'What is TCP?', replies: [{ author: asha._id, body: 'Anyone?' }, { author: ravi._id, body: 'A protocol' }] });
    const [hers, his] = post.replies.map(({ id }) => id);
    const postId = post.id;

    as(ravi);
    expect((await reply(await posts(request('GET')))).posts).toMatchObject([{ mine: false, replies: [{ mine: false }, { mine: true }] }]);
    expect((await deletePost(request('DELETE', { postId }))).status).toBe(404);
    expect((await deleteReply(request('DELETE', { postId, replyId: hers }))).status).toBe(404);
    expect((await deleteReply(request('DELETE', { postId }))).status).toBe(400);
    expect((await reply(await deleteReply(request('DELETE', { postId, replyId: his })))).post.replies).toMatchObject([{ body: 'Anyone?', mine: false }]);

    as(asha);
    expect((await deletePost(request('DELETE', { postId }))).status).toBe(200);
    expect(await CommunityPost.countDocuments()).toBe(0);
  });
});
