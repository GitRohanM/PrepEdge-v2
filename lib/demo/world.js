import { createHash } from 'crypto';
import { builtInBehavioural, TECHNICAL_QUESTIONS } from '../practice/built-in-questions.js';
import { dateKey } from '../bookings/booking-time.js';
import { finishedRound } from './rounds.js';

// Everyone here is made up. Every date is counted from today, so jobs stay open and sessions stay ahead.
const DAY = 86400000;

/** The same name always gives the same id, so renewing the data replaces it instead of adding to it. */
export const demoId = name => createHash('sha256').update('prepedge-demo:' + name).digest('hex').slice(0, 24);

export const SHARED_ACCOUNTS = { interviewer: demoId('Meera Nair'), company: demoId('Orbit Studio'), admin: demoId('Dev Admin') };

/** Named by its date and hour, because an expert can have only one open time at any moment. */
export const slotId = (who, date, startTime) => demoId(`slot ${who} ${date} ${startTime}`);

/** What a visitor's own student account links to. No visitor can open these accounts. */
export const OTHER_EXPERT = { name: 'Arjun Bose', id: demoId('Arjun Bose'), service: demoId('service Arjun Bose') };
export const OTHER_JOBS = ['Northwind Labs', 'Paperboat Health', 'Lantern Learning'].map(name => demoId('job ' + name));

