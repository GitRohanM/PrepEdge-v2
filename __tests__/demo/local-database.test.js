/** @jest-environment node */
// What `npm run dev:local` starts with: made-up people in a temporary database, and nothing of the real services.
import { readFileSync } from 'node:fs';
import mongoose from 'mongoose';
import { POST as login } from '@/app/api/auth/login/route';
import { fillLocalDatabase, LOCAL_ACCOUNTS, LOCAL_PASSWORD, localSettings } from '@/lib/demo/local';
import { Booking, JobListing, Session, User } from '@/lib/models';
import { withTemporaryDatabase } from '../../test-utils/database';

jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/accounts/auth', () => {
  // The module reads its secrets once, when it loads. CI has no .env file to supply them.
  Object.assign(process.env, { JWT_ACCESS_SECRET: 'test-only', JWT_REFRESH_SECRET: 'test-only' });
  return jest.requireActual('@/lib/accounts/auth');
});

withTemporaryDatabase();
afterEach(() => jest.restoreAllMocks());

const example = readFileSync('.env.example', 'utf8');
const uri = 'mongodb://127.0.0.1:5000/prepedge_local?replicaSet=x';
let made = 0;
const settings = () => localSettings({ uri, port: '3000', example, secret: () => 'secret-' + ++made });

test('the settings always name the temporary database and never a real service', () => {
  const all = settings();
  expect(all).toMatchObject({ MONGODB_URI: uri, NEXTAUTH_URL: 'http://localhost:3000', NEXT_PUBLIC_BASE_URL: 'http://localhost:3000', NEXT_PUBLIC_DEMO_MODE: '' });
  for (const name of ['EMAIL_USER', 'EMAIL_PASS', 'RESEND_API_KEY', 'RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'CLOUDINARY_API_SECRET', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_CALENDAR_REFRESH_TOKEN', 'GITHUB_CLIENT_SECRET', 'ADMIN_SECRET']) {
    expect([name, all[name]]).toEqual([name, '']); // empty, so that .env can't fill it in
  }
  expect(all).not.toHaveProperty('GROQ_API_KEY'); // still comes from .env
  expect(new Set([all.JWT_ACCESS_SECRET, all.JWT_REFRESH_SECRET, all.NEXTAUTH_SECRET]).size).toBe(3);
});

test('every setting the code reads that can reach a service is known to .env.example', () => {
  const read = ['lib/email/email.js', 'lib/payments/razorpay.js', 'lib/bookings/calendar.js', 'lib/accounts/cloud-photos.js', 'lib/accounts/auth-options.js', 'lib/db.js']
    .flatMap(file => [...readFileSync(file, 'utf8').matchAll(/process\.env\.([A-Z][A-Z0-9_]*)/g)].map(([, name]) => name))
    .concat(['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY']);
  const all = settings();
  for (const name of new Set(read)) if (name !== 'NODE_ENV') expect([name, name in all]).toEqual([name, true]);
});

test('each printed login works, and there is something to see', async () => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  await fillLocalDatabase();
  for (const [role, email] of Object.entries(LOCAL_ACCOUNTS)) {
    const response = await login(new Request('http://localhost:3000/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password: LOCAL_PASSWORD }) }));
    expect([role, response.status]).toEqual([role, 200]);
    const { user } = await response.json();
    expect(user.isAdmin ? 'admin' : user.accountType).toBe({ Student: 'student', Expert: 'interviewer', Company: 'company', Admin: 'admin' }[role]);
  }
  const student = await User.findOne({ email: LOCAL_ACCOUNTS.Student });
  expect(await Session.countDocuments({ user: student._id, 'summary.scored': true })).toBeGreaterThan(5);
  expect(await Booking.countDocuments({ student: student._id })).toBe(2);
  expect(await JobListing.countDocuments({ isActive: true })).toBeGreaterThan(3);
}, 20000);

test('it refuses a database on another computer, or one that already has accounts', async () => {
  const host = jest.replaceProperty(mongoose.connection, 'host', 'cluster0.mongodb.net');
  await expect(fillLocalDatabase()).rejects.toThrow('on this computer');
  host.restore();
  await User.create({ name: 'Somebody', email: 'somebody@example.com' });
  await expect(fillLocalDatabase()).rejects.toThrow('already has accounts');
  expect(await User.countDocuments()).toBe(1);
});
