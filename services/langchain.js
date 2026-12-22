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
 *   StringOutputParser        → @langchain/core/output_parsers
 *   RunnableSequence          → @langchain/core/runnables
 *   RunnablePassthrough       → @langchain/core/runnables
 *   HumanMessage,SystemMessage→ @langchain/core/messages
 *   z (Zod schema)            → zod
 */

import { ChatGroq }                           from '@langchain/groq';
import { ChatPromptTemplate }                 from '@langchain/core/prompts';
import { StructuredOutputParser,
         StringOutputParser }                 from '@langchain/core/output_parsers';
import { RunnableSequence,
         RunnablePassthrough }                from '@langchain/core/runnables';
import { HumanMessage, SystemMessage }        from '@langchain/core/messages';
import { z }                                  from 'zod';
import { CoachMemory as CoachMemoryModel }    from '@/lib/models';
import { logError }                           from '@/lib/logger';
import { MIN_ANSWER, SKIPPED }                from '@/lib/practice-answers';

// ─────────────────────────────────────────────────────────────────
// MODELS  (ChatGroq — real LangChain class)
// ─────────────────────────────────────────────────────────────────
// Next.js imports route dependencies during build, including for logout.
// Create each client only when a runtime AI operation needs it.
let fastModel;
let smartModel;
let scoringModel;
const chatModel = process.env.GROQ_MODEL?.trim() || 'openai/gpt-oss-120b';

function getFastModel() {
  return (fastModel ??= new ChatGroq({
    apiKey:      process.env.GROQ_API_KEY,
    model:       chatModel,
    temperature: 0.7,
    maxTokens:   1200,
  }));
}

function getSmartModel() {
  return (smartModel ??= new ChatGroq({
    apiKey:      process.env.GROQ_API_KEY,
    model:       chatModel,
    temperature: 0.3,
    maxTokens:   3500,
  }));
}

// Scoring needs steady marks and a complete reply. Reasoning uses the same token
// allowance as the reply, so too much of it can cut the scores off halfway.
function getScoringModel() {
  return (scoringModel ??= new ChatGroq({
    apiKey:      process.env.GROQ_API_KEY,
    model:       chatModel,
    temperature: 0.2,
    maxTokens:   2500,
    ...(chatModel.startsWith('openai/gpt-oss') && { reasoningEffort: 'low' }),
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
    category:    z.string(),
    difficulty:  z.enum(['Easy','Medium','Hard']),
    keyConcepts: z.array(z.string()),
    followUp:    z.string(),
  }))
);

