import { fireEvent, render, screen, within } from '@testing-library/react';
import { PracticeCalendar } from '@/components/student/practice-calendar';

// 21 December 2026 is a Monday, and it begins at 18:30 on Sunday in UTC.
const weeks = [
  { start: '2026-12-20T18:30:00.000Z', days: [0, 0, 1, 0, 0, 0, 5] },
  { start: '2026-12-27T18:30:00.000Z', days: [0, 2] },
];

test('every practice day has its own date in India, and the days to come have no square', () => {
  const { container } = render(<PracticeCalendar weeks={weeks} />);
  const days = within(screen.getByRole('list', { name: 'Days with practice' })).getAllByRole('listitem').map(item => item.textContent);
  expect(days).toEqual(['Wednesday 23 December: 1 interview', 'Sunday 27 December: 5 interviews', 'Tuesday 29 December: 2 interviews']);
  expect(container.querySelectorAll('[data-day]')).toHaveLength(9);
  expect(screen.getByText('8 interviews').parentElement).toHaveTextContent('8 interviews on 3 days');

  fireEvent.pointerOver(container.querySelector('[data-day="7"]'));
  expect(screen.getByText('Monday 28 December').parentElement).toHaveTextContent('Monday 28 December, no interviews');
});
