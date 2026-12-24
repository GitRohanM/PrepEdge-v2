/** @jest-environment node */
let mongoose, connectDB;
const { MONGODB_URI } = process.env;
beforeEach(async () => {
  delete global.mongoose;
  jest.resetModules();
  jest.doMock('mongoose', () => ({ __esModule: true, default: { connect: jest.fn(), connection: { readyState: 1 } } }));
  process.env.MONGODB_URI = 'mongodb://127.0.0.1/test';
  mongoose = (await import('mongoose')).default;
  ({ connectDB } = await import('@/lib/db'));
});
afterAll(() => { process.env.MONGODB_URI = MONGODB_URI; delete global.mongoose; });

test('requests that arrive together share one connection', async () => {
  mongoose.connect.mockResolvedValue('connection');
  expect(await Promise.all([connectDB(), connectDB(), connectDB()])).toEqual(['connection', 'connection', 'connection']);
  await connectDB();
  expect(mongoose.connect).toHaveBeenCalledTimes(1);
});

test('a failed try and a lost connection are followed by a new one', async () => {
  mongoose.connect.mockRejectedValueOnce(new Error('No route')).mockResolvedValue('connection');
  await expect(connectDB()).rejects.toThrow('Database connection failed: No route');
  expect(await connectDB()).toBe('connection');
  mongoose.connection.readyState = 0;
  await connectDB();
  expect(mongoose.connect).toHaveBeenCalledTimes(3);
});

test('a missing address says so at once, also on the live site', async () => {
  delete process.env.MONGODB_URI;
  await expect(connectDB()).rejects.toThrow('MONGODB_URI is not set');
  expect(mongoose.connect).not.toHaveBeenCalled();
});