const weakAreasParser = StructuredOutputParser.fromZodSchema(
  z.object({
    weakAreas: z.array(z.string()),
    pattern:   z.string(),
  })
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
// CONVERSATION MEMORY  (manual ConversationSummaryMemory pattern)
// LangChain's ConversationSummaryMemory lives in langchain/memory
// which has broken CJS/ESM exports in Next.js 14 App Router.
// We implement the same pattern manually using @langchain/core only.
// ─────────────────────────────────────────────────────────────────
class ConversationMemory {
  constructor(initial = {}) {
    this.messages  = Array.isArray(initial.messages) ? initial.messages : [];   // { role: 'user'|'assistant', content: string }
    this.summary   = initial.summary || '';
    this.maxWindow = 6;
  }

  add(role, content) {
    this.messages.push({ role, content });
  }

  async getContextMessages() {
    if (this.messages.length <= this.maxWindow) {
      return this._toLC(this.messages);
    }

    // Summarise older messages with a real LangChain LLM call
    const old     = this.messages.slice(0, -this.maxWindow);
    this.messages = this.messages.slice(-this.maxWindow);

    try {
      const summaryPrompt = ChatPromptTemplate.fromMessages([
        ['system', 'Summarise the following conversation in 3-5 sentences. Return only the summary, no preamble.'],
        ['human', `Existing summary:\n${this.summary || 'None'}\n\nNew messages:\n${old.map(m=>`${m.role}: ${m.content}`).join('\n')}`],
      ]);
      const summaryChain = RunnableSequence.from([summaryPrompt, getFastModel(), new StringOutputParser()]);
      this.summary = await summaryChain.invoke({});
    } catch { /* keep old summary */ }

    return this._toLC(this.messages);
  }

  _toLC(msgs) {
    const result = [];
    if (this.summary) result.push(new SystemMessage(`Conversation summary so far:\n${this.summary}`));
    for (const m of msgs) {
      result.push(m.role === 'user' ? new HumanMessage(m.content) : new SystemMessage(`Assistant: ${m.content}`));
    }
    return result;
  }

  clear() { this.messages = []; this.summary = ''; }
}

// Coach memory is loaded fresh from MongoDB on every call and persisted back
// after each turn. We deliberately avoid an in-memory `Map` cache — it leaked
// memory in long-running deployments (one entry per ever-active user, never
// evicted) and broke horizontal scaling because two server instances would
// have divergent state.
export async function getCoachMemory(userId) {
  const existing = await CoachMemoryModel.findOne({ user: userId }).lean();
  return new ConversationMemory(existing || {});
}

async function persistCoachMemory(userId, memory) {
  await CoachMemoryModel.findOneAndUpdate(
    { user: userId },
    {
      $set: {
        summary: memory.summary,
        messages: memory.messages.slice(-12),
        lastUsedAt: new Date(),
      },
    },
    { upsert: true }
  );
}

export async function clearCoachMemory(userId) {
  await CoachMemoryModel.deleteOne({ user: userId });
}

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

  // LangChain repeats a busy or dropped request itself, but not a reply that was cut off or malformed.
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const { attemptsQuestion, ...result } = await RunnableSequence.from([prompt, getScoringModel()]).invoke(input);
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

  // Attempt 1: Primary AI analysis
  try {
    const chain = RunnableSequence.from([prompt, getSmartModel(), resumeParser]);
    return await chain.invoke({
      role:                targetRole,
      resume:              resumeText.substring(0, 5000),
      skills:              requiredSkills.join(', '),
      format_instructions: formatInstructions,
    });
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
    });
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
    });
    return { ...simpleResult, _retried: true };
  } catch (finalErr) {
    logError('langchain.resume_all_attempts_failed', { message: finalErr.message });
    // Last resort: return a minimal structure indicating AI is unavailable
    return analyzeResumeEmergencyFallback(resumeText, targetRole, requiredSkills);
  }
}

// ─────────────────────────────────────────────────────────────────
// 3. GENERATE QUESTIONS
//    LCEL chain: ChatPromptTemplate | fastModel | StructuredOutputParser
// ─────────────────────────────────────────────────────────────────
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

    return await chain.invoke({
      count,
      role,
      difficulty,
      type:                typeMap[questionType] || 'mixed',
      existing:            existingQuestions.slice(0, 8).join(' | ') || 'none',
      format_instructions: formatInstructions,
    });

  } catch (err) {
    logError('langchain.questions_failed', { message: err.message });
    return generateQuestionsFallback(role, difficulty, count, questionType);
  }
}

