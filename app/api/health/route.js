import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import mongoose from 'mongoose';

export const dynamic = 'force-dynamic';

export async function GET() {
  const start = Date.now();
  let dbStatus = 'ok';
  let dbLatencyMs = null;

  try {
    await connectDB();
    const dbStart = Date.now();
    // Lightweight ping — cheaper than a real query
    await mongoose.connection.db.admin().ping();
    dbLatencyMs = Date.now() - dbStart;
  } catch {
    dbStatus = 'error';
  }

  const status   = dbStatus === 'ok' ? 'ok' : 'degraded';
  const httpCode = dbStatus === 'ok' ? 200 : 503;

  return NextResponse.json({
    status,
    uptime:   Math.floor(process.uptime()),
    latencyMs: Date.now() - start,
    services: {
      database: { status: dbStatus, latencyMs: dbLatencyMs },
    },
    version: process.env.npm_package_version || '5.0.0',
    // Which commit is live. The last check after a merge asks for it (.github/workflows/ci.yml).
    commit:  process.env.VERCEL_GIT_COMMIT_SHA || null,
    env:     process.env.NODE_ENV || 'development',
    ts:      new Date().toISOString(),
  }, { status: httpCode });
}
