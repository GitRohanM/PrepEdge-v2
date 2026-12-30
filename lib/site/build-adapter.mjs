import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import policy from './content-security-policy.js';

/*
 * Vercel takes its copy of the pages at the very end of `next build`, through an "adapter" that it names in
 * NEXT_ADAPTER_PATH. A script that runs after the build comes too late for that. So next.config.js names this one
 * instead: it locks the pages first, and then leaves everything to Vercel's own.
 */
const { default: loaded, ...named } = await import(pathToFileURL(createRequire(import.meta.url).resolve(process.env.NEXT_ADAPTER_PATH)).href);
const hosting = loaded || named;

export default Object.assign(Object.create(hosting), {
  async onBuildComplete(build) {
    console.log(`Locked the inline scripts of ${policy.lockPages(build.distDir)} pages before ${hosting.name} takes them.`);
    await hosting.onBuildComplete?.(build);
  },
});