// ─────────────────────────────────────────────────────────────────
// 4. AI COACH
//    Uses ConversationMemory (manual) + ChatGroq (real LangChain)
// ─────────────────────────────────────────────────────────────────
export async function coachResponse(userMessage, userId, userProfile = {}) {
  const memory = await getCoachMemory(userId);
  memory.add('user', userMessage);

  try {
    const contextMessages = await memory.getContextMessages();

    const profile = userProfile.role
      ? `${userProfile.name || 'Student'}, targeting ${userProfile.role}${userProfile.experience ? `, ${userProfile.experience} experience` : ''}`
      : 'software engineering student';

    // Build messages array for ChatGroq
    const messages = [
      new SystemMessage(`You are PrepEdge Coach — an expert interview coach for Indian tech companies.
Student profile: ${profile}
Give COMPLETE, detailed answers with code examples. When asked to explain a topic: full explanation + code + why it matters + common mistakes. Be encouraging, 200-400 words.`),
      ...contextMessages,
      new HumanMessage(userMessage),
    ];

    // Real LangChain: direct ChatGroq.invoke() with message array
    const response = await getFastModel().invoke(messages);
    const reply    = response.content;

    memory.add('assistant', reply);
    await persistCoachMemory(userId, memory);
    return reply;

  } catch (err) {
    logError('langchain.coach_failed', { message: err.message });
    const reply = coachFallback(userMessage);
    memory.add('assistant', reply);
    await persistCoachMemory(userId, memory);
    return reply;
  }
}

