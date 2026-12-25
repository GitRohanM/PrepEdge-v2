const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

/** "thirty", "eighty-five" and "85" as numbers. Anything else stays as it is, and then the schema refuses it. */
function asNumber(value) {
  if (typeof value !== 'string') return value;
  const text = value.trim().toLowerCase();
  if (/^\d+(\.\d+)?$/.test(text)) return Number(text);
  if (/^(one )?hundred$/.test(text)) return 100;
  if (ONES.includes(text)) return ONES.indexOf(text);
  const [ten, one] = text.split(/[\s-]+/);
  if (!TENS.includes(ten) || (one && !(ONES.indexOf(one) > 0 && ONES.indexOf(one) < 10))) return value;
  return (TENS.indexOf(ten) + 2) * 10 + (one ? ONES.indexOf(one) : 0);
}

/**
 * Groq sometimes refuses the model's own reply, because a mark is written as a word or an extra field is missing. It
 * sends that reply along with the error, so most of them can still be used. Returns the evaluation, or null.
 * It only changes how a mark is written and leaves extras empty. A missing mark, feedback or check for cheating is never
 * filled in, because that would be made up.
 */
export function repairMarks(error, schema, marks) {
  const { code, failed_generation: text } = error?.error?.error || {};
  if (code !== 'json_validate_failed' || typeof text !== 'string') return null;
  let reply;
  try {
    reply = JSON.parse(text);
  } catch {
    return null; // cut off, or not JSON at all
  }
  const extras = { keywordsMatched: [], keywordsMissed: [], suggestedTopics: [], followUpQuestion: '', modelAnswerHint: '' };
  const repaired = { ...extras, ...reply, ...Object.fromEntries(marks.map(mark => [mark, asNumber(reply?.[mark])])) };
  return schema.partial({ sentiment: true }).safeParse(repaired).data ?? null;
}

/** What went wrong with the AI, for the logs. The whole message can hold the reply, and with it a student's own words. */
export function aiProblem(error) {
  if (error?.status) {
    const { code, message } = error.error?.error || {};
    const reason = code === 'json_validate_failed' && /jsonschema: (.{0,200})/.exec(message)?.[1];
    return [error.status, code, reason].filter(Boolean).join(' ');
  }
  // LangChain and JSON.parse quote the text they couldn't read.
  if (error instanceof SyntaxError || error?.lc_error_code === 'OUTPUT_PARSING_FAILURE' || /pars/i.test(error?.name + error?.message)) return 'The reply could not be read';
  return error?.message || 'Unknown problem';
}
