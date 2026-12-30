/** @jest-environment node */
import { readFileSync } from 'fs';
import { checkSite, problemsOf } from '@/lib/site/live-check';
import { lockScripts } from '@/lib/site/content-security-policy';
import { DEMO_ROLES } from '@/lib/demo/mode';

const SITE = 'https://demo.test';
let site;
const html = '<html><head></head><body><script>ours()</script></body></html>';
const page = () => new Response(lockScripts(html));
const json = (data, init) => Response.json(data, init);
beforeEach(() => {
  site = {
    '/api/health': () => json({ status: 'ok', problems: [], demo: true }), '/': page, '/demo': page, '/login': page,
    '/api/auth/demo': () => json({ success: true }, { headers: [['set-cookie', 'accessToken=abc; HttpOnly'], ['set-cookie', 'refreshToken=x']] }),
    '/api/interviews/sessions': ({ headers }) => headers.cookie === 'accessToken=abc' ? json({ sessions: [{}] }) : json({}, { status: 401 }),
  };
  fetch.mockReset();
  fetch.mockImplementation(async (url, options) => site[url.replace(SITE, '')](options));
});

test('a site that works gives no problems, and the main site gets no demo visitor', async () => {
  expect(await problemsOf(SITE)).toEqual([]);
  expect(DEMO_ROLES.map(({ role }) => role)).toContain(JSON.parse(fetch.mock.calls.find(([url]) => url.endsWith('/api/auth/demo'))[1].body).role);
  fetch.mockClear();
  site['/api/health'] = () => json({ status: 'ok', problems: [], demo: false });
  expect(await problemsOf(SITE)).toEqual([]);
  expect(fetch.mock.calls.map(([url]) => url.replace(SITE, ''))).toEqual(['/api/health', '/', '/login']);
});

test.each([
  ['what the site says about itself', { '/api/health': () => json({ problems: ['The AI doesn’t work.', 'A page crashed.'], demo: true }, { status: 503 }) }, ['The AI doesn’t work.', 'A page crashed.']],
  ['a page with an error', { '/': () => new Response('', { status: 500 }) }, ['The page / answers with the error 500.']],
  ['a page without fingerprints', { '/demo': () => new Response(html) }, [expect.stringMatching(/The page \/demo doesn’t say which scripts/)]],
  ['a page with a script that isn’t ours', { '/': () => new Response(lockScripts(html).replace('ours', 'theirs')) }, [expect.stringMatching(/The page \/ doesn’t say/)]],
  ['a demo that lets nobody in', { '/api/auth/demo': () => json({ success: false }, { status: 500 }) }, ['Nobody can enter the demo (error 500).']],
  ['a demo without data', { '/api/interviews/sessions': () => json({ sessions: [] }) }, [expect.stringMatching(/no interviews to look at/)]],
  ['a health page that isn’t ours', { '/api/health': () => new Response('<html>', { status: 404 }) }, ['The health page answers with the error 404.']],
])('it finds %s', async (name, broken, problems) => {
  Object.assign(site, broken);
  expect(await problemsOf(SITE)).toEqual(problems);
});

test('a site that is down is a problem, but a moment away is not', async () => {
  fetch.mockImplementation(async () => { throw new TypeError('fetch failed'); });
  expect(await checkSite(SITE, 1)).toHaveLength(3);
  const back = async (url, options) => site[url.replace(SITE, '')](options);
  fetch.mockImplementation(back);
  fetch.mockImplementationOnce(async () => { throw new TypeError('fetch failed'); });
  expect(await checkSite(SITE, 1)).toEqual([]);
});

test('GitHub looks at both sites that are also checked after a merge', () => {
  const workflow = readFileSync('.github/workflows/live-check.yml', 'utf8');
  const [, sites] = /site: \[(.*?)\]/.exec(readFileSync('.github/workflows/ci.yml', 'utf8'));
  for (const name of sites.split(', ')) expect(workflow.split(`https://${name}.vercel.app`)).toHaveLength(3); // the usual ones, and the suggestion for a run by hand
});
