/** @jest-environment node */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { line, makePdf } from '../../test-utils/make-pdf';

// PDF.js loads parts of itself with import(), which Jest doesn't support. So Node reads the file, as on the server.
const program = `
  const { pdfText } = await import(${JSON.stringify(pathToFileURL(path.resolve('lib/ai/read-pdf.js')).href)});
  const pieces = []; for await (const piece of process.stdin) pieces.push(piece);
  const result = await pdfText(Buffer.concat(pieces)).then(text => ({ text }), error => ({ error: error.message }));
  process.stdout.write(JSON.stringify(result));
`;
async function pdfText(file) {
  const { stdout, stderr } = spawnSync(process.execPath, ['--input-type=module', '-e', program], { input: file, maxBuffer: 1e7, timeout: 30000 });
  if (!stdout.length) throw new Error('No answer: ' + stderr);
  const { text, error } = JSON.parse(stdout);
  if (error) throw new Error(error);
  return text;
}

test('reads the text line by line and page by page', async () => {
  expect(await pdfText(makePdf([line('Asha Rao') + line('Built dashboards with Python', 680), line('Second page')])))
    .toBe('Asha Rao\nBuilt dashboards with Python\nSecond page\n');
});

test('stops after ten pages', async () => {
  const text = await pdfText(makePdf(Array.from({ length: 200 }, (_, i) => line('Page ' + (i + 1)))));
  expect(text.trim().split('\n')).toEqual(Array.from({ length: 10 }, (_, i) => 'Page ' + (i + 1)));
});

test('stops early in a small file that unpacks into millions of letters', async () => {
  const file = makePdf([line('Spam and more spam').repeat(300_000)]);
  expect(file.length).toBeLessThan(100_000);
  expect(await pdfText(file)).toHaveLength(60_000);
}, 15000);

test('a damaged file is an error', async () => {
  await expect(pdfText(Buffer.from('%PDF-1.4 nothing here'))).rejects.toThrow('Invalid PDF');
});
