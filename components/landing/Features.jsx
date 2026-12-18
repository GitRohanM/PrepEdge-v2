import { AudioLines, FileSearch, MessagesSquare, CalendarCheck, Map, ChartNoAxesCombined, Check, Mic, Sparkles } from 'lucide-react';
import { Waveform } from './InterviewPreview';

function AudioPreview() {
  return <div className="mini-audio"><Mic size={22} /><Waveform /><b>00:32</b></div>;
}

function ProgressPreview() {
  return (
    <div className="mini-progress">
      <b>82%</b>
      <div>{['Clarity', 'Depth'].map(name => <span key={name}>{name}<i /></span>)}</div>
    </div>
  );
}

function ResumePreview() {
  return <div className="mini-resume"><Check size={16} /> React <Check size={16} /> TypeScript</div>;
}

function CoachPreview() {
  return <div className="mini-coach"><Sparkles size={17} /> Try a concrete example.</div>;
}

function PlanPreview() {
  return <div className="mini-plan"><Check size={16} /> Day 1 <span>Arrays</span><i /> Day 2 <span>Trees</span></div>;
}

function ExpertPreview() {
  return <div className="mini-expert"><b>FRI<span>18</span></b>10:00 AM<span>30 min</span></div>;
}

const tools = [
  [AudioLines, 'AI mock interviews', 'Choose a role and difficulty. Answer by voice or text and get feedback on each response.', AudioPreview],
  [ChartNoAxesCombined, 'Progress tracking', 'Compare past scores and see which skills deserve another practice round.', ProgressPreview],
  [FileSearch, 'Resume analysis', 'Check your resume against a job and find missing skills or keywords.', ResumePreview],
  [MessagesSquare, 'AI coach', 'Ask for an example or work through a tricky follow-up question.', CoachPreview],
  [Map, 'Study plans', 'Turn your target role and available time into daily practice tasks.', PlanPreview],
  [CalendarCheck, 'Expert interviews', 'Book a paid, one-on-one session with an interviewer on Elite.', ExpertPreview],
];

export function Features() {
  return (
    <section className="wrap section-block" id="features" aria-labelledby="toolkit-title">
      <div className="section-heading">
        <span className="kicker">Your prep toolkit</span>
        <h2 id="toolkit-title">From first draft to <em>final round.</em></h2>
      </div>
      <div className="tool-grid">
        {tools.map(([Icon, name, detail, Preview]) => (
          <article key={name}>
            <span className="sticker" aria-hidden="true"><Icon size={24} /></span>
            <h3>{name}</h3><p>{detail}</p>
            <div className="tool-example" aria-hidden="true"><small>Example</small><Preview /></div>
          </article>
        ))}
      </div>
    </section>
  );
}
