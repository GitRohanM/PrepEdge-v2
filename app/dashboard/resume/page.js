'use client';

import { useState } from 'react';
import { ArrowLeft, ArrowRight, Trash2 } from 'lucide-react';
import { Confirm } from '@/components/practice/Confirm';
import { ErrorCard } from '@/components/ui/error-card';
import LatticeLoader from '@/components/ui/react-bits/LatticeLoader';
import FileUpload from '@/components/ui/file-upload';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { useWorkspaceList } from '@/components/ui/use-workspace-list';
import { ScoreBars } from '@/components/student/score-bars';
import { sendJson } from '@/lib/send-json';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { DemoNote } from '@/components/demo/DemoNote';
import { PlansLink } from '@/components/ui/plans-link';
import { DEMO, problemClass } from '@/lib/demo/mode';
import { SAMPLE_RESUME } from '@/lib/demo/sample-resume';
import { leftText, limitReached } from '@/lib/payments/plan-limit';
import { PRACTICE_ROLES, practiceRole } from '@/lib/practice/practice-roles';
import { PRACTICE_ZONE } from '@/lib/practice/student-progress';
import { fetchWithSession } from '@/lib/fetch-with-session';
import '../tools.css';

const checks = [
  ['Applicant tracking', 'Can hiring software read it, and does it use the words employers search for?'],
  ['Skills', 'Do your skills match what the role needs?'],
  ['Format', 'Is it consistent, well ordered and a sensible length?'],
  ['Content', 'Do you show results, with numbers where you can?'],
];
const sections = [['summary', 'Summary'], ['experience', 'Experience'], ['skills', 'Skills'], ['education', 'Education'], ['formatting', 'Formatting']];
const dateLabel = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: PRACTICE_ZONE });

// When the AI is unavailable, the server returns only a skill check, which is free and not saved. Older ones were saved with zeros.
const unscored = analysis => analysis._fallback || (!analysis.scores?.overall && /AI analysis is temporarily unavailable/.test(analysis.aiSummary));

function List({ title, items }) {
  if (!items?.length) return null;
  return <section><h2>{title}</h2><ul className="plain-list">{items.map((item, i) => <li key={i}>{item}</li>)}</ul></section>;
}

function Result({ analysis, onBack }) {
  const { scores = {}, sectionFeedback = {}, recommendations = [] } = analysis;
  const missed = unscored(analysis);
  const feedback = missed ? [] : sections.filter(([key]) => sectionFeedback[key]);
  return (
    <div className="tool-page">
      <button type="button" className="back-link" onClick={onBack}><ArrowLeft size={18} aria-hidden="true" /> Analyze another resume</button>
      <section className="score-band">
        <div>
          <h1>{missed ? 'We couldn’t score this resume.' : <>Your resume scores {scores.overall ?? 0} out of 100.</>}</h1>
          <p>{!missed ? analysis.aiSummary : <>AI analysis was unavailable, so this is only a quick skill check.{analysis._fallback && ' It didn’t use up an analysis, so please try again in a few minutes.'}</>}</p>
          {!missed && analysis.hiringRecommendation && <p>Would it get an interview? <b>{analysis.hiringRecommendation}.</b></p>}
        </div>
        {!missed && <ScoreBars label="Score for each part of your resume" scores={[
          { name: 'Applicant tracking', score: scores.ats || 0 }, { name: 'Skills', score: scores.skills || 0 },
          { name: 'Format', score: scores.format || 0 }, { name: 'Content', score: scores.content || 0 },
        ]} />}
      </section>
      <div className="tool-columns">
        <div>
          {!missed && recommendations.length > 0 && (
            <section><h2>Fix these first</h2><ol className="fix-list">{recommendations.map((item, i) => <li key={i}>{item}</li>)}</ol></section>
          )}
          {feedback.length > 0 && (
            <section><h2>Section by section</h2>
              <dl className="section-notes">{feedback.map(([key, name]) => <div key={key}><dt>{name}</dt><dd>{sectionFeedback[key]}</dd></div>)}</dl>
            </section>
          )}
        </div>
        <aside>
          <List title={'Skills to add for ' + (practiceRole(analysis.targetRole) || 'this role')} items={analysis.missingSkills} />
          <List title="Skills we found" items={analysis.matchedSkills} />
          {!missed && <List title="What works" items={analysis.topStrengths} />}
          {!missed && <List title="Biggest gaps" items={analysis.criticalGaps} />}
        </aside>
      </div>
    </div>
  );
}

