// The demo is the same app on its own address, with its own database of made-up people.
export const DEMO = process.env.NEXT_PUBLIC_DEMO_MODE === '1';

/** On the main site: where the demo lives. Empty hides every link to it. */
const demoSite = (process.env.NEXT_PUBLIC_DEMO_URL || '').replace(/\/+$/, '');
export const DEMO_LINK = DEMO ? '/demo' : demoSite && demoSite + '/demo';

/** In the demo: where a visitor can make a real account. */
export const MAIN_SITE = (process.env.NEXT_PUBLIC_MAIN_SITE || 'https://prepedge-v2.vercel.app').replace(/\/+$/, '');

export const DEMO_ROLES = [
  { role: 'student', name: 'Student', detail: 'Practice an interview, get a score, answer again and watch your own dashboard change.', open: 'You get your own copy. Your practice is kept for a day.' },
  { role: 'interviewer', name: 'Interviewer', detail: 'See booking requests, upcoming sessions, services and open times.', open: 'Look around. Changes are switched off.' },
  { role: 'company', name: 'Company', detail: 'Follow applicants through each hiring stage and see how far they get.', open: 'Look around. Changes are switched off.' },
  { role: 'admin', name: 'Admin', detail: 'Check platform numbers, approvals, content and the activity log.', open: 'Look around. Changes are switched off.' },
];
