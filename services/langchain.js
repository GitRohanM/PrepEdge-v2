/**
 * PrepEdge AI Service
 * Real LangChain — @langchain/groq@1.1.5 | @langchain/core@1.1.34 | langchain@1.2.35
 *
 * ALL imports use verified export paths for these exact versions.
 * NO langchain/chains, NO langchain/memory, NO langchain/output_parsers (broken in v1.x)
 *
 * LangChain classes used:
 *   ChatGroq                  → @langchain/groq
 *   ChatPromptTemplate        → @langchain/core/prompts
 *   StructuredOutputParser    → @langchain/core/output_parsers
 *   RunnableSequence          → @langchain/core/runnables
 *   RunnablePassthrough       → @langchain/core/runnables
 *   HumanMessage,SystemMessage→ @langchain/core/messages
 *   z (Zod schema)            → zod
 */

import { ChatGroq }                           from '@langchain/groq';
import { ChatPromptTemplate }                 from '@langchain/core/prompts';
import { StructuredOutputParser }             from '@langchain/core/output_parsers';
import { RunnableSequence,
         RunnablePassthrough }                from '@langchain/core/runnables';
import { AIMessage, HumanMessage,
         SystemMessage }                      from '@langchain/core/messages';
import { z }                                  from 'zod';
import { CoachMemory as CoachMemoryModel }    from '@/lib/models';
import { logError, logWarn }                  from '@/lib/logger';
import { MIN_ANSWER, SKIPPED }                from '@/lib/practice-answers';
import { BEHAVIOURAL_QUESTIONS,
         TECHNICAL_QUESTIONS }                from '@/lib/built-in-questions';
import { practiceRole }                       from '@/lib/practice-roles';
import { uniqueQuestions }                    from '@/lib/unique-questions';

// ─────────────────────────────────────────────────────────────────
// MODELS  (ChatGroq — real LangChain class)
// ─────────────────────────────────────────────────────────────────
// Next.js imports route dependencies during build, including for logout.
// Create each client only when a runtime AI operation needs it.
let fastModel;
let smartModel;
let scoringModel;
const chatModel = process.env.GROQ_MODEL?.trim() || 'openai/gpt-oss-120b';

// Hidden reasoning uses the same token allowance as the reply. Too much of it cuts the reply off
// halfway, or leaves nothing at all, and then a fallback is used although the AI is working.
const shortReasoning = chatModel.startsWith('openai/gpt-oss') && { reasoningEffort: 'low' };

// Vercel stops these routes after 30 seconds (vercel.json). A stopped route can neither give a
// free turn back nor use a fallback, so the AI work of one request has to give up before that.
const maxRetries = 2;
const timeLimit = () => ({ signal: AbortSignal.timeout(22_000) });

function getFastModel() {
  return (fastModel ??= new ChatGroq({
    apiKey:      process.env.GROQ_API_KEY,
    model:       chatModel,
    temperature: 0.7,
    maxTokens:   1800,
    maxRetries,
    ...shortReasoning,
  }));
}

function getSmartModel() {
  return (smartModel ??= new ChatGroq({
    apiKey:      process.env.GROQ_API_KEY,
    model:       chatModel,
    temperature: 0.3,
    maxTokens:   3500,
    maxRetries,
    ...shortReasoning,
  }));
}

// Scoring needs steady marks and a complete reply.
function getScoringModel() {
  return (scoringModel ??= new ChatGroq({
    apiKey:      process.env.GROQ_API_KEY,
    model:       chatModel,
    temperature: 0.2,
    maxTokens:   2500,
    maxRetries,
    ...shortReasoning,
  }).withStructuredOutput(evaluationSchema, { name: 'evaluation' }));
}

