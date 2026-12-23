import { Question } from '@/lib/models';
import { safeJson, jsonError } from '@/lib/api';
import { adminRoute, objectId, ok, pageOf, recordChange, searchFilter } from '@/lib/admin/server';

export const GET = adminRoute(async (request, auth, params) => {
  const filter = searchFilter(params, ['text', 'role', 'category', 'keyConcepts']);
  for (const key of ['role', 'difficulty']) if (params.get(key)) filter[key] = params.get(key);
  if (params.get('status') === 'active') filter.isActive = true;
  if (params.get('status') === 'archived') filter.isActive = false;
  // Preserve the original, unpaginated role lookup for existing consumers.
  if (!params.has('page') && !params.has('limit')) {
    return ok({ questions: await Question.find(filter).sort({ role: 1, difficulty: 1 }).lean() });
  }
  const { rows, pagination } = await pageOf(Question, params, filter, '-__v');
  return ok({ questions: rows, pagination });
});

function parseQuestion(body) {
  const clean = value => typeof value === 'string' ? value.trim() : '';
  const text = clean(body?.text);
  const role = clean(body?.role);
  const category = clean(body?.category);
  const concepts = body?.keyConcepts ?? [];
  if (!text || text.length > 5000 || !role || role.length > 120 || !category || category.length > 80 ||
    !['Easy', 'Medium', 'Hard'].includes(body.difficulty) || !Array.isArray(concepts) ||
    concepts.length > 60 || concepts.some(v => typeof v !== 'string' || v.length > 200)) return null;
  const values = { text, role, category, difficulty: body.difficulty, keyConcepts: concepts.map(clean).filter(Boolean) };
  if (body.sampleAnswer !== undefined) values.sampleAnswer = clean(body.sampleAnswer);
  return values;
}

export const POST = adminRoute(async (request, auth) => {
  const fields = parseQuestion(await safeJson(request));
  if (!fields) return jsonError('Check the question, role, category, difficulty and concepts.');
  const question = await Question.create(fields);
  return ok({ question, ...await recordChange(auth, 'questions', 'Added question', question._id, question.text) });
});

export const PUT = adminRoute(async (request, auth) => {
  const body = await safeJson(request);
  const fields = parseQuestion(body);
  if (!fields || !objectId(body.questionId)) return jsonError('Check the question fields and try again.');
  const filter = { _id: body.questionId, isActive: true };
  if (body.updatedAt) {
    if (typeof body.updatedAt !== 'string' || !Number.isFinite(Date.parse(body.updatedAt))) return jsonError('Invalid revision.');
    filter.updatedAt = new Date(body.updatedAt);
  }
  const question = await Question.findOneAndUpdate(filter, { $set: fields }, { returnDocument: 'after', runValidators: true });
  if (!question) return jsonError('This question changed. Refresh before editing it again.', 409);
  return ok({ question, ...await recordChange(auth, 'questions', 'Edited question', question._id, question.text) });
});

export const DELETE = adminRoute(async (request, auth) => {
  const body = await safeJson(request);
  if (!objectId(body?.questionId)) return jsonError('A valid question ID is required.');
  const question = await Question.findOneAndUpdate({ _id: body.questionId, isActive: true }, { $set: { isActive: false } });
  if (!question) return jsonError('Active question not found.', 404);
  return ok(await recordChange(auth, 'questions', 'Removed question', question._id, question.text));
});
