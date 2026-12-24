import { DEMO, MAIN_SITE } from '@/lib/demo/mode';

/** Stands at the top of a form that can't be sent in the demo, so nobody fills it in for nothing. */
export function DemoNote({ children = 'Sending is switched off in the demo.' }) {
  if (!DEMO) return null;
  return <p className="demo-note">{children} <a href={MAIN_SITE + '/signup'}>Create a free account</a> to use this.</p>;
}
