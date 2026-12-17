export function Brands() {
  return (
    <section className="brand-strip" aria-label="Interview preparation">
      <p>Prepare for interviews at leading companies</p>
      <div className="wrap company-logos">
        <span className="google">Google</span>
        <span className="microsoft">
          <svg aria-hidden="true" width="1em" viewBox="0 0 21 21" fill="currentColor">
            <path d="M0 0h10v10H0zM11 0h10v10H11zM0 11h10v10H0zM11 11h10v10H11z" />
          </svg>Microsoft
        </span>
        <span className="amazon">amazon
          <svg aria-hidden="true" viewBox="0 0 90 18" fill="currentColor">
            <path d="M1 2Q36 18 78 3Q82 2 79 6Q44 29 1 5Q-1 3 1 2M72 2Q80 -2 89 1Q89 9 82 14L82 13Q86 4 84 3L72 3Z"/>
          </svg>
        </span>
        <span className="meta">
          <svg aria-hidden="true" width="1.25em" viewBox="0 0 54 36" fill="none" stroke="currentColor" strokeWidth="6">
            <path d="M27 14C36 0 41 1 46 9C51 17 55 33 45 33C34 33 24 3 15 3C5 3 -4 33 10 33C17 33 21 22 27 14Z"/>
          </svg>Meta
        </span>
        <span className="netflix">NETFLIX</span>
        <span className="spotify">
          <svg viewBox="0 0 32 32" aria-hidden="true" width="1.28em">
            <circle cx="16" cy="16" r="16" fill="currentColor"/>
            <path d="M6 11Q16 8 26 13M7 16Q16 13.5 24 18M8 21Q16 19 23 23" stroke="var(--panel)" strokeWidth="2.5" strokeLinecap="round" fill="none"/>
          </svg>Spotify
        </span>
      </div>
    </section>
  );
}
