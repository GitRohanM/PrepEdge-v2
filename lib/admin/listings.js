import { listingWindow } from '@/lib/hiring/hiring';

// Drafts belong to the company. A published listing is open for 15 days.
export function publishedJobs(status, now = Date.now()) {
  const filter = { isDraft: { $ne: true } };
  const active = { $and: [
    { $eq: ['$isActive', true] },
    { $gt: [{ $ifNull: ['$publishedAt', '$createdAt'] }, new Date(now - listingWindow)] },
  ] };
  if (status === 'active') filter.$expr = active;
  if (status === 'closed') filter.$expr = { $not: [active] };
  return filter;
}
