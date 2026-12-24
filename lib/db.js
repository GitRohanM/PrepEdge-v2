import mongoose from 'mongoose';

const OPTIONS = {
  serverSelectionTimeoutMS: 10000, // fail fast if the database can't be reached
  socketTimeoutMS: 45000,
  maxPoolSize: 10,
};

// Kept on `global`, because development loads this file again after every change.
const cached = (global.mongoose ??= { conn: null, promise: null });

/** Connects once and then reuses the connection. After a lost connection or a failed try, the next call starts again. */
export async function connectDB() {
  if (cached.conn && mongoose.connection.readyState === 1) return cached.conn;
  if (cached.conn) Object.assign(cached, { conn: null, promise: null });

  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set. See docs/setup.md');
  cached.promise ??= mongoose.connect(process.env.MONGODB_URI, OPTIONS).catch(err => {
    cached.promise = null;
    throw new Error(`Database connection failed: ${err.message}`);
  });
  cached.conn = await cached.promise;
  return cached.conn;
}