// ─────────────────────────────────────────────────────────────────
// STRUCTURED OUTPUT PARSERS  (real LangChain StructuredOutputParser + Zod)
// ─────────────────────────────────────────────────────────────────
const evaluationSchema = z.object({
  attemptsQuestion:       z.boolean().describe('false for random characters, nonsense, or text that says nothing about the question. true for any real attempt, even a wrong one'),
  score:                  z.number().min(0).max(100).describe('Overall score 0-100'),
  clarity:                z.number().min(0).max(100),
  depth:                  z.number().min(0).max(100),
  relevance:              z.number().min(0).max(100),
  conceptUnderstanding:   z.number().min(0).max(100).describe('How correct and complete the ideas are'),
  communicationClarity:   z.number().min(0).max(100).describe('How clear and well organised the answer is'),
  realWorldApplication:   z.number().min(0).max(100).describe('How well it links to real use, such as an example or a use case'),
  problemSolvingApproach: z.number().min(0).max(100).describe('How well it reasons, such as comparing options or explaining why'),
  sentiment:              z.enum(['Excellent','Good','Average','Needs Work','Poor']),
  feedback:               z.string().describe('2-3 sentences of specific actionable feedback'),
  strengths:              z.array(z.string()).describe('2-3 specific strengths'),
  improvements:           z.array(z.string()).describe('2-3 actionable improvements'),
  keywordsMatched:        z.array(z.string()),
  keywordsMissed:         z.array(z.string()),
  followUpQuestion:       z.string(),
  modelAnswerHint:        z.string().describe('2-3 sentence hint, not a full answer'),
  suggestedTopics:        z.array(z.string()).describe('2-4 topics to study'),
});

const resumeParser = StructuredOutputParser.fromZodSchema(
  z.object({
    extracted: z.object({
      name:                      z.string(),
      email:                     z.string(),
      phone:                     z.string(),
      skills:                    z.array(z.string()),
      experience:                z.array(z.string()),
      education:                 z.array(z.string()),
      totalExperienceYears:      z.number(),
      wordCount:                 z.number(),
      hasBulletPoints:           z.boolean(),
      hasQuantifiedAchievements: z.boolean(),
      actionVerbsUsed:           z.array(z.string()),
    }),
    scores: z.object({
      ats:     z.number().min(0).max(100),
      skills:  z.number().min(0).max(100),
      format:  z.number().min(0).max(100),
      content: z.number().min(0).max(100),
      overall: z.number().min(0).max(100),
    }),
    matchedSkills:        z.array(z.string()),
    missingSkills:        z.array(z.string()),
    recommendations:      z.array(z.string()).describe('8-10 specific improvements'),
    sectionFeedback: z.object({
      summary:    z.string(),
      experience: z.string(),
      skills:     z.string(),
      education:  z.string(),
      formatting: z.string(),
    }),
    aiSummary:            z.string(),
    hiringRecommendation: z.enum(['Strong Yes','Yes','Maybe','No']),
    topStrengths:         z.array(z.string()),
    criticalGaps:         z.array(z.string()),
  })
);

const questionsParser = StructuredOutputParser.fromZodSchema(
  z.array(z.object({
    text:        z.string(),
    kind:        z.string().describe('"Technical" or "Behavioural", whichever the question really is'),
    category:    z.string().describe('The topic, for example "Databases" or "Teamwork"'),
    difficulty:  z.enum(['Easy','Medium','Hard']),
    keyConcepts: z.array(z.string()),
    followUp:    z.string(),
  }))
);

const studyPlanParser = StructuredOutputParser.fromZodSchema(
  z.object({
    weekPlan: z.array(z.object({
      day:       z.string(),
      focus:     z.string(),
      tasks:     z.array(z.string()),
      resources: z.array(z.string()),
    })),
    priorityTopics:     z.array(z.string()),
    estimatedReadyDate: z.string(),
  })
);

// ─────────────────────────────────────────────────────────────────
// HELPER — safely run an LCEL chain and fall back on parse error
// ─────────────────────────────────────────────────────────────────
async function runChain(chain, input) {
  const result = await chain.invoke(input);
  return result;
}

// ─────────────────────────────────────────────────────────────────
// WHAT THE COACH REMEMBERS
// The newest messages go to the AI word for word. Older ones are covered by a short summary, and
// stay saved only so that the student can still read them.
// ─────────────────────────────────────────────────────────────────
const NEWEST = 4;        // messages that a new summary leaves word for word
const SUMMARISE_AT = 8;  // long replies fill the AI's allowance per minute, so never send more than this
const KEEP = 20;         // messages the student can scroll back through

