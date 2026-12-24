/*
 * The site for the browser test: the demo, built like the live one, with a temporary database and a stand-in AI.
 * Playwright starts and stops it. Set E2E_BUILT=1 to use the last build again.
 */
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { MongoMemoryReplSet } from 'mongodb-memory-server-core';
import { localSettings } from '../lib/demo/local.js';
import { MONGO_VERSION } from '../test-utils/mongo-binary.js';
import { fakeAI } from './fake-ai.mjs';

const PORT = '3200', AI_PORT = 3201;
const root = fileURLToPath(new URL('..', import.meta.url));
const next = createRequire(import.meta.url).resolve('next/dist/bin/next');

const database = await MongoMemoryReplSet.create({ binary: { version: MONGO_VERSION }, replSet: { count: 1 } });
await fakeAI(AI_PORT);
const env = {
  ...process.env,
  // Everything that could reach the outside world is switched off, also what .env sets.
  ...localSettings({ uri: database.getUri('prepedge_browser_demo'), port: PORT, example: readFileSync(root + '.env.example', 'utf8'), secret: () => randomBytes(32).toString('hex') }),
  NODE_ENV: 'production', NEXT_PUBLIC_DEMO_MODE: '1', DEEPGRAM_API_KEY: '', GROQ_API_KEY: 'stand-in', GROQ_MODEL: '', GROQ_BASE_URL: `http://127.0.0.1:${AI_PORT}`, AI_DAILY_LIMIT: '500', AI_DAILY_LIMIT_PER_PERSON: '100',
};
if (!process.env.E2E_BUILT) {
  for (const step of [[next, 'build'], ['scripts/lock-scripts.mjs']]) { // the same steps as `npm run build`
    const { status } = spawnSync(process.execPath, step, { cwd: root, env, stdio: ['ignore', 'ignore', 'inherit'] });
    if (status) process.exit(status);
  }
}
const app = spawn(process.execPath, [next, 'start', '-p', PORT, '-H', 'localhost'], { cwd: root, env, stdio: 'inherit' });
const stop = async () => { app.kill(); await database.stop(); process.exit(); };
app.once('exit', stop);
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, stop);
