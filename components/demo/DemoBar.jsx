import { MAIN_SITE } from '@/lib/demo/mode';

/** Shown above every workspace on the demo site. */
export function DemoBar({ roleName }) {
  return (
    <p className="demo-bar">
      <span><b>Demo</b> as {roleName.toLowerCase()}, with made-up data</span>
      <a href="/demo">Switch role</a>
      <a href={MAIN_SITE}>Main site</a>
      <a href={MAIN_SITE + '/signup'}>Create a free account</a>
    </p>
  );
}
