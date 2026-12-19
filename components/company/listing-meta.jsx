import { listingAge, listingState } from '@/lib/hiring';

export function ListingMeta({ job }) {
  const state = listingState(job);
  return (
    <div className="listing-meta">
      <span className="hire-chip" data-state={state}>{state}</span>
      <span>{listingAge(job)}</span>
    </div>
  );
}
