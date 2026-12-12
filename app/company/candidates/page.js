'use client';
import { useState, useEffect } from 'react';

const STATUS_OPTIONS = ['applied','reviewed','shortlisted','rejected'];

const STATUS_STYLES = {
  applied:     { bg: 'bg-blue-50 dark:bg-blue-500/15', text: 'text-blue-600 dark:text-blue-400', border: 'border-blue-200 dark:border-blue-500/25' },
  reviewed:    { bg: 'bg-purple-50 dark:bg-purple-500/15', text: 'text-purple-600 dark:text-purple-400', border: 'border-purple-200 dark:border-purple-500/25' },
  shortlisted: { bg: 'bg-emerald-50 dark:bg-emerald-500/15', text: 'text-emerald-600 dark:text-emerald-400', border: 'border-emerald-200 dark:border-emerald-500/25' },
  rejected:    { bg: 'bg-red-50 dark:bg-red-500/15', text: 'text-red-600 dark:text-red-400', border: 'border-red-200 dark:border-red-500/25' },
};

export default function CandidatesPage() {
  const [applications, setApps] = useState([]);
  const [loading, setLoad]      = useState(true);
  const [filter, setFilter]     = useState('all');
  const [updating, setUpd]      = useState('');

  useEffect(() => {
    fetch('/api/company/applicants', { credentials:'include' })
      .then(r => r.json())
      .then(d => { if (d.success) setApps(d.applications); })
      .finally(() => setLoad(false));
  }, []);

  const updateStatus = async (appId, status) => {
    setUpd(appId);
    await fetch('/api/company/applicants', { method:'PUT', credentials:'include', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ appId, status }) });
    setApps(a => a.map(x => x._id===appId ? {...x, status} : x));
    setUpd('');
  };

  const filtered = filter === 'all' ? applications : applications.filter(a => a.status === filter);

  return (
    <div className="max-w-4xl">
      <div className="page-header">
        <h1>Candidates 👥</h1>
        <p>Students who applied to your job listings.</p>
      </div>

      <div className="flex gap-2 mb-6 flex-wrap">
        {['all','applied','reviewed','shortlisted','rejected'].map(f => {
          const isActive = filter === f;
          return (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-full text-xs font-bold capitalize transition-all border ${
                isActive
                  ? 'bg-gradient-to-r from-blue-500 to-purple-500 text-white border-transparent shadow-sm'
                  : 'bg-white dark:bg-white/5 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/10'
              }`}
            >
              {f === 'all' ? `All (${applications.length})` : `${f.charAt(0).toUpperCase()+f.slice(1)} (${applications.filter(a=>a.status===f).length})`}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-400">Loading applicants...</div>
      ) : filtered.length === 0 ? (
        <div className="bento-card col-12 empty-state">
          <div className="empty-state-icon bg-blue-50 dark:bg-blue-500/15">
            {filter === 'all'
              ? <svg width="24" height="24" fill="none" stroke="#3b82f6" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
              : <svg width="24" height="24" fill="none" stroke="#3b82f6" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            }
          </div>
          <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 mb-2">
            {filter === 'all' ? 'No applications yet' : `No ${filter} candidates`}
          </h3>
          <p className="text-slate-500 dark:text-slate-400 text-sm max-w-sm mx-auto">
            {filter === 'all' ? 'Students will appear here once they apply to your job listings.' : `Switch to "All" to see all applications.`}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {filtered.map(app => {
            const st = STATUS_STYLES[app.status] || STATUS_STYLES.applied;
            return (
              <div key={app._id} className="bento-card col-12 no-hover flex flex-col md:flex-row md:items-center justify-between gap-6 p-6">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3.5 mb-3 flex-wrap">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#3b82f6] to-[#a855f7] flex items-center justify-center text-sm font-extrabold text-white shrink-0">
                      {app.name?.[0]?.toUpperCase() || '?'}
                    </div>
                    <div>
                      <div className="font-extrabold text-base text-slate-900 dark:text-slate-100">{app.name || 'Student'}</div>
                      <div className="text-xs text-slate-400 dark:text-slate-500">{app.email}</div>
                    </div>
                  </div>
                  <div className="text-sm font-semibold text-blue-500 dark:text-blue-400 mb-2.5 md:pl-13">
                    Applied for: <span className="text-slate-900 dark:text-slate-100 font-bold">{app.job?.title || 'Job'}</span>
                  </div>
                  {app.message && (
                    <div className="md:pl-13 text-sm text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-white/5 rounded-xl p-3.5 border border-slate-100 dark:border-white/5 leading-relaxed">
                      &ldquo;{app.message}&rdquo;
                    </div>
                  )}
                  <div className="md:pl-13 text-xs text-slate-400 dark:text-slate-500 mt-2.5">
                    {new Date(app.createdAt).toLocaleDateString('en-IN',{ day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' })}
                  </div>
                </div>
                <div className="flex md:flex-col gap-3 items-center md:items-end justify-between md:justify-center shrink-0 border-t md:border-t-0 pt-4 md:pt-0 border-slate-100 dark:border-white/5">
                  <span className={`tag border capitalize ${st.bg} ${st.text} ${st.border}`}>
                    {app.status}
                  </span>
                  <select
                    value={app.status}
                    onChange={e => updateStatus(app._id, e.target.value)}
                    disabled={updating===app._id}
                    className="dash-select text-xs w-[140px]"
                  >
                    {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase()+s.slice(1)}</option>)}
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
