/*
 * Starts the app with its own temporary database, filled with made-up people:
 *   npm run dev:local
 * It never uses the database in .env. Stopping it with Ctrl+C deletes everything that was made here.
 */
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { MongoMemoryReplSet } from 'mongodb-memory-server-core';
import mongoose from 'mongoose';
import { MONGO_VERSION } from '../test-utils/mongo-binary.js';
import { fillLocalDatabase, LOCAL_ACCOUNTS, LOCAL_PASSWORD, localSettings } from '../lib/demo/local.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const port = process.env.PORT || '3000';

console.log('Starting a temporary database. The first time, this downloads MongoDB.');
// Transactions need a replica set, like the live database. It runs apart from this terminal, so Ctrl+C reaches only
// this script, which then closes the database properly.
const database = await MongoMemoryReplSet.create({
  binary: { version: MONGO_VERSION }, replSet: { count: 1, spawn: { detached: true, windowsHide: true } },
});
let app, stopping;
function stop(code = 0) {
  stopping ??= (async () => {
    if (app && app.exitCode === null) {
      app.kill();
      await new Promise(resolve => app.once('exit', resolve));
    }
    await mongoose.disconnect();
    await database.stop({ doCleanup: true, force: true });
    console.log('Stopped. The temporary database is gone.');
    process.exit(code);
  })();
  return stopping;
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => stop());

try {
  const uri = database.getUri('prepedge_local');
  await mongoose.connect(uri);
  await fillLocalDatabase();
  await mongoose.disconnect();

  console.log(`\nOpen http://localhost:${port}/login and log in with the password ${LOCAL_PASSWORD}`);
  for (const [role, email] of Object.entries(LOCAL_ACCOUNTS)) console.log(`  ${role.padEnd(8)} ${email}`);
  console.log('Email, payments, photo storage and Google or GitHub login are switched off. Press Ctrl+C to stop.\n');

  const settings = localSettings({ uri, port, example: readFileSync(root + '.env.example', 'utf8'), secret: () => randomBytes(32).toString('hex') });
  const next = createRequire(import.meta.url).resolve('next/dist/bin/next');
  // Only this computer can open it, because everybody can read the password above.
  app = spawn(process.execPath, [next, 'dev', '-p', port, '-H', 'localhost'], { cwd: root, stdio: 'inherit', env: { ...process.env, ...settings } });
  app.once('exit', code => stop(code ?? 0));
} catch (error) {
  console.error(error);
  await stop(1);
}
