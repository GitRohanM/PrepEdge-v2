// The AI names resources but does not link them. The first matching name wins, so keep specific names first.
const LINKS = [
  [['mock interview'], '/dashboard/interview'],
  [['system design primer', 'donnemartin'], 'https://github.com/donnemartin/system-design-primer'],
  [['freecodecamp'], 'https://www.freecodecamp.org'],
  [['leetcode'], 'https://leetcode.com'],
  [['hackerrank'], 'https://www.hackerrank.com'],
  [['mdn', 'developer.mozilla'], 'https://developer.mozilla.org'],
  [['nltk'], 'https://www.nltk.org'],
  [['spacy'], 'https://spacy.io'],
  [['scikit-learn', 'scikit learn', 'sklearn'], 'https://scikit-learn.org'],
  [['tensorflow'], 'https://www.tensorflow.org'],
  [['pytorch'], 'https://pytorch.org'],
  [['pandas'], 'https://pandas.pydata.org'],
  [['numpy'], 'https://numpy.org'],
  [['huggingface', 'hugging face'], 'https://huggingface.co'],
  [['next.js', 'nextjs'], 'https://nextjs.org/docs'],
  [['react'], 'https://react.dev'],
  [['tailwind'], 'https://tailwindcss.com/docs'],
  [['typescript'], 'https://www.typescriptlang.org/docs'],
  [['vue'], 'https://vuejs.org'],
  [['angular'], 'https://angular.dev'],
  [['redux'], 'https://redux.js.org'],
  [['node.js', 'nodejs'], 'https://nodejs.org/docs'],
  [['express.js', 'expressjs'], 'https://expressjs.com'],
  [['mongoose'], 'https://mongoosejs.com/docs'],
  [['mongodb'], 'https://www.mongodb.com/docs'],
  [['postgres'], 'https://www.postgresql.org/docs'],
  [['redis'], 'https://redis.io/docs'],
  [['prisma'], 'https://www.prisma.io/docs'],
  [['sequelize'], 'https://sequelize.org'],
  [['docker'], 'https://docs.docker.com'],
  [['kubernetes', 'k8s'], 'https://kubernetes.io/docs'],
  [['aws', 'amazon web services'], 'https://docs.aws.amazon.com'],
  [['gcp', 'google cloud'], 'https://cloud.google.com/docs'],
  [['azure'], 'https://learn.microsoft.com/azure'],
  [['github'], 'https://github.com'],
  [['git doc'], 'https://git-scm.com/doc'],
  [['django'], 'https://docs.djangoproject.com'],
  [['flask'], 'https://flask.palletsprojects.com'],
  [['fastapi'], 'https://fastapi.tiangolo.com'],
  [['python'], 'https://docs.python.org/3'],
  [['graphql'], 'https://graphql.org/learn'],
  [['jest'], 'https://jestjs.io'],
  [['cypress'], 'https://docs.cypress.io'],
  [['playwright'], 'https://playwright.dev'],
];

export function resourceUrl(name) {
  if (/^https?:\/\//i.test(name)) return name;
  const text = name.toLowerCase();
  const known = LINKS.find(([words]) => words.some(word => text.includes(word)));
  return known ? known[1] : 'https://www.google.com/search?q=' + encodeURIComponent(name);
}
