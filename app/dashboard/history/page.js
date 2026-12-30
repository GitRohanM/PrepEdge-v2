'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { History, Plus, RotateCcw, Search } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorCard } from '@/components/ui/error-card';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { AnswerFeedback } from '@/components/student/recent-interviews';
import { usePracticeRound } from '@/components/student/interview-request';
import { ScoreBars } from '@/components/student/score-bars';
import { PRACTICE_ZONE, sessionScore } from '@/lib/practice/student-progress';
import { fetchWithSession } from '@/lib/fetch-with-session';
import '../overview.css';
import '../analytics/analytics.css';

const PER_PAGE = 10;
const skills = [
  ['Communication', 'avgCommunicationClarity'], ['Technical ability', 'avgConceptUnderstanding'],
  ['Problem solving', 'avgProblemSolvingApproach'], ['Practical application', 'avgRealWorldApplication'],
];
const dateLabel = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: PRACTICE_ZONE });

function Session({ session, open, onToggle, onScored }) {
  const start = usePracticeRound();
  const { role, difficulty, summary = {}, completedAt, createdAt } = session;
  const score = sessionScore(session);
  const total = summary.totalQuestions || session.totalQuestions;
  const answered = summary.answeredQuestions ?? session.answeredCount;
  const date = new Date(completedAt || createdAt);
  const bars = score === null ? [] : skills.filter(([, key]) => Number.isFinite(summary[key])).map(([name, key]) => ({ name, score: summary[key] }));
  const facts = [Number.isFinite(date.getTime()) && dateLabel.format(date), difficulty, total > 0 && `${answered ?? 0} of ${total} answered`, session.estimated && 'includes basic estimates', session.unscored && 'includes answers without a score'].filter(Boolean).join(', ');
  return (
    <li>
      <button type="button" className="history-row" aria-expanded={open} onClick={onToggle}>
        <span><b>{role}</b>{facts}</span>
        {score === null ? <strong className="is-unscored">Not scored</strong> : <strong>{score}%</strong>}
        <Plus size={22} aria-hidden="true" />
      </button>
      {open && (
        <div className="history-detail">
          {bars.length > 0 && <div className="history-scores"><ScoreBars scores={bars} label="Average score for each skill" /></div>}
          <button type="button" className="retake" onClick={() => start({ ...session, totalQuestions: total })}><RotateCcw size={16} aria-hidden="true" /> Practice this again</button>
          <AnswerFeedback id={session._id} onScored={onScored} />
        </div>
      )}
    </li>
  );
}

export default function HistoryPage() {
  const [query, setQuery] = useState('');
  const [request, setRequest] = useState({ search: '', page: 1, attempt: 0 });
  const [result, setResult] = useState(null); // { sessions, total }, or null while the first page loads
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(null);
  const { search, page } = request;

  // Wait for a pause in typing, then search every page from the start.
  useEffect(() => {
    const next = query.trim();
    if (next === search) return;
    const timer = setTimeout(() => setRequest(now => ({ ...now, search: next, page: 1 })), 300);
    return () => clearTimeout(timer);
  }, [query, search]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ status: 'completed', page: request.page, limit: PER_PAGE });
    if (request.search) params.set('search', request.search);
    setFailed(false);
    fetchWithSession('/api/interviews/sessions?' + params, { credentials: 'include', signal: controller.signal })
      .then(response => response.json())
      .then(data => {
        if (controller.signal.aborted) return;
        if (!data.success || !Array.isArray(data.sessions)) return setFailed(true);
        setResult({ sessions: data.sessions, total: data.total });
        setOpen(null);
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [request]);

  const turn = step => {
    setRequest(now => ({ ...now, page: now.page + step }));
    window.scrollTo?.({ top: 0 });
  };
  const pages = Math.ceil((result?.total || 0) / PER_PAGE);

  return (
    <div className="history-page">
      <header>
        <div><h1>History</h1><p>Open an interview to read your answers and feedback.</p></div>
        <div className="history-search">
          <Search size={19} aria-hidden="true" />
          <input type="search" aria-label="Search by role or difficulty" placeholder="Search role or difficulty" value={query} onChange={event => setQuery(event.target.value)} />
        </div>
      </header>
      {failed ? <ErrorCard message="We couldn’t load your history." onRetry={() => setRequest(now => ({ ...now, attempt: now.attempt + 1 }))} />
        : !result ? <SkeletonCard label="Loading your history" />
        : !result.sessions.length ? (search
          ? <EmptyState icon={Search} title="No matching interviews" description={'Nothing matches “' + search + '”. Try another role or difficulty.'} />
          : <EmptyState icon={History} title="No interviews yet" description="Your finished interviews will appear here."><Link href="/dashboard/interview" className="ink-button small">Set up an interview</Link></EmptyState>)
        : <>
          <ul className="history-list">
            {result.sessions.map(session => <Session key={session._id} session={session} open={open === session._id} onToggle={() => setOpen(open === session._id ? null : session._id)}
              onScored={change => setResult(now => ({ ...now, sessions: now.sessions.map(item => item._id === session._id ? { ...item, ...change } : item) }))} />)}
          </ul>
          {pages > 1 && (
            <nav className="history-pages" aria-label="History pages">
              <button type="button" className="ink-button small outline-button" disabled={page <= 1} onClick={() => turn(-1)}>Newer</button>
              <span>Page {page} of {pages}</span>
              <button type="button" className="ink-button small outline-button" disabled={page >= pages} onClick={() => turn(1)}>Older</button>
            </nav>
          )}
        </>}
    </div>
  );
}
