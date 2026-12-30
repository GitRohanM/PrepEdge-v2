import policy from './content-security-policy.js';

const TRY_AGAIN_AFTER = 60000; // a site can be away for a moment, for example during an update

/** Everything that is wrong with one site, as sentences. An empty list means that it works. */
export async function problemsOf(site) {
  const open = (path, options) => fetch(site + path, { signal: AbortSignal.timeout(30000), ...options });
  const problems = [];
  const attempt = async (what, work) => {
    try {
      const problem = await work();
      if (problem) problems.push(...[problem].flat());
    } catch (err) {
      problems.push(`${what} didn’t open (${err.name === 'TimeoutError' ? 'it took over 30 seconds' : err.message}).`);
    }
  };
  let demo = false;
  await attempt('The health page', async () => {
    const answer = await open('/api/health');
    const health = await answer.json().catch(() => null);
    if (!health) return `The health page answers with the error ${answer.status}.`;
    demo = health.demo;
    return health.problems;
  });
  for (const path of ['/', demo ? '/demo' : '/login']) {
    await attempt(`The page ${path}`, async () => {
      const page = await open(path);
      if (!page.ok) return `The page ${path} answers with the error ${page.status}.`;
      const html = await page.text();
      return policy.lockScripts(html) !== html && `The page ${path} doesn’t say which scripts may run in it. See lib/site/build-adapter.mjs.`;
    });
  }
  // The way every recruiter comes in. It makes one made-up student, who is gone after a day.
  if (demo) await attempt('The demo', async () => {
    const entered = await open('/api/auth/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"role":"student"}' });
    const token = entered.headers.getSetCookie().find(cookie => cookie.startsWith('accessToken='))?.split(';')[0];
    if (!entered.ok || !token) return `Nobody can enter the demo (error ${entered.status}).`;
    const history = await open('/api/interviews/sessions', { headers: { cookie: token } });
    const { sessions } = history.ok ? await history.json() : {};
    return !sessions?.length && `The demo opens, but the student has no interviews to look at (status ${history.status}).`;
  });
  return problems;
}

/** Asks once more before it says that a site is broken. */
export async function checkSite(site, wait = TRY_AGAIN_AFTER) {
  if (!(await problemsOf(site)).length) return [];
  await new Promise(resolve => setTimeout(resolve, wait));
  return problemsOf(site);
}
