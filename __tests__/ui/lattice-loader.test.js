import { act, render, screen } from '@testing-library/react';
import LatticeLoader from '@/components/ui/react-bits/LatticeLoader';

describe('LatticeLoader', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('names the button it is in, without the changing seconds', () => {
    render(<button type="button"><LatticeLoader label="Reading your answer…" /></button>);
    expect(screen.queryByText('0s')).not.toBeInTheDocument();
    act(() => jest.advanceTimersByTime(4100));
    expect(screen.getByText('4s')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('button')).toHaveAccessibleName('Reading your answer…');
  });

  it('stops its clock when the wait is over', () => {
    const { unmount } = render(<LatticeLoader label="Reading your answer…" />);
    unmount();
    expect(jest.getTimerCount()).toBe(0);
  });
});
