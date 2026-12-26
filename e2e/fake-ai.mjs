import { createServer } from 'node:http';

/*
 * Answers like Groq, so that the browser test costs no AI requests and always gets the same marks:
 * an answer with an example gets 88 points, and any other one 52.
 */
export const WEAK = 52, STRONG = 88, COACH = 'Start with the result, then say how you got there.';

function marks(answer) {
  const good = /for example/i.test(answer);
  const score = good ? STRONG : WEAK;
  const skills = ['score', 'clarity', 'depth', 'relevance', 'conceptUnderstanding', 'communicationClarity', 'realWorldApplication', 'problemSolvingApproach'];
  return {
    textAboutMarking: '', steersExaminer: false, attemptsQuestion: true, bestSentence: answer.split("CANDIDATE'S ANSWER:\n")[1], sentenceKind: 'explains', ...Object.fromEntries(skills.map(skill => [skill, score])),
    sentiment: good ? 'Good' : 'Average', feedback: good ? 'A clear story with a result.' : 'Correct, but there is no example.',
    strengths: ['You stay on the question.'], improvements: good ? ['Name one number.'] : ['Add an example from your own work.'],
    keywordsMatched: [], keywordsMissed: [], followUpQuestion: 'What would you change?', modelAnswerHint: 'Tell one story.', suggestedTopics: ['Storytelling'],
  };
}

const reply = content => ({ id: '1', object: 'chat.completion', created: 1, model: 'stand-in', usage: {}, choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content } }] });
const piece = (content, finish_reason = null) => `data: ${JSON.stringify({ id: '1', object: 'chat.completion.chunk', created: 1, model: 'stand-in', choices: [{ index: 0, finish_reason, delta: { role: 'assistant', content } }] })}\n\n`;

export const fakeAI = port => new Promise(resolve => {
  const server = createServer(async (request, response) => {
    let text = '';
    for await (const part of request) text += part;
    const json = data => { response.setHeader('content-type', 'application/json'); response.end(JSON.stringify(data)); };
    if (request.url.endsWith('/models')) return json({ data: [{ id: 'openai/gpt-oss-120b' }, { id: 'whisper-large-v3' }] });
    const asked = JSON.parse(text);
    if (asked.stream) {
      response.setHeader('content-type', 'text/event-stream');
      return response.end(COACH.split(/(?<= )/).map(word => piece(word)).join('') + piece('', 'stop') + 'data: [DONE]\n\n');
    }
    if (asked.response_format?.json_schema) return json(reply(JSON.stringify(marks(asked.messages.find(({ role }) => role === 'user').content))));
    return json(reply('[]')); // no questions, so the built-in ones are used
  });
  server.listen(port, '127.0.0.1', () => resolve(server));
});