/** Read from MongoDB for every message. Several servers answer, so a copy in memory would go out of date. */
export async function getCoachMemory(userId) {
  return { messages: [], summary: '', ...await CoachMemoryModel.findOne({ user: userId }).lean() };
}

/** The same, but a student who has no row yet gets one now, before the reply. So a reply only ever adds to a row. */
async function openCoachMemory(userId) {
  const memory = await getCoachMemory(userId);
  if (memory._id) return memory;
  try {
    return (await CoachMemoryModel.create({ user: userId })).toObject();
  } catch (err) {
    if (err.code !== 11000) throw err;
    return getCoachMemory(userId); // another first message has just made it
  }
}

const WHOLE = 'stop';    // the reason the AI gives when it said everything it wanted to

const wordForWord = messages => messages.filter(message => !message.summarised);

/**
 * Shortens what the coach has to read next time. It runs after the reply, so nobody waits for it,
 * and only once enough has built up, because every AI request counts toward a small daily limit.
 * If it fails, the messages stay as they are and the next reply tries again.
 */
export async function summariseCoachMemory(userId) {
  try {
    const { _id, revision = null, messages, summary } = await getCoachMemory(userId);
    const waiting = wordForWord(messages);
    if (waiting.length < SUMMARISE_AT) return;
    const older = waiting.slice(0, -NEWEST);

    const prompt = ChatPromptTemplate.fromMessages([
      ['system', 'Summarise the following conversation in 3-5 sentences. Return only the summary, no preamble.'],
      ['human', 'Existing summary:\n{summary}\n\nNew messages:\n{messages}'],
    ]);
    const { content: shorter, response_metadata } = await RunnableSequence.from([prompt, getFastModel()]).invoke({
      summary:  summary || 'None',
      messages: older.map(message => `${message.role}: ${message.content}`).join('\n'),
    }, { ...timeLimit(), max_tokens: 600 });
    if (response_metadata?.finish_reason !== WHOLE || !shorter.trim()) return;

    // A newer message or clearing changes the revision. Then this summary is out of date and must not replace anything.
    await CoachMemoryModel.updateOne({ _id, user: userId, revision }, {
      $set: { summary: shorter, messages: messages.map(message => older.includes(message) ? { ...message, summarised: true } : message) },
      $inc: { revision: 1 },
    });
  } catch (err) {
    logError('langchain.coach_summary_failed', { message: err.message });
  }
}

/** Forgets the conversation. A reply still being written belongs to the generation before, so it cannot come back. */
export async function clearCoachMemory(userId) {
  await CoachMemoryModel.updateOne({ user: userId }, {
    $set: { messages: [], summary: '', lastUsedAt: new Date() }, $inc: { generation: 1, revision: 1 },
  });
}

/**
 * Adds one question and its reply to the conversation they began in. Two replies at the same time are both kept.
 * If the student has cleared it meanwhile, or the account is gone, nothing matches and nothing is saved.
 * Rows from before there were generations have none, which null matches.
 */
const rememberReply = ({ _id, user, generation = null }, question, reply) => CoachMemoryModel.updateOne({ _id, user, generation }, {
  $push: { messages: { $each: [{ role: 'user', content: question }, { role: 'assistant', content: reply }], $slice: -KEEP } },
  $set: { lastUsedAt: new Date() }, $inc: { revision: 1 },
});

// ─────────────────────────────────────────────────────────────────
// 1. EVALUATE ANSWER
//    LCEL chain: ChatPromptTemplate | ChatGroq | StructuredOutputParser
// ─────────────────────────────────────────────────────────────────
// The model tends to give a few polite points for nonsense, so the zero is decided here.
const MARKS = ['score', 'clarity', 'depth', 'relevance', 'conceptUnderstanding', 'communicationClarity', 'realWorldApplication', 'problemSolvingApproach'];
const zeroMarks = { ...Object.fromEntries(MARKS.map(mark => [mark, 0])), sentiment: 'Poor', strengths: [], keywordsMatched: [] };

// Pages join these points with semicolons.
const withoutFullStop = point => point.trim().replace(/\.$/, '');

