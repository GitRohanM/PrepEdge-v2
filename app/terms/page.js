import { Navbar } from '@/components/landing/Navbar';
import { Footer } from '@/components/landing/Footer';

export const metadata = {
  title: 'Terms of Service',
  description: 'PrepEdge Terms of Service — the rules and guidelines for using our platform.',
};

function Section({ title, children }) {
  return <section><h2>{title}</h2>{children}</section>;
}

export default function TermsPage() {
  return (
    <div className="room-theme">
      <Navbar />
      <main className="wrap legal-page">
        <span className="kicker">Last updated December 2026</span>
        <h1 className="public-title">{metadata.title}</h1>
        <p className="public-lead">By using PrepEdge, you agree to these terms. Please read them carefully.</p>
        <Section title="1. Acceptance of Terms">
          <p>By accessing or using PrepEdge (&quot;the Platform&quot;), you agree to be bound by these Terms of Service. If you do not agree, please do not use the Platform.</p>
        </Section>

        <Section title="2. Use of the Platform">
          <ul>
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
          <ul>
            <li>A paid plan is a single payment for one month or one year. It never renews by itself.</li>
            <li>Payments are processed securely by Razorpay.</li>
            <li>Refunds may be requested within 7 days of purchase for unused subscriptions by contacting support.</li>
            <li>Sessions with experts are paid for when you book them. If the expert declines or doesn&apos;t answer in time, we refund the full price. You can&apos;t cancel a session yourself, so contact us if you can&apos;t make it.</li>
          </ul>
        </Section>

        <Section title="5. Intellectual Property">
          <p>All Platform content, features, and functionality are owned by PrepEdge and protected by intellectual property laws. You retain ownership of content you upload (e.g., resumes) but grant PrepEdge a limited license to process it to provide the service.</p>
        </Section>

        <Section title="6. Limitation of Liability">
          <p>PrepEdge is provided &quot;as is&quot; without warranties of any kind. We are not liable for any indirect, incidental, or consequential damages arising from your use of the Platform.</p>
        </Section>

        <Section title="7. Changes to Terms">
          <p>We may update these Terms at any time. Continued use after changes constitutes acceptance of the new Terms.</p>
        </Section>

        <Section title="8. Contact">
          <p>Questions about these Terms? <a href="/contact">Contact us here</a>.</p>
        </Section>
      </main>
      <Footer />
    </div>
  );
}
