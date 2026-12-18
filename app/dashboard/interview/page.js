'use client';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { EmptyState } from '@/components/ui/empty-state';
import { CountUp } from '@/components/ui/count-up';
import { InterviewRequest } from '@/components/student/interview-request';
import { useState, useEffect, useRef, useContext, useEffectEvent } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { handleUpgradeRequired } from '@/lib/handle-upgrade-required';
import { Card } from '@/components/ui/PrepCard';
import { GradientButton } from '@/components/ui/GradientButton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { Pill } from '@/components/ui/Pill';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import SegmentedControl from '@/components/ui/SegmentedControl';
import { 
  Lightbulb, 
  Mic, 
  Type, 
  ChevronLeft, 
  AlertCircle, 
  Award, 
  Terminal, 
  ArrowRight,
  Brain,
  MessageSquare,
  Code,
  Shuffle,
  Leaf,
  Flame,
  Zap,
  Keyboard,
  Clock,
  X
} from 'lucide-react';

const ROLES = [
  'Frontend Engineer',
  'Backend Engineer',
  'Full Stack Developer',
  'Data Scientist',
  'ML Engineer',
  'DevOps Engineer',
  'Android Developer',
  'System Design'
];

const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];

// Dynamic PlanBadge / stats colors
const scoreColors = (score) => score >= 80 ? 'var(--meter-green)' : score >= 60 ? 'var(--meter-amber)' : 'var(--meter-red)';

function DimBar({ label, value, color }) {
  return (
    <div className="mb-3">
      <div className="flex justify-between mb-1.5">
        <span className="text-xs font-semibold text-slate-600 dark:text-muted-foreground">{label}</span>
        <span className="text-xs font-bold" style={{ color }}>{value}%</span>
      </div>
      <ProgressBar label={label} value={value} color={color} height={6} />
    </div>
  );
}