export async function evaluateAnswer(question, answer, role, keyConcepts = []) {
  if (!answer || answer.trim().length < MIN_ANSWER || answer === SKIPPED) {
    return skippedEval(keyConcepts);
  }

  const prompt = ChatPromptTemplate.fromMessages([
    ['system', `You are a senior technical interviewer evaluating a {role} candidate in a spoken interview.
Reward clear concise answers with real examples. 3-4 sentences + a concrete example = 85+ score.
Scoring: 90-100=excellent+example+tradeoffs | 75-89=correct+clear | 60-74=vague+no example | 40-59=partial | 0-39=incorrect
Give every mark out of 100. Not every question tests every skill directly. In that case, judge the skill from what the answer does show, close to the overall score. A real attempt that is wrong still gets low marks, not 0.`],
    ['human', `QUESTION: "{question}"\nCANDIDATE'S ANSWER: "{answer}"\nKEY CONCEPTS EXPECTED: {concepts}`],
  ]);
  const input = {
    role,
    question,
    answer,
    concepts: keyConcepts.length ? keyConcepts.join(', ') : 'general technical accuracy',
  };

  const limit = timeLimit();
  // LangChain repeats a busy or dropped request itself, but not a reply that was cut off or malformed.
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const { attemptsQuestion, ...result } = await RunnableSequence.from([prompt, getScoringModel()]).invoke(input, limit);
      return {
        ...result,
        strengths: result.strengths.map(withoutFullStop),
        improvements: result.improvements.map(withoutFullStop),
        ...(!attemptsQuestion && zeroMarks),
        modelUsed: `groq/${chatModel}`, evaluatedAt: new Date(),
      };
    } catch (err) {
      logError('langchain.evaluate_failed', { attempt, message: err.message });
      if (err.status === 429) break; // asking again would only use up more of the limit
    }
  }
  return evaluateAnswerFallback(question, answer, role, keyConcepts);
}

