import { act, render } from '@testing-library/react';
import { VoiceMeter } from '@/components/practice/VoiceMeter';

const original = window.matchMedia;
beforeEach(() => jest.useFakeTimers());
afterEach(() => { jest.useRealTimers(); window.matchMedia = original; });
const raised = container => [...container.querySelectorAll('i')].filter(bar => bar.style.transform).length;

test.each([[false], [true]])('shows that the microphone hears the student, and clears afterwards (less motion: %s)', matches => {
  window.matchMedia = () => ({ matches });
  const { container, rerender } = render(<VoiceMeter live level={() => 0.5} />);
  act(() => jest.advanceTimersByTime(300));
  expect(raised(container)).toBeGreaterThan(0);
  rerender(<VoiceMeter live={false} level={() => 0.5} />);
  expect(raised(container)).toBe(0);
});

test('with less motion, silence stays flat', () => {
  window.matchMedia = () => ({ matches: true });
  const { container } = render(<VoiceMeter live level={() => 0} />);
  act(() => jest.advanceTimersByTime(300));
  expect(raised(container)).toBe(0);
});
