import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Resume, User } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { pdfText } from '@/lib/ai/read-pdf';
import { analyzeResume } from '@/services/langchain';
import { applyRouteRateLimit, jsonError } from '@/lib/api';
import { logError, logWarn } from '@/lib/logger';
import { takeAIRequest } from '@/lib/ai/ai-allowance';
import { consumeUsage, releaseUsage } from '@/lib/payments/usage';
import { getEffectivePlan } from '@/lib/payments/plans';
import { practiceRole } from '@/lib/practice/practice-roles';
import { upgradeRequired } from '@/lib/payments/upgrade-required';

const MIN_RESUME_TEXT_CHARS = 200;

// Skill suggestion seeds — passed to the AI as reference for comparison.
// The AI performs the actual intelligent matching against resume content.
const ROLE_SKILLS = {
  'Full Stack Developer': ['React','Node.js','MongoDB','REST APIs','JavaScript','TypeScript','Git','Docker','SQL','CSS','HTML','Next.js','Express','GraphQL','AWS','CI/CD'],
  'Frontend Engineer': ['React','CSS','JavaScript','TypeScript','HTML','Webpack','Performance','Accessibility','Responsive Design','Figma','Tailwind','Next.js','Vue','Testing','Git','UI/UX'],
  'Backend Engineer': ['Node.js','Python','Databases','REST API','Microservices','Docker','Redis','SQL','PostgreSQL','MongoDB','AWS','Kubernetes','Message Queues','CI/CD','System Design','Security'],
  'Data Scientist': ['Python','Machine Learning','SQL','TensorFlow','Statistics','Pandas','NumPy','Visualization','Deep Learning','Scikit-learn','R','Data Wrangling','A/B Testing','Feature Engineering'],
  'ML Engineer': ['Python','TensorFlow','PyTorch','MLOps','Docker','REST APIs','Feature Engineering','Model Deployment','Kubernetes','Data Pipelines','GPU Computing','NLP','Computer Vision'],
  'DevOps Engineer': ['Docker','Kubernetes','CI/CD','Linux','AWS','Terraform','Monitoring','Scripting','Ansible','Jenkins','GitOps','Networking','Security','Infrastructure as Code'],
  'Android Developer': ['Kotlin','Java','Android SDK','Jetpack','REST APIs','SQLite','MVVM','Coroutines','Compose','Testing','Git','Firebase','Material Design','Dagger/Hilt'],
  'System Design': ['Scalability','Load Balancing','Caching','Databases','Microservices','CAP Theorem','Queues','API Design','Distributed Systems','Consistency Models','Sharding','CDN'],
};

function calibrateResumeScores(analysis) {
  const matchedCount = Array.isArray(analysis.matchedSkills) ? analysis.matchedSkills.length : 0;
  const missingCount = Array.isArray(analysis.missingSkills) ? analysis.missingSkills.length : 0;
  const totalCount = matchedCount + missingCount;

  if (totalCount > 0 && analysis.scores) {
    const ratio = matchedCount / totalCount;

    // Calibrate Skills Match: bound by empirical ratio
    const rawSkills = analysis.scores.skills || 0;
    const skillsMultiplier = 0.3 + 0.7 * ratio;
    analysis.scores.skills = Math.max(0, Math.min(100, Math.round(rawSkills * skillsMultiplier)));

    // Calibrate ATS Compatibility: heavily keyword driven
    const rawAts = analysis.scores.ats || 0;
    const atsMultiplier = 0.4 + 0.6 * ratio;
    analysis.scores.ats = Math.max(0, Math.min(100, Math.round(rawAts * atsMultiplier)));

    // Content Quality: also penalized slightly if core keywords are missing
    const rawContent = analysis.scores.content || 0;
    const contentMultiplier = 0.5 + 0.5 * ratio;
    analysis.scores.content = Math.max(0, Math.min(100, Math.round(rawContent * contentMultiplier)));

    // Recalculate composite overall score as the true mathematical average
    const format = analysis.scores.format || 0;
    const calculatedOverall = Math.round(
      (analysis.scores.ats + analysis.scores.skills + format + analysis.scores.content) / 4
    );
    analysis.scores.overall = Math.max(0, Math.min(100, calculatedOverall));

    // Calibrate hiring recommendation based on the new overall score
    if (analysis.scores.overall >= 80) analysis.hiringRecommendation = 'Strong Yes';
    else if (analysis.scores.overall >= 65) analysis.hiringRecommendation = 'Yes';
    else if (analysis.scores.overall >= 45) analysis.hiringRecommendation = 'Maybe';
    else analysis.hiringRecommendation = 'No';
  }
  return analysis;
}