// ─────────────────────────────────────────────────────────────────
// 2. ANALYZE RESUME
//    LCEL chain: ChatPromptTemplate | smartModel | StructuredOutputParser
// ─────────────────────────────────────────────────────────────────
export async function analyzeResume(resumeText, targetRole, requiredSkills) {
  const formatInstructions = resumeParser.getFormatInstructions();

  const systemPrompt = `You are a world-class ATS expert, senior technical recruiter, and career coach performing a deep analysis of a resume for a "{role}" position.

IMPORTANT RULES:
1. READ THE ENTIRE RESUME CAREFULLY. Every score, suggestion, and piece of feedback MUST reference SPECIFIC content you found (or did not find) in the resume.
2. DO NOT give generic advice. Every recommendation must be actionable and tied to what this specific candidate wrote.
3. Score each dimension honestly based on the actual resume quality:
   - ats (0-100): How well this resume would pass automated ATS screening (keyword density for the target role, standard formatting, parseable sections, no graphics/tables)
   - skills (0-100): How well the candidate's listed and demonstrated skills match what a {role} needs. Compare against industry expectations.
   - format (0-100): Resume structure, readability, use of bullet points, consistent formatting, appropriate length, professional appearance
   - content (0-100): Quality of experience descriptions, quantified achievements, action verbs, impact statements, relevance to target role
   - overall (0-100): Weighted composite — this should reflect how competitive this resume is for the {role} role at a top-tier company
4. For sectionFeedback, analyze each section individually:
   - summary: Evaluate the professional summary/objective (or note its absence). Reference specific phrases.
   - experience: Evaluate work experience entries. Are achievements quantified? Are action verbs strong? Is impact clear?
   - skills: Are skills relevant to {role}? Are there gaps? Are skills demonstrated in experience bullets?
   - education: Is education relevant? Are certifications present?
   - formatting: Is the layout ATS-friendly? Consistent spacing? Appropriate length?
5. For recommendations, provide 6-10 SPECIFIC improvements this person should make, referencing actual content from their resume.
6. For matchedSkills and missingSkills, compare against what a strong {role} candidate needs.
7. For hiringRecommendation, base it purely on resume quality: 'Strong Yes' (85+), 'Yes' (70-84), 'Maybe' (50-69), 'No' (<50).
8. For aiSummary, write a 2-3 sentence executive summary of this candidate's resume strength.
9. For topStrengths, identify 2-3 genuinely strong aspects of this resume with specific references.
10. For criticalGaps, identify 2-3 most impactful things missing or weak with specific references.

{format_instructions}`;

  const prompt = ChatPromptTemplate.fromMessages([
    ['system', systemPrompt],
    ['human', `RESUME TEXT:\n---\n{resume}\n---\nTARGET ROLE: {role}\nSUGGESTED SKILLS TO CHECK: {skills}\n\nAnalyze this resume thoroughly. Base ALL scores and feedback on the actual content above.`],
  ]);

  const limit = timeLimit();
  // Attempt 1: Primary AI analysis
  try {
    const chain = RunnableSequence.from([prompt, getSmartModel(), resumeParser]);
    return await chain.invoke({
      role:                targetRole,
      resume:              resumeText.substring(0, 5000),
      skills:              requiredSkills.join(', '),
      format_instructions: formatInstructions,
    }, limit);
  } catch (primaryErr) {
    logError('langchain.resume_primary_failed', { message: primaryErr.message });
  }

  // Attempt 2: Retry with fastModel (different temperature/model config)
  try {
    const retryChain = RunnableSequence.from([prompt, getFastModel(), resumeParser]);
    const retryResult = await retryChain.invoke({
      role:                targetRole,
      resume:              resumeText.substring(0, 4000),
      skills:              requiredSkills.join(', '),
      format_instructions: formatInstructions,
    }, limit);
    return { ...retryResult, _retried: true };
  } catch (retryErr) {
    logError('langchain.resume_retry_failed', { message: retryErr.message });
  }

  // Attempt 3: Simplified prompt for maximum reliability
  try {
    const simplePrompt = ChatPromptTemplate.fromMessages([
      ['system', `You are a resume analyst. Analyze this resume for a {role} position. Score it honestly based on what you actually read. {format_instructions}`],
      ['human', `RESUME:\n{resume}\nROLE: {role}\nSKILLS: {skills}`],
    ]);
    const simpleChain = RunnableSequence.from([simplePrompt, getFastModel(), resumeParser]);
    const simpleResult = await simpleChain.invoke({
      role:                targetRole,
      resume:              resumeText.substring(0, 3000),
      skills:              requiredSkills.join(', '),
      format_instructions: formatInstructions,
    }, limit);
    return { ...simpleResult, _retried: true };
  } catch (finalErr) {
    logError('langchain.resume_all_attempts_failed', { message: finalErr.message });
    return skillCheck(resumeText, requiredSkills);
  }
}

// ─────────────────────────────────────────────────────────────────
// 3. GENERATE QUESTIONS
//    LCEL chain: ChatPromptTemplate | fastModel | StructuredOutputParser
// ─────────────────────────────────────────────────────────────────
/** Gives `count` questions that fit the request, or fewer when the AI is unavailable and too few are built in. */
/**
 * What kind of question this really is, or null when its own labels disagree or its words don't fit.
 * A behavioural question always asks about the student, so "What is TCP?" can never pass as one.
 */
function kindOf({ text, kind, category }) {
  const named = label => /^\s*(behaviou?ral|star|hr)\b/i.test(label) ? 'Behavioural' : /^\s*technical\s*$/i.test(label) ? 'Technical' : null;
  const claimed = named(kind);
  const agrees = [null, claimed].includes(named(category)); // most categories are topics, such as "Databases"
  return agrees && (claimed !== 'Behavioural' || /\byour?\b/i.test(text)) ? claimed : null;
}

/**
 * Questions for one round. The model's own are checked first: it can repeat itself or ignore the level or type.
 * Built-in ones fill what is missing, so fewer than `count` come back only when neither has enough.
 */
