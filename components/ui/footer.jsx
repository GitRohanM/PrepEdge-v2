import Link from 'next/link';

const FooterLink = ({ href, children, external }) =>
  external ? (
    <a href={href} target="_blank" rel="noopener noreferrer"
      style={{ color:'rgba(148,163,184,0.7)', fontSize:13, textDecoration:'none', transition:'color 0.15s' }}
      onMouseEnter={e=>(e.currentTarget.style.color='#c4b5fd')}
      onMouseLeave={e=>(e.currentTarget.style.color='rgba(148,163,184,0.7)')}>
      {children}
    </a>
  ) : (
    <Link href={href}
      style={{ color:'rgba(148,163,184,0.7)', fontSize:13, textDecoration:'none', transition:'color 0.15s' }}
      onMouseEnter={e=>(e.currentTarget.style.color='#c4b5fd')}
      onMouseLeave={e=>(e.currentTarget.style.color='rgba(148,163,184,0.7)')}>
      {children}
    </Link>
  );

const SocialBtn = ({ href, label, children }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label}
    style={{ width:34, height:34, borderRadius:9, border:'1px solid rgba(255,255,255,0.1)', display:'flex', alignItems:'center', justifyContent:'center', color:'rgba(148,163,184,0.6)', transition:'all 0.18s', textDecoration:'none', flexShrink:0, background:'rgba(255,255,255,0.04)' }}
    onMouseEnter={e=>{ e.currentTarget.style.borderColor='rgba(108,71,255,0.6)'; e.currentTarget.style.color='#c4b5fd'; e.currentTarget.style.background='rgba(108,71,255,0.15)'; e.currentTarget.style.boxShadow='0 0 12px rgba(108,71,255,0.3)'; }}
    onMouseLeave={e=>{ e.currentTarget.style.borderColor='rgba(255,255,255,0.1)'; e.currentTarget.style.color='rgba(148,163,184,0.6)'; e.currentTarget.style.background='rgba(255,255,255,0.04)'; e.currentTarget.style.boxShadow='none'; }}>
    {children}
  </a>
);