function QuestionCard({ q, ev, index }) {
  const [open, setOpen] = useState(false);
  const sentColors = {
    'Excellent': 'text-positive',
    'Good': 'text-positive',
    'Average': 'text-caution',
    'Needs Work': 'text-caution',
    'Poor': 'text-negative',
    'No Answer': 'text-muted-foreground'
  };
  const dims = [
    { label: 'Concept', value: ev.conceptUnderstanding, color: 'var(--meter-blue)' },
    { label: 'Clarity', value: ev.communicationClarity, color: 'var(--meter-green)' },
    { label: 'Application', value: ev.realWorldApplication, color: 'var(--meter-amber)' },
    { label: 'Problem-Solving', value: ev.problemSolvingApproach, color: 'var(--meter-amber)' }
  ];
  return (
    <Card className="overflow-hidden !p-0">
      <div 
        className="relative flex items-center gap-4 px-5 py-4 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900/30 transition-colors"
      >
        <div className="w-8 h-8 rounded-full bg-violet-50 text-brand dark:bg-[rgba(168,85,247,0.1)] flex items-center justify-center text-xs font-bold flex-shrink-0">
          Q{index + 1}
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-bold text-sm text-slate-800 dark:text-slate-200 truncate"><button type="button" className="row-trigger" aria-expanded={open} onClick={() => setOpen(!open)}>{q}</button></div>
          <span className={`text-xs font-semibold ${sentColors[ev.sentiment] || 'text-muted-foreground'}`}>
            {ev.sentiment || 'Unevaluated'}
          </span>
        </div>
        <ProgressRing value={ev.score || 0} max={100} size={48} strokeWidth={4} color={scoreColors(ev.score || 0)} />
        <span className={`text-muted-foreground transition-transform duration-200 text-xs ${open ? 'rotate-180' : ''}`}>▼</span>
      </div>
      {open && (
        <div className="border-t border-slate-100 dark:border-slate-800 p-5 bg-slate-50/50 dark:bg-slate-950/20 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div>
              <p className="text-[10px] font-black text-muted-foreground uppercase tracking-wider mb-3">Dimensions</p>
              {dims.map(d => (
                <DimBar key={d.label} label={d.label} value={d.value || 0} color={d.color} />
              ))}
            </div>
            <div>
              <p className="text-[10px] font-black text-muted-foreground uppercase tracking-wider mb-3">Scores</p>
              <div className="flex flex-wrap gap-4">
                <ProgressRing value={ev.clarity || 0} max={100} size={50} strokeWidth={4} label="Clarity" color="var(--meter-blue)" />
                <ProgressRing value={ev.depth || 0} max={100} size={50} strokeWidth={4} label="Depth" color="var(--meter-green)" />
                <ProgressRing value={ev.relevance || 0} max={100} size={50} strokeWidth={4} label="Relevance" color="var(--meter-amber)" />
                <ProgressRing value={ev.score || 0} max={100} size={50} strokeWidth={4} label="Overall" color="var(--meter-purple)" />
              </div>
            </div>
          </div>
          <div className="p-3 bg-violet-50 dark:bg-[rgba(168,85,247,0.06)] border-l-4 border-[#a855f7] rounded-r-lg text-xs font-semibold text-slate-700 dark:text-slate-300 leading-relaxed">
            {ev.feedback}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {ev.strengths?.length > 0 && (
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/10 border border-emerald-250 dark:border-emerald-900/30 rounded-lg">
                <p className="text-[10px] font-black text-positive dark:text-emerald-450 uppercase mb-2">Strengths</p>
                {ev.strengths.map((s, i) => (
                  <p key={i} className="text-xs text-slate-600 dark:text-muted-foreground font-semibold mb-1">• {s}</p>
                ))}
              </div>
            )}
            {ev.improvements?.length > 0 && (
              <div className="p-3 bg-red-50 dark:bg-red-950/10 border border-red-200 dark:border-red-900/30 rounded-lg">
                <p className="text-[10px] font-black text-red-550 dark:text-red-450 uppercase mb-2">Areas to Improve</p>
                {ev.improvements.map((s, i) => (
                  <p key={i} className="text-xs text-slate-600 dark:text-muted-foreground font-semibold mb-1">• {s}</p>
                ))}
              </div>
            )}
          </div>
          {(ev.keywordsMatched?.length > 0 || ev.keywordsMissed?.length > 0) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {ev.keywordsMatched?.length > 0 && (
                <div>
                  <p className="text-[10px] font-black text-positive mb-2 uppercase">✓ Keywords Matched</p>
                  <div className="flex flex-wrap gap-1.5">
                    {ev.keywordsMatched.map(k => (
                      <span key={k} className="px-2 py-0.5 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/30 rounded-full text-[10px] font-bold text-emerald-700 dark:text-emerald-400">{k}</span>
                    ))}
                  </div>
                </div>
              )}
              {ev.keywordsMissed?.length > 0 && (
                <div>
                  <p className="text-[10px] font-black text-red-550 dark:text-red-400 mb-2 uppercase">✗ Keywords Missed</p>
                  <div className="flex flex-wrap gap-1.5">
                    {ev.keywordsMissed.map(k => (
                      <span key={k} className="px-2 py-0.5 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/30 rounded-full text-[10px] font-bold text-negative">{k}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          {ev.modelAnswerHint && (
            <div className="p-3 bg-amber-50 dark:bg-amber-950/10 border border-amber-200 dark:border-amber-900/30 rounded-lg">
              <p className="text-[10px] font-black text-caution dark:text-amber-450 uppercase mb-1">Model Answer Hint</p>
              <p className="text-xs text-slate-700 dark:text-muted-foreground font-semibold">{ev.modelAnswerHint}</p>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function generateReport(questions, evaluations, summary, role) {
  const lines = [
    `PREPEDGE — INTERVIEW PERFORMANCE REPORT`,
    `Role: ${role} | Date: ${new Date().toLocaleDateString()}`,
    `Overall Score: ${summary.avgScore}% | Grade: ${summary.grade} | ${summary.passed ? 'PASSED' : 'FAILED'}`,
    `Questions: ${summary.answeredQuestions}/${summary.totalQuestions} answered`,
    '', 
    ' --- QUESTION BREAKDOWN ---'
  ];
  evaluations.forEach((ev, i) => {
    lines.push(`\nQ${i + 1}: ${questions[i]?.text || 'Q' + (i + 1)}`);
    lines.push(`Score: ${ev.score || 0}% | ${ev.sentiment}`);
    lines.push(`Feedback: ${ev.feedback || ''}`);
    if (ev.strengths?.length) lines.push(`Strengths: ${ev.strengths.join(', ')}`);
    if (ev.improvements?.length) lines.push(`Improve: ${ev.improvements.join(', ')}`);
    if (ev.modelAnswerHint) lines.push(`Hint: ${ev.modelAnswerHint}`);
    if (ev.suggestedTopics?.length) lines.push(`Study: ${ev.suggestedTopics.join(', ')}`);
  });
  const allTopics = [...new Set(evaluations.flatMap(e => e.suggestedTopics || []))];
  if (allTopics.length) {
    lines.push('\n--- STUDY PLAN ---');
    allTopics.forEach(t => lines.push(`• ${t}`));
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `PrepEdge_${role.replace(/\s/g, '_')}_${new Date().toISOString().slice(0, 10)}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function InterviewPage() {
  const reduceMotion = useReducedMotion();
  const router = useRouter();
  const [phase, setPhase] = useState('setup');
  const [modal, setModal] = useState({
    isOpen: false,
    title: '',
    message: '',
    type: 'info', // 'info' | 'confirm' | 'danger'
    confirmText: 'Confirm',
    cancelText: 'Cancel',
    onConfirm: null,
    onCancel: null,
  });

  const showModal = (options) => {
    setModal({
      isOpen: true,
      title: options.title || 'Notification',
      message: options.message || '',
      type: options.type || 'info',
      confirmText: options.confirmText || 'OK',
      cancelText: options.cancelText || 'Cancel',
      onConfirm: () => {
        setModal(m => ({ ...m, isOpen: false }));
        if (options.onConfirm) options.onConfirm();
      },
      onCancel: () => {
        setModal(m => ({ ...m, isOpen: false }));
        if (options.onCancel) options.onCancel();
      }
    });
  };

  const discardSession = () => {
    showModal({
      title: 'Discard Session',
      message: 'Are you sure you want to discard this in-progress session? It will be removed from your history.',
      type: 'danger',
      confirmText: 'Discard & Remove',
      cancelText: 'Keep Session',
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/interviews/sessions?sessionId=${inProgressSession._id}`, {
            method: 'DELETE',
            credentials: 'include'
          });
          const data = await res.json();
          if (data.success) {
            setInProgressSession(null);
          } else {
            showModal({
              title: 'Error',
              message: data.message || 'Failed to remove session',
              type: 'danger',
              confirmText: 'OK'
            });
          }
        } catch {
          showModal({
            title: 'Error',
            message: 'Failed to remove session',
            type: 'danger',
            confirmText: 'OK'
          });
        }
      }
    });
  };

  const renderModal = () => {
    return (
      <AnimatePresence>
        {modal.isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="w-full max-w-md bg-white/90 dark:bg-slate-900/90 border border-slate-200/50 dark:border-slate-800/50 rounded-2xl p-6 shadow-2xl relative"
            >
              <button
                onClick={modal.onCancel}
                className="absolute right-4 top-4 p-1 rounded-lg text-muted-foreground hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X size={16} />
              </button>
              <div className="flex flex-col items-center text-center">
                <div className={cn(
                  "w-12 h-12 rounded-full flex items-center justify-center mb-4",
                  modal.type === 'danger' ? "bg-red-50 dark:bg-red-950/30 text-negative" :
                  modal.type === 'confirm' ? "bg-indigo-50 dark:bg-indigo-950/30 text-indigo-500" :
                  "bg-blue-50 dark:bg-blue-950/30 text-info-strong"
                )}>
                  {modal.type === 'danger' ? <AlertCircle size={24} /> :
                   modal.type === 'confirm' ? <Brain size={24} /> :
                   <Lightbulb size={24} />}
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">{modal.title}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 mb-6 leading-relaxed font-semibold">{modal.message}</p>
                
                <div className="flex gap-3 w-full">
                  {modal.type !== 'info' && (
                    <button
                      onClick={modal.onCancel}
                      className="flex-1 py-2.5 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300 rounded-xl text-sm font-bold transition-all"
                    >
                      {modal.cancelText}
                    </button>
                  )}
                  <button
                    onClick={modal.onConfirm}
                    className={cn(
                      "flex-1 py-2.5 text-white rounded-xl text-sm font-bold transition-all shadow-sm hover:shadow",
                      modal.type === 'danger' ? "bg-red-600 hover:bg-red-750" : "bg-indigo-600 hover:bg-indigo-750"
                    )}
                  >
                    {modal.confirmText}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    );
  };
  const [config, setConfig] = useState({ role: 'Frontend Engineer', difficulty: 'Medium', count: 5, questionType: 'Mixed', answerMode: 'text' });
  const [session, setSession] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answer, setAnswer] = useState('');
  const [listening, setListening] = useState(false);
  const [evaluations, setEvaluations] = useState([]);
  const [evaluating, setEvaluating] = useState(false);
  const [summary, setSummary] = useState(null);
  const [timeLeft, setTimeLeft] = useState(120);
  const timerRef = useRef(null);
  const [inProgressSession, setInProgressSession] = useState(null);
  const [checkingResume, setCheckingResume] = useState(true);
  const startTime = useRef(null);
  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const [transcribing, setTranscribing] = useState(false);
  const [recordingMode, setRecordingMode] = useState('idle');
  const [chatHistory, setChatHistory] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const messagesEndRef = useRef(null);

  // Auto-scroll chat history
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, answer, phase]);

  // Fetch overview stats for side metrics
  useEffect(() => {
    fetch('/api/analytics/overview', { credentials: 'include' })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setAnalytics(data);
        }
      })
      .catch(() => {});
  }, []);

  // Voice recording & transcription logic (Groq Whisper fallback)
  const startListening = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) {
        showModal({
          title: 'Speech Recognition Required',
          message: 'Microphone access or Chrome speech recognition required.',
          type: 'danger',
          confirmText: 'OK'
        });
        return;
      }
      const recognition = new SR();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';
      let final = answer;
      recognition.onresult = (e) => {
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const t = e.results[i][0].transcript;
          if (e.results[i].isFinal) final += t + ' ';
          else interim = t;
        }
        setAnswer(final + interim);
      };
      recognition.onerror = () => setListening(false);
      recognition.onend = () => setListening(false);
      recognitionRef.current = recognition;
      recognition.start();
      setListening(true);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/webm';
      const recorder = new MediaRecorder(stream, { mimeType });
      audioChunksRef.current = [];
      recorder.ondataavailable = e => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      recorder.start(250);
      mediaRecorderRef.current = recorder;
      setListening(true);
      setRecordingMode('recording');
    } catch {
      showModal({
        title: 'Microphone Access Denied',
        message: 'Microphone access denied. Please allow microphone permissions and try again.',
        type: 'danger',
        confirmText: 'OK'
      });
    }
  };

  const stopListening = async () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const recorder = mediaRecorderRef.current;
    if (!recorder) return;

    setListening(false);
    setRecordingMode('transcribing');
    setTranscribing(true);

    recorder.onstop = async () => {
      try {
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const formData = new FormData();
        formData.append('audio', blob, 'recording.webm');

        const res = await fetch('/api/interviews/transcribe', { method: 'POST', credentials: 'include', body: formData });
        const data = await res.json();

        if (data.success && data.text) {
          setAnswer(prev => prev ? prev + ' ' + data.text : data.text);
        } else {
          showModal({
            title: 'Transcription Failed',
            message: data.message || 'Transcription failed. Please type your response.',
            type: 'danger',
            confirmText: 'OK'
          });
        }
      } catch {
        showModal({
          title: 'Transcription Failed',
          message: 'Transcription failed. Please type your response.',
          type: 'danger',
          confirmText: 'OK'
        });
      } finally {
        setTranscribing(false);
        setRecordingMode('idle');
        recorder.stream?.getTracks().forEach(t => t.stop());
      }
    };
    recorder.stop();
  };

  const resumeSession = async (sess) => {
    setSession(sess._id);
    const qs = sess.questions || [];
    setQuestions(qs.map(q => q.questionText) || []);
    const nextIdx = qs.findIndex(q => !q.answered) ?? 0;
    setCurrentIdx(nextIdx);
    
    const newHistory = [
      {
        sender: 'system',
        text: `Resumed session for ${sess.role}. ${sess.answeredCount} of ${sess.totalQuestions} questions completed.`,
      }
    ];
    qs.forEach((q, idx) => {
      if (idx < nextIdx) {
        newHistory.push({
          sender: 'ai',
          text: q.questionText,
          category: q.category,
          difficulty: q.difficulty,
          isQuestion: true,
          questionIndex: idx
        });
        newHistory.push({
          sender: 'user',
          text: '(Answered previously)',
        });
      }
    });
    if (qs[nextIdx]) {
      newHistory.push({
        sender: 'ai',
        text: qs[nextIdx].questionText,
        category: qs[nextIdx].category,
        difficulty: qs[nextIdx].difficulty,
        isQuestion: true,
        questionIndex: nextIdx
      });
    }
    setChatHistory(newHistory);
    setConfig(prev => ({
      ...prev,
      role: sess.role || prev.role,
      difficulty: sess.difficulty || prev.difficulty,
      answerMode: sess.answerMode || prev.answerMode
    }));
    setPhase('interview');
    setInProgressSession(null);
  };

  useEffect(() => {
    if (phase === 'interview') {
      setTimeLeft(120);
      startTime.current = Date.now();
      timerRef.current = setInterval(() => {
        setTimeLeft(t => {
          if (t <= 1) {
            clearInterval(timerRef.current);
            return 0;
          }
          return t - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timerRef.current);
  }, [currentIdx, phase]);

  const request = useContext(InterviewRequest);
  const pending = useRef(null);
  const [focus, setFocus] = useState(null);
  const [starting, setStarting] = useState(false);
  const startInterview = async (settings = config, skill = null) => {
    setStarting(true);
    try {
      const res = await fetch('/api/interviews/start', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings)
      });
      const data = await res.json();
      if (handleUpgradeRequired(res, data, router)) return;
      if (!data.success) throw new Error(data.message);
      
      setFocus(skill);
      setSession(data.sessionId);
      setQuestions(data.questions);
      setPhase('interview');
      setCurrentIdx(0);
      setEvaluations([]);
      setAnswer('');
      
      const initialHistory = [
        {
          sender: 'ai',
          text: `Welcome! I'll be your interviewer for the ${settings.role} role. We will go through ${settings.count} questions. Let's start with the first one.`,
          category: 'Introduction',
          difficulty: 'Easy'
        }
      ];
      if (data.questions && data.questions[0]) {
        initialHistory.push({
          sender: 'ai',
          text: data.questions[0].text,
          category: data.questions[0].category,
          difficulty: data.questions[0].difficulty,
          isQuestion: true,
          questionIndex: 0
        });
      }
      setChatHistory(initialHistory);
    } catch (err) {
      showModal({
        title: 'Session Initialization Failed',
        message: err.message || 'Failed to start interview session.',
        type: 'danger',
        confirmText: 'OK'
      });
    } finally {
      setStarting(false);
    }
  };

  const finishResumeCheck = useEffectEvent(result => {
    const active = result?.sessions?.[0];
    setCheckingResume(false);
    if (active) setInProgressSession(active);
    const round = pending.current;
    pending.current = null;
    // Keep the resume choice, and never auto-start if the check failed.
    if (round && result?.success && Array.isArray(result.sessions) && !active) {
      startInterview(round.settings, round.skill);
    }
  });

  useEffect(() => {
    if (request?.current) {
      pending.current = request.current;
      request.current = null;
      setConfig(pending.current.settings);
    }
    const controller = new AbortController();
    fetch('/api/interviews/sessions?status=in_progress', { credentials: 'include', signal: controller.signal })
      .then(r => r.json())
      .catch(() => null)
      .then(result => {
        if (!controller.signal.aborted) finishResumeCheck(result);
      });
    return () => controller.abort();
  }, [request]);

  const submitAnswer = async (skip = false) => {
    clearInterval(timerRef.current);
    const finalAnswer = skip ? '(Skipped)' : answer;
    
    // Add user draft typing bubble
    setChatHistory(prev => [...prev, { sender: 'user', text: finalAnswer }]);
    
    setEvaluating(true);
    try {
      const res = await fetch('/api/interviews/answer', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: session,
          questionIndex: currentIdx,
          answer: finalAnswer,
          timeSpent: Math.floor((Date.now() - startTime.current) / 1000)
        })
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message || 'Evaluation failed');
      const ev = data.evaluation || {};
      setEvaluations(e => [...e, ev]);
      
      setChatHistory(prev => [
        ...prev,
        {
          sender: 'system-evaluation',
          text: `Evaluation Score: ${ev.score || 0}/100`,
          score: ev.score || 0,
          feedback: ev.feedback || '',
          strengths: ev.strengths || [],
          improvements: ev.improvements || [],
        }
      ]);

      if (currentIdx + 1 >= questions.length) {
        const compRes = await fetch('/api/interviews/complete', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: session })
        });
        const compData = await compRes.json();
        setSummary(compData.summary);
        setPhase('results');
      } else {
        const nextQ = questions[currentIdx + 1];
        const nextQObj = typeof nextQ === 'string' ? { text: nextQ, category: 'Technical', difficulty: 'Medium' } : nextQ;
        
        setChatHistory(prev => [
          ...prev,
          {
            sender: 'ai',
            text: nextQObj.text,
            category: nextQObj.category,
            difficulty: nextQObj.difficulty,
            isQuestion: true,
            questionIndex: currentIdx + 1
          }
        ]);
        setCurrentIdx(i => i + 1);
        setAnswer('');
      }
    } catch (err) {
      showModal({
        title: 'Evaluation Failed',
        message: err.message || 'Something went wrong while evaluating your answer.',
        type: 'danger',
        confirmText: 'OK'
      });
    }
    setEvaluating(false);
  };

  const endSession = () => {
    showModal({
      title: 'End Interview',
      message: 'Are you sure you want to end this interview session? Your responses will be saved.',
      type: 'confirm',
      confirmText: 'Yes, End Session',
      cancelText: 'Cancel',
      onConfirm: async () => {
        setEvaluating(true);
        try {
          const compRes = await fetch('/api/interviews/complete', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId: session })
          });
          const compData = await compRes.json();
          setSummary(compData.summary);
          setPhase('results');
        } catch (err) {
          showModal({
            title: 'Completion Failed',
            message: err.message || 'Failed to complete interview.',
            type: 'danger',
            confirmText: 'OK'
          });
        } finally {
          setEvaluating(false);
        }
      }
    });
  };

  const reset = () => {
    setPhase('setup');
    setFocus(null);
    setEvaluations([]);
    setSummary(null);
    setCurrentIdx(0);
    setAnswer('');
    setSession(null);
    setQuestions([]);
  };

  /* ── SETUP PHASE ── */
  if (phase === 'setup' && (checkingResume || starting)) {
    return (
      <div className="space-y-5">
        <h1>{checkingResume ? 'Checking for an open interview' : 'Preparing your interview'}</h1>
        <SkeletonCard label={checkingResume ? 'Checking saved sessions' : 'Preparing questions for ' + config.role} />
      </div>
    );
  }
  if (phase === 'setup') {
    const estimatedMinutes = config.count * 2;

    const questionTypeOptions = [
      { value: 'Technical', label: 'Technical', icon: <Code size={14} /> },
      { value: 'Behavioural', label: 'Behavioural', icon: <MessageSquare size={14} /> },
      { value: 'Mixed', label: 'Mixed', icon: <Shuffle size={14} /> },
    ];
    const difficultyOptions = [
      { value: 'Easy', label: 'Easy', icon: <Leaf size={14} /> },
      { value: 'Medium', label: 'Medium', icon: <Flame size={14} /> },
      { value: 'Hard', label: 'Hard', icon: <Zap size={14} /> },
      { value: 'Mixed', label: 'Mixed', icon: <Shuffle size={14} /> },
    ];
    const answerModeOptions = [
      { value: 'text', label: 'Type Answer', icon: <Keyboard size={14} /> },
      { value: 'voice', label: 'Voice + Type', icon: <Mic size={14} /> },
    ];

    const sliderTicks = [3, 5, 7, 10];

    return (
      <div className="relative min-h-[80vh]">
        {/* ── Header ── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-8"
        >
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight mb-2">
            Mock <span className="gradient-text">interview</span>
          </h1>
          <p className="text-muted-foreground text-sm font-semibold max-w-lg">
            Set up your practice round and get a scorecard when you finish.
          </p>
        </motion.div>

        {inProgressSession && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 p-5 rounded-3xl bg-indigo-50/70 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
          >
            <div>
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">Active Interview Round Found</h4>
              <p className="text-xs text-muted-foreground mt-1 font-semibold leading-relaxed">
                You have a pending {inProgressSession.role} ({inProgressSession.difficulty}) interview round. You can resume it or discard it to start fresh.
              </p>
            </div>
            <div className="flex gap-2.5 shrink-0">
              <button
                onClick={() => resumeSession(inProgressSession)}
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-750 text-white rounded-xl text-xs font-bold transition-all shadow-sm hover:shadow"
              >
                Resume Interview
              </button>
              <button
                onClick={discardSession}
                className="px-5 py-2.5 border border-red-200 dark:border-red-900/30 hover:bg-red-50/50 dark:hover:bg-red-950/10 text-negative rounded-xl text-xs font-bold transition-all"
              >
                Discard & Remove
              </button>
            </div>
          </motion.div>
        )}

        {/* ── Two-column grid ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

          {/* ──────── LEFT: Configuration form ──────── */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="lg:col-span-7"
          >
            <div className="card-base interview-settings space-y-6">

              {/* Target Role */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Target role</label>
                <div className="relative">
                  <select aria-label="Target role"
                    value={config.role}
                    onChange={e => setConfig({ ...config, role: e.target.value })}
                    className="w-full px-4 py-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-200 dark:focus:ring-indigo-800 appearance-none pr-10 transition-shadow"
                  >
                    {!ROLES.includes(config.role) && <option value={config.role}>{config.role}</option>}
                    {ROLES.map(r => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Question Type */}
              <div className="space-y-2.5">
                <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Question type</label>
                <SegmentedControl
                  options={questionTypeOptions}
                  value={config.questionType}
                  onChange={v => setConfig({ ...config, questionType: v })}
                  ariaLabel="Question Type"
                  layoutId="setup-qtype"
                />
              </div>

              {/* Difficulty */}
              <div className="space-y-2.5">
                <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Difficulty</label>
                <SegmentedControl
                  options={difficultyOptions}
                  value={config.difficulty}
                  onChange={v => setConfig({ ...config, difficulty: v })}
                  ariaLabel="Difficulty"
                  layoutId="setup-diff"
                />
              </div>

              {/* Number of questions — range slider */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Number of questions</label>
                  <span className="inline-flex items-center justify-center min-w-[32px] rounded-full bg-indigo-50 dark:bg-indigo-950/30 px-2.5 py-0.5 text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    {config.count}
                  </span>
                </div>
                <input
                  type="range" aria-label="Question count"
                  min={3}
                  max={10}
                  value={config.count}
                  onChange={e => setConfig({ ...config, count: parseInt(e.target.value) })}
                  className="interview-slider w-full cursor-pointer"
                />
                <div className="relative w-full h-4 mt-1">
                  {sliderTicks.map(t => {
                    const pct = ((t - 3) / (10 - 3)) * 100;
                    return (
                      <span
                        key={t}
                        className={cn(
                          "absolute text-[10px] font-bold transition-colors",
                          config.count === t ? "text-indigo-600 dark:text-indigo-400" : "text-muted-foreground"
                        )}
                        style={{
                          left: `${pct}%`,
                          transform: t === 3 ? 'none' : t === 10 ? 'translateX(-100%)' : 'translateX(-50%)'
                        }}
                      >
                        {t}
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Answer Mode */}
              <div className="space-y-2.5">
                <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Answer mode</label>
                <SegmentedControl
                  options={answerModeOptions}
                  value={config.answerMode}
                  onChange={v => setConfig({ ...config, answerMode: v })}
                  ariaLabel="Answer Mode"
                  layoutId="setup-mode"
                />
                {config.answerMode === 'voice' && (
                  <p className="text-xs text-positive bg-emerald-50 dark:bg-emerald-950/10 dark:text-emerald-400 px-3 py-2.5 rounded-lg border border-emerald-100 dark:border-emerald-900/30 font-semibold mt-2">
                    Select the microphone to record and press it again to stop. Review the transcript before submitting.
                  </p>
                )}
              </div>


            </div>
          </motion.div>

          {/* ──────── RIGHT: Summary Card ──────── */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.25 }}
            className="lg:col-span-5 lg:sticky lg:top-24"
          >
            <div className="card-base !p-0 overflow-hidden">
              <div className="interview-summary">
                <div>
                  <span className="kicker">Your session</span>
                  <h2>{config.count} questions</h2>
                  <p>About {estimatedMinutes} minutes</p>
                </div>
                <Image src="/landing/interview-coach.webp" width={144} height={115} alt="" unoptimized />
              </div>

              {/* Summary details */}
              <div className="p-6 space-y-5">
                <div className="space-y-3">
                  {[
                    { label: 'Role', value: config.role },
                    { label: 'Type', value: config.questionType },
                    { label: 'Difficulty', value: config.difficulty },
                    { label: 'Mode', value: config.answerMode === 'voice' ? 'Voice + Type' : 'Type Answer' },
                  ].map(row => (
                    <div key={row.label} className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0">
                      <span className="text-xs font-semibold text-muted-foreground">{row.label}</span>
                      <span className="text-sm font-bold text-slate-800 dark:text-slate-200">{row.value}</span>
                    </div>
                  ))}
                </div>

                <GradientButton fullWidth size="lg" onClick={() => startInterview()}>
                  Start interview →
                </GradientButton>

                <p className="text-center text-[11px] text-muted-foreground font-medium">
                  Your session can be paused and resumed anytime.
                </p>
              </div>
            </div>
          </motion.div>
        </div>
        {renderModal()}
      </div>
    );
  }

  /* ── INTERVIEW ACTIVE PHASE ── */
  if (phase === 'interview') {
    const activeQ = questions[currentIdx];
    const qText = typeof activeQ === 'string' ? activeQ : activeQ?.text || '';
    const qCategory = typeof activeQ === 'string' ? 'Technical' : activeQ?.category || 'Technical';
    const qDifficulty = typeof activeQ === 'string' ? 'Medium' : activeQ?.difficulty || 'Medium';

    const mins = Math.floor(timeLeft / 60);
    const secs = timeLeft % 60;
    const timerClass = timeLeft < 30 ? 'text-negative animate-pulse' : 'text-slate-600 dark:text-muted-foreground';

    // Analytics score trends
    const rawTrend = analytics?.scoreTrend || [];
    const chartData = rawTrend.slice(-6).map((s, idx) => ({
      name: `S${idx + 1}`,
      score: s.score || s.avgScore || 0
    }));


    
    // Live feedback stats from last evaluated response
    const lastEv = evaluations[evaluations.length - 1] || {};
    const liveClarity = lastEv.communicationClarity || 0;
    const liveTech = lastEv.conceptUnderstanding || 0;
    const liveComm = lastEv.problemSolvingApproach || 0;

    const sessionScore = evaluations.length > 0
      ? Math.round(evaluations.reduce((acc, curr) => acc + (curr.score || 0), 0) / evaluations.length)
      : 0;

    return (
      <div className="space-y-6">
        {/* Header banner */}
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-white leading-tight">Active Interview Round</h2>
            <p className="text-muted-foreground text-xs font-semibold">
              Role: {config.role} · Mode: {config.answerMode === 'voice' ? 'Voice Transcription' : 'Keyboard Typing'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-muted-foreground">
              Question {currentIdx + 1} of {questions.length}
            </span>
            <div className={cn("font-mono text-sm font-bold px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm", timerClass)}>
              ⏱️ {mins}:{secs.toString().padStart(2, '0')}
            </div>
          </div>
        </div>

        {/* Bento Columns */}
        <div className="grid grid-cols-12 gap-6">
          {/* Left Column (Question & Answers) */}
          <div className="col-span-12 lg:col-span-8 space-y-5">
            {/* Header controls inside active UI */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <select
                disabled
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-sm font-semibold text-muted-foreground bg-slate-50 dark:bg-slate-900 focus:outline-none"
              >
                <option>{config.role}</option>
              </select>
              <div className="flex gap-1.5 w-full sm:w-auto">
                {DIFFICULTIES.map(d => (
                  <button
                    key={d}
                    disabled
                    className={cn(
                      "flex-1 sm:flex-initial px-4 py-2 rounded-lg text-sm font-semibold transition-all border",
                      qDifficulty === d
                        ? "text-white border-transparent"
                        : "text-muted-foreground bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800"
                    )}
                    style={{
                      background: qDifficulty === d ? 'linear-gradient(135deg, #3b82f6, #a855f7)' : undefined
                    }}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            {/* Question Console Card */}
            <Card 
              className="!border-l-4" 
              style={{
                borderLeftColor: '#4f46e5'
              }}
            >
              <div className="text-[10px] font-black uppercase text-muted-foreground tracking-[0.08em] mb-2.5">
                {qCategory} — Question {currentIdx + 1}
              </div>
              <p className="text-base text-[#0f172a] dark:text-slate-100 font-bold leading-relaxed">
                {qText}
              </p>
            </Card>

            {/* Scrollable Conversation Logs */}
            {chatHistory.length > 2 && (
              <div className="border border-slate-200/60 dark:border-slate-800 bg-white/40 dark:bg-slate-950/20 rounded-2xl p-4 max-h-[180px] overflow-y-auto space-y-3">
                <span className="text-[9px] font-black text-muted-foreground uppercase tracking-widest block border-b border-slate-100 dark:border-slate-800 pb-1.5 mb-2">
                  Conversation Log
                </span>
                {chatHistory.slice(1, -1).map((msg, i) => {
                  if (msg.sender === 'user') {
                    return (
                      <div key={i} className="flex justify-end text-xs">
                        <span className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold px-3 py-1.5 rounded-xl rounded-tr-none max-w-[85%]">
                          {msg.text}
                        </span>
                      </div>
                    );
                  }
                  if (msg.sender === 'system-evaluation') {
                    return (
                      <div key={i} className="text-[11px] font-semibold text-muted-foreground bg-slate-50/50 dark:bg-slate-900/30 border border-slate-100 dark:border-slate-850 p-2 rounded-xl">
                        AI Score: <strong className="text-indigo-500">{msg.score}/100</strong>. Feedback: {msg.feedback}
                      </div>
                    );
                  }
                  return (
                    <div key={i} className="flex gap-2 items-start text-xs">
                      <span className="font-extrabold text-info-strong shrink-0">AI:</span>
                      <p className="text-slate-600 dark:text-muted-foreground font-medium leading-relaxed">{msg.text}</p>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
            )}

            {/* Answer Typing Area */}
            <div className="relative">
              <Textarea
                aria-label="Interview answer" placeholder="Type your response here. Include a practical example."
                value={answer}
                onChange={e => setAnswer(e.target.value)}
                disabled={evaluating}
                className="w-full min-h-[160px] p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-[#0f172a] dark:text-slate-200 leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
              {config.answerMode === 'voice' && (
                <button
                  onClick={listening ? stopListening : startListening}
                  disabled={transcribing || evaluating}
                  className={cn(
                    "absolute bottom-4 right-4 w-9 h-9 rounded-full flex items-center justify-center transition-all shadow-md text-white shrink-0",
                    transcribing ? "bg-amber-550 cursor-wait" : listening ? "bg-red-500 hover:bg-red-600 animate-pulse" : "bg-[#3b82f6] hover:bg-[#2563eb]"
                  )}
                  title={transcribing ? "Transcribing voice..." : listening ? "Stop recording" : "Record audio responses"}
                >
                  <Mic size={16} />
                </button>
              )}
            </div>

            {/* Action Panel */}
            <div className="flex items-center gap-3 flex-wrap">
              <GradientButton 
                onClick={() => submitAnswer(false)} 
                disabled={!answer.trim() || evaluating}
              >
                {evaluating ? 'Evaluating...' : 'Submit Answer'}
              </GradientButton>
              <button
                onClick={() => submitAnswer(true)}
                disabled={evaluating}
                className="px-5 py-2.5 rounded-xl text-sm font-semibold text-muted-foreground border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-550/5 transition-colors"
              >
                Skip
              </button>
              <button 
                onClick={() => showModal({
                  title: 'STAR Method Tip',
                  message: 'Describe the Situation, the Task, the Action you took, and the final Result.',
                  type: 'info',
                  confirmText: 'Got it'
                })}
                className="px-5 py-2.5 rounded-xl text-sm font-semibold text-caution bg-amber-50 dark:bg-amber-950/10 dark:text-amber-400 border border-amber-100 dark:border-amber-900/30 hover:bg-amber-100/50 transition-colors"
              >
                Hint
              </button>
              <button 
                onClick={endSession}
                disabled={evaluating}
                className="px-5 py-2.5 rounded-xl text-sm font-semibold text-negative bg-red-50 dark:bg-red-950/10 dark:text-red-400 border border-red-100 dark:border-red-900/30 hover:bg-red-100/50 transition-colors"
              >
                End Session
              </button>
            </div>

            {/* Horizontal progress */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
                <span>Question {currentIdx + 1} of {questions.length}</span>
                <span>{Math.round(((currentIdx + 1) / questions.length) * 100)}%</span>
              </div>
              <ProgressBar label="Interview progress" value={Math.round(((currentIdx + 1) / questions.length) * 100)} gradient />
            </div>

            {/* Pro Tip Card */}
            <Card>
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/20 flex items-center justify-center flex-shrink-0">
                  <Lightbulb size={16} className="text-caution" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-[#0f172a] dark:text-white mb-1">
                    {focus?.name || 'Pro Tip'}
                  </h4>
                  <p className="text-xs text-muted-foreground leading-relaxed font-semibold">
                    {focus?.tip || 'Structure answers using the STAR format (Situation, Task, Action, Result) to maximize depth and clarity ratings.'}
                  </p>
                </div>
              </div>
            </Card>
          </div>

          {/* Right Column (Feedback & Stats) */}
          <div className="col-span-12 lg:col-span-4 space-y-5">
            {/* Live AI Feedback */}
            <Card>
              <h3 className="text-base font-bold text-[#0f172a] dark:text-white mb-4">
                Live AI Feedback
              </h3>
              <div className="space-y-3.5">
                <DimBar label="Clarity" value={liveClarity} color="var(--meter-green)" />
                <DimBar label="Technical Accuracy" value={liveTech} color="var(--meter-amber)" />
                <DimBar label="Communication" value={liveComm} color="var(--meter-green)" />
              </div>
              <p className="mt-4 text-[13px] text-muted-foreground italic leading-relaxed font-semibold">
                {lastEv.feedback ? `"${lastEv.feedback.slice(0, 72)}..."` : '"Answer questions to receive instant feedback score breakdowns."'}
              </p>
            </Card>

            {/* Session Stats */}
            <Card>
              <h3 className="text-sm font-bold text-[#0f172a] dark:text-white mb-3">
                Session Stats
              </h3>
              <div className="flex gap-2">
                {[
                  { label: 'Answered', value: `${evaluations.length}`, color: 'var(--meter-blue)' },
                  { label: 'Skipped', value: `${evaluations.filter(e => e.sentiment === 'No Answer').length}`, color: 'var(--copy)' },
                  { label: 'Avg Score', value: `${sessionScore}`, color: 'var(--meter-purple)' },
                ].map((s) => (
                  <div
                     key={s.label}
                     className="flex-1 text-center py-2.5 rounded-xl border border-slate-200/60 dark:border-slate-800 bg-white/40 dark:bg-slate-900/10"
                  >
                    <div className="text-lg font-extrabold" style={{ color: s.color }}><CountUp value={s.value} /></div>
                    <div className="text-[10px] font-bold uppercase text-muted-foreground tracking-wide mt-0.5">{s.label}</div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Voice Mode Toggler */}
            <Card className="!py-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#0f172a] dark:text-white">
                  Input Mode
                </span>
                <div className="flex items-center bg-slate-100 dark:bg-slate-900 rounded-lg p-0.5">
                  <button
                    onClick={() => setConfig({ ...config, answerMode: 'text' })}
                    className={cn(
                      "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-all shrink-0",
                      config.answerMode === 'text' 
                        ? 'bg-white dark:bg-slate-800 text-brand shadow-xs'
                        : 'text-muted-foreground'
                    )}
                  >
                    <Type size={13} /> Text
                  </button>
                  <button
                    onClick={() => setConfig({ ...config, answerMode: 'voice' })}
                    className={cn(
                      "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-all shrink-0",
                      config.answerMode === 'voice' 
                        ? 'bg-white dark:bg-slate-800 text-brand shadow-xs'
                        : 'text-muted-foreground'
                    )}
                  >
                    <Mic size={13} /> Voice
                  </button>
                </div>
              </div>
            </Card>

            {/* Historical Score trend chart */}
            <Card>
              <h3 className="text-sm font-bold text-[#0f172a] dark:text-white mb-3">
                Past interview scores
              </h3>
              {!chartData.length ? <EmptyState compact title="No score history yet" description="Finish a round to see your scores." /> : <div className="h-32 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 5, right: 0, left: -32, bottom: 0 }}>
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: 'var(--copy)' }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: 'var(--copy)' }} domain={[0, 100]} />
                    <Tooltip cursor={{ fill: 'rgba(99,102,241,0.03)' }} />
                    <Bar isAnimationActive={!reduceMotion} dataKey="score" fill="var(--meter-purple)" radius={[4, 4, 4, 4]} maxBarSize={14} />
                  </BarChart>
                </ResponsiveContainer>
              </div>}
            </Card>
          </div>
        </div>
        {renderModal()}
      </div>
    );
  }

  /* ── RESULTS SCORECARD PHASE ── */
  if (phase === 'results' && summary) {
    const safe = evaluations.filter(e => e.conceptUnderstanding != null);
    const avg = key => safe.length ? Math.round(safe.reduce((a, b) => a + (b[key] || 0), 0) / safe.length) : 0;
    const gradeColor = {
      'A+': 'text-positive',
      'A': 'text-positive',
      'B': 'text-brand',
      'C': 'text-caution',
      'D': 'text-orange-400',
      'F': 'text-negative'
    }[summary.grade] || 'text-muted-foreground';
    const allTopics = [...new Set(evaluations.flatMap(e => e.suggestedTopics || []))];
    
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight mb-1">Interview scorecard</h1>
            <p className="text-muted-foreground text-sm font-semibold">Detailed diagnostic report for {config.role}</p>
          </div>
          <div className="flex gap-2.5">
            <button
              onClick={() => generateReport(questions, evaluations, summary, config.role)}
              className="px-4 py-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-muted-foreground rounded-xl text-xs font-bold hover:bg-slate-50"
            >
              Download Report
            </button>
            <GradientButton size="sm" onClick={reset}>
              Try Again →
            </GradientButton>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
          {[
            { v: `${summary.avgScore}%`, l: 'Avg Score', cn: 'text-indigo-500' },
            { v: summary.grade, l: 'Grade', cn: gradeColor },
            { v: `${summary.answeredQuestions}/${summary.totalQuestions}`, l: 'Answered', cn: 'text-info-strong' },
            { v: summary.passed ? 'PASSED' : 'FAILED', l: 'Result', cn: summary.passed ? 'text-positive' : 'text-negative' },
            { v: `${Math.floor((summary.totalTimeSpent || 0) / 60)}m`, l: 'Time Spent', cn: 'text-brand' }
          ].map(s => (
            <Card key={s.l} className="!p-4 text-center">
              <div className={cn("text-xl font-extrabold", s.cn)}><CountUp value={s.v} /></div>
              <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide mt-1">{s.l}</div>
            </Card>
          ))}
        </div>

        {/* Score split cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Card>
            <h3 className="font-bold text-slate-800 dark:text-white mb-4 text-sm">Performance Dimensions</h3>
            <DimBar label="Concept Understanding" value={avg('conceptUnderstanding')} color="var(--meter-blue)" />
            <DimBar label="Communication Clarity" value={avg('communicationClarity')} color="var(--meter-green)" />
            <DimBar label="Real-World Application" value={avg('realWorldApplication')} color="var(--meter-amber)" />
            <DimBar label="Problem-Solving" value={avg('problemSolvingApproach')} color="var(--meter-amber)" />
          </Card>
          
          <Card>
            <h3 className="font-bold text-slate-800 dark:text-white mb-4 text-sm">Recommended Study Topics</h3>
            {allTopics.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {allTopics.map(t => (
                  <span key={t} className="px-2.5 py-1 bg-[#eff6ff] dark:bg-[rgba(59,130,246,0.15)] border border-blue-200/50 rounded-full text-xs text-info-strong font-bold uppercase tracking-wider">
                    {t}
                  </span>
                ))}
              </div>
            ) : (
              <EmptyState compact title="No study recommendations yet" />
            )}
          </Card>
        </div>

        {/* Breakdown Accordion */}
        <div className="space-y-4">
          <h3 className="font-bold text-slate-800 dark:text-white text-base">Question Breakdown</h3>
          <div className="space-y-3">
            {questions.map((q, i) => (
              <QuestionCard key={i} q={q.text || q} ev={evaluations[i] || {}} index={i} />
            ))}
          </div>
        </div>
        {renderModal()}
      </div>
    );
  }

  return null;
}