export async function generateQuestions(role, difficulty, count, existingQuestions = [], questionType = 'Mixed') {
  const typeMap = {
    Technical:   'technical / coding / system design',
    Behavioural: 'behavioural / STAR-method / HR',
    Mixed:       'mixed technical and behavioural',
  };

  try {
    const formatInstructions = questionsParser.getFormatInstructions();

    const prompt = ChatPromptTemplate.fromMessages([
      ['system', `You are a senior technical interviewer. Generate {count} UNIQUE {type} interview questions for {role}.
Difficulty: {difficulty}. Avoid: {existing}.
Make questions practical. Mix conceptual and scenario-based.
{format_instructions}`],
      ['human', 'Generate the questions now.'],
    ]);

    const chain = RunnableSequence.from([prompt, getFastModel(), questionsParser]);

    const questions = await chain.invoke({
      count,
      role,
      difficulty:          difficulty === 'Mixed' ? 'a mix of Easy, Medium and Hard' : difficulty,
      type:                typeMap[questionType] || 'mixed',
      existing:            existingQuestions.slice(0, 8).map(text => text.slice(0, 50)).join(' | ') || 'none',
      format_instructions: formatInstructions,
    }, timeLimit());

    const asked = questions.map(question => ({ ...question, kind: kindOf(question) }))
      .filter(({ kind, difficulty: level }) => kind && (questionType === 'Mixed' || kind === questionType) && (difficulty === 'Mixed' || level === difficulty));
    const fitting = uniqueQuestions(asked, existingQuestions).slice(0, count)
      .map(({ kind, ...question }) => ({ ...question, category: kind === 'Behavioural' ? kind : question.category, isAIGenerated: true }));
    if (fitting.length === count) return fitting;

    logWarn('langchain.questions_filled', { asked: count, sent: questions.length, fitting: fitting.length });
    const taken = [...existingQuestions, ...fitting.map(({ text }) => text)];
    return [...fitting, ...generateQuestionsFallback(role, difficulty, count - fitting.length, questionType, taken)];
  } catch (err) {
    logError('langchain.questions_failed', { message: err.message });
    return generateQuestionsFallback(role, difficulty, count, questionType, existingQuestions);
  }
}

// ─────────────────────────────────────────────────────────────────
// 4. AI COACH
//    Uses ConversationMemory (manual) + ChatGroq (real LangChain)
// ─────────────────────────────────────────────────────────────────
/**
 * Answers one message, a few words at a time. Without `remember`, nothing is read or saved, so each message stands alone.
 * Throws when the AI is unavailable or stops halfway. The message is then not counted and goes back to the student.
 */
export async function* coachReply(userMessage, userId, userProfile = {}, remember = false) {
  const memory = remember ? await openCoachMemory(userId) : { messages: [], summary: '' };

  const profile = userProfile.role
    ? `${userProfile.name || 'Student'}, targeting ${userProfile.role}${userProfile.experience ? `, ${userProfile.experience} experience` : ''}`
    : 'software engineering student';

  const messages = [
    new SystemMessage(`You are PrepEdge Coach — an expert interview coach for Indian tech companies.
Student profile: ${profile}
Give COMPLETE, detailed answers with code examples. When asked to explain a topic: full explanation + code + why it matters + common mistakes. Be encouraging, 200-400 words.
Format with short headings, lists, bold text and code blocks only. Never use tables, quote marks at the start of a line, or horizontal lines.`),
    ...(memory.summary ? [new SystemMessage(`Conversation summary so far:\n${memory.summary}`)] : []),
    ...wordForWord(memory.messages).slice(-SUMMARISE_AT).map(({ role, content }) => role === 'user' ? new HumanMessage(content) : new AIMessage(content)),
    new HumanMessage(userMessage),
  ];

  let reply = '', ending;
  for await (const { content, response_metadata } of await getFastModel().stream(messages, timeLimit())) {
    ending = response_metadata?.finish_reason || ending;
    if (!content) continue;
    reply += content;
    yield content;
  }
  // The time limit or a dropped connection ends the words quietly, and a reply that hits the length limit says so.
  if (ending !== WHOLE || !reply.trim()) {
    throw Object.assign(new Error(reply ? 'The reply stopped halfway' : 'The model sent an empty reply'), { tooLong: ending === 'length' });
  }
  if (remember) await rememberReply(memory, userMessage, reply);
}

