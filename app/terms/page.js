import Link from 'next/link';
import { Sparkles } from 'lucide-react';

export const metadata = {
  title: 'Terms of Service',
  description: 'PrepEdge Terms of Service — the rules and guidelines for using our platform.',
};

const Section = ({ title, children }) => (
  <div style={{ marginBottom: 36 }}>
    <h2 style={{ fontSize: 20, fontWeight: 700, color: '#111827', marginBottom: 12, letterSpacing: '-0.02em' }}>{title}</h2>
    <div style={{ fontSize: 15, color: '#4b5563', lineHeight: 1.8 }}>{children}</div>
  </div>
);

export default function TermsPage() {
  return (
    <div style={{ minHeight: '100vh', background: 'white', fontFamily: "'Inter', system-ui, sans-serif" }}>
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

      <div style={{ maxWidth: 760, margin: '0 auto', padding: '64px 32px' }}>
        <div style={{ marginBottom: 48 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 12px', borderRadius: 99, background: '#f0ecff', border: '1px solid #e0d8ff', color: '#6c47ff', fontSize: 12, fontWeight: 600, marginBottom: 16 }}>
            Last updated: March 2025
          </div>
          <h1 style={{ fontSize: 'clamp(28px, 4vw, 42px)', fontWeight: 900, color: '#0f0f1a', letterSpacing: '-0.04em', marginBottom: 16 }}>Terms of Service</h1>
          <p style={{ fontSize: 16, color: '#6b7280', lineHeight: 1.75 }}>
            By using PrepEdge, you agree to these terms. Please read them carefully.
          </p>
        </div>

        <Section title="1. Acceptance of Terms">
          <p>By accessing or using PrepEdge (&quot;the Platform&quot;), you agree to be bound by these Terms of Service. If you do not agree, please do not use the Platform.</p>
        </Section>

        <Section title="2. Use of the Platform">
          <ul style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <li>You must be at least 16 years old to use PrepEdge.</li>
            <li>You are responsible for maintaining the security of your account credentials.</li>
            <li>You may not use the Platform for any unlawful purpose or to violate any regulations.</li>
            <li>You may not attempt to reverse-engineer, scrape, or disrupt the Platform.</li>
          </ul>
        </Section>

        <Section title="3. AI-Generated Content">
          <p>PrepEdge uses AI models (via Groq) to generate interview questions, evaluate answers, and provide coaching. AI-generated content is for educational purposes only and does not constitute professional career advice. Accuracy is not guaranteed.</p>
        </Section>

        <Section title="4. Subscriptions & Payments">
          <ul style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <li>Paid plans are billed monthly or annually as selected.</li>
            <li>Payments are processed securely by Razorpay.</li>
            <li>Refunds may be requested within 7 days of purchase for unused subscriptions by contacting support.</li>
            <li>Expert session bookings are subject to cancellation policies set by individual interviewers.</li>
          </ul>
        </Section>

        <Section title="5. Intellectual Property">
          <p>All Platform content, features, and functionality are owned by PrepEdge and protected by intellectual property laws. You retain ownership of content you upload (e.g., resumes) but grant PrepEdge a limited licence to process it to provide the service.</p>
        </Section>

        <Section title="6. Limitation of Liability">
          <p>PrepEdge is provided &quot;as is&quot; without warranties of any kind. We are not liable for any indirect, incidental, or consequential damages arising from your use of the Platform.</p>
        </Section>

        <Section title="7. Changes to Terms">
          <p>We may update these Terms at any time. Continued use after changes constitutes acceptance of the new Terms.</p>
        </Section>

        <Section title="8. Contact">
          <p>Questions about these Terms? <a href="/contact" style={{ color: '#6c47ff' }}>Contact us here</a>.</p>
        </Section>
      </div>
    </div>
  );
}
