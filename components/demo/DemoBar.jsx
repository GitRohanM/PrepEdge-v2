import { MAIN_SITE } from '@/lib/demo/mode';

/** Shown above every workspace on the demo site. */
export function DemoBar({ roleName }) {
  return (
    <div className="demo-bar" role="region" aria-label="Demo">
      <span><b>Demo</b> with made-up data. {roleName === 'Student' ? 'Practice works.' : 'Changes aren’t saved.'}</span>
      <a href="/demo">Switch role</a>
      <a href={MAIN_SITE}>Main site</a>
      <a href={MAIN_SITE + '/signup'}>Create account</a>
    </div>
  );
}
