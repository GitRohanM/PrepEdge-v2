import { open } from './drive.mjs'; import fs from 'fs';
const job = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')); let o;
try { o = await open(job.w, job.h); await o.page.evaluate(l => S.load(l), job.load); for (const s of job.shots) await o.shot(s.cam, s.n, s.out); }
catch (e) { console.log('FAILED', e.message.slice(0, 200)); process.exitCode = 1; } finally { await o?.close().catch(() => {}); }
process.exit();
