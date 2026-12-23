const IS_TEST = process.env.NODE_ENV === 'test';
const IS_PROD = process.env.NODE_ENV === 'production';

function write(level, event, data = {}) {
  if (IS_TEST) return; // silence logs during jest runs

  // In production, skip info-level logs to reduce noise; warn/error always go through
  if (IS_PROD && level === 'info') return;

  const payload = {
    level,
    event,
    timestamp: new Date().toISOString(),
    ...data,
  };

  const line = JSON.stringify(payload);
  if (level === 'error') return console.error(line);
  if (level === 'warn')  return console.warn(line);
  return console.log(line);
}

export function logInfo(event, data)  { write('info',  event, data); }
/** For something rare that should also show in production, such as a daily job. */
export function logNotice(event, data) { write('notice', event, data); }
export function logWarn(event, data)  { write('warn',  event, data); }
export function logError(event, data) { write('error', event, data); }

