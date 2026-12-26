import { Types } from 'mongoose';

const id = n => new Types.ObjectId(n.toString(16).padStart(24, '0'));
const date = n => new Date(Date.UTC(2026, 0, 15) - n * 60000);
const titles = ['Frontend Engineer', 'Backend Engineer', 'Product Designer', 'Data Analyst'];
const pipeline = ['applied', 'reviewed', 'shortlisted', 'interviewed', 'hired'];
const notes = [
  'I built an accessible search form and tested it with keyboard users. I would like to bring that experience to your team.',
  'I worked on a reporting tool with 12,000 records. We reduced load time by fetching the latest records first and indexing the sort fields.',
  'I’m interested in this role because I have worked on dashboards, from interviewing users through to measuring usage after launch.',
];

export const seed = 42;
export const company = id(1);
export const count = 10_000;

export function fixture() {
  let state = seed;
  function pick(list) {
    state = (state * 48271) % 2147483647;
    return list[Math.floor((state / 2147483647) * list.length)];
  }
  const jobs = titles.map((title, i) => ({ _id: id(10 + i), title, company, createdAt: date(i) }));
  const applications = Array.from({ length: count }, (_, i) => {
    // Distinct timestamps give both versions the same newest-first ordering.
    const createdAt = date(i + jobs.length);
    const number = String(i + 1).padStart(5, '0');
    // Spread stages across pages while keeping exact proportions in every 100 rows.
    const rank = (i * 37) % 100;
    const status = rank < 40 ? 'applied' : rank < 60 ? 'reviewed' : rank < 75 ? 'shortlisted'
      : rank < 85 ? 'interviewed' : rank < 90 ? 'hired' : 'rejected';
    const stagesReached = status === 'rejected' ? ['applied', 'reviewed', 'rejected'] : pipeline.slice(0, pipeline.indexOf(status) + 1);
    return {
      _id: id(10000 + i), job: pick(jobs)._id, student: id(20000 + i),
      name: 'Applicant ' + number, email: 'applicant' + number + '@example.invalid',
      message: pick(notes), mockScore: pick([null, 0, 55, 68, 73, 85, 94]),
      status, stagesReached, createdAt, updatedAt: createdAt, __v: 0,
    };
  });
  return { jobs, applications };
}
