import { practiceRole } from './practice-roles.js';

// Used when the AI cannot write technical questions. Each role has at least three for every level.
// The last list holds words a good answer uses. Scoring looks for them.
export const TECHNICAL_QUESTIONS = {
  'Frontend Engineer': [
    ['Easy', 'CSS', 'What is the difference between margin and padding? When do you use each?', ['box model', 'border', 'margin', 'padding']],
    ['Easy', 'JavaScript', 'What is the difference between var, let and const?', ['scope', 'block', 'hoisting', 'reassign']],
    ['Easy', 'HTML', 'Why does semantic HTML matter? Give an example from a page you know.', ['accessibility', 'screen reader', 'SEO', 'button']],
    ['Medium', 'React', 'When does a React component render again? How do you avoid renders it doesn’t need?', ['state', 'props', 'memo', 'key']],
    ['Medium', 'Performance', 'A page takes six seconds to load on a phone. How do you find out why, and what do you fix first?', ['network', 'images', 'bundle', 'lazy']],
    ['Medium', 'JavaScript', 'Explain closures. Describe a feature or a bug where you met one.', ['scope', 'function', 'variable', 'callback']],
    ['Hard', 'Architecture', 'How would you organize the state of a large online shop? What belongs in the URL, a server cache or a component?', ['URL', 'cache', 'server', 'local']],
    ['Hard', 'Browser', 'What happens in the browser between receiving the HTML and showing the page? Where can it get stuck?', ['DOM', 'CSS', 'layout', 'paint']],
    ['Hard', 'Accessibility', 'How would you build a dialog that works well with a keyboard and a screen reader?', ['focus', 'Escape', 'ARIA', 'keyboard']],
  ],
  'Backend Engineer': [
    ['Easy', 'APIs', 'What do the HTTP status codes 201, 400, 401, 404 and 500 mean? When would you return each?', ['created', 'invalid', 'login', 'server']],
    ['Easy', 'Databases', 'What is a database index, and what does it cost you?', ['read', 'write', 'query', 'storage']],
    ['Easy', 'APIs', 'What is the difference between POST, PUT and PATCH?', ['create', 'replace', 'update', 'idempotent']],
    ['Medium', 'Databases', 'A query that was fast last month is now slow. How do you find the cause and fix it?', ['index', 'explain', 'plan', 'rows']],
    ['Medium', 'Caching', 'Where would you add a cache in a web service? How do you stop it from serving old data?', ['TTL', 'invalidate', 'Redis', 'stale']],
    ['Medium', 'Security', 'How do you store passwords and keep people signed in safely?', ['hash', 'salt', 'token', 'cookie']],
    ['Hard', 'Reliability', 'A payment request can arrive twice. How do you make sure the customer is charged only once?', ['idempotency', 'unique', 'transaction', 'retry']],
    ['Hard', 'Concurrency', 'Two people book the last seat at the same moment. How do you make sure only one of them gets it?', ['lock', 'transaction', 'atomic', 'race']],
    ['Hard', 'Architecture', 'When would you split one application into services? What gets harder afterwards?', ['deploy', 'network', 'data', 'monitoring']],
  ],
  'Full Stack Developer': [
    ['Easy', 'APIs', 'What is a REST API?', ['REST', 'stateless', 'HTTP methods', 'resources']],
    ['Easy', 'Web', 'What happens after you type a web address and press Enter?', ['DNS', 'request', 'server', 'render']],
    ['Easy', 'Git', 'How do you use branches and pull requests when you work with other people?', ['branch', 'merge', 'review', 'conflict']],
    ['Medium', 'Web', 'What is CORS and how do you handle it?', ['CORS', 'headers', 'preflight', 'middleware']],
    ['Medium', 'Auth', 'Explain JWT authentication flow.', ['JWT', 'header', 'payload', 'signature', 'httpOnly']],
    ['Medium', 'Databases', 'SQL vs NoSQL — when would you choose each?', ['SQL', 'NoSQL', 'schema', 'ACID', 'scalability']],
    ['Medium', 'Architecture', 'What is SSR vs CSR?', ['SSR', 'CSR', 'SEO', 'hydration']],
    ['Medium', 'DevOps', 'What is Docker and why use it?', ['container', 'image', 'Dockerfile', 'portability']],
    ['Medium', 'JavaScript', 'How does async/await work?', ['async', 'await', 'Promise', 'event loop']],
    ['Hard', 'React', 'How do you optimize React performance?', ['useMemo', 'useCallback', 'lazy loading', 'code splitting']],
    ['Hard', 'JavaScript', 'Explain the event loop in JavaScript.', ['call stack', 'microtasks', 'macrotasks', 'async']],
    ['Hard', 'Architecture', 'Explain microservices vs monolithic.', ['microservices', 'monolith', 'decoupling', 'API gateway']],
  ],
  'Data Scientist': [
    ['Easy', 'Statistics', 'What is the difference between the mean and the median? When would you report the median?', ['average', 'middle', 'outlier', 'skew']],
    ['Easy', 'Machine Learning', 'What is overfitting, and how do you notice it?', ['training', 'test', 'validation', 'generalise']],
    ['Easy', 'SQL', 'What is the difference between an inner join and a left join?', ['rows', 'match', 'null', 'table']],
    ['Medium', 'Statistics', 'How would you explain a p-value to a product manager?', ['chance', 'null hypothesis', 'significant', 'sample']],
    ['Medium', 'Data quality', 'A column you need is empty for 30% of customers. What do you do?', ['missing', 'impute', 'bias', 'drop']],
    ['Medium', 'Machine Learning', 'You predict a rare event, such as fraud. Which metrics do you use, and why not accuracy?', ['precision', 'recall', 'imbalanced', 'threshold']],
    ['Hard', 'Experiments', 'Design an A/B test for a new checkout page. How long does it run, and what could mislead you?', ['sample size', 'metric', 'random', 'significance']],
    ['Hard', 'Machine Learning', 'A model did well in testing but badly after launch. How do you find out why?', ['drift', 'leakage', 'distribution', 'monitor']],
    ['Hard', 'Causality', 'Sales rose after a marketing campaign. How would you find out whether the campaign caused it?', ['control', 'confounding', 'baseline', 'correlation']],
  ],
  'ML Engineer': [
    ['Easy', 'Data', 'What is the difference between training, validation and test data?', ['train', 'tune', 'unseen', 'split']],
    ['Easy', 'Models', 'What is the difference between classification and regression? Give an example of each.', ['category', 'number', 'predict', 'label']],
    ['Easy', 'Embeddings', 'What is an embedding, in plain words? Where would you use one?', ['vector', 'similar', 'meaning', 'search']],
    ['Medium', 'Deployment', 'How would you take a model from a notebook to an API that an app can call?', ['container', 'endpoint', 'version', 'test']],
    ['Medium', 'Monitoring', 'What do you watch once a model is live, and when do you train it again?', ['drift', 'latency', 'accuracy', 'alert']],
    ['Medium', 'Models', 'How do you choose between a simple model and a large neural network?', ['baseline', 'data', 'latency', 'interpret']],
    ['Hard', 'System design', 'Design the recommendations for a video app. How do you handle someone who is new?', ['candidate', 'ranking', 'cold start', 'feedback']],
    ['Hard', 'Language models', 'A language model in your product sometimes invents facts. How do you reduce that, and how do you measure it?', ['retrieval', 'evaluation', 'prompt', 'source']],
    ['Hard', 'Training', 'Training takes three days. How do you make it faster without losing quality?', ['GPU', 'batch', 'mixed precision', 'distributed']],
  ],
  'DevOps Engineer': [
    ['Easy', 'Containers', 'What is the difference between a container and a virtual machine?', ['kernel', 'image', 'isolated', 'lightweight']],
    ['Easy', 'CI/CD', 'What is continuous integration? What should a pipeline check?', ['test', 'build', 'merge', 'automatic']],
    ['Easy', 'Linux', 'A server has run out of disk space. How do you find out what is using it?', ['disk', 'logs', 'folder', 'delete']],
    ['Medium', 'Deployment', 'How do you release a new version without downtime, and go back if it fails?', ['rolling', 'blue-green', 'health check', 'rollback']],
    ['Medium', 'Infrastructure as code', 'Why would you describe servers in code, for example with Terraform? What can go wrong?', ['version', 'repeat', 'state', 'review']],
    ['Medium', 'Monitoring', 'Which numbers would you watch for a web service? When should someone be woken up?', ['latency', 'errors', 'traffic', 'alert']],
    ['Hard', 'Kubernetes', 'A pod keeps restarting. How do you find the cause?', ['logs', 'describe', 'memory', 'probe']],
    ['Hard', 'Reliability', 'How would you keep a service running when a whole data center fails?', ['replica', 'failover', 'region', 'backup']],
    ['Hard', 'Security', 'How do you give applications the passwords and keys they need without leaking them?', ['secret', 'rotate', 'access', 'encrypt']],
  ],
  'Android Developer': [
    ['Easy', 'Android', 'What is an Activity? Walk me through the main steps of its lifecycle.', ['onCreate', 'onResume', 'onPause', 'onDestroy']],
    ['Easy', 'Kotlin', 'How does Kotlin help you avoid null pointer crashes?', ['nullable', 'safe call', 'Elvis', 'type']],
    ['Easy', 'Layout', 'How do you show a very long list so that it still scrolls smoothly?', ['RecyclerView', 'recycle', 'adapter', 'LazyColumn']],
    ['Medium', 'Architecture', 'What does a ViewModel do? Why not keep that data in the Activity?', ['rotation', 'state', 'lifecycle', 'LiveData']],
    ['Medium', 'Concurrency', 'How do you load data from the network without freezing the screen?', ['coroutine', 'main thread', 'suspend', 'background']],
    ['Medium', 'Storage', 'An app has to work without internet. How do you store its data and sync it later?', ['Room', 'cache', 'sync', 'conflict']],
    ['Hard', 'Performance', 'People say your app drains the battery. How do you find the cause?', ['WorkManager', 'location', 'wake lock', 'profiler']],
    ['Hard', 'Compose', 'When does Jetpack Compose draw a part of the screen again? How do you keep that fast?', ['recomposition', 'state', 'remember', 'stable']],
    ['Hard', 'Quality', 'An app crashes only on some phones. How do you find the cause and fix it?', ['logs', 'device', 'version', 'reproduce']],
  ],
  'System Design': [
    ['Easy', 'Scaling', 'What is a load balancer, and why would you use one?', ['traffic', 'servers', 'health', 'distribute']],
    ['Easy', 'Scaling', 'What is the difference between scaling up and scaling out?', ['vertical', 'horizontal', 'machine', 'cost']],
    ['Easy', 'Networking', 'What does a CDN do? What would you put on one?', ['cache', 'static', 'location', 'images']],
    ['Medium', 'Design', 'Design a link shortener. How do you create short links, and how do you send people on quickly?', ['key', 'database', 'redirect', 'cache']],
    ['Medium', 'Messaging', 'When would you put a queue between two services?', ['async', 'retry', 'peak', 'decouple']],
    ['Medium', 'Databases', 'How would you choose between a SQL and a NoSQL database for a new product?', ['schema', 'transactions', 'scale', 'query']],
    ['Hard', 'Design', 'Design a chat app. How do messages arrive in order, even after someone was offline?', ['websocket', 'queue', 'sequence', 'delivery']],
    ['Hard', 'Design', 'Design the home feed of a social network with millions of users.', ['fan-out', 'cache', 'ranking', 'timeline']],
    ['Hard', 'Trade-offs', 'What does the CAP theorem mean for a real product? Give an example of a choice you would make.', ['consistency', 'availability', 'partition', 'trade-off']],
  ],
};

