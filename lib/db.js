import mongoose from 'mongoose';
import dns from 'dns';

// Force public DNS servers to resolve MongoDB Atlas SRV/TXT records
// (a common issue on Windows/WSL/VPNs).
// try {
//   dns.setServers(['8.8.8.8', '1.1.1.1']);
// } catch (err) {
//   console.warn('Failed to configure DNS fallback servers:', err);
// }

let MONGODB_URI = null;

function getMongoUri() {
  if (MONGODB_URI) return MONGODB_URI;

  let uri = process.env.MONGODB_URI;
  if (!uri) {
    // If it's build-time, we can return a dummy connection string to allow compiling
    if (process.env.NODE_ENV === 'production') {
      return 'mongodb://localhost:27017/dummy_build_db';
    }
    throw new Error('MONGODB_URI environment variable is not defined');
  }

  // Auto-translate cluster SRV URI to direct shard URIs on Windows to bypass dns.resolveSrv lookup errors
  if (uri.includes('ai-interview-platform.ghd7lz8.mongodb.net')) {
    uri = uri.replace('mongodb+srv://', 'mongodb://')
      .replace(
        'ai-interview-platform.ghd7lz8.mongodb.net',
        'ac-h4grvhb-shard-00-00.ghd7lz8.mongodb.net:27017,ac-h4grvhb-shard-00-01.ghd7lz8.mongodb.net:27017,ac-h4grvhb-shard-00-02.ghd7lz8.mongodb.net:27017'
      );
    if (!uri.includes('authSource=')) {
      const sep = uri.includes('?') ? '&' : '?';
      uri = `${uri}${sep}authSource=admin`;
    }
    if (!uri.includes('replicaSet=')) {
      const sep = uri.includes('?') ? '&' : '?';
      uri = `${uri}${sep}replicaSet=atlas-tm11v3-shard-0`;
    }
    if (!uri.includes('ssl=') && !uri.includes('tls=')) {
      const sep = uri.includes('?') ? '&' : '?';
      uri = `${uri}${sep}ssl=true`;
    }
  }
  MONGODB_URI = uri;
  return MONGODB_URI;
}

const CONNECT_OPTIONS = {
  serverSelectionTimeoutMS: 10000, // fail fast if DB unreachable
  socketTimeoutMS: 45000,
  maxPoolSize: 10,
};

let cached = global.mongoose || { conn: null, promise: null };
global.mongoose = cached;

export async function connectDB() {
  if (cached.conn) {
    // Return existing connection only if actually connected
    if (mongoose.connection.readyState === 1) return cached.conn;
    // Otherwise reset and reconnect
    cached.conn = null;
    cached.promise = null;
  }

  if (!cached.promise) {
    const uri = getMongoUri();
    cached.promise = mongoose
      .connect(uri, CONNECT_OPTIONS)
      .then(m => m)
      .catch(err => {
        cached.promise = null; // allow retry on next request
        throw new Error(`Database connection failed: ${err.message}`);
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}
