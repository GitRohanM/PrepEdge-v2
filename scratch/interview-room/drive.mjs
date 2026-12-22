import { chromium } from 'playwright-core'; import http from 'http'; import fs from 'fs'; import path from 'path';
export async function open(w, h) {
  const server = http.createServer((q, r) => { const f = path.join('.', decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(0);
  const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=' + (process.env.ANGLE || 'vulkan'), '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'] });
  const page = await b.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', e => console.log('PAGE ERROR', e.message.slice(0, 400))); page.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 400)); });
  await page.goto(`http://localhost:${server.address().port}/set.html`);
  console.log('GPU:', await page.evaluate(([w, h]) => S.init(w, h, 'archivo.ttf'), [w, h]));
  return { page, close: async () => { await b.close(); server.close(); }, shot: async (cam, n, file) => { const s = await page.evaluate(([c, n]) => { S.look(c); return S.render(n); }, [cam, n]); fs.writeFileSync(file, Buffer.from((await page.evaluate(() => S.png())).split(',')[1], 'base64')); console.log(file, JSON.stringify(s)); } };
}