// ─────────────────────────────────────────────────────────────────
// 5. STUDY PLAN  (SequentialChain via LCEL — two chained RunnableSequence)
//    Chain 1: analyse weak areas  →  Chain 2: build study plan
// ─────────────────────────────────────────────────────────────────
export async function generateStudyPlan(sessions, userRole) {
  if (!sessions || sessions.length === 0) return null;

  const sessionSummaries = sessions.slice(0, 5).map((s, i) =>
    `Session ${i+1}: ${s.role} | Score: ${s.summary?.avgScore||0}% | Weak: ${getWeakDims(s.summary)}`
  ).join('\n');

  // ── Chain 1: weak area analysis ──────────────────────────────
  let weakAreas = ['Communication Clarity','Real-World Application','Problem-Solving'];
  let pattern   = 'Needs more structured answers with real-world examples';

  try {
    const chain1Prompt = ChatPromptTemplate.fromMessages([
      ['system', `Analyse interview sessions for a {role} candidate. Identify top 3 weak areas.
{format_instructions}`],
      ['human', '{sessions}'],
    ]);
    const chain1 = RunnableSequence.from([chain1Prompt, getFastModel(), weakAreasParser]);
    const analysis = await chain1.invoke({ 
      role: userRole, 
      sessions: sessionSummaries,
      format_instructions: weakAreasParser.getFormatInstructions()
    });
    weakAreas = analysis.weakAreas || weakAreas;
    pattern   = analysis.pattern   || pattern;
  } catch (e) {
    logError('langchain.studyplan_step1_failed', { message: e.message });
  }

  // ── Chain 2: study plan generation ───────────────────────────
  try {
    const chain2Prompt = ChatPromptTemplate.fromMessages([
      ['system', `Create a focused 7-day study plan for a {role} interview candidate.
Weak areas: {weakAreas}
Pattern: {pattern}
{format_instructions}`],
      ['human', 'Generate the 7-day study plan now.'],
    ]);
    const chain2 = RunnableSequence.from([chain2Prompt, getFastModel(), studyPlanParser]);
    return await chain2.invoke({ 
      role: userRole, 
      weakAreas: weakAreas.join(', '), 
      pattern,
      format_instructions: studyPlanParser.getFormatInstructions()
    });
  } catch (e) {
    logError('langchain.studyplan_step2_failed', { message: e.message });
    return fallbackStudyPlan(weakAreas, userRole);
  }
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
  if (matched.length) score += Math.min(20, matched.length * 7);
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

/**
 * Emergency fallback — only used when ALL three AI attempts fail (Groq is completely down).
 * Instead of returning hardcoded fake scores, this returns a clear "AI unavailable" state
 * with minimal text-based heuristics just to populate the UI structure.
 */
function analyzeResumeEmergencyFallback(resumeText, targetRole, requiredSkills) {
  const text    = resumeText.toLowerCase();
  const words   = resumeText.split(/\s+/);
  const matched = requiredSkills.filter(s => text.includes(s.toLowerCase()));
  const missing = requiredSkills.filter(s => !text.includes(s.toLowerCase()));

  return {
    extracted: {
      name: '', email: '', phone: '',
      skills:       matched,
      experience:   [],
      education:    [],
      totalExperienceYears: 0,
      wordCount:    words.length,
      hasBulletPoints:           /[•\-\*]/.test(resumeText),
      hasQuantifiedAchievements: /\d+%|\d+\+?\s*(users|projects|apps|clients|customers)/i.test(resumeText),
      actionVerbsUsed:           [],
    },
    scores: { ats: 0, skills: 0, format: 0, content: 0, overall: 0 },
    matchedSkills:  matched,
    missingSkills:  missing.slice(0, 8),
    recommendations: [
      'AI analysis is temporarily unavailable. Please try again in a few minutes.',
      'Ensure your resume is in a clean text-based PDF format for best results.',
    ],
    sectionFeedback: {
      summary:    'AI analysis unavailable — could not evaluate this section.',
      experience: 'AI analysis unavailable — could not evaluate this section.',
      skills:     `Found ${matched.length} of ${requiredSkills.length} expected skills via text search. Full AI analysis is needed for accurate scoring.`,
      education:  'AI analysis unavailable — could not evaluate this section.',
      formatting: 'AI analysis unavailable — could not evaluate this section.',
    },
    aiSummary:            `AI analysis is temporarily unavailable. ${matched.length} of ${requiredSkills.length} target skills were detected via basic text matching. Please retry for a full AI-powered analysis.`,
    hiringRecommendation: 'Maybe',
    topStrengths:         ['Full analysis requires AI — please retry'],
    criticalGaps:         ['Full analysis requires AI — please retry'],
    _fallback: true,
  };
}

function generateQuestionsFallback(role, difficulty, count, questionType) {
  if (questionType === 'Behavioural') {
    const prompts = [
      'Tell me about a time you explained a technical decision to a teammate with a different background.',
      'Describe a project where you had to balance two conflicting requirements. How did you decide?',
      'Walk me through a mistake you made on a project. What changed as a result?',
      'Tell me about a time feedback changed your approach to a task.',
      'How did you help a teammate who was stuck? Give a specific example.',
      'Describe a time you had to push back on an unrealistic deadline.',
      'Tell me about a time you took ownership of a problem outside your usual responsibilities.',
      'Describe a disagreement with a colleague. How did you find a way forward?',
      'Give an example of a change you made after hearing from a user. How did you measure the outcome?',
      'Tell me about a time you had to learn a new skill quickly to complete a project.',
    ];
    return prompts.sort(() => Math.random() - 0.5).slice(0, count).map(text => ({
      text, category: questionType, difficulty, keyConcepts: ['situation', 'task', 'action', 'result'],
      isAIGenerated: false, _fallback: true,
    }));
  }

  const BANK = {
    'Full Stack Developer':[
      {text:'What is CORS and how do you handle it?',category:'Web',difficulty:'Medium',keyConcepts:['CORS','headers','preflight','middleware'],followUp:'How do you handle preflight requests?'},
      {text:'Explain JWT authentication flow.',category:'Auth',difficulty:'Medium',keyConcepts:['JWT','header','payload','signature','httpOnly'],followUp:'What is the difference between access and refresh tokens?'},
      {text:'SQL vs NoSQL — when would you choose each?',category:'Databases',difficulty:'Medium',keyConcepts:['SQL','NoSQL','schema','ACID','scalability'],followUp:'Why did you choose MongoDB for your project?'},
      {text:'What is SSR vs CSR?',category:'Architecture',difficulty:'Medium',keyConcepts:['SSR','CSR','SEO','hydration'],followUp:'When would SSR hurt performance?'},
      {text:'How do you optimize React performance?',category:'React',difficulty:'Hard',keyConcepts:['useMemo','useCallback','lazy loading','code splitting'],followUp:'What is the difference between useMemo and useCallback?'},
      {text:'Explain the event loop in JavaScript.',category:'JavaScript',difficulty:'Hard',keyConcepts:['call stack','microtasks','macrotasks','async'],followUp:'What is the difference between setTimeout and Promise.resolve()?'},
      {text:'What is Docker and why use it?',category:'DevOps',difficulty:'Medium',keyConcepts:['container','image','Dockerfile','portability'],followUp:'How does Docker differ from a VM?'},
      {text:'What is a REST API?',category:'APIs',difficulty:'Easy',keyConcepts:['REST','stateless','HTTP methods','resources'],followUp:'What is the difference between PUT and PATCH?'},
      {text:'Explain microservices vs monolithic.',category:'Architecture',difficulty:'Hard',keyConcepts:['microservices','monolith','decoupling','API gateway'],followUp:'What are the downsides of microservices?'},
      {text:'How does async/await work?',category:'JavaScript',difficulty:'Medium',keyConcepts:['async','await','Promise','event loop'],followUp:'How do you run multiple async calls in parallel?'},
    ],
  };
  const pool = (BANK[role] || BANK['Full Stack Developer']).sort(()=>Math.random()-0.5);
  const result = [];
  while (result.length < count) result.push(...pool.slice(0, count - result.length));
  return result.slice(0, count).map(q=>({...q, isAIGenerated:false, _fallback:true}));
}

function coachFallback(message) {
  const msg = message.toLowerCase();
  const topics = {
    useeffect: `useEffect runs side effects in React. Dependency array controls when: [] = once on mount, [val] = when val changes.\n\`\`\`js\nuseEffect(() => {\n  fetchData();\n  return () => cleanup();\n}, [id]);\n\`\`\``,
    closure:   `Closures — inner function remembers outer scope variables:\n\`\`\`js\nfunction counter() {\n  let n = 0;\n  return () => ++n;\n}\nconst inc = counter();\ninc(); // 1, inc(); // 2\n\`\`\``,
    jwt:       `JWT = header.payload.signature. Login → server creates token with jwt.sign({userId}, SECRET) → stores in httpOnly cookie → every request browser sends cookie → server verifies with jwt.verify(). httpOnly prevents XSS.`,
    system:    `System design: 1) Clarify (scale, ratio). 2) Estimate QPS. 3) Architecture: Client→LB→Servers→Cache→DB. 4) Deep dive (DB choice, caching, queues). 5) Trade-offs. Practice: URL shortener, Twitter feed, WhatsApp.`,
    star:      `STAR = Situation→Task→Action→Result. Action is most important — say "I" not "we". Always end with a measurable result.`,
    salary:    `Never accept first offer. Don't reveal number first. Counter 15-20% above target. Use competing offers. Negotiate joining bonus, WFH, ESOPs if base is fixed.`,
  };
  for (const [k,v] of Object.entries(topics)) if (msg.includes(k)) return v;
  return `Ask me to explain any topic: useEffect, closures, JWT, system design, STAR method, salary negotiation, async/await, REST API, MongoDB, Docker, and more.`;
}

function fallbackStudyPlan(weakAreas, role = 'Software Developer') {
  const r = role.toLowerCase();
  
  // Custom tasks and resources per role category
  let roleFocus = 'Core Concepts';
  let roleTasks = ['Review basic data structures', 'Practice coding exercises', 'Study technical docs'];
  let roleResources = ['MDN Docs', 'LeetCode'];
  let advancedTasks = ['Study advanced architecture', 'Solve medium/hard questions', 'Peer coding mock'];
  let advancedResources = ['System Design Primer'];

  if (r.includes('frontend') || r.includes('react')) {
    roleFocus = 'React & Web Architecture';
    roleTasks = ['Deep dive into React lifecycle & Hooks', 'Practice state management patterns', 'Review CSS layouts & DOM performance'];
    roleResources = ['React Docs', 'MDN Web Docs'];
    advancedTasks = ['Solve advanced coding tasks', 'Optimize slow components', 'Mock interactive dashboard design'];
    advancedResources = ['Frontend Masters', 'CSS-Tricks'];
  } else if (r.includes('backend') || r.includes('node')) {
    roleFocus = 'APIs & Server Architecture';
    roleTasks = ['Study REST & GraphQL API design guidelines', 'Review SQL vs NoSQL schema design', 'Explain authentication & sessions (JWT, OAuth)'];
    roleResources = ['Node.js Docs', 'SQL Zoo'];
    advancedTasks = ['Architect distributed caching', 'Solve database scalability challenges', 'Mock database optimization & indexing'];
    advancedResources = ['Designing Data-Intensive Applications'];
  } else if (r.includes('data scientist') || r.includes('ml')) {
    roleFocus = 'Machine Learning & Stats';
    roleTasks = ['Review core ML algorithms (SVM, Trees)', 'Solve probability & statistics problems', 'Clean and preprocess a raw dataset'];
    roleResources = ['Kaggle', 'Scikit-Learn Docs'];
    advancedTasks = ['Study transformer models', 'Optimize model evaluation metrics', 'Practice machine learning system design'];
    advancedResources = ['Hugging Face', 'StatQuest'];
  } else if (r.includes('devops') || r.includes('infrastructure')) {
    roleFocus = 'Containers & CI/CD Pipeline';
    roleTasks = ['Write Dockerfiles and compose files', 'Build CI/CD pipelines in GitHub Actions', 'Review Linux networking and security'];
    roleResources = ['Docker Docs', 'Linux Journey'];
    advancedTasks = ['Design highly-available Kubernetes clusters', 'Implement infrastructure as code (Terraform)', 'Mock site reliability & monitoring'];
    advancedResources = ['Kubernetes Handbook'];
  } else if (r.includes('full stack') || r.includes('software')) {
    roleFocus = 'Full Stack System Architecture';
    roleTasks = ['Connect a full stack application CRUD flow', 'Review JWT and session auth patterns', 'Optimize client-server payload latency'];
    roleResources = ['MDN Web Docs', 'freeCodeCamp'];
    advancedTasks = ['Design scalable microservices', 'Architect caching (Redis) & message queues', 'Mock full stack production deployment'];
    advancedResources = ['Grokking System Design'];
  }

  return {
    weekPlan: [
      {
        day: 'Day 1-2',
        focus: `${weakAreas[0] || 'Core Concepts'} (${roleFocus})`,
        tasks: roleTasks,
        resources: ['PrepEdge Mock Interview', ...roleResources]
      },
      {
        day: 'Day 3-4',
        focus: weakAreas[1] || 'Real-World Application',
        tasks: ['Build a small responsive demo application', 'Refactor complex code for clean architecture', 'Practice explaining projects in STAR format'],
        resources: ['GitHub', 'PrepEdge AI Coach']
      },
      {
        day: 'Day 5-6',
        focus: `${weakAreas[2] || 'Advanced Practice'} (Scalability)`,
        tasks: advancedTasks,
        resources: advancedResources
      },
      {
        day: 'Day 7',
        focus: 'Full Mock Interview',
        tasks: ['Run a fully timed 5-question mock interview', 'Review scorecard feedback metrics', 'Review weak area suggestions on PrepEdge dashboard'],
        resources: ['PrepEdge Mock Interview']
      }
    ],
    priorityTopics: [roleFocus, ...weakAreas],
    estimatedReadyDate: '2 weeks with daily practice',
  };
}

function getWeakDims(summary) {
  if (!summary) return 'unknown';
  return [['Concept',summary.avgConceptUnderstanding],['Clarity',summary.avgCommunicationClarity],['Application',summary.avgRealWorldApplication],['Problem-Solving',summary.avgProblemSolvingApproach]]
    .filter(([,v])=>v&&v<60).map(([k])=>k).join(', ')||'none';
}
