import Link from 'next/link';
import { DEMO, MAIN_SITE } from '@/lib/demo/mode';
import LogoIcon from './logo-icon';

export default function LogoMark({ size = 40, href = DEMO ? MAIN_SITE : '/', noLink = false, compact = false }) {
  const mark = (
    <span className="wordmark" style={{ fontSize: size * 0.68 }}>
      <LogoIcon size={size} />
      {!compact && 'PrepEdge'}
    </span>
  );
  return noLink ? mark : <Link href={href} aria-label="PrepEdge home" className="inline-flex shrink-0">{mark}</Link>;
}
