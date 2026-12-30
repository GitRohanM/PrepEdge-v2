/** @jest-environment node */
// What happens to a profile photo that is replaced or removed. Cloudinary itself is replaced.
import { POST as upload } from '@/app/api/users/profile-photo/route';
import { PUT as saveProfile } from '@/app/api/users/profile/route';
import { logError } from '@/lib/logger';
import { User } from '@/lib/models';
import { withTemporaryDatabase } from '../../test-utils/database';

let mockUserId, mockLater = [];
jest.mock('next/server', () => ({ ...jest.requireActual('next/server'), after: work => mockLater.push(work) }));
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/middleware', () => ({ requireAuth: async () => ({ userId: String(mockUserId) }) }));
jest.mock('@/lib/logger', () => ({ logError: jest.fn(), logWarn: jest.fn() }));

withTemporaryDatabase();

const keys = { CLOUDINARY_CLOUD_NAME: 'orbit', CLOUDINARY_API_KEY: 'key', CLOUDINARY_API_SECRET: 'abcd' };
const at = name => `https://res.cloudinary.com/orbit/image/upload/v1712/prepedge/profile-photos/${name}.jpg`;
const photoOf = async id => (await User.findById(id)).profilePhoto;
const later = async () => { for (const work of mockLater.splice(0)) await work(); };
const deleted = () => fetch.mock.calls.filter(([url]) => url.endsWith('/image/destroy')).map(([, { body }]) => body.get('public_id'));
const person = (name, profilePhoto) => User.create({ name, email: name + '@example.com', profilePhoto });
const remove = async () => { const response = await saveProfile(new Request('https://example.invalid/api', { method: 'PUT', body: '{"profilePhoto":""}' })); await later(); return response.status; };
async function choose() {
  const body = new FormData();
  body.append('file', new File(['picture'], 'me.jpg', { type: 'image/jpeg' }));
  const response = await upload(new Request('https://example.invalid/api', { method: 'POST', body }));
  await later();
  return response.status;
}

beforeEach(async () => {
  Object.assign(process.env, keys);
  mockLater = [];
  logError.mockClear();
  fetch.mockReset();
  fetch.mockImplementation(async url => Response.json(url.endsWith('/upload') ? { secure_url: at('new') } : { result: 'ok' }));
  mockUserId = (await person('asha', at('old')))._id;
});
afterEach(() => { for (const key of Object.keys(keys)) delete process.env[key]; });

test('the old picture is deleted when it is replaced or removed', async () => {
  expect(await choose()).toBe(200);
  expect(await photoOf(mockUserId)).toBe(at('new'));
  expect(deleted()).toEqual(['prepedge/profile-photos/old']);
  expect(await remove()).toBe(200);
  expect(deleted()).toEqual(['prepedge/profile-photos/old', 'prepedge/profile-photos/new']);
});

test('the request is signed the way Cloudinary asks for', async () => {
  jest.spyOn(Date, 'now').mockReturnValue(1315060510000);
  await remove();
  jest.restoreAllMocks();
  const [url, { body }] = fetch.mock.calls[0];
  expect(url).toBe('https://api.cloudinary.com/v1_1/orbit/image/destroy');
  // SHA-1 of "invalidate=true&public_id=prepedge/profile-photos/old&timestamp=1315060510abcd"
  const { createHash } = jest.requireActual('crypto');
  expect(body.get('signature')).toBe(createHash('sha1').update('invalidate=true&public_id=prepedge/profile-photos/old&timestamp=1315060510abcd').digest('hex'));
  expect([body.get('api_key'), body.get('invalidate'), body.get('timestamp')]).toEqual(['key', 'true', '1315060510']);
});

test.each([
  ['somebody else shows it too', () => person('ravi', at('old').replace('v1712', 'v9'))],
  ['it comes from Google', () => User.updateOne({ _id: mockUserId }, { profilePhoto: 'https://lh3.googleusercontent.com/a/photo.jpg' })],
  ['it is in another folder', () => User.updateOne({ _id: mockUserId }, { profilePhoto: at('old').replace('profile-photos', 'logos') })],
  ['there was none', () => User.updateOne({ _id: mockUserId }, { profilePhoto: '' })],
  ['Cloudinary is not set up', () => { delete process.env.CLOUDINARY_API_KEY; }],
])('nothing is deleted when %s', async (name, arrange) => {
  await arrange();
  expect(await remove()).toBe(200);
  expect(deleted()).toEqual([]);
});

test('a failed upload keeps the old picture, and a failed deletion does not undo the change', async () => {
  fetch.mockImplementation(async () => Response.json({ error: { message: 'Busy' } }, { status: 500 }));
  const { NODE_ENV } = process.env;
  process.env.NODE_ENV = 'production';
  expect(await choose()).toBe(503);
  process.env.NODE_ENV = NODE_ENV;
  expect(await photoOf(mockUserId)).toBe(at('old'));
  expect(await remove()).toBe(200);
  expect(await photoOf(mockUserId)).toBe('');
  expect(logError).toHaveBeenLastCalledWith('users.old_photo_delete_failed', { message: 'Busy' });
});