// ─────────────────────────────────────────────────────────────────
// 5. STUDY PLAN
//    One request finds the weak areas and plans the week, because requests are limited each day.
// ─────────────────────────────────────────────────────────────────
/** Builds a week from the student's scored rounds. Throws when the AI is unavailable, so a general plan is never saved as theirs. */
export async function generateStudyPlan(sessions, userRole) {
  const prompt = ChatPromptTemplate.fromMessages([
    ['system', `You plan interview practice for a {role} candidate. Their latest scored interviews are below.
First work out their top 3 weak areas and what those have in common. Their lowest scores overall are: {lowest}.
Then create a focused 7-day study plan that works on those areas for this role. List the weak areas in priorityTopics.
{format_instructions}`],
    ['human', '{sessions}\n\nGenerate the 7-day study plan now.'],
  ]);
  const plan = await RunnableSequence.from([prompt, getFastModel(), studyPlanParser]).invoke({
    role: userRole,
    lowest: weakestSkills(sessions).join(', '),
    sessions: sessions.slice(0, 5).map((s, i) =>
      `Session ${i+1}: ${s.role} | Score: ${s.summary?.avgScore||0}% | Weak: ${getWeakDims(s.summary)}`
    ).join('\n'),
    format_instructions: studyPlanParser.getFormatInstructions(),
  }, timeLimit());
  if (!plan.weekPlan?.length) throw new Error('The model sent a plan without any days');
  return plan;
}

// ─────────────────────────────────────────────────────────────────
// FALLBACK ENGINE  (rule-based, used when Groq is unavailable)
// ─────────────────────────────────────────────────────────────────
function skippedEval(keyConcepts) {
  return {
    score:0, clarity:0, depth:0, relevance:0,
    conceptUnderstanding:0, communicationClarity:0, realWorldApplication:0, problemSolvingApproach:0,
    sentiment:'No Answer', feedback:'No answer was provided.',
    strengths:[], improvements:['Always attempt every question — even a partial answer scores better than skipping'],
    keywordsMatched:[], keywordsMissed: keyConcepts,
    followUpQuestion:'', modelAnswerHint: keyConcepts.length ? `Cover: ${keyConcepts.join(', ')}` : '',
    suggestedTopics: keyConcepts.slice(0,3), modelUsed:'skipped', evaluatedAt: new Date(),
  };
}

function evaluateAnswerFallback(question, answer, role, keyConcepts = []) {
  const text      = answer.toLowerCase();
  const wordCount = answer.split(/\s+/).filter(Boolean).length;
  const matched   = keyConcepts.filter(k => text.includes(k.toLowerCase()));
  const missed    = keyConcepts.filter(k => !text.includes(k.toLowerCase()));
  const hasExample   = /for example|for instance|i built|i worked|i used|in my project/i.test(answer);
  const isDetailed   = wordCount >= 60;
  const isTooShort   = wordCount < 15;
  const hasStructure = /first|second|also|additionally|because|therefore/i.test(answer);
  let score = 30;
  if (!isTooShort)    score += 10;
  if (isDetailed)     score += 10;
  if (hasExample)     score += 20;
  if (hasStructure)   score += 10;
  // Using the right words does not prove the answer is right, so they count for little.
  score += Math.min(10, matched.length * 3);
  score = Math.min(90, score);
  // Real sentences contain everyday words. Random letters do not.
  const isNonsense = !matched.length && !/\b(the|an?|is|are|was|to|and|or|of|in|on|it|i|we|you|for|with|that|this|when|can|use|used)\b/i.test(answer);
  const sentiment = score>=85?'Excellent':score>=70?'Good':score>=55?'Average':score>=40?'Needs Work':'Poor';
  return {
    score, clarity: Math.min(90,35+(hasStructure?20:0)+(!isTooShort?15:0)),
    depth: Math.min(90,35+(matched.length*12)+(isDetailed?10:0)),
    relevance: Math.min(90,40+matched.length*10),
    conceptUnderstanding: Math.min(90,35+(matched.length*12)),
    communicationClarity: Math.min(90,35+(hasStructure?20:0)+(!isTooShort?15:0)),
    realWorldApplication: hasExample?80:35,
    problemSolvingApproach: Math.min(90,35+(hasStructure?25:0)+(isDetailed?15:0)),
    sentiment,
    feedback: `Your answer ${score>=70?'shows good understanding':'needs more depth'}. ${hasExample?'Good use of an example.':'Add a concrete example.'} ${missed.length>0?`Consider covering: ${missed.slice(0,2).join(', ')}.`:''}`,
    strengths: [hasExample?'Good real-world example': matched.length>0?`Covered: ${matched.slice(0,2).join(', ')}`:'Answer attempted'].filter(Boolean).slice(0,2),
    improvements: [isTooShort?'Expand your answer — aim for 4-5 sentences':null, !hasExample?'Add a real-world example':null, missed.length>0?`Cover: ${missed.slice(0,2).join(', ')}`:null].filter(Boolean).slice(0,3),
    keywordsMatched: matched, keywordsMissed: missed,
    followUpQuestion: missed.length?`Explain ${missed[0]} with a real-world example`:'Describe a project where you applied this.',
    modelAnswerHint: keyConcepts.length?`A strong answer covers: ${keyConcepts.join(', ')} with a concrete example.`:'Include definition, importance, and a real example.',
    suggestedTopics: missed.slice(0,3), modelUsed:'rule-based-fallback', evaluatedAt: new Date(), _fallback:true,
    ...(isNonsense && { ...zeroMarks, feedback: 'This doesn’t answer the question. Try again in full sentences.' }),
  };
}

