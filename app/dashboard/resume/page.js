'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { handleUpgradeRequired } from '@/lib/handle-upgrade-required';
import { Card } from '@/components/ui/PrepCard';
import { GradientButton } from '@/components/ui/GradientButton';
import { Pill } from '@/components/ui/Pill';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { Alert, AlertDesc } from '@/components/ui/alert';
import FileUpload from '@/components/ui/file-upload';
import { motion } from 'framer-motion';
import { Award, Sparkles, FileText, Zap, ChevronLeft, AlertCircle, Sparkle, UploadCloud } from 'lucide-react';

const ROLES = [
  'Full Stack Developer',
  'Frontend Developer',
  'Backend Engineer',
  'Data Scientist',
  'ML Engineer',
  'DevOps Engineer',
  'Android Developer',
  'System Design'
];

export default function ResumePage() {
  const router = useRouter();
  const [file, setFile] = useState(null);
  const [targetRole, setTargetRole] = useState('Full Stack Developer');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const analyze = async () => {
    if (!file) return;
    setLoading(true);
    setError('');
    setResult(null);
    const fd = new FormData();
    fd.append('resume', file);
    fd.append('targetRole', targetRole);
    try {
      const res = await fetch('/api/resume/analyze', {
        method: 'POST',
        credentials: 'include',
        body: fd
      });
      const data = await res.json();
      if (handleUpgradeRequired(res, data, router)) {
        setLoading(false);
        return;
      }
      if (data.success) setResult(data.analysis);
      else setError(data.message || 'Analysis failed');
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const hrVariant = {
    'Strong Yes': 'success',
    'Yes': 'success',
    'Maybe': 'warning',
    'No': 'danger'
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-extrabold tracking-[-0.03em] text-[#0f172a] dark:text-white leading-tight">
            Resume <span className="gradient-text">Analyzer</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            Check how well your resume matches a role and see what to improve.
          </p>
        </div>

        {result && (
          <button
            onClick={() => {
              setResult(null);
              setFile(null);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition-all border border-transparent shadow-sm"
          >
            <ChevronLeft size={14} /> Analyze Another Resume
          </button>
        )}
      </div>

      {!result ? (
        <div className="grid grid-cols-12 gap-6">
          {/* Left panel: Upload Form */}
          <div className="col-span-12 lg:col-span-8 space-y-5">
            <Card className="!p-6 sm:!p-8">
              <div className="space-y-6">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider">
                    Target role
                  </label>
                  <select aria-label="Target role"
                    className="w-full px-4 py-2.5 rounded-xl border text-sm font-semibold text-[#0f172a] bg-white dark:bg-slate-900 dark:text-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                    style={{ borderColor: 'rgba(0,0,0,0.07)' }}
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                  >
                    {ROLES.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </div>

                <FileUpload
                  accept=".pdf,.txt,application/pdf,text/plain"
                  multiple={false}
                  maxFiles={1}
                  label="Choose a resume or drop it here" disabled={loading}
                  sublabel="PDF or TXT files only"
                  onFileSelect={(f) => {
                    if (f && (f.type === 'application/pdf' || f.type === 'text/plain' || f.name.endsWith('.txt'))) {
                      setFile(f);
                      setError('');
                    } else if (f) {
                      setFile(null);
                      setError('Please upload a PDF or TXT file.');
                    } else {
                      setFile(null);
                    }
                  }}
                />

                {error && (
                  <Alert variant="destructive" className="rounded-xl border border-red-500/20 bg-red-500/5 text-red-600 dark:text-red-400">
                    <AlertDesc className="flex items-center gap-2 font-bold text-xs">
                      <AlertCircle size={14} /> {error}
                    </AlertDesc>
                  </Alert>
                )}

                <GradientButton onClick={analyze} disabled={!file || loading} fullWidth size="lg" className="h-12 shadow-lg shadow-blue-500/10">
                  {loading ? (
                    <span className="flex items-center gap-2">
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Analyzing with AI...
                    </span>
                  ) : (
                    'Analyze resume →'
                  )}
                </GradientButton>
              </div>
            </Card>
          </div>

          {/* Right panel: Static Info & Suggestions */}
          <div className="col-span-12 lg:col-span-4 space-y-5">
            <Card>
              <h3 className="text-base font-bold text-[#0f172a] mb-3 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-500" />
                <span>Why ATS Analysis?</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Most top companies use Applicant Tracking Systems (ATS) to filter resumes. Our analyzer scans your resume against core parameters to optimize your chances.
              </p>
            </Card>

            <Card>
              <h3 className="text-base font-bold text-[#0f172a] mb-4">
                ATS Compatibility Tips
              </h3>
              <div className="space-y-3.5">
                {[
                  'Avoid complex tables, columns, or graphs which confuse parsers.',
                  'Use standard, clean fonts (Arial, Times New Roman, Calibri).',
                  'Incorporate exact keyword matches from the job description.',
                  'Format experience with clear bold dates and bold company names.'
                ].map((tip, idx) => (
                  <div key={idx} className="flex gap-2.5 items-start">
                    <span className="w-5 h-5 rounded-full bg-indigo-50 dark:bg-slate-800 text-indigo-500 flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <span className="text-[13px] text-slate-600 dark:text-slate-400 leading-relaxed font-semibold">
                      {tip}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-12 gap-6">
          {/* Left panel: Parsed Sections & Detailed feedback */}
          <div className="col-span-12 lg:col-span-8 space-y-5">
            {result._fallback && (
              <div className="flex items-center gap-2 px-4 py-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs text-amber-600 dark:text-amber-400 font-bold">
                ⚡ Smart rule-based analysis (Groq AI temporarily unavailable)
              </div>
            )}

            {/* Section-by-section Feedback */}
            {result.sectionFeedback && Object.entries(result.sectionFeedback).filter(([, v]) => v).length > 0 ? (
              Object.entries(result.sectionFeedback)
                .filter(([, v]) => v)
                .map(([sectionName, feedbackText]) => (
                  <Card key={sectionName} className="relative">
                    <h3 className="text-base font-bold text-[#0f172a] mb-2 capitalize flex items-center gap-2">
                      <FileText size={16} className="text-indigo-400" />
                      {sectionName} Section
                    </h3>
                    <p className="text-[13px] text-[#475569] leading-relaxed font-semibold">
                      {feedbackText}
                    </p>
                  </Card>
                ))
            ) : (
              <Card>
                <h3 className="text-base font-bold text-[#0f172a] mb-2 capitalize flex items-center gap-2">
                  <FileText size={16} className="text-indigo-400" />
                  General Analysis
                </h3>
                <p className="text-[13px] text-[#475569] leading-relaxed font-semibold">
                  No section-specific anomalies detected. Your resume structure looks standard.
                </p>
              </Card>
            )}

            {/* Skill Gap Detector */}
            {(result.matchedSkills?.length > 0 || result.missingSkills?.length > 0) && (
              <Card>
                <h3 className="text-base font-bold text-[#0f172a] mb-4">
                  Skill Gap Detector
                </h3>
                <div className="grid grid-cols-1 gap-4">
                  {result.matchedSkills?.length > 0 && (
                    <div>
                      <div className="text-[11px] font-semibold uppercase text-emerald-600 tracking-wide mb-2">
                        Matched Skills
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {result.matchedSkills.map((s) => (
                          <span
                            key={s}
                            className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 border border-emerald-100 dark:border-emerald-900"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {result.missingSkills?.length > 0 && (
                    <div>
                      <div className="text-[11px] font-semibold uppercase text-red-500 tracking-wide mb-2">
                        Missing Skills
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {result.missingSkills.map((s) => (
                          <span
                            key={s}
                            className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-red-50 dark:bg-red-950/20 text-red-600 dark:text-red-400 border border-red-100 dark:border-red-900"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </Card>
            )}

            {/* AI Suggestions / Recommendations */}
            {result.recommendations?.length > 0 && (
              <Card>
                <h3 className="text-base font-bold text-[#0f172a] mb-3 flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-amber-500 animate-pulse" />
                  <span>AI Suggestions</span>
                </h3>
                <ol className="space-y-2.5 list-decimal list-inside text-xs">
                  {result.recommendations.map((r, i) => (
                    <li key={i} className="text-[13px] text-[#475569] leading-relaxed font-semibold">
                      {r}
                    </li>
                  ))}
                </ol>
              </Card>
            )}
          </div>

          {/* Right panel: Scores & Suggestions */}
          <div className="col-span-12 lg:col-span-4 space-y-5">
            {/* Overall Score */}
            <Card className="flex flex-col items-center py-8 relative overflow-hidden">
              {/* Subtle background glow */}
              <div
                className="absolute top-0 left-1/2 -translate-x-1/2 w-40 h-40 rounded-full blur-3xl opacity-20"
                style={{
                  background: (result.scores?.overall || 0) >= 70
                    ? 'radial-gradient(circle, #3b82f6, #a855f7)'
                    : (result.scores?.overall || 0) >= 45
                      ? 'radial-gradient(circle, #f59e0b, #f97316)'
                      : 'radial-gradient(circle, #ef4444, #f97316)'
                }}
              />
              <ProgressRing
                value={result.scores?.overall || 0}
                max={100}
                size={150}
                strokeWidth={12}
                color="gradient"
                label="Overall Match Rating"
                showGrade
              />

              {/* Top Strengths & Critical Gaps below the ring */}
              {(result.topStrengths?.length > 0 || result.criticalGaps?.length > 0) && (
                <div className="w-full mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  {result.topStrengths?.length > 0 && (
                    <div>
                      <div className="text-[10px] font-bold uppercase text-emerald-600 tracking-wider mb-1.5 flex items-center gap-1">
                        <span>💪</span> Top Strengths
                      </div>
                      {result.topStrengths.slice(0, 2).map((s, i) => (
                        <p key={i} className="text-[12px] text-slate-600 dark:text-slate-400 leading-relaxed font-medium ml-4">
                          • {s}
                        </p>
                      ))}
                    </div>
                  )}
                  {result.criticalGaps?.length > 0 && (
                    <div>
                      <div className="text-[10px] font-bold uppercase text-red-500 tracking-wider mb-1.5 flex items-center gap-1">
                        <span>⚠️</span> Critical Gaps
                      </div>
                      {result.criticalGaps.slice(0, 2).map((g, i) => (
                        <p key={i} className="text-[12px] text-slate-600 dark:text-slate-400 leading-relaxed font-medium ml-4">
                          • {g}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </Card>

            {/* Hiring Recommendation */}
            <Card>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#0f172a] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-purple-500" />
                  <span>Hiring Verdict</span>
                </h3>
                <Pill variant={hrVariant[result.hiringRecommendation] || 'muted'} size="sm">
                  {result.hiringRecommendation || 'Maybe'}
                </Pill>
              </div>
              {result.aiSummary && (
                <p className="text-xs text-[#475569] leading-relaxed mt-3 font-semibold">
                  {result.aiSummary}
                </p>
              )}
            </Card>

            {/* Section Scores */}
            <Card>
              <h3 className="text-base font-bold text-[#0f172a] dark:text-white mb-4">
                Section Scores
              </h3>
              <div className="space-y-4">
                {[
                  { label: 'ATS Compatibility', value: result.scores?.ats || 0, color: '#3b82f6', icon: '🔍' },
                  { label: 'Skills Match', value: result.scores?.skills || 0, color: '#a855f7', icon: '🎯' },
                  { label: 'Formatting & Style', value: result.scores?.format || 0, color: '#10b981', icon: '📐' },
                  { label: 'Content Quality', value: result.scores?.content || 0, color: '#f59e0b', icon: '✍️' }
                ].map((s) => (
                  <div key={s.label}>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[13px] font-medium text-[#475569] dark:text-slate-300 flex items-center gap-1.5">
                        <span className="text-sm">{s.icon}</span>
                        {s.label}
                      </span>
                      <span className="text-[13px] font-bold" style={{ color: s.color }}>
                        {s.value}%
                      </span>
                    </div>
                    <ProgressBar value={s.value} color={s.color} height={6} />
                    <p className="text-[11px] text-slate-400 mt-1 font-medium">
                      {s.value >= 80 ? 'Excellent — meets industry standards' :
                       s.value >= 60 ? 'Good — minor improvements needed' :
                       s.value >= 40 ? 'Needs work — review AI suggestions' :
                       'Critical — significant improvements required'}
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}
    </motion.div>
  );
}