export default function Footer() {
  const cols = [
    {
      title: 'Product',
      links: [
        { label:'Mock Interview',   href:'/dashboard/interview' },
        { label:'Resume Analyser',  href:'/dashboard/resume' },
        { label:'AI Coach',         href:'/dashboard/coach' },
        { label:'Study Plans',      href:'/dashboard/study-plan' },
        { label:'Analytics',        href:'/dashboard/analytics' },
        { label:'Job Board',        href:'/dashboard/jobs' },
      ],
    },
    {
      title: 'Company',
      links: [
        { label:'About',            href:'/contact' },
        { label:'Contact Us',       href:'/contact' },
        { label:'Blog',             href:'/dashboard/community' },
        { label:'Careers',          href:'/contact?type=Collaboration&subject=Careers' },
        { label:'Privacy Policy',   href:'/privacy' },
        { label:'Terms of Service', href:'/terms' },
      ],
    },
    {
      title: 'Resources',
      links: [
        { label:'Documentation',    href:'/dashboard/resources' },
        { label:'API',              href:'/dashboard' },
        { label:'Community',        href:'/dashboard/community' },
        { label:'Status',           href:'/api/health' },
      ],
    },
  ];

  return (
    <footer style={{ background:'linear-gradient(180deg, #080c18 0%, #0a0e1e 100%)', borderTop:'1px solid rgba(108,71,255,0.15)', position:'relative', overflow:'hidden' }}>
      {/* Top glow accent */}
      <div style={{ position:'absolute', top:0, left:0, right:0, height:1, background:'linear-gradient(90deg, transparent 0%, rgba(108,71,255,0.6) 30%, rgba(168,85,247,0.6) 70%, transparent 100%)', pointerEvents:'none' }}/>
      {/* Background orbs */}
      <div style={{ position:'absolute', top:'-30%', left:'10%', width:500, height:500, borderRadius:'50%', background:'radial-gradient(circle, rgba(108,71,255,0.06) 0%, transparent 65%)', pointerEvents:'none' }}/>
      <div style={{ position:'absolute', bottom:'-20%', right:'5%', width:400, height:400, borderRadius:'50%', background:'radial-gradient(circle, rgba(168,85,247,0.05) 0%, transparent 65%)', pointerEvents:'none' }}/>

      {/* Contact + HQ banner */}
      <div style={{ background:'rgba(255,255,255,0.02)', borderBottom:'1px solid rgba(255,255,255,0.05)', padding:'36px 0', position:'relative' }}>
        <div className="container">
          <div className="footer-contact-grid" style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:32 }}>
            {/* Address */}
            <div style={{ display:'flex', gap:14, alignItems:'flex-start' }}>
              <div style={{ width:40, height:40, borderRadius:11, background:'rgba(108,71,255,0.15)', border:'1px solid rgba(108,71,255,0.25)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, fontSize:18 }}>
                🏢
              </div>
              <div>
                <div style={{ fontSize:12, fontWeight:700, color:'rgba(108,71,255,0.8)', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:5 }}>Headquarters</div>
                <div style={{ fontSize:14, fontWeight:600, color:'rgba(255,255,255,0.85)', lineHeight:1.6 }}>PrepEdge Technologies Pvt. Ltd.</div>
                <div style={{ fontSize:13, color:'rgba(148,163,184,0.6)', lineHeight:1.7 }}>4th Floor, Tech Hub, Sector 62<br/>Noida, Uttar Pradesh – 201301<br/>India</div>
              </div>
            </div>

            {/* Contact */}
            <div style={{ display:'flex', gap:14, alignItems:'flex-start' }}>
              <div style={{ width:40, height:40, borderRadius:11, background:'rgba(34,197,94,0.12)', border:'1px solid rgba(34,197,94,0.2)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, fontSize:18 }}>
                📬
              </div>
              <div>
                <div style={{ fontSize:12, fontWeight:700, color:'rgba(34,197,94,0.8)', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:5 }}>Contact Us</div>
                <a href="mailto:prepedge.app@gmail.com" style={{ fontSize:13, color:'#c4b5fd', fontWeight:600, textDecoration:'none', display:'block', marginBottom:4, transition:'color 0.15s' }}
                  onMouseEnter={e=>e.currentTarget.style.color='#a78bfa'}
                  onMouseLeave={e=>e.currentTarget.style.color='#c4b5fd'}>prepedge.app@gmail.com</a>
                <a href="mailto:careers@prepedge.in" style={{ fontSize:13, color:'rgba(148,163,184,0.6)', textDecoration:'none', display:'block', marginBottom:4 }}>careers@prepedge.in</a>
                <a href="tel:+911800123456" style={{ fontSize:13, color:'rgba(148,163,184,0.6)', textDecoration:'none' }}>+91 1800-123-456 (Toll Free)</a>
              </div>
            </div>

            {/* Hours */}
            <div style={{ display:'flex', gap:14, alignItems:'flex-start' }}>
              <div style={{ width:40, height:40, borderRadius:11, background:'rgba(245,158,11,0.12)', border:'1px solid rgba(245,158,11,0.2)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, fontSize:18 }}>
                🕐
              </div>
              <div>
                <div style={{ fontSize:12, fontWeight:700, color:'rgba(245,158,11,0.8)', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:5 }}>Support Hours</div>
                <div style={{ fontSize:13, color:'rgba(148,163,184,0.6)', lineHeight:1.8 }}>
                  Mon – Fri: 9:00 AM – 6:00 PM IST<br/>
                  Sat: 10:00 AM – 2:00 PM IST<br/>
                  <span style={{ color:'#22c55e', fontWeight:600 }}>● Online 24/7 AI Support</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main footer */}
      <div style={{ padding:'52px 0 32px', position:'relative' }}>
        <div className="container">
          <div className="footer-links-grid" style={{ display:'grid', gridTemplateColumns:'1.6fr 1fr 1fr 1fr', gap:48, marginBottom:48 }}>
            {/* Brand */}
            <div>
              <Link href="/" style={{ display:'inline-flex', alignItems:'center', gap:8, textDecoration:'none', marginBottom:16 }}>
                <img
                  src="/logo-active.png?v=21"
                  alt="PrepEdge Logo"
                  className="logo-dark-fix"
                  style={{ width: 38, height: 38, objectFit: 'contain', flexShrink: 0, transform: 'translateY(-2px)', transition: 'filter 0.3s ease' }}
                />
                <span style={{ fontWeight:700, fontSize:16, color:'white', letterSpacing:'-0.02em' }}>PrepEdge</span>
              </Link>
              <p style={{ fontSize:13, color:'rgba(148,163,184,0.6)', lineHeight:1.78, maxWidth:255, marginBottom:20 }}>
                The AI-powered platform that helps you land your dream job through mock interviews, resume analysis, and personalised coaching.
              </p>

              {/* Social icons */}
              <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
                <SocialBtn href="mailto:prepedge.app@gmail.com" label="Email">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M24 5.457v13.909c0 .904-.732 1.636-1.636 1.636h-3.819V11.73L12 16.64l-6.545-4.91v9.273H1.636A1.636 1.636 0 0 1 0 19.366V5.457c0-2.023 2.309-3.178 3.927-1.964L5.455 4.64 12 9.548l6.545-4.91 1.528-1.145C21.69 2.28 24 3.434 24 5.457z"/>
                  </svg>
                </SocialBtn>
                <SocialBtn href="https://linkedin.com/company/prepedge" label="LinkedIn">
                  <svg width="16" height="16" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                  </svg>
                </SocialBtn>
                <SocialBtn href="https://twitter.com/prepedge" label="Twitter">
                  <svg width="15" height="15" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.74l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                  </svg>
                </SocialBtn>
                <SocialBtn href="https://github.com/GitRohanM/Interview-AI-Platform" label="GitHub">
                  <svg width="16" height="16" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"/>
                  </svg>
                </SocialBtn>
              </div>
            </div>

            {/* Link columns */}
            {cols.map(col => (
              <div key={col.title}>
                <div style={{ fontSize:12, fontWeight:700, color:'rgba(255,255,255,0.5)', letterSpacing:'0.08em', textTransform:'uppercase', marginBottom:16 }}>{col.title}</div>
                <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
                  {col.links.map(l => (
                    <FooterLink key={l.label} href={l.href}>{l.label}</FooterLink>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Bottom bar */}
          <div style={{ borderTop:'1px solid rgba(255,255,255,0.06)', paddingTop:24, display:'flex', justifyContent:'space-between', alignItems:'center', flexWrap:'wrap', gap:12 }}>
            <span style={{ fontSize:12, color:'rgba(148,163,184,0.4)' }}>© {new Date().getFullYear()} PrepEdge Technologies Pvt. Ltd. All rights reserved.</span>
            <div style={{ display:'flex', gap:20 }}>
              <FooterLink href="/privacy">Privacy Policy</FooterLink>
              <FooterLink href="/terms">Terms of Service</FooterLink>
              <FooterLink href="/contact">Contact</FooterLink>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
