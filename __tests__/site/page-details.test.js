import { render, screen } from '@testing-library/react';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';
import { AverageNote } from '@/components/company/applicants';
import { DEMO_REFUSAL, problemClass } from '@/lib/demo/mode';
import { skills } from '@/lib/practice/student-progress';
import { topicName } from '@/lib/wording';

test('only the refusal of the demo is shown without red', () => {
  expect(problemClass(DEMO_REFUSAL)).toBe('form-error is-demo');
  expect(problemClass('We couldn’t save that.')).toBe('form-error');
});

test('a list explains practice averages once, and only when it shows one', () => {
  const { container, rerender } = render(<AverageNote items={[{ mockScore: 80 }, { mockScore: 0 }, { mockScore: null }]} />);
  expect(screen.getAllByText(/partially answered rounds/)).toHaveLength(1);
  rerender(<AverageNote items={[{ mockScore: null }]} />);
  expect(container).toBeEmptyDOMElement();
});

test('a study plan names the skills like the dashboard', () => {
  const shown = ['Communication Clarity', 'Concept Understanding', 'Problem-Solving', 'Real-World Application'].map(topicName);
  expect(shown).toEqual(skills.map(({ name }) => name));
  expect(topicName('Caching')).toBe('Caching');
});

test('search engines get the public pages, and nothing that needs a login', () => {
  const paths = sitemap().map(({ url }) => new URL(url).pathname);
  expect(paths).toEqual(expect.arrayContaining(['/', '/pricing', '/contact']));
  expect(paths.join()).not.toMatch(/dashboard|admin|company|interviewer|api/);
  expect(robots().sitemap).toMatch(/\/sitemap\.xml$/);
});
