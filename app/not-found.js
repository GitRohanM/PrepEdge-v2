import Link from 'next/link';
import Logo from '@/components/ui/logo';

export const metadata = { title: 'Page not found' };

export default function NotFound() {
  return <main className="status-page"><Logo /><span className="eyebrow">Error 404</span>
    <h1 className="public-title">Page <em>not found.</em></h1>
    <p>This link may be out of date.</p>
    <Link href="/" className="ink-button">Back to home</Link>
  </main>;
}
