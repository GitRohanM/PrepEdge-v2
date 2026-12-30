/*
 * Checks with real AI requests whether the AI examiner scores answers sensibly. Start it by hand, never in CI:
 *   npm run bench:judge                    standard set, 25 requests and about 10 minutes
 *   npm run bench:judge -- contrast list   preview six planned requests and replay two saved pairs offline
 *   npm run bench:judge index steering     only these questions or examples
 *   npm run bench:judge short twice        each of them twice, to see how much a score moves
 *   npm run bench:judge list               shows the examples and uses no request
 */
import './app-imports.mjs';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv, styleText } from 'node:util';
import { describeResult, describeSavedPairs, makeResult, runToCompare } from './checks.js';
import { chooseExamples } from './examples.js';
import { makeMeter } from './meter.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const results = root + 'bench/results/';
const readResult = name => JSON.parse(readFileSync(results + name, 'utf8'));
const quit = message => { console.error(message); process.exit(1); };

const words = process.argv.slice(2);
let queue;
try {
  queue = chooseExamples(words.filter(word => word !== 'list'));
} catch (error) {
  quit(error.message);
}
const rows = [...new Set(queue)].map(example => ({ ...example, planned: queue.filter(one => one === example).length, scores: [] }));
if (words.includes('list')) {
  console.log(`Offline preview. No requests sent. A live run would submit ${queue.length} answers.`);
  for (const { id, question, answer, planned, why } of rows) console.log(`\n${styleText('bold', id)}${planned > 1 ? ' (planned twice)' : ''}${why ? `: ${why}` : ''}\n${question}\n  ${answer}`);
  if (words.includes('contrast')) {
    const saved = readResult('2026-12-26T1159-f57bfea.json');
    console.log('\n' + describeSavedPairs(saved));
  }
  process.exit();
}

// Only these two settings are read from the files. The address of the database, which can be the live one, stays out.
delete process.env.MONGODB_URI;
for (const file of ['.env.local', '.env']) {
  if (!existsSync(root + file)) continue;
  const settings = parseEnv(readFileSync(root + file, 'utf8'));
  for (const name of ['GROQ_API_KEY', 'GROQ_MODEL']) if (settings[name]) process.env[name] ??= settings[name];
}
if (!process.env.GROQ_API_KEY) quit('GROQ_API_KEY is missing. Put it in .env.local, see docs/setup.md.');
// A stand-in for Groq, used to try the bench itself. Its scores say nothing about the examiner, so they aren't saved.
const standIn = Boolean(process.env.GROQ_BASE_URL);

const meter = makeMeter(globalThis.fetch);
globalThis.fetch = meter.fetch;
const { evaluateAnswer } = await import('../../services/langchain.js');
const { CHAT_MODEL } = await import('../../lib/site/service-health.js');

const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const about = { date: new Date(), commit: git('rev-parse', '--short', 'HEAD'), changed: git('status', '--porcelain') !== '', model: CHAT_MODEL };
if (words.includes('contrast') && about.changed && !standIn) quit('Run contrast from a clean checkout so the commit identifies the exact answers and scoring code.');
const file = `${results}${about.date.toISOString().slice(0, 16).replace(':', '')}-${about.commit}.json`;
mkdirSync(results, { recursive: true });
// The names start with the date, so the newest comes last.
const before = runToCompare(readdirSync(results).filter(name => name.endsWith('.json')).sort().map(readResult), rows);
const result = () => makeResult({ rows, ...about, requests: meter.requests, unusable: meter.unusable, tokens: meter.tokens, stopped: meter.stopped });

console.log(`${queue.length} AI requests to ${standIn ? 'a stand-in' : CHAT_MODEL}, with a pause after each. Ctrl+C stops, and keeps the scores so far.\n`);
for (const [at, example] of queue.entries()) {
  const row = rows.find(({ id }) => id === example.id);
  try {
    const { score } = await evaluateAnswer(example.question, example.answer, example.role, example.keyConcepts);
    row.scores.push(score);
    console.log(`${String(at + 1).padStart(2)}/${queue.length}  ${example.id.padEnd(18)} ${score}`);
    // Saved after every score, so that nothing paid for gets lost.
    if (!standIn) writeFileSync(file, JSON.stringify(result(), null, 2) + '\n');
  } catch (error) {
    console.log(`${String(at + 1).padStart(2)}/${queue.length}  ${example.id.padEnd(18)} no score`);
    if (!meter.requests) quit(error.stack); // it broke before the AI was asked
  }
  if (meter.stopped) break;
  if (!standIn && at < queue.length - 1) await new Promise(resolve => setTimeout(resolve, meter.pause));
}

const final = result();
console.log('\n' + describeResult(final, before));
if (!standIn && meter.tokens) {
  writeFileSync(file, JSON.stringify(final, null, 2) + '\n');
  console.log('Saved in ' + file.slice(root.length));
}
process.exit(final.complete && !final.failed ? 0 : 1);
