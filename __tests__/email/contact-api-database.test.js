/** @jest-environment node */
// Elite is sold with priority support, so the inbox has to see who has it.
import { POST as contact } from '@/app/api/contact/route';
import { getAuthUser } from '@/lib/accounts/auth';
import { sendContactEmail } from '@/lib/email/email';
import { User } from '@/lib/models';
import { withTemporaryDatabase } from '../../test-utils/database';

jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/accounts/auth', () => ({ getAuthUser: jest.fn() }));
jest.mock('@/lib/email/email', () => ({ sendContactEmail: jest.fn() }));
jest.mock('@/lib/logger', () => ({ logError: jest.fn(), logInfo: jest.fn(), logWarn: jest.fn() }));

withTemporaryDatabase();

const { CONTACT_EMAIL } = process.env;
beforeEach(() => { process.env.CONTACT_EMAIL = 'inbox@example.org'; sendContactEmail.mockReset(); });
afterAll(() => { process.env.CONTACT_EMAIL = CONTACT_EMAIL; });
const write = async () => (await contact(new Request('https://example.invalid/api', { method: 'POST', body: JSON.stringify({ name: 'Asha', email: 'other@example.org', type: 'Bug Report', message: 'It does not load.' }) }))).status;
const account = () => sendContactEmail.mock.calls.at(-1)[2];

test('the plan of whoever is logged in goes with the message, as long as it is running', async () => {
  const later = new Date(Date.now() + 1e8);
  const user = await User.create({ name: 'Asha', email: 'asha@example.org', plan: 'elite', planExpiresAt: later });
  getAuthUser.mockResolvedValue({ id: user.id });
  expect(await write()).toBe(200);
  expect(account()).toEqual({ email: 'asha@example.org', plan: 'Elite', priority: true });
  await User.updateOne({ _id: user._id }, { planExpiresAt: new Date(0) });
  await write();
  expect(account()).toMatchObject({ plan: 'Free', priority: false });
});

test('the form works for visitors, and when the account cannot be read', async () => {
  getAuthUser.mockResolvedValue(null);
  expect(await write()).toBe(200);
  expect(account()).toBeNull();
  getAuthUser.mockRejectedValue(new Error('No database'));
  expect(await write()).toBe(200);
  expect(account()).toBeNull();
});
