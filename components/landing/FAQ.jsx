import Link from 'next/link';
import { Plus } from 'lucide-react';
import { PLAN_LIMITS } from '@/lib/plans';

const { free, elite } = PLAN_LIMITS;

const questions = [
  ['Can I practice for free?', 'Yes. The free plan includes ' + free.interviewsPerMonth + ' mock interviews and ' + free.resumeAnalysesPerMonth + ' resume analyses per month, plus ' + free.coachMessagesPerDay + ' messages with the AI coach each day. No credit card is required.'],
  ['What kinds of interviews can I practice?', 'You can practice technical, behavioral and system design questions. Choose a role and difficulty when you set up a mock interview.'],
  ['Do I need a microphone?', 'No. You can type your answers or use your microphone for spoken practice. You can also switch to text if you prefer.'],
  ['How does the feedback work?', 'PrepEdge evaluates each response and suggests ways to improve it. Review your scorecard at the end of a round or revisit past sessions from your history.'],
  ['Can I practice with a human interviewer?', 'Yes. With Elite you can browse experts and book a time that suits you. Expert sessions are paid separately and include a ' + elite.expertSessionDiscountPct + '% discount for Elite members.'],
];

export function QuestionList({ items }) {
  return <div className="question-list">{items.map(([q, a]) => (
    <details key={q}><summary>{q}<Plus size={21} /></summary><p>{a}</p></details>
  ))}</div>;
}

export function FAQ() {
  return (
    <section id="faq" className="wrap section-block faq-layout">
      <div>
        <span className="kicker">FAQ</span>
        <h2>Got <em>questions?</em></h2>
        <p>We’re here to help. <Link className="text-link" href="/contact">Get in touch</Link></p>
      </div>
      <QuestionList items={questions} />
    </section>
  );
}
