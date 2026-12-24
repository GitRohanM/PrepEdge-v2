import mongoose from 'mongoose';
import * as models from '../models.js';
import { records } from './records.js';
import { demoStudent } from './student.js';
import { demoWorld } from './world.js';

/*
 * For `npm run dev:local`: the app on this computer with a temporary database, filled with the demo's made-up people.
 * It is a normal site and not the demo, so everything can be changed.
 */

/** These logins exist only in that temporary database. */
export const LOCAL_PASSWORD = 'Local!Pass1';
export const LOCAL_ACCOUNTS = { Student: 'student@example.com', Expert: 'meera.nair@example.com', Company: 'leena@orbit.example.com', Admin: 'admin@example.com' };

// Services that keep nothing of ours. They still use the keys from .env.
const KEPT = /^(GROQ_|DEEPGRAM_|AI_|NODE_ENV$)/;

/**
 * Settings that win over .env. Everything that .env.example lists is switched off, so nothing here can send a real
 * email, take a real payment, change a real photo or reach the database in .env.
 */
export function localSettings({ uri, port, example, secret }) {
  const names = [...example.matchAll(/^([A-Z][A-Z0-9_]*)=/gm)].map(([, name]) => name).filter(name => !KEPT.test(name));
  const address = `http://localhost:${port}`;
  return {
    ...Object.fromEntries(names.map(name => [name, ''])),
    MONGODB_URI: uri, NEXT_PUBLIC_BASE_URL: address, NEXTAUTH_URL: address,
    JWT_ACCESS_SECRET: secret(), JWT_REFRESH_SECRET: secret(), NEXTAUTH_SECRET: secret(),
  };
}

/** Fills an empty database on this computer. It refuses any other one. */
export async function fillLocalDatabase(now = new Date()) {
  const { host } = mongoose.connection;
  if (!['127.0.0.1', 'localhost'].includes(host)) throw new Error('Made-up people only go into a database on this computer');
  if (await models.User.exists({})) throw new Error('This database already has accounts');

  const mine = demoStudent(now);
  Object.assign(mine.User[0], { name: 'Asha Rao', email: LOCAL_ACCOUNTS.Student });
  const password = await models.hashPassword(LOCAL_PASSWORD);
  for (const world of [demoWorld(now), mine]) {
    for (const [name, rows] of Object.entries(world)) {
      if (!rows.length) continue;
      const ready = await records(name, rows);
      if (name === 'User') for (const user of ready) user.password = password;
      await models[name].collection.insertMany(ready);
    }
  }
}