function PastAnalyses({ onOpen }) {
  const { items, setItems, loading, failed, retry } = useWorkspaceList('/api/resume/history', 'resumes');
  const [deleting, setDeleting] = useState(null);
  const [error, setError] = useState('');

  async function remove({ _id }) {
    setError('');
    try {
      await sendJson('/api/resume/history', 'DELETE', { id: _id });
      setItems(now => now.filter(item => item._id !== _id));
    } catch (problem) {
      setError(problem.message);
    }
  }
  if (!loading && !failed && !items.length) return null;
  return (
    <section className="past-analyses">
      <h2>Past analyses</h2>
      {loading ? <SkeletonCard label="Loading past analyses" /> : failed ? <ErrorCard compact message="We couldn’t load your past analyses." onRetry={retry} /> : (
        <ul>
          {items.map(item => (
            <li key={item._id}>
              <button type="button" className="past-open" onClick={() => onOpen(item)}>
                <span><b>{item.originalFilename || 'Resume'}</b>{practiceRole(item.targetRole)}, {dateLabel.format(new Date(item.createdAt))}</span>
                <strong>{unscored(item) ? 'Not scored' : item.scores?.overall ?? 0}</strong><ArrowRight size={18} aria-hidden="true" />
              </button>
              <button type="button" className="icon-action" aria-label={`Delete the analysis of ${item.originalFilename || 'your resume'}, ${dateLabel.format(new Date(item.createdAt))}`} onClick={() => setDeleting(item)}><Trash2 size={18} aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
      )}
      {error && <p className={problemClass(error)} role="alert">{error}</p>}
      {deleting && <Confirm title="Delete this analysis?" text="Its scores and advice will be gone for good. You can’t undo this." action="Delete analysis" onConfirm={() => remove(deleting)} onClose={() => setDeleting(null)} />}
    </section>
  );
}

export default function ResumePage() {
  const [file, setFile] = useState(null);
  const user = useWorkspaceUser();
  const own = practiceRole(user?.role);
  const [targetRole, setTargetRole] = useState(PRACTICE_ROLES.includes(own) ? own : 'Full Stack Developer');
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [error, setError] = useState('');
  const [limited, setLimited] = useState(false); // the error is about the plan

  function open(result) {
    setAnalysis(result);
    window.scrollTo?.({ top: 0 });
  }

  async function analyze(event) {
    event.preventDefault();
    if (!file || loading) return;
    setLoading(true);
    setError('');
    setLimited(false);
    const form = new FormData();
    form.append('resume', file);
    form.append('targetRole', targetRole);
    try {
      const response = await fetchWithSession('/api/resume/analyze', { method: 'POST', credentials: 'include', body: form });
      const data = await response.json();
      const limit = limitReached(response, data);
      setLimited(Boolean(limit));
      if (limit) return setError(limit);
      if (!data.success) return setError(data.message || 'We couldn’t analyze that resume. Please try again.');
      // Only the saved analysis response carries the balance after this upload.
      if (data.analysis?._id && Number.isFinite(data.remaining) && user?.planSummary) {
        const left = { ...user.planSummary.left, resumeAnalyses: data.remaining };
        const planSummary = { ...user.planSummary, left };
        window.dispatchEvent(new CustomEvent('prepedge:user-updated', { detail: { ...user, planSummary } }));
      }
      open({ ...data.analysis, targetRole });
    } catch {
      setError('We couldn’t connect. Check your internet and try again.');
    } finally {
      setLoading(false);
    }
  }

  function choose(next) {
    const readable = !next || ['application/pdf', 'text/plain'].includes(next.type);
    setFile(readable ? next : null);
    setError(readable ? '' : 'Choose a PDF or TXT file.');
  }

  if (analysis) return <Result analysis={analysis} onBack={() => { setAnalysis(null); setFile(null); }} />;
  return (
    <div className="tool-page">
      <h1>Resume check</h1>
      <p className="tool-lead">See how your resume fits a role, and what to fix first.</p>
      <div className="resume-start">
        {DEMO ? (
          <div className="demo-example">
            <h2>See what you would get</h2>
            <DemoNote>Uploads are switched off in the demo, so nobody’s real resume ends up here.</DemoNote>
            <button type="button" className="ink-button" onClick={() => open(SAMPLE_RESUME)}>Open an example result</button>
          </div>
        ) : <form onSubmit={analyze}>
          <label className="tool-field">Target role
            <select value={targetRole} disabled={loading} onChange={event => setTargetRole(event.target.value)}>{PRACTICE_ROLES.map(role => <option key={role}>{role}</option>)}</select>
          </label>
          <FileUpload label="Choose your resume or drop it here" sublabel="PDF or TXT, up to 2 MB" disabled={loading} onFileSelect={choose} />
          {error && <p className={problemClass(error)} role="alert">{error}{limited && <> <PlansLink /></>}</p>}
          {!limited && leftText(user, 'resumeAnalyses', 'resume_analysis') && <p>{leftText(user, 'resumeAnalyses', 'resume_analysis')}</p>}
          <button type="submit" className="ink-button" disabled={!file || loading}>{loading ? <LatticeLoader label="Reading your resume…" /> : 'Analyze resume'}</button>
          {loading && <p role="status">This can take up to 30 seconds.</p>}
        </form>}
        <section className="resume-checks" aria-labelledby="checks-title">
          <h2 id="checks-title">What we check</h2>
          <dl>{checks.map(([name, detail]) => <div key={name}><dt>{name}</dt><dd>{detail}</dd></div>)}</dl>
        </section>
      </div>
      <PastAnalyses onOpen={open} />
    </div>
  );
}
