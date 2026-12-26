import Link from 'next/link';
import { Github, Linkedin } from 'lucide-react';
import Logo from '@/components/ui/logo';
import { Year } from './Year';

const groups = {
  Practice: [['Mock interviews', '/dashboard/interview'], ['Resume analysis', '/dashboard/resume'], ['AI coach', '/dashboard/coach'], ['Study plans', '/dashboard/study-plan'], ['Analytics', '/dashboard/analytics']],
  Explore: [['How it works', '/#how-it-works'], ['Pricing', '/#pricing'], ['For interviewers', '/#for-interviewers'], ['For companies', '/#for-companies'], ['Resources', '/dashboard/resources'], ['Community', '/dashboard/community']],
  Help: [['FAQ', '/#faq'], ['Contact', '/contact'], ['Privacy policy', '/privacy'], ['Terms of service', '/terms']],
};

// The icon library has no X logo.
const XLogo = props => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...props}><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg>
);

const profiles = [
  ['GitHub', 'https://github.com/GitRohanM', Github],
  ['LinkedIn', 'https://www.linkedin.com/in/rohan-manav-668398330/', Linkedin],
  ['X', 'https://x.com/manav_rohann', XLogo],
];

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap footer-grid">
        <div>
          <Logo size={36} />
          <p>Built by Rohan Manav</p>
          <a className="text-link" href="https://github.com/GitRohanM/PrepEdge-v2" target="_blank" rel="noopener noreferrer">View source on GitHub<span className="sr-only"> (opens in a new tab)</span></a>
          <a href="mailto:prepedge.app@gmail.com">prepedge.app@gmail.com</a>
          <ul className="footer-profiles">
            {profiles.map(([name, href, Icon]) => <li key={name}><a href={href} target="_blank" rel="noopener noreferrer" aria-label={name + ' (opens in a new tab)'}><Icon width={20} height={20} aria-hidden="true" /></a></li>)}
          </ul>
        </div>
        {Object.entries(groups).map(([title, links]) => (
          <div key={title}><h3>{title}</h3>{links.map(([name, href]) => <Link key={name} href={href}>{name}</Link>)}</div>
        ))}
      </div>
      <div className="wrap copyright">© <Year /> PrepEdge</div>
    </footer>
  );
}