export function demoWorld(now = new Date()) {
  const ago = (days, hours = 0) => new Date(now - days * DAY - hours * 3600000);
  const day = days => dateKey(+now + days * DAY);
  const person = (name, fields) => ({
    _id: demoId(name), name, email: name.toLowerCase().replace(/\W+/g, '.') + '@example.com', isVerified: true, isActive: true, provider: 'demo',
    createdAt: ago(60), updatedAt: ago(1), lastLogin: ago(1), ...fields,
  });

  // ── People
  const experts = [
    person('Meera Nair', { accountType: 'interviewer', isApprovedInterviewer: true, expertise: 'Frontend and React', currentCompany: 'Example Pay', yearsOfExperience: '8', city: 'Bengaluru', interviewerBio: 'I have interviewed more than 200 frontend engineers. We practice one real question, then spend the rest of the time on how you explained it.' }),
    person('Arjun Bose', { accountType: 'interviewer', isApprovedInterviewer: true, expertise: 'System design', currentCompany: 'Example Cloud', yearsOfExperience: '11', city: 'Pune', interviewerBio: 'Bring a design you are unsure about. I ask the questions your interviewer will ask.' }),
    person('Fatima Sheikh', { accountType: 'interviewer', isApprovedInterviewer: true, expertise: 'Data science', currentCompany: 'Example Analytics', yearsOfExperience: '6', city: 'Hyderabad', interviewerBio: 'Statistics, SQL and telling the story behind your numbers.' }),
    person('Joel Fernandes', { accountType: 'interviewer', isApprovedInterviewer: false, expertise: 'Backend and Java', currentCompany: 'Example Bank', yearsOfExperience: '7', interviewerBio: 'Seven years of building payment systems. I would like to help freshers prepare.', createdAt: ago(1, 4), lastLogin: ago(0, 6) }),
    person('Ritika Sen', { accountType: 'interviewer', isApprovedInterviewer: false, expertise: 'Android', currentCompany: 'Example Rides', yearsOfExperience: '5', interviewerBio: 'Android engineer and part-time mentor.', createdAt: ago(3), lastLogin: ago(2) }),
  ];
  const companies = [
    person('Orbit Studio', { name: 'Leena Kapoor', email: 'leena@orbit.example.com', accountType: 'company', isApprovedCompany: true, companyName: 'Orbit Studio', industry: 'Software', companySize: '51-200', companyWebsite: 'https://example.com', city: 'Bengaluru', companyDescription: 'A made-up product studio that builds tools for small shops.' }),
    ...['Northwind Labs', 'Paperboat Health', 'Lantern Learning'].map((name, i) => person(name, { name: name + ' Hiring', accountType: 'company', isApprovedCompany: true, companyName: name, industry: ['Logistics', 'Healthcare', 'Education'][i], companySize: '11-50', companyDescription: 'A made-up company for this demo.' })),
    person('Cedar Robotics', { name: 'Omar Siddiqui', accountType: 'company', isApprovedCompany: false, companyName: 'Cedar Robotics', industry: 'Manufacturing', companySize: '11-50', companyWebsite: 'https://example.com', companyDescription: 'A made-up company that builds small warehouse robots.', createdAt: ago(0, 9), lastLogin: ago(0, 3) }),
  ];
  // Accounts are students by default. Student practice stays closed here, so visitors can't leave text for each other.
  const admin = person('Dev Admin', { isAdmin: true, accountType: 'company', email: 'admin@example.com', lastLogin: now });
  const names = ['Kabir Malhotra', 'Sara Iyer', 'Rohit Yadav', 'Ananya Das', 'Imran Qureshi', 'Neha Kulkarni', 'Vikram Rao', 'Diya Thomas', 'Aditya Jain', 'Pooja Menon', 'Farhan Ali', 'Tanvi Shah'];
  const roles = ['Frontend Engineer', 'Backend Engineer', 'Full Stack Developer', 'Data Scientist'];
  const students = names.map((name, i) => person(name, {
    role: roles[i % 4], city: ['Mumbai', 'Pune', 'Delhi', 'Chennai'][i % 4], plan: i % 4 === 1 ? 'pro' : 'free', planStatus: 'active', ...(i % 4 === 1 && { planExpiresAt: ago(-20) }),
    createdAt: ago([34, 27, 21, 16, 12, 9, 6, 5, 4, 2, 1, 0][i], 3), lastLogin: ago(i % 5, 2), isActive: i !== 4,
  }));

  // ── Practice, for the admin's charts
  const keys = ['closures', 'renders', 'slowPage', 'conflict', 'project'];
  const rounds = students.flatMap(({ _id, role, createdAt }, i) => Array.from({ length: 2 + i % 4 }, (_, j) => {
    const at = ago((i * 3 + j * 5) % 27, (i * 7 + j * 3) % 11 + 1);
    if (at < createdAt) return null;
    const round = finishedRound({ user: _id, role, at, picks: [0, 1, 2].map(k => [keys[(i + j + k) % 5], (i + j + k) % 3 ? 'strong' : 'weak', 46 + (i * 11 + j * 9 + k * 17) % 45]) });
    const open = (i + j) % 6 === 5; // some rounds are never finished
    return { ...round, _id: demoId(`round ${i} ${j}`), ...(open && { status: 'in_progress', completedAt: undefined }) };
  }).filter(Boolean));

  // ── Expert sessions. Each open time is an hour.
  const services = [
    ['Meera Nair', 'Mock interview', 60, 799, 'One frontend question, live coding and feedback.'], ['Meera Nair', 'Resume review', 30, 399, 'We rewrite your project bullet points together.'],
    ['Arjun Bose', 'System design interview', 60, 1199, 'Design one system from start to finish.'], ['Fatima Sheikh', 'Data science interview', 60, 899, 'A case study with SQL and statistics.'],
  ].map(([who, type, duration, price, description]) => ({ _id: demoId(type === 'Resume review' ? 'service Meera Nair review' : 'service ' + who), interviewer: demoId(who), type, duration, price, description, isActive: true, createdAt: ago(50), updatedAt: ago(50) }));
  const slot = (who, days, hour, isBooked = false) => ({
    _id: slotId(who, day(days), `${hour}:00`), interviewer: demoId(who), date: day(days), startTime: `${hour}:00`, endTime: `${Number(hour) + 1}:00`, isBooked, createdAt: ago(20), updatedAt: ago(20),
  });
  const slots = [
    slot('Arjun Bose', 2, '18', true), slot('Arjun Bose', -9, '18', true),
    ...['Meera Nair', 'Arjun Bose', 'Fatima Sheikh'].flatMap((who, i) => [1, 3, 5, 6, 8].flatMap(days => ['11', '16'].map(hour => slot(who, days + i, hour)))),
  ];
  const sessions = [
    ['Sara Iyer', 'paid', 2, '19', 'I freeze when I have to explain my thinking while coding.'], ['Aditya Jain', 'paid', 4, '10', 'First interview in three weeks. Please be strict.'],
    ['Kabir Malhotra', 'confirmed', 1, '17', 'React performance, and how to talk about trade-offs.'], ['Diya Thomas', 'confirmed', 3, '19', 'Accessibility questions.'],
    ['Ananya Das', 'completed', -3, '17', '', 5], ['Rohit Yadav', 'completed', -8, '11', '', 5], ['Neha Kulkarni', 'completed', -13, '18', '', 4], ['Vikram Rao', 'completed', -19, '10', '', 5],
    ['Pooja Menon', 'cancelled', 6, '19', 'How to talk about a career break.'], // waits in the admin's list of refunds
  ];
  const bookings = sessions.map(([student, status, days, hour, studentNotes = '', rating = 0], i) => {
    const time = slot('Meera Nair', days, hour, status !== 'cancelled');
    slots.push(time);
    return {
      _id: demoId('booking ' + student), student: demoId(student), interviewer: demoId('Meera Nair'), service: demoId('service Meera Nair'), slot: time._id, date: time.date, startTime: time.startTime,
      amount: 799, status, studentNotes, rating, meetingLink: status === 'confirmed' ? 'https://meet.example.com/demo' : '', interviewerNotes: status === 'completed' ? 'Good progress. Slow down before you start coding.' : '',
      razorpayOrderId: 'order_demo_' + i, razorpayPaymentId: 'pay_demo_' + i, paidAt: ago(5), createdAt: ago(status === 'paid' ? 0 : 5, i + 1), updatedAt: ago(0, i + 1),
    };
  });
  // Arjun's reviews. The session that each visitor's own student had with him isn't counted (app/api/interviewers).
  [['Kabir Malhotra', -20, 5], ['Sara Iyer', -15, 5], ['Rohit Yadav', -12, 4]].forEach(([student, days, rating], i) => {
    const time = slot('Arjun Bose', days, '17', true);
    slots.push(time);
    bookings.push({
      _id: demoId('booking Arjun Bose ' + student), student: demoId(student), interviewer: OTHER_EXPERT.id, service: OTHER_EXPERT.service, slot: time._id, date: time.date, startTime: time.startTime,
      amount: 1199, status: 'completed', rating, interviewerNotes: 'Clear design. Say your numbers earlier.', razorpayOrderId: 'order_demo_arjun_' + i, razorpayPaymentId: 'pay_demo_arjun_' + i, paidAt: ago(1 - days), createdAt: ago(1 - days), updatedAt: ago(-days),
    });
  });

  // ── Hiring
  const jobs = [
    ['Orbit Studio', 'Frontend Developer', 'Bengaluru', 'Full-time', '₹8–12 LPA', 'React, JavaScript, CSS, Accessibility', 2, 7], ['Orbit Studio', 'Backend Developer', 'Remote', 'Full-time', '₹10–14 LPA', 'Node.js, MongoDB, REST APIs', 5, 4],
    ['Orbit Studio', 'Design Intern', 'Bengaluru', 'Internship', '₹20,000 a month', 'Figma, User research', 24, 0], ['Northwind Labs', 'Data Analyst', 'Pune', 'Full-time', '₹6–9 LPA', 'SQL, Python, Excel', 3, 6],
    ['Paperboat Health', 'Full Stack Developer', 'Remote', 'Full-time', '₹9–13 LPA', 'React, Node.js, PostgreSQL', 6, 5], ['Lantern Learning', 'React Intern', 'Mumbai', 'Internship', '₹25,000 a month', 'React, JavaScript', 1, 9],
  ].map(([company, title, location, type, salary, skills, days, applicants]) => ({
    _id: company === 'Orbit Studio' ? demoId('job ' + title) : demoId('job ' + company), company: demoId(company), companyName: company, title, location, type, salary, skills, applicants, isActive: days < 15, isDraft: false,
    description: 'What you’ll do\n- Build features that customers use every day\n- Review code and share what you learn\n\nWhat you need\n- Projects you can explain in detail\n- Curiosity, and clear writing\n\nThis job is made up for the demo.',
    publishedAt: ago(days), createdAt: ago(days), updatedAt: ago(days),
  }));
  const path = { applied: [], reviewed: [], shortlisted: ['shortlisted'], interviewed: ['shortlisted', 'interviewed'], hired: ['shortlisted', 'interviewed', 'hired'], rejected: ['shortlisted'] };
  const applications = [
    ['Kabir Malhotra', 'Frontend Developer', 'interviewed', 84, 'I rebuilt our college fest site and cut its load time in half. I would love to work on products used by real shops.'],
    ['Sara Iyer', 'Frontend Developer', 'shortlisted', 77, 'I made a budget app that my whole hostel floor uses. Their complaints taught me more than any course.'],
    ['Diya Thomas', 'Frontend Developer', 'applied', 81, 'I care about accessible pages. My last project works with a keyboard and a screen reader.'],
    ['Aditya Jain', 'Frontend Developer', 'applied', null, 'I am in my final year and can start in June. My portfolio has three small React apps.'],
    ['Pooja Menon', 'Frontend Developer', 'applied', 69, 'I am coming back after a career break. This year I built a booking page for a local salon.'],
    ['Rohit Yadav', 'Frontend Developer', 'rejected', 48], ['Tanvi Shah', 'Frontend Developer', 'reviewed', 73, 'I started in design, so I notice spacing and wording as much as code.'],
    ['Vikram Rao', 'Backend Developer', 'hired', 88, 'I run a small API for a bus-timing app. It has 900 users, and I look after the database myself.'],
    ['Neha Kulkarni', 'Backend Developer', 'shortlisted', 79, 'During my internship I found a query without an index. The report now takes two seconds instead of forty.'],
    ['Farhan Ali', 'Backend Developer', 'applied', 62, 'I enjoy turning unclear problems into small, tested pieces.'], ['Ananya Das', 'Backend Developer', 'reviewed', null],
  ].map(([student, job, status, mockScore, message = ''], i) => ({
    _id: demoId(`application ${student} ${job}`), job: demoId('job ' + job), student: demoId(student), name: student, email: student.toLowerCase().replace(' ', '.') + '@example.com', status, stagesReached: ['applied', ...path[status]], mockScore,
    message, createdAt: ago(0.3 + i * 0.4), updatedAt: ago(0.2),
  }));

  // ── Community, resources and questions
  const posts = [
    ['Sara Iyer', 'How do you explain a project without reading out your CV?', 'Interviewers always say “tell me about your project” and I end up listing tools. What worked for you?', 'General', 14, [['Meera Nair', 'Start with the hardest problem, not the tech stack. One problem, what you tried, what happened.'], ['Kabir Malhotra', 'Practicing it out loud helped me most. My first version was four minutes long.']]],
    ['Vikram Rao', 'Got the backend offer. Here is what they asked', 'Two rounds: an API design question about rate limits, then a long talk about one bug I had fixed. Knowing my own project well mattered more than anything else.', 'Interview Experiences', 31, [['Tanvi Shah', 'Congratulations! Did they ask about databases?'], ['Vikram Rao', 'Yes, why I chose the indexes in my project.']]],
    ['Diya Thomas', 'Is it fine to say “I don’t know”?', 'I froze on a question about browser internals yesterday.', 'General', 9, [['Arjun Bose', 'Yes. Then say how you would find out. That tells me more than a guess.']]],
    ['Aditya Jain', 'One line that made my answers shorter', 'I now end each answer with “the result was…”. It forces me to actually have one.', 'General', 18, []],
  ].map(([author, title, body, category, upvotes, replies], i) => ({
    _id: demoId('post ' + i), author: demoId(author), title, body, category, upvotes, tags: [], isPinned: i === 0, createdAt: ago(i * 1.7 + 0.4), updatedAt: ago(i),
    replies: replies.map(([who, text], j) => ({ _id: demoId(`reply ${i} ${j}`), author: demoId(who), body: text, createdAt: ago(i * 1.7 + 0.2 - j * 0.05) })),
  }));
  const resources = [
    ['Learn React', 'The official course, with small exercises.', 'https://react.dev/learn', 'article', 'Frontend'], ['Closures', 'Clear explanation with examples you can run.', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Closures', 'article', 'Frontend'],
    ['System Design Primer', 'Diagrams and worked examples of common designs.', 'https://github.com/donnemartin/system-design-primer', 'github', 'System Design'], ['PostgreSQL tutorial', 'Tables, joins and transactions from the start.', 'https://www.postgresql.org/docs/current/tutorial.html', 'article', 'Backend'],
    ['Learn Performance', 'How to find out why a page is slow.', 'https://web.dev/learn/performance', 'article', 'Frontend'], ['Kubernetes tutorials', 'Deploy a small app step by step.', 'https://kubernetes.io/docs/tutorials/', 'article', 'DevOps'],
    ['Pro Git', 'The whole book, free to read.', 'https://git-scm.com/book/en/v2', 'article', 'Tools & Cheatsheets'],
  ].map(([title, description, url, type, category], i) => ({ _id: demoId('resource ' + i), title, description, url, type, category, tags: [], addedBy: demoId(names[i]), isApproved: i < 6, createdAt: ago(i * 3 + 1), updatedAt: ago(i) }));
  const questions = [
    ...['Frontend Engineer', 'Backend Engineer'].flatMap(role => TECHNICAL_QUESTIONS[role].map(([difficulty, category, text, keyConcepts]) => ({ role, difficulty, category: 'Technical', text, keyConcepts, topic: category }))),
    ...builtInBehavioural('Medium').slice(0, 4).map(question => ({ ...question, role: 'Frontend Engineer' })),
  ].map(({ topic, ...question }, i) => ({ ...question, _id: demoId('question ' + i), isActive: true, createdAt: ago(40), updatedAt: ago(40) }));

  // ── What the shared accounts have been told, and what admins have done
  const note = (who, i, type, title, message, actionUrl, days, isRead = false) => ({ _id: demoId(`note ${who} ${i}`), user: demoId(who), type, title, message, actionUrl, isRead, createdAt: ago(days), updatedAt: ago(days) });
  const notifications = [
    note('Meera Nair', 1, 'system', 'New booking request', 'Sara Iyer requested your Mock interview.', '/interviewer/bookings', 0.1), note('Meera Nair', 2, 'system', 'New booking request', 'Aditya Jain requested your Mock interview.', '/interviewer/bookings', 0.2),
    note('Meera Nair', 3, 'system', 'You have a new rating', 'Ananya Das gave your session 5 out of 5.', '/interviewer/bookings', 3, true),
    note('Orbit Studio', 1, 'system', 'New applicants', 'Three people applied for Frontend Developer.', '/company/candidates', 0.3), note('Orbit Studio', 2, 'system', 'Listing ended', 'Design Intern closed after 15 days.', '/company/jobs', 9, true),
    note('Dev Admin', 1, 'system', 'Approvals waiting', 'Two experts and a company are waiting for approval.', '/admin?tab=approvals', 0.4),
  ];
  const adminEvents = [
    ['users', 'Approved interviewer', 'Fatima Sheikh', 0.6], ['resources', 'Approved resource', 'Learn Performance', 1.2], ['jobs', 'Closed job', 'Design Intern · Orbit Studio', 9], ['users', 'Suspended account', 'Imran Qureshi', 4],
    ['questions', 'Added question', 'When does a React component render again?', 6], ['community', 'Removed post', 'Buy followers cheap', 7],
  ].map(([area, action, target, days], i) => ({ _id: demoId('event ' + i), actorId: demoId('Dev Admin'), actor: 'Dev Admin', area, action, targetId: demoId(target), target, createdAt: ago(days) }));

  return {
    Session: rounds, InterviewerService: services, TimeSlot: slots, Booking: bookings, JobListing: jobs, JobApplication: applications, CommunityPost: posts, Resource: resources,
    Question: questions, Notification: notifications, AdminEvent: adminEvents, Resume: [], CoachMemory: [], Subscription: [],
    User: [...experts, ...companies, ...students, admin],
  };
}
