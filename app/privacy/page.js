import { Navbar } from '@/components/landing/Navbar';
import { Footer } from '@/components/landing/Footer';

export const metadata = {
  title: 'Privacy Policy',
  description: 'PrepEdge Privacy Policy — how we collect, use, and protect your data.',
};

function Section({ title, children }) {
  return <section><h2>{title}</h2>{children}</section>;
}

export default function PrivacyPage() {
  return (
    <div className="room-theme">
      <Navbar />
      <main className="wrap legal-page">
        <span className="kicker">Last updated December 2026</span>
        <h1 className="public-title">{metadata.title}</h1>
        <p className="public-lead">Your privacy matters to us. This policy explains how PrepEdge collects, uses, and safeguards your personal information.</p>
        <Section title="1. Information We Collect">
          <p>We collect information you provide directly, including:</p>
          <ul>
            <li><strong>Account data:</strong> Name, email address, and password (hashed) when you register.</li>
            <li><strong>Profile data:</strong> Target role, experience level, skills, college, and profile photo (optional).</li>
            <li><strong>Interview data:</strong> Your answers, evaluation scores, and session history for feedback and analytics.</li>
            <li><strong>Resume data:</strong> We don&apos;t keep the file you upload or the text in it. We save the result, such as scores and advice, so you can look back at it until you delete it.</li>
            <li><strong>AI coach messages:</strong> On Pro and Elite, we save your recent conversation so your coach can remember it, until you clear it. On Free, we don&apos;t save your messages.</li>
            <li><strong>Crash reports:</strong> If a page crashes, your browser sends us the address of the page and the technical error message. We don&apos;t save who you are with it.</li>
            <li><strong>Payment data:</strong> Processed through Razorpay. We do not store card details.</li>
          </ul>
        </Section>

        <Section title="2. How We Use Your Information">
          <ul>
            <li>To provide and improve our AI interview preparation services.</li>
            <li>To personalize your study plans and coaching based on your performance history.</li>
            <li>To send account-related emails (verification, password reset, booking confirmations).</li>
            <li>To analyze platform usage and improve features.</li>
          </ul>
        </Section>

        <Section title="3. Data Sharing">
          <p>We do not sell your personal data. We share data only with:</p>
          <ul>
            <li><strong>Hiring companies:</strong> Applying sends the employer your name, email and cover note. You can also share your mock interview average for that application. It uses only interviews scored by AI. The company sees the score at the time you share it. You can stop sharing in the Applications tab of the Job Board. If you withdraw your application, or the company deletes the job, we erase the details you sent with it.</li>
            <li><strong>Interview experts:</strong> Booking a session shows the expert your name, email and what you wrote about the session. They don&apos;t see your phone number.</li>
            <li><strong>Calendar (Google Calendar):</strong> When an expert confirms a session, we may create a calendar event with a video link. Google receives both names and emails and the time, and sends an invitation to each of you, where you can see each other&apos;s email. What you wrote about the session is not included.</li>
            <li><strong>AI provider (Groq):</strong> Your interview answers, voice recordings, resume text and coach messages are sent to Groq to be read or turned into text. PrepEdge does not store your voice recordings. You can play them on the practice page until you leave or refresh it.</li>
            <li><strong>Live speech services (Deepgram, or your browser&apos;s own):</strong> While &ldquo;Show my words while I speak&rdquo; is on, the sound of your answer goes to Deepgram to be turned into text. We ask Deepgram not to use it for training. If Deepgram can&apos;t be reached, your browser&apos;s own speech service may be used instead, such as Google&apos;s in Chrome. You can turn this off before you record.</li>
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
          <p>You can correct your details, change your password and delete your account yourself, at the bottom of your profile. Deleting removes your account, interviews, resume results, coach messages, applications, posts and photo at once. We keep records of payments and paid sessions, without your name. Calendar invitations that were already sent stay in the calendars they went to. For a copy of your data, or any question, write to us at <a href="mailto:prepedge.app@gmail.com">prepedge.app@gmail.com</a>.</p>
        </Section>

        <Section title="7. Contact">
          <p>For privacy-related questions, contact us at <a href="/contact">our contact page</a> or <a href="mailto:prepedge.app@gmail.com">prepedge.app@gmail.com</a>.</p>
        </Section>
      </main>
      <Footer />
    </div>
  );
}
