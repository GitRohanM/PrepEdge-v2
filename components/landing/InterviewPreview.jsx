import Image from 'next/image';
import { Mic, Sparkles, Timer } from 'lucide-react';

const levels = [14, 26, 17, 35, 52, 30, 69, 92, 63, 38, 49, 24, 15, 41, 66, 52, 74, 40, 21, 30, 14, 36, 73, 96, 68, 85, 50, 26, 40, 18, 28, 61, 76, 51, 34, 21, 41, 25, 14];

export function Waveform() {
  return (
    <span className="voice-wave" aria-hidden="true">
      {levels.map((height, i) => (
        <i key={i} style={{ height: height + '%', animationDelay: -(i % 7) * 0.12 + 's' }} />
      ))}
    </span>
  );
}

export function InterviewPreview() {
  return (
    <aside className="interview-preview" aria-label="Sample mock interview">
      <svg className="preview-star" viewBox="0 0 72 76" aria-hidden="true">
        <path d="M38 3Q39 33 68 37Q41 40 36 73Q31 43 3 38Q29 34 38 3Z" fill="var(--sun)" stroke="var(--stroke)" strokeWidth="3.5" strokeLinejoin="round" />
      </svg>
      <div className="interview-window">
        <div className="preview-title">
          <span className="window-dots" aria-hidden="true"><i /><i /><i /></span>
          Mock interview
          <span>Demo</span>
        </div>
        <div className="preview-body">
          <div className="preview-meta">
            <b>Frontend Engineer</b>
            <span><Timer size={15} aria-hidden="true" /> 02:18</span>
          </div>
          <h2>How did you improve page load time?</h2>
          <div className="preview-response">
            <Image src="/landing/interview-coach.webp" width={235} height={188} loading="eager" unoptimized
              alt="A candidate wearing headphones at a laptop" />
            <div>
              <div className="preview-audio"><Mic size={18} aria-hidden="true" /><Waveform /></div>
              <h3><i aria-hidden="true" /> Live transcript</h3>
              <p>I lazy-loaded images below the fold and cut load time from four seconds to two.</p>
            </div>
          </div>
        </div>
      </div>
      <div className="preview-feedback">
        <div className="answer-score"><b>86</b><span>/100</span></div>
        <div>
          <h3><Sparkles size={17} aria-hidden="true" /> AI feedback</h3>
          <p>Clear impact. Add how you measured the improvement.</p>
        </div>
      </div>
    </aside>
  );
}
