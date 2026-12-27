import { DEMO } from '@/lib/demo/mode';

const site = (process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');

/** The public pages, for search engines. The demo has none, because search results should lead to the real site. */
export default function sitemap() {
  return DEMO ? [] : ['', '/pricing', '/contact', '/signup', '/login', '/privacy', '/terms'].map(path => ({ url: site + (path || '/') }));
}