export async function POST(request) {
  const auth = await requireAuth(request, { accountType: 'student', requireVerified: true });
  if (auth.error) return auth.error;
  const rateLimitResponse = await applyRouteRateLimit(request, 'resume:analyze', {
    subject: auth.userId,
    limit: Number(process.env.AI_RATE_LIMIT_PER_HOUR || 30),
    windowMs: 60 * 60 * 1000,
    message: 'Resume analysis limit reached for this hour.',
  });
  if (rateLimitResponse) return rateLimitResponse;
  await connectDB();

  const user = await User.findById(auth.userId)
    .select('plan planStatus planExpiresAt usage usageDay')
    .lean();

  let spent = false;
  try {
    const formData = await request.formData();
    const file = formData.get('resume');
    const wanted = practiceRole(formData.get('targetRole'));
    const targetRole = Object.hasOwn(ROLE_SKILLS, wanted) ? wanted : 'Full Stack Developer';
    if (!file) return NextResponse.json({ success:false, message:'No file uploaded' }, { status:400 });
    if (file.size > 2 * 1024 * 1024) return NextResponse.json({ success:false, message:'Resume file must be 2MB or smaller' }, { status:400 });
    if (!['application/pdf', 'text/plain'].includes(file.type))
      return NextResponse.json({ success:false, message:'Only PDF and TXT resumes are supported' }, { status:400 });

    const bytes = await file.arrayBuffer();
    let resumeText = '';

    if (file.type === 'application/pdf') {
      try {
        resumeText = await pdfText(bytes);
      } catch (parseErr) {
        logWarn('resume.pdf_parse_failed', { message: parseErr.message, file: file.name });
        return NextResponse.json({
          success: false,
          message: "We couldn't read this PDF. It may be password-protected or corrupted. Please re-export it from your editor and try again.",
        }, { status: 422 });
      }
    } else {
      resumeText = Buffer.from(bytes).toString('utf-8');
    }

    // A scanned PDF holds a picture of the text, so there is nothing to read
    if (!resumeText || resumeText.trim().length < MIN_RESUME_TEXT_CHARS) {
      return NextResponse.json({
        success: false,
        message: 'This file appears to be a scan or image-based PDF (we extracted very little text). Please upload a text-based PDF — most editors offer "Export as PDF" which keeps the text searchable.',
      }, { status: 422 });
    }

    const requiredSkills = ROLE_SKILLS[targetRole];
    // Plan gate: Free = 3 analyses / month. Pro+ = unlimited. A rejected file costs nothing.
    const usage = await consumeUsage(user, 'resumeAnalyses');
    if (!usage.allowed) {
      return upgradeRequired({
        feature:      'resume_analysis',
        requiredPlan: 'pro',
        currentPlan:  getEffectivePlan(user),
        usage,
      });
    }
    spent = true;

    const allowance = await takeAIRequest(request, auth.userId);
    if (!allowance.ok) {
      await releaseUsage(auth.userId, 'resumeAnalyses');
      return jsonError(allowance.message + ' This didn’t use up an analysis.', 429);
    }

    let analysis = await analyzeResume(resumeText, targetRole, requiredSkills);
    if (analysis._fallback) {
      // The AI never read this resume, so it costs nothing and there is no result to keep.
      await releaseUsage(auth.userId, 'resumeAnalyses');
      return NextResponse.json({ success: true, analysis });
    }

    // Calibrate scores to ensure complete mathematical and logical alignment
    analysis = calibrateResumeScores(analysis);

    // Only the result is kept: not the resume's text, and not the contact details in it.
    const resume = await Resume.create({
      user: auth.userId,
      originalFilename: file.name,
      fileSize: file.size,
      targetRole,
      scores: analysis.scores || {},
      matchedSkills: analysis.matchedSkills || [],
      missingSkills: analysis.missingSkills || [],
      recommendations: analysis.recommendations || [],
      sectionFeedback: analysis.sectionFeedback || {},
      aiSummary: analysis.aiSummary || '',
      hiringRecommendation: analysis.hiringRecommendation,
      topStrengths: analysis.topStrengths || [],
      criticalGaps: analysis.criticalGaps || [],
    });

    return NextResponse.json({ success: true, remaining: usage.remaining, analysis: { ...analysis, _id: resume._id, analyzedAt: resume.analyzedAt } });
  } catch (err) {
    if (spent) await releaseUsage(auth.userId, 'resumeAnalyses').catch(() => {});
    logError('resume.analyze_failed', { message: err.message });
    return NextResponse.json({ success:false, message: 'Resume analysis failed. Please try again.' }, { status:500 });
  }
}
