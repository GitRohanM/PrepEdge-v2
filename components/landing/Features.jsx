import { AudioLines, FileSearch, MessagesSquare, CalendarCheck, Map, ChartNoAxesCombined } from 'lucide-react';

const tools = [
  [AudioLines, 'AI mock interviews', 'Choose a role and difficulty. Answer questions by voice or text and get feedback after each one.', '#dbbaff'],
  [FileSearch, 'Resume analysis', 'Upload your resume to check how well it matches a job and spot skills or keywords you missed.', '#ffe088'],
  [MessagesSquare, 'AI coach', 'Ask for an example, unpack a tricky concept, or work through a follow-up question.', '#a7ebc6'],
  [Map, 'Personal study plans', 'Turn a target role and your available time into a day-by-day practice schedule.', '#ffc4a6'],
  [ChartNoAxesCombined, 'Progress tracking', 'See how your scores change across mock interviews and find the skills that need attention.', '#b5dbff'],
  [CalendarCheck, 'Expert interviews', 'Book a one-on-one practice session with an interviewer and get a second perspective.', '#f4bde5'],
];

export function Features() {
  return (
    <section className="wrap section-block" id="features">
      <div className="section-heading">
        <span className="kicker">Your prep toolkit</span>
        <h2>From first draft to <em>final round.</em></h2>
      </div>
      <div className="tool-grid">
        {tools.map(([Icon, name, detail, color]) => (
          <article key={name}>
            <span className="sticker" style={{ background: color }}><Icon size={27} /></span>
            <h3>{name}</h3><p>{detail}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
