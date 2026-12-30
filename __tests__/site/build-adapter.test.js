/** @jest-environment node */
import { spawnSync } from 'child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';
import { lockScripts } from '@/lib/site/content-security-policy';

// Vercel copies the pages at the end of the build. Whatever it copies must have the fingerprints already.
const page = '<html><head></head><body><script>ours()</script></body></html>';
let folder;
beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), 'prepedge-build-')).replaceAll('\\', '/');
  mkdirSync(folder + '/server/app/auth', { recursive: true });
  for (const name of ['index', 'auth/callback']) writeFileSync(`${folder}/server/app/${name}.html`, page);
});
afterEach(() => rmSync(folder, { recursive: true }));

const run = code => {
  const { status, stdout, stderr } = spawnSync(process.execPath, ['--no-warnings', '--input-type=module', '-e', code], { cwd: process.cwd(), encoding: 'utf8', env: { ...process.env, NEXT_ADAPTER_PATH: folder + '/hosting.cjs' } });
  if (status) throw new Error(stderr);
  return stdout;
};
const adapter = "const { default: adapter } = await import('./lib/site/build-adapter.mjs');";

test('the hosting copies pages that are already locked, and gets everything else as it was', () => {
  writeFileSync(folder + '/hosting.cjs', `module.exports = { name: 'pretend-vercel', modifyConfig(config) { return { ...config, by: this.name }; },
    async onBuildComplete({ distDir, buildId }) { const fs = require('fs'); fs.writeFileSync(distDir + '/copy.html', buildId + fs.readFileSync(distDir + '/server/app/auth/callback.html')); } };`);
  const said = run(`${adapter} await adapter.onBuildComplete({ distDir: '${folder}', buildId: 'b1' }); console.log(adapter.name, JSON.stringify(adapter.modifyConfig({ a: 1 })));`);
  expect(readFileSync(folder + '/copy.html', 'utf8')).toBe('b1' + lockScripts(page));
  expect(said).toContain('Locked the inline scripts of 2 pages before pretend-vercel');
  expect(said).toContain('pretend-vercel {"a":1,"by":"pretend-vercel"}');
});

test('a failure of the hosting still stops the build', () => {
  writeFileSync(folder + '/hosting.cjs', "module.exports = { name: 'x', async onBuildComplete() { throw new Error('No space left'); } };");
  expect(() => run(`${adapter} await adapter.onBuildComplete({ distDir: '${folder}' });`)).toThrow('No space left');
});
