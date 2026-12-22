// Example questions for the homepage. The scores are illustrations, not AI output.
export const rounds = [
  {
    topic: 'Behavioral',
    question: 'Tell me about a time you disagreed with a teammate.',
    answers: [
      {
        text: 'We argued about the launch date, but we worked it out and shipped on time.',
        score: 48, tip: 'Describe the specific step you took to resolve the disagreement.',
      },
      {
        text: 'A teammate wanted to delay our launch for testing. I proposed a pilot with ten customers. We caught two bugs and still shipped on time.',
        score: 92, tip: 'Add how your teammate responded to the pilot proposal.',
      },
    ],
  },
  {
    topic: 'Technical',
    question: 'How would you speed up a slow database query?',
    answers: [
      {
        text: 'I’d inspect the query plan for full table scans, test an index on the filtered columns, then compare latency and write costs.',
        score: 89, tip: 'Explain what you would try if the index didn’t reduce latency.',
      },
      {
        text: 'I’d add indexes to every column so searches run faster.',
        score: 36, tip: 'Start with the query plan to identify which columns need an index.',
      },
    ],
  },
  {
    topic: 'System design',
    question: 'How would you prevent a popular link from overloading a URL shortener?',
    answers: [
      {
        text: 'I’d run more copies of the app behind a load balancer.',
        score: 52, tip: 'Explain how caching popular links would reduce repeated database lookups.',
      },
      {
        text: 'I’d cache redirects at the edge, set a short expiry for editable links and monitor cache misses and database load.',
        score: 91, tip: 'Describe how to avoid a flood of requests when a popular cache entry expires.',
      },
    ],
  },
];
