import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import { DEMO } from '@/lib/demo/mode';
import { logError } from '@/lib/logger';
import { serviceHealth } from '@/lib/site/service-health';

export const dynamic = 'force-dynamic';

async function pingDatabase() {
  try {
    await connectDB();
    const start = Date.now();
    await mongoose.connection.db.admin().ping(); // cheaper than a real query
    return { status: 'ok', latencyMs: Date.now() - start };
  } catch {
    return { status: 'error', latencyMs: null };
  }
}

/**
 * Anybody can open this, so it says what is wrong but no details. Only a missing database answers 503.
 * Without the AI the site still opens, and the check after a merge (.github/workflows/ci.yml) must not fail for it.
 */
export async function GET() {
  const start = Date.now();
  const database = await pingDatabase();
  const services = { database };
  const problems = [];
  if (database.status !== 'ok') problems.push('The database can’t be reached.');
  else {
    try {
      for (const { id, problem, okAt, failedAt } of await serviceHealth()) {
        services[id] = { status: problem ? 'error' : 'ok', lastSuccess: okAt, lastFailure: failedAt };
        if (problem) problems.push(problem);
      }
    } catch (err) {
      logError('health.services_failed', { message: err.message });
      problems.push('The state of the AI and the pages can’t be read.');
    }
  }

  return NextResponse.json({
    status: problems.length ? 'degraded' : 'ok',
    problems,
    uptime:   Math.floor(process.uptime()),
    latencyMs: Date.now() - start,
    services,
    demo:    DEMO,
    version: process.env.npm_package_version || '5.0.0',
    // Which commit is live. The last check after a merge asks for it.
    commit:  process.env.VERCEL_GIT_COMMIT_SHA || null,
    env:     process.env.NODE_ENV || 'development',
    ts:      new Date().toISOString(),
  }, { status: database.status === 'ok' ? 200 : 503 });
}
