import { randomBytes, randomInt } from 'crypto';
import mongoose from 'mongoose';
import { dateKey } from '../booking-time';
import { finishedRound } from './rounds';
import { OTHER_EXPERT, OTHER_JOBS, slotId } from './world';

const DAY = 86400000;
const FIRST = ['Aarav', 'Ishita', 'Kiran', 'Meghna', 'Nikhil', 'Priya', 'Rahul', 'Riya', 'Samar', 'Zoya'];
const LAST = ['Bhat', 'Chawla', 'Dutta', 'Gill', 'Joshi', 'Mehta', 'Nambiar', 'Pillai', 'Reddy', 'Sharma'];

/**
 * One visitor's own student account, with five weeks of practice behind it. No other visitor can
 * practice in it, so a round works like the real thing.
 */
export function demoStudent(now = new Date()) {
  const user = new mongoose.Types.ObjectId();
  const tag = randomBytes(4).toString('hex');
  const name = `${FIRST[randomInt(FIRST.length)]} ${LAST[randomInt(LAST.length)]}`;
  const ago = (days, hours = 0) => new Date(now - days * DAY - hours * 3600000);
  const round = (days, picks, retry) => finishedRound({ user, at: ago(days, 2), picks, retry });

  return {
    Session: [
      round(1, [['slowPage', 'weak', 58], ['closures', 'strong', 84], ['renders', 'strong', 86]], 83), round(2, [['conflict', 'strong', 74], ['project', 'strong', 78]]),
      round(5, [['renders', 'strong', 76], ['slowPage', 'strong', 72], ['closures', 'weak', 60]]), round(9, [['project', 'weak', 54], ['conflict', 'strong', 71]]),
      round(13, [['closures', 'strong', 70], ['renders', 'weak', 55], ['project', 'weak', 58]]), round(18, [['slowPage', 'weak', 49], ['renders', 'weak', 52]]),
      round(25, [['conflict', 'weak', 44], ['closures', 'weak', 51]]), round(33, [['closures', 'weak', 41], ['project', 'weak', 43]]),
    ],
    Resume: [{
      user, originalFilename: 'my-cv.pdf', fileSize: 84210, targetRole: 'Frontend Engineer', analyzedAt: ago(6), createdAt: ago(6), updatedAt: ago(6),
      extracted: { skills: ['React', 'JavaScript', 'CSS', 'Git'], totalExperienceYears: 0, wordCount: 412, hasBulletPoints: true, hasQuantifiedAchievements: false, actionVerbsUsed: ['Built', 'Designed'] },
      scores: { ats: 74, skills: 68, format: 81, content: 59, overall: 70 }, matchedSkills: ['React', 'JavaScript', 'CSS', 'Git'], missingSkills: ['TypeScript', 'Testing', 'Accessibility'],
      recommendations: ['Give one number for each project: users, speed or time saved', 'Move your projects above your coursework', 'Name the tests you wrote'],
      hiringRecommendation: 'Yes', topStrengths: ['Projects that fit the role', 'A clear one-page layout'], criticalGaps: ['No results or numbers', 'No tests mentioned'],
      aiSummary: 'A tidy CV with relevant projects. It says what you built but rarely what changed because of it.',
      sectionFeedback: { summary: 'Say which role you want in the first line.', experience: 'Start each point with what you did, then the result.', skills: 'Group them into languages, tools and libraries.', education: 'Fine as it is.', formatting: 'Clear headings and one page. Keep it that way.' },
    }],
    CoachMemory: [{
      user, lastUsedAt: ago(1), createdAt: ago(1), updatedAt: ago(1), summary: '',
      messages: [
        { role: 'user', content: 'My answers are too long. How do I make them shorter?' },
        { role: 'assistant', content: 'Decide your last sentence first. Then you know where the answer is going.\n\n1. **Situation:** one sentence.\n2. **What you did:** two or three sentences, starting with “I”.\n3. **Result:** one number, or one thing that changed.\n\nTry it with the page you made faster: say the result, then tell me how you got there.' },
      ],
    }],
    Booking: [
      ['confirmed', dateKey(+now + 2 * DAY), 0], ['completed', dateKey(+now - 9 * DAY), 5],
    ].map(([status, date, rating], i) => ({
      student: user, interviewer: OTHER_EXPERT.id, service: OTHER_EXPERT.service, slot: slotId(OTHER_EXPERT.name, date, '18:00'), date, startTime: '18:00', amount: 1199, status, rating, studentNotes: 'I want to practice designing a chat app.',
      meetingLink: status === 'confirmed' ? 'https://meet.example.com/demo' : '', interviewerNotes: status === 'completed' ? 'You asked good questions first. Next time, draw the data before the servers.' : '',
      razorpayOrderId: `order_${tag}_${i}`, razorpayPaymentId: `pay_${tag}_${i}`, paidAt: ago(11), createdAt: ago(11), updatedAt: ago(1),
    })),
    JobApplication: [['shortlisted', 78, 2], ['reviewed', null, 4], ['applied', 74, 0.5]].map(([status, mockScore, days], i) => ({
      job: OTHER_JOBS[i], student: user, name, email: `${tag}@example.com`, message: 'I like building things that real people use every day.', status, stagesReached: ['applied', status], mockScore, createdAt: ago(days), updatedAt: ago(days / 2),
    })),
    Subscription: [{
      user, plan: 'pro', billingCycle: 'monthly', amount: 499, status: 'active', startedAt: ago(9), expiresAt: ago(-21), paidAt: ago(9), razorpayOrderId: `order_${tag}_plan`, razorpayPaymentId: `pay_${tag}_plan`, createdAt: ago(9), updatedAt: ago(9),
    }],
    Notification: [
      ['booking_confirmed', 'Session confirmed', 'Arjun Bose confirmed your system design session.', '/dashboard/bookings', 0.2, false], ['application_status', 'You were shortlisted', 'Northwind Labs moved you forward for Data Analyst.', '/dashboard/jobs', 1, false],
      ['system', 'New personal best', 'You scored 76 in your last practice round.', '/dashboard/analytics', 1.2, true],
    ].map(([type, title, message, actionUrl, days, isRead]) => ({ user, type, title, message, actionUrl, isRead, createdAt: ago(days), updatedAt: ago(days) })),
    User: [{
      _id: user, name, email: `${tag}@example.com`, accountType: 'student', role: 'Frontend Engineer', provider: 'demo-visitor', isVerified: true, isActive: true, city: 'Bengaluru', college: 'Example Institute of Technology', degree: 'B.Tech', graduationYear: '2026',
      skills: 'React, JavaScript, CSS, Git', bio: 'Final-year student looking for a frontend role.', plan: 'pro', planStatus: 'active', planBillingCycle: 'monthly', planStartedAt: ago(9), planExpiresAt: ago(-21), createdAt: now, updatedAt: now, lastLogin: now,
      studyPlan: {
        priorityTopics: ['Communication Clarity', 'Real-World Application', 'Performance'], estimatedReadyDate: 'About 3 weeks',
        weekPlan: [
          ['Day 1', 'Shorter answers', ['Record one answer and cut it to 90 seconds', 'Write its last sentence first']], ['Day 2', 'Closures and scope', ['Explain closures to a friend without code', 'Fix one stale-value bug on purpose']],
          ['Day 3', 'React renders', ['Profile one of your own pages', 'Write down three causes of a render']], ['Day 4', 'Page speed', ['Run Lighthouse on your project', 'Fix only the biggest problem']],
          ['Day 5', 'Project stories', ['Write one project as situation, action, result', 'Add one number to it']], ['Day 6', 'Mixed practice', ['Do a five-question mock interview', 'Answer your weakest question again']], ['Day 7', 'Review', ['Compare this week with last week', 'Choose one thing to improve']],
        ].map(([day, focus, tasks]) => ({ day, focus, tasks, resources: ['PrepEdge Mock Interview'] })),
      },
    }],
  };
}
