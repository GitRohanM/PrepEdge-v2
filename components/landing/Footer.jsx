import Link from 'next/link';
import Logo from '@/components/ui/logo';

const groups = {
  Practice: [['Mock interviews', '/dashboard/interview'], ['Resume analysis', '/dashboard/resume'], ['AI coach', '/dashboard/coach'], ['Study plans', '/dashboard/study-plan'], ['Analytics', '/dashboard/analytics']],
  Explore: [['How it works', '/#how-it-works'], ['Pricing', '/#pricing'], ['For interviewers', '/#for-interviewers'], ['For companies', '/#for-companies'], ['Resources', '/dashboard/resources'], ['Community', '/dashboard/community']],
  Help: [['FAQ', '/#faq'], ['Contact', '/contact'], ['Privacy policy', '/privacy'], ['Terms of service', '/terms']],
};

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap footer-grid">
        <div>
          <Logo size={36} />
          <p>Practice for the job you want.</p>
          <a href="mailto:prepedge.app@gmail.com">prepedge.app@gmail.com</a>
        </div>
        {Object.entries(groups).map(([title, links]) => (
          <div key={title}><h3>{title}</h3>{links.map(([name, href]) => <Link key={name} href={href}>{name}</Link>)}</div>
        ))}
      </div>
      <div className="wrap copyright">© {new Date().getFullYear()} PrepEdge Technologies Pvt. Ltd.</div>
    </footer>
  );
}
