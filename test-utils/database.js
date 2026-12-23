import os from 'node:os';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { MONGO_VERSION } from './mongo-binary';

/**
 * Gives a test file its own temporary MongoDB. Mocks cannot prove unique indexes or
 * what happens when requests arrive together. The file must also mock '@/lib/db', so
 * that nothing can reach the database configured in .env.
 */
export function withTemporaryDatabase(name = 'prepedge-test') {
  let server;
  beforeAll(async () => {
    server = await MongoMemoryServer.create({ binary: { version: MONGO_VERSION } });
    // Jest blocks the dynamic import the driver normally uses to load `os`.
    await mongoose.connect(server.getUri(name), {
      runtimeAdapters: { os }, serverSelectionTimeoutMS: 5000,
    });
    await Promise.all(Object.values(mongoose.models).map(model => model.init()));
  }, 120000); // slow when many test files start together
  afterEach(async () => {
    await Promise.all(Object.values(mongoose.models).map(model => model.deleteMany({})));
  });
  afterAll(async () => {
    await mongoose.disconnect();
    await server?.stop();
  });
}
