/** @jest-environment node */
import { mkdir, writeFile } from 'fs/promises';
import { DELETE, GET, PUT } from '@/app/api/notifications/route';
import { POST as upload } from '@/app/api/users/profile-photo/route';
import { Notification, User } from '@/lib/models';
import { photoProblem } from '@/lib/accounts/photo-rules';

jest.mock('next/server', () => ({ ...jest.requireActual('next/server'), after: jest.fn() }));
jest.mock('fs/promises', () => ({ mkdir: jest.fn(), writeFile: jest.fn() }));
jest.mock('@/lib/db', () => ({ connectDB: jest.fn() }));
jest.mock('@/lib/rate-limit', () => ({ applyRateLimit: async () => ({ ok: true }) }));
jest.mock('@/lib/middleware', () => ({ requireAuth: jest.fn(async () => ({ userId: 'me' })) }));
jest.mock('@/lib/models', () => ({ Notification: { find: jest.fn(), countDocuments: jest.fn(async () => 14), updateMany: jest.fn(), findOneAndDelete: jest.fn() }, User: { findByIdAndUpdate: jest.fn(), findById: jest.fn(() => ({ lean: async () => null })) } }));

beforeEach(() => jest.clearAllMocks());
const send = (method, body) => new Request('http://test/api/notifications', { method, headers: { 'Content-Type': 'application/json' }, body });

test('older notifications can be reached, and only the owner’s are read', async () => {
  const query = { lean: async () => [{ _id: 1 }, { _id: 2 }, { _id: 3 }] };
  for (const name of ['sort', 'skip', 'limit']) query[name] = jest.fn(() => query);
  Notification.find.mockReturnValue(query);
  const data = await (await GET(new Request('http://test/api/notifications?limit=2&page=2'))).json();
  expect(data).toMatchObject({ notifications: [{ _id: 1 }, { _id: 2 }], pagination: { page: 2, hasMore: true }, unreadCount: 14 });
  expect(Notification.countDocuments).toHaveBeenCalledWith({ user: 'me', isRead: false });
  expect(query.skip).toHaveBeenCalledWith(2);
  expect(Notification.find).toHaveBeenCalledWith({ user: 'me' });
});

test('deleting a first-page row keeps the oldest unread notification reachable', async () => {
  const rows = Array.from({ length: 21 }, (_, _id) => ({ _id, isRead: _id !== 20 }));
  Notification.find.mockImplementation(({ isRead }) => {
    let result = isRead === false ? rows.filter(row => !row.isRead) : rows;
    return {
      sort() { return this; },
      skip(n) { result = result.slice(n); return this; },
      limit(n) { result = result.slice(0, n); return this; },
      lean: async () => result,
    };
  });
  Notification.countDocuments.mockResolvedValueOnce(1);
  const page = async query => (await GET(new Request('http://test/api/notifications?' + query))).json();
  const first = await page('page=1');
  expect(first).toMatchObject({ unreadCount: 1, pagination: { hasMore: true } });
  rows.shift();
  const next = await page('page=2&shift=-1');
  expect(next.pagination.hasMore).toBe(false);
  expect([...first.notifications.slice(1), ...next.notifications]).toEqual(rows);
  expect((await page('unread=true&limit=1&page=2&shift=-1')).notifications).toEqual([rows.at(-1)]);
});

test('read and delete return the remaining unread count for this account', async () => {
  const id = '0123456789abcdef01234567';
  Notification.countDocuments.mockResolvedValueOnce(2).mockResolvedValueOnce(1).mockResolvedValueOnce(0);
  const read = await PUT(send('PUT', JSON.stringify({ notificationIds: [id] })));
  const deleted = await DELETE(send('DELETE', JSON.stringify({ notificationId: id })));
  const all = await PUT(send('PUT', JSON.stringify({ markAllRead: true })));
  expect((await read.json()).unreadCount).toBe(2);
  expect((await deleted.json()).unreadCount).toBe(1);
  expect((await all.json()).unreadCount).toBe(0);
  expect(Notification.countDocuments.mock.calls).toEqual(Array(3).fill([{ user: 'me', isRead: false }]));
});

test('invalid changes are refused instead of crashing', async () => {
  expect((await PUT(send('PUT', 'not json'))).status).toBe(400);
  expect((await PUT(send('PUT', JSON.stringify({ notificationIds: ['x'] })))).status).toBe(400);
  expect((await DELETE(send('DELETE', JSON.stringify({ notificationId: { $ne: null } })))).status).toBe(400);
  expect(Notification.updateMany).not.toHaveBeenCalled();
  expect(Notification.findOneAndDelete).not.toHaveBeenCalled();
});

describe('profile photo', () => {
  const photo = (name, type) => { const form = new FormData(); form.append('file', new File(['x'], name, { type })); return new Request('http://test/api', { method: 'POST', body: form }); };

  test('the saved name never uses the visitor’s extension, and SVG is refused', async () => {
    User.findByIdAndUpdate.mockReturnValue({ select: () => ({ lean: async () => null }) });
    const data = await (await upload(photo('page.html', 'image/png'))).json();
    expect(data.profilePhoto).toMatch(/\.png$/);
    expect((await upload(photo('a.svg', 'image/svg+xml'))).status).toBe(400);
  });

  test('the page and the server follow the same rules', async () => {
    const sized = (type, size) => { const file = new File([new Uint8Array(size)], 'me', { type }); const form = new FormData(); form.append('file', file); return [photoProblem(file), new Request('http://test/api', { method: 'POST', body: form })]; };
    User.findByIdAndUpdate.mockReturnValue({ select: () => ({ lean: async () => null }) });
    for (const [type, size, allowed] of [['image/webp', 2 * 1024 * 1024, true], ['image/png', 2 * 1024 * 1024 + 1, false], ['image/gif', 10, false], ['', 10, false], ['constructor', 10, false]]) {
      const [problem, request] = sized(type, size);
      expect([type, problem === null, (await upload(request)).status]).toEqual([type, allowed, allowed ? 200 : 400]);
    }
  });

  test('a live site without photo storage says so, and never writes to its own disk', async () => {
    jest.replaceProperty(process, 'env', { ...process.env, NODE_ENV: 'production', CLOUDINARY_CLOUD_NAME: '' });
    const response = await upload(photo('me.png', 'image/png'));
    expect(response.status).toBe(503);
    expect((await response.json()).message).toMatch(/your photo hasn’t changed/);
    expect(mkdir).not.toHaveBeenCalled();
    expect(User.findByIdAndUpdate).not.toHaveBeenCalled();
    jest.restoreAllMocks();
  });

  test('a host that cannot save files gives a clear message', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    mkdir.mockRejectedValueOnce(new Error('EROFS'));
    const response = await upload(photo('me.png', 'image/png'));
    expect(response.status).toBe(503);
    expect((await response.json()).message).toMatch(/aren’t available/);
    expect(writeFile).not.toHaveBeenCalled();
    expect(User.findByIdAndUpdate).not.toHaveBeenCalled();
  });
});
