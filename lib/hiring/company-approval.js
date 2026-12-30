import { JobListing } from '../models';

const published = { isDraft: { $ne: true } };

/**
 * Whether a company may publish jobs. Students send it their name and email, so an admin looks at each new one first.
 * Accounts from before this rule have no answer saved. One that had already published a job counts as approved.
 */
export async function companyApproved({ _id, isApprovedCompany }) {
  return isApprovedCompany ?? Boolean(await JobListing.exists({ company: _id, ...published }));
}

/** A filter for the experts and companies that wait for an admin. */
export const waitingForApproval = async () => ({
  isActive: true, isVerified: true,
  $or: [
    { accountType: 'interviewer', isApprovedInterviewer: { $ne: true } },
    { accountType: 'company', isAdmin: { $ne: true }, isApprovedCompany: false },
    { accountType: 'company', isAdmin: { $ne: true }, isApprovedCompany: null, _id: { $nin: await JobListing.distinct('company', published) } },
  ],
});
