import Link from 'next/link';
import { Sparkles } from 'lucide-react';

export const metadata = {
  title: 'Privacy Policy',
  description: 'PrepEdge Privacy Policy — how we collect, use, and protect your data.',
};

const Section = ({ title, children }) => (
  <div style={{ marginBottom: 36 }}>
    <h2 style={{ fontSize: 20, fontWeight: 700, color: '#111827', marginBottom: 12, letterSpacing: '-0.02em' }}>{title}</h2>
    <div style={{ fontSize: 15, color: '#4b5563', lineHeight: 1.8 }}>{children}</div>
  </div>
);

export default function PrivacyPage() {
  return (
    <div style={{ minHeight: '100vh', background: 'white', fontFamily: "'Inter', system-ui, sans-serif" }}>
      {/* Nav */}
      <nav style={{ height: 60, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 40px', borderBottom: '1px solid #f3f4f6' }}>
        <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: 8, textDecoration: 'none' }}>
          <img
            src="/logo-active.png?v=21"
            alt="PrepEdge Logo"
            className="logo-dark-fix"
            style={{ width: 30, height: 30, objectFit: 'contain', flexShrink: 0, transform: 'translateY(-2px)', transition: 'filter 0.3s ease' }}
          />
          <span style={{ fontWeight: 700, fontSize: 16, color: '#111827' }}>PrepEdge</span>
        </Link>
        <Link href="/" style={{ fontSize: 14, color: '#6b7280', textDecoration: 'none' }}>← Back to home</Link>
      </nav>

      {/* Content */}
      <div style={{ maxWidth: 760, margin: '0 auto', padding: '64px 32px' }}>
        <div style={{ marginBottom: 48 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 12px', borderRadius: 99, background: '#f0ecff', border: '1px solid #e0d8ff', color: '#6c47ff', fontSize: 12, fontWeight: 600, marginBottom: 16 }}>
            Last updated: March 2025
          </div>
          <h1 style={{ fontSize: 'clamp(28px, 4vw, 42px)', fontWeight: 900, color: '#0f0f1a', letterSpacing: '-0.04em', marginBottom: 16 }}>Privacy Policy</h1>
          <p style={{ fontSize: 16, color: '#6b7280', lineHeight: 1.75 }}>
            Your privacy matters to us. This policy explains how PrepEdge collects, uses, and safeguards your personal information.
          </p>
        </div>

        <Section title="1. Information We Collect">
          <p style={{ marginBottom: 12 }}>We collect information you provide directly, including:</p>
          <ul style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <li><strong>Account data:</strong> Name, email address, and password (hashed) when you register.</li>
            <li><strong>Profile data:</strong> Target role, experience level, skills, college, and profile photo (optional).</li>
            <li><strong>Interview data:</strong> Your answers, evaluation scores, and session history for feedback and analytics.</li>
            <li><strong>Resume data:</strong> Uploaded resumes are processed for analysis and not stored permanently.</li>
            <li><strong>Payment data:</strong> Processed through Razorpay. We do not store card details.</li>
          </ul>
        </Section>

        <Section title="2. How We Use Your Information">
          <ul style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <li>To provide and improve our AI interview preparation services.</li>
            <li>To personalise your study plans and coaching based on your performance history.</li>
            <li>To send account-related emails (verification, password reset, booking confirmations).</li>
            <li>To analyse platform usage and improve features.</li>
          </ul>
        </Section>

        <Section title="3. Data Sharing">
          <p>We do not sell your personal data. We share data only with:</p>
          <ul style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
            <li><strong>AI providers (Groq):</strong> Your interview answers are sent to Groq&apos;s LLaMA model for evaluation. Data is not retained by Groq beyond the API call.</li>
            <li><strong>Cloud storage (Cloudinary):</strong> Profile photos only.</li>
            <li><strong>Email providers (Resend):</strong> For transactional emails.</li>
            <li><strong>Payment processor (Razorpay):</strong> For payment processing only.</li>
          </ul>
        </Section>

        <Section title="4. Data Security">
          <p>We use industry-standard measures to protect your data, including encrypted connections (HTTPS), hashed passwords (bcrypt), and JWT-based authentication. Sensitive credentials are stored as encrypted environment secrets.</p>
        </Section>

        <Section title="5. Cookies & Sessions">
          <p>We use HTTP-only cookies for authentication sessions. No third-party tracking cookies are used.</p>
        </Section>

        <Section title="6. Your Rights">
          <p>You may request to view, correct, or delete your account data at any time by contacting us at <a href="mailto:privacy@prepedge.com" style={{ color: '#6c47ff' }}>privacy@prepedge.com</a>.</p>
        </Section>

        <Section title="7. Contact">
          <p>For privacy-related questions, contact us at <a href="/contact" style={{ color: '#6c47ff' }}>our contact page</a> or <a href="mailto:privacy@prepedge.com" style={{ color: '#6c47ff' }}>privacy@prepedge.com</a>.</p>
        </Section>
      </div>
    </div>
  );
}
