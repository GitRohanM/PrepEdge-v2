import { registerHooks } from 'node:module';

/*
 * Lets plain Node load the app's own files. Next.js understands "@/lib/logger" and "./logger", but Node needs the whole
 * path with its ending.
 */
if (!registerHooks) throw new Error('The bench needs Node.js 22.15 or newer.');
const root = new URL('../../', import.meta.url);

registerHooks({
  resolve(specifier, context, next) {
    const target = specifier.startsWith('@/') ? new URL(specifier.slice(2), root).href : specifier;
    try {
      return next(target, context);
    } catch (error) {
      if (!['ERR_MODULE_NOT_FOUND', 'ERR_UNSUPPORTED_DIR_IMPORT'].includes(error.code)) throw error;
      return next(target + '.js', context);
    }
  },
});
