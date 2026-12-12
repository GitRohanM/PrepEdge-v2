'use client';

export default function RootLoading() {
  return (
    <>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes pulse-glow {
          0%, 100% { opacity: 0.6; transform: scale(1); }
          50% { opacity: 1; transform: scale(1.08); }
        }
        @keyframes fade-in {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .loading-root {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          min-height: 100vh;
          gap: 28px;
          font-family: 'Satoshi', 'Inter', -apple-system, sans-serif;
          background: #f8fafc;
          transition: background 0.3s ease, color 0.3s ease;
          animation: fade-in 0.4s ease both;
        }

        .dark .loading-root {
          background: #020617;
        }

        .loading-brand {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .loading-logo {
          width: 40px;
          height: 40px;
          object-fit: contain;
          flex-shrink: 0;
          transition: filter 0.3s ease;
        }

        .dark .loading-logo {
          filter: brightness(1.5) drop-shadow(0 0 3px rgba(255, 255, 255, 0.6)) drop-shadow(0 0 1px rgba(59, 130, 246, 0.3));
        }

        .loading-name {
          font-family: 'Clash Display', 'Inter', -apple-system, sans-serif;
          font-weight: 700;
          font-size: 22px;
          color: #0f172a;
          letter-spacing: -0.03em;
        }

        .dark .loading-name {
          color: #f1f5f9;
        }

        .loading-spinner {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          border: 3px solid #e2e8f0;
          border-top-color: #3b82f6;
          animation: spin 0.75s linear infinite;
        }

        .dark .loading-spinner {
          border-color: #1e293b;
          border-top-color: #3b82f6;
        }

        .loading-text {
          font-size: 13px;
          font-weight: 500;
          color: #94a3b8;
          letter-spacing: 0.02em;
        }

        .dark .loading-text {
          color: #475569;
        }
      `}</style>

      <div className="loading-root">
        <div className="loading-brand">
          <img
            src="/logo-active.png?v=21"
            alt="PrepEdge Logo"
            className="loading-logo logo-dark-fix"
          />
          <span className="loading-name">PrepEdge</span>
        </div>
        <div className="loading-spinner" />
        <span className="loading-text">Loading…</span>
      </div>
    </>
  );
}