// Behavioural questions only come from here and from the admin's question bank, never from the AI, because it
// sometimes sends "Can you define TCP?" as one. Each of these asks for something the student did themselves, and
// how it ended. Keep it that way, and keep more than ten for every level: that is the longest round.
export const BEHAVIOURAL_QUESTIONS = [
  ['Easy', 'Tell me about a project you are proud of. What was your part in it?'],
  ['Easy', 'Tell me about a time you had to learn a new skill quickly to complete a project.'],
  ['Easy', 'How did you help a teammate who was stuck? Give a specific example.'],
  ['Easy', 'Tell me about a time feedback changed your approach to a task.'],
  ['Easy', 'Describe a time you asked for help. How did you ask, and what happened next?'],
  ['Easy', 'Tell me about a goal you set for yourself and reached. How did you keep going?'],
  ['Easy', 'Describe a day when several things were due at once. What did you do first, and why?'],
  ['Easy', 'Tell me about something you explained to another person. How did you know they understood it?'],
  ['Easy', 'Tell me about a time you noticed a small problem and fixed it before anyone asked.'],
  ['Easy', 'Describe a mistake you found in your own work. What did you do about it?'],
  ['Easy', 'Tell me about a task you did not enjoy. How did you still do it well?'],
  ['Easy', 'Tell me about a time you worked with people you had just met. How did you get started together?'],
  ['Easy', 'Describe something you made or organized outside your classes or job. Why did you start it?'],
  ['Easy', 'Tell me about a time you finished something late. What would you do differently now?'],

  ['Medium', 'Tell me about a time you explained a technical decision to a teammate with a different background.'],
  ['Medium', 'Describe a project where you had to balance two conflicting requirements. How did you decide?'],
  ['Medium', 'Walk me through a mistake you made on a project. What changed as a result?'],
  ['Medium', 'Describe a time you had to push back on an unrealistic deadline.'],
  ['Medium', 'Tell me about a time you took ownership of a problem outside your usual responsibilities.'],
  ['Medium', 'Describe a disagreement with a colleague. How did you find a way forward?'],
  ['Medium', 'Give an example of a change you made after hearing from a user. How did you measure the outcome?'],
  ['Medium', 'Tell me about a time you had to start work with unclear instructions. How did you find out what was needed?'],
  ['Medium', 'Describe a time you changed your mind about something at work or in a project. What convinced you?'],
  ['Medium', 'Tell me about a time you had to say no to a request. How did you say it, and how did it go?'],
  ['Medium', 'Describe a time a plan fell apart halfway. What did you do next?'],
  ['Medium', 'Tell me about a time you improved the way your team worked. What was different afterwards?'],
  ['Medium', 'Describe feedback you gave someone that was hard to say. How did you prepare for it?'],
  ['Medium', 'Tell me about a time you had to choose between doing something fast and doing it well. What did you choose, and why?'],

  ['Hard', 'Tell me about the hardest decision you made with too little information. How did you judge the risk?'],
  ['Hard', 'Describe a project that failed although you worked hard on it. What was your share in that, and what did you do afterwards?'],
  ['Hard', 'Tell me about a time you convinced people who were free to ignore you. How did you do it?'],
  ['Hard', 'Describe a conflict between two other people that you helped to settle. What did each of them give up?'],
  ['Hard', 'Tell me about a time you disagreed with your manager or professor on something important. How did it end?'],
  ['Hard', 'Describe a time you had to give bad news to a customer, a user or your team. What did you say, and what happened next?'],
  ['Hard', 'Tell me about a time you stopped something you had already put a lot of work into. How did you decide?'],
  ['Hard', 'Describe a time when doing the right thing made your own work harder. What did you do?'],
  ['Hard', 'Tell me about a time you led people without being in charge. How did you keep them together when it got difficult?'],
  ['Hard', 'Describe a problem that came back after you thought you had solved it. How did you find the real cause?'],
  ['Hard', 'Tell me about a time you worked with someone whose way of working clashed with yours. What did you change yourself?'],
  ['Hard', 'Describe a time you had to win back trust after letting someone down. What did you do, step by step?'],
  ['Hard', 'Tell me about a risk you took although others advised against it. What happened, and would you do it again?'],
  ['Hard', 'Describe a time when pressure made your team cut corners. What did you do about it, and what was the result?'],
];

const suits = difficulty => ([level]) => difficulty === 'Mixed' || level === difficulty;
/** What a good story has. Scoring looks for these when a question names nothing else. */
export const STORY = ['situation', 'task', 'action', 'result'];

export const builtInTechnical = (role, difficulty) => (TECHNICAL_QUESTIONS[practiceRole(role)] || []).filter(suits(difficulty))
  .map(([level, category, text, keyConcepts]) => ({ text, category, difficulty: level, keyConcepts, isAIGenerated: false }));

export const builtInBehavioural = difficulty => BEHAVIOURAL_QUESTIONS.filter(suits(difficulty))
  .map(([level, text]) => ({ text, category: 'Behavioural', difficulty: level, keyConcepts: STORY, isAIGenerated: false }));
