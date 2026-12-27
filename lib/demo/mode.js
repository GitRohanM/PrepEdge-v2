// The demo is the same app on its own address, with its own database of made-up people.
export const DEMO = process.env.NEXT_PUBLIC_DEMO_MODE === '1';

/** On the main site: where the demo lives. Empty hides every link to it. */
const demoSite = (process.env.NEXT_PUBLIC_DEMO_URL || '').replace(/\/+$/, '');
export const DEMO_LINK = DEMO ? '/demo' : demoSite && demoSite + '/demo';

/** In the demo: where a visitor can make a real account. */
export const MAIN_SITE = (process.env.NEXT_PUBLIC_MAIN_SITE || 'https://prepedge-v2.vercel.app').replace(/\/+$/, '');

/** What the server says to a change that visitors can't make (lib/demo/rules.js). Nothing broke, so it isn't shown in red. */
export const DEMO_REFUSAL = 'This is the demo, so changes here aren’t saved.';
export const problemClass = message => message === DEMO_REFUSAL ? 'form-error is-demo' : 'form-error';

/** The two scores in every new demo student's latest round. The entrance announces them. */
export const SAMPLE_SCORES = [58, 83];

export const DEMO_ROLES = [
  { role: 'student', name: 'Student', detail: 'Practice an interview, get a score, answer again and watch your own dashboard change.' },
  { role: 'interviewer', name: 'Interviewer', detail: 'See booking requests, upcoming sessions, services and open times.' },
  { role: 'company', name: 'Company', detail: 'Follow applicants through each hiring stage and see how far they get.' },
  { role: 'admin', name: 'Admin', detail: 'Check platform numbers, approvals, content and the activity log.' },
];
