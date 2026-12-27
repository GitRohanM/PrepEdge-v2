import { DEMO } from '@/lib/demo/mode';

const site = (process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');

/** Previews of shared links obey this too, so the demo stays open. Its pages say "noindex" themselves (app/layout.js). */
export default function robots() {
  return { rules: { userAgent: '*', allow: '/', disallow: '/api/' }, ...(!DEMO && { sitemap: site + '/sitemap.xml' }) };
}
