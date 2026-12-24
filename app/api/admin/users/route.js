import { JobListing, User } from '@/lib/models';
import { companyApproved, waitingForApproval } from '@/lib/company-approval';
import { transaction } from '@/lib/transaction';
import { jsonError, safeJson, sendNotification } from '@/lib/api';
import { adminRoute, objectId, ok, pageOf, recordChange, searchFilter, shownUsers } from '@/lib/admin/server';

const fields = 'name email role accountType isAdmin isActive isVerified createdAt lastLogin companyName currentCompany isApprovedInterviewer expertise yearsOfExperience interviewerBio city linkedin isApprovedCompany industry companySize companyWebsite companyDescription';
export const GET = adminRoute(async (request, auth, params) => {
  const filter = { ...shownUsers() };
  const also = [searchFilter(params, ['name', 'email', 'companyName'])]; // both can hold an $or
  const role = params.get('role');
  const status = params.get('status');
  if (role === 'admin') filter.isAdmin = true;
  else if (role) filter.accountType = role;
  if (status === 'pending') {
    also.push(await waitingForApproval());
  } else if (status === 'active' || status === 'suspended') {
    filter.isActive = status === 'active';
  }
  const { rows, pagination } = await pageOf(User, params, { ...filter, $and: also }, fields,
    status === 'pending' ? { createdAt: 1, _id: 1 } : undefined);
  for (const row of rows) if (row.accountType === 'company') row.isApprovedCompany = await companyApproved(row);
  return ok({ users: rows, pagination });
});

const actions = {
  isActive: ['Suspended account', 'Reactivated account'],
  isAdmin: ['Revoked admin access', 'Granted admin access'],
  isApprovedInterviewer: ['Withdrew interviewer approval', 'Approved interviewer'],
  isApprovedCompany: ['Withdrew company approval', 'Approved company'],
};
const approvals = {
  isApprovedInterviewer: { accountType: 'interviewer', home: '/interviewer', yes: 'Students can now find and book you.', no: 'Students can’t find you right now. Contact support if you have a question.' },
  isApprovedCompany: { accountType: 'company', home: '/company/jobs', yes: 'You can now publish your jobs.', no: 'Your open jobs are closed, and you can’t publish new ones. Contact support if you have a question.' },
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
  const approval = keys.filter(key => approvals[key]);
  if (approval.length > 1) return jsonError('Invalid account change.');
  if (approval.length) {
    filter.accountType = approvals[approval[0]].accountType;
    if (body[approval[0]]) Object.assign(filter, { isActive: true, isVerified: true });
  }
  const changes = Object.fromEntries(keys.map(key => [key, body[key]]));
  // Do not grant access or approve a profile twice from stale browser tabs.
  filter.$or = keys.map(key => ({ [key]: { $ne: body[key] } }));
  if (body.isActive === false) changes.refreshToken = null;
  // The jobs of a company that is suspended or loses its approval close with it, so students stop sending it their details.
  const previous = await transaction(async session => {
    const account = await User.findOneAndUpdate(filter, { $set: changes }, { returnDocument: 'before', runValidators: true, session })
      .select('name accountType isActive isApprovedInterviewer isApprovedCompany isAdmin').lean();
    if (account?.accountType === 'company' && (body.isActive === false || body.isApprovedCompany === false)) {
      await JobListing.updateMany({ company: account._id, isActive: true }, { $set: { isActive: false } }, { session });
    }
    return account;
  });
  if (!previous) return jsonError('Account unavailable or already changed. Refresh and try again.', 409);
  const labels = keys.filter(key => previous[key] !== body[key]).map(key => actions[key][Number(body[key])]);
  for (const key of approval) {
    const { home, yes, no } = approvals[key];
    await sendNotification(previous._id, 'system', body[key] ? 'You’re approved' : 'Your approval was withdrawn', body[key] ? yes : no, {}, home);
  }
  return ok(await recordChange(auth, 'users', labels.join(', '), previous._id, previous.name));
});

export const PATCH = PUT;
