import { JobListing, User } from '@/lib/models';
import { transaction } from '@/lib/transaction';
import { jsonError, safeJson } from '@/lib/api';
import { adminRoute, objectId, ok, pageOf, recordChange, searchFilter, shownUsers } from '@/lib/admin/server';

const fields = 'name email role accountType isAdmin isActive isVerified createdAt lastLogin companyName currentCompany isApprovedInterviewer expertise yearsOfExperience interviewerBio city linkedin';
export const GET = adminRoute(async (request, auth, params) => {
  const filter = { ...searchFilter(params, ['name', 'email', 'companyName']), ...shownUsers() };
  const role = params.get('role');
  const status = params.get('status');
  if (role === 'admin') filter.isAdmin = true;
  else if (role) filter.accountType = role;
  if (status === 'pending') {
    Object.assign(filter, { accountType: 'interviewer', isActive: true, isVerified: true, isApprovedInterviewer: { $ne: true } });
  } else if (status === 'active' || status === 'suspended') {
    filter.isActive = status === 'active';
  }
  const { rows, pagination } = await pageOf(User, params, filter, fields,
    status === 'pending' ? { createdAt: 1, _id: 1 } : undefined);
  return ok({ users: rows, pagination });
});

const actions = {
  isActive: ['Suspended account', 'Reactivated account'],
  isAdmin: ['Revoked admin access', 'Granted admin access'],
  isApprovedInterviewer: ['Withdrew interviewer approval', 'Approved interviewer'],
};

export const PUT = adminRoute(async (request, auth) => {
  const body = await safeJson(request);
  if (!objectId(body?.userId)) return jsonError('A valid user ID is required.');
  if (body.userId.toLowerCase() === String(auth.userId).toLowerCase()) {
    return jsonError('You cannot change your own access or approve yourself.', 403);
  }
  const keys = Object.keys(actions).filter(key => body[key] !== undefined);
  if (!keys.length || keys.some(key => typeof body[key] !== 'boolean')) return jsonError('Invalid account change.');
  const filter = { _id: body.userId };
  if (keys.includes('isApprovedInterviewer')) {
    filter.accountType = 'interviewer';
    if (body.isApprovedInterviewer) Object.assign(filter, { isActive: true, isVerified: true });
  }
  const changes = Object.fromEntries(keys.map(key => [key, body[key]]));
  // Do not grant access or approve a profile twice from stale browser tabs.
  filter.$or = keys.map(key => ({ [key]: { $ne: body[key] } }));
  if (body.isActive === false) changes.refreshToken = null;
  // The jobs of a suspended company close with it, so students stop sending their details to it.
  const previous = await transaction(async session => {
    const account = await User.findOneAndUpdate(filter, { $set: changes }, { returnDocument: 'before', runValidators: true, session })
      .select('name accountType isActive isApprovedInterviewer isAdmin').lean();
    if (account?.accountType === 'company' && body.isActive === false) {
      await JobListing.updateMany({ company: account._id, isActive: true }, { $set: { isActive: false } }, { session });
    }
    return account;
  });
  if (!previous) return jsonError('Account unavailable or already changed. Refresh and try again.', 409);
  const labels = keys.filter(key => previous[key] !== body[key]).map(key => actions[key][Number(body[key])]);
  return ok(await recordChange(auth, 'users', labels.join(', '), previous._id, previous.name));
});

export const PATCH = PUT;