/** All that can be checked without the AI: which of the role's skills the resume names. It gives no scores. */
function skillCheck(resumeText, requiredSkills) {
  // Whole words only. Otherwise "digital" counts as Git, and any text at all counts as R.
  const isNamed = skill => new RegExp(`(?<![a-z0-9])${skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9])`, 'i').test(resumeText);
  return {
    matchedSkills: requiredSkills.filter(isNamed),
    missingSkills: requiredSkills.filter(skill => !isNamed(skill)).slice(0, 8),
    _fallback: true,
  };
}

/**
 * Built-in questions that fit the role, level and type. It never offers another role or level
 * instead, so there may be fewer than `count`, or none. `taken` holds questions already in the round.
 */
function generateQuestionsFallback(role, difficulty, count, questionType, taken) {
  const shuffled = list => list.map(item => [Math.random(), item]).sort(([a], [b]) => a - b).map(([, item]) => item);
  const mixedLevels = difficulty === 'Mixed';
  const technical = uniqueQuestions(shuffled(TECHNICAL_QUESTIONS[practiceRole(role)] || [])
    .filter(([level]) => mixedLevels || level === difficulty)
    .map(([level, category, text, keyConcepts]) => ({ text, category, difficulty: level, keyConcepts, isAIGenerated: false })), taken);
  const behavioural = uniqueQuestions(shuffled(BEHAVIOURAL_QUESTIONS).map(text => ({
    text, category: 'Behavioural', difficulty: mixedLevels ? 'Medium' : difficulty,
    keyConcepts: ['situation', 'task', 'action', 'result'], isAIGenerated: false,
  })), taken);

  if (questionType === 'Behavioural') return behavioural.slice(0, count);
  if (questionType === 'Technical' || !technical.length) return technical.slice(0, count);
  return shuffled([...technical.slice(0, Math.ceil(count / 2)), ...behavioural].slice(0, count));
}

const SUMMARY_SKILLS = [['Concept Understanding', 'avgConceptUnderstanding'], ['Communication Clarity', 'avgCommunicationClarity'], ['Real-World Application', 'avgRealWorldApplication'], ['Problem-Solving', 'avgProblemSolvingApproach']];

function getWeakDims(summary) {
  return SUMMARY_SKILLS.filter(([, key]) => summary?.[key] < 60).map(([name]) => name).join(', ') || 'none';
}

function weakestSkills(sessions) {
  const total = key => sessions.reduce((sum, session) => sum + (session.summary?.[key] || 0), 0);
  return [...SUMMARY_SKILLS].sort(([, a], [, b]) => total(a) - total(b)).slice(0, 3).map(([name]) => name);
}
