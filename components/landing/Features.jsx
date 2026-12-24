const tools = [
  ['AI mock interviews', 'Choose a role and difficulty, from frontend and backend to data science and DevOps.'],
  ['Progress tracking', 'Compare past scores and see which skills deserve another practice round.'],
  ['Resume analysis', 'Check your resume against the role you want and find missing skills or keywords.'],
  ['AI coach', 'Ask for an example or work through a tricky follow-up question.'],
  ['Study plans', 'Get a seven-day plan built around your weakest interview skills.'],
  ['Expert interviews', 'Book a paid, one-on-one session with a real interviewer.'],
];

export function Features() {
  return (
    <section className="wrap home-block tools" id="features" aria-labelledby="toolkit-title">
      <h2 id="toolkit-title">Everything else you bring into the room.</h2>
      <dl>
        {tools.map(([name, detail]) => <div key={name}><dt>{name}</dt><dd>{detail}</dd></div>)}
      </dl>
    </section>
  );
}
