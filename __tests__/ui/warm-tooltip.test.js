import { act, fireEvent, render, screen } from '@testing-library/react';
import WarmTooltip from '@/components/ui/react-bits/WarmTooltip';

describe('WarmTooltip', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const over = (element, pointerType = 'mouse') => fireEvent(element, Object.assign(new MouseEvent('pointerover', { bubbles: true }), { pointerType }));
  const wait = ms => act(() => jest.advanceTimersByTime(ms));
  function show() {
    render(<WarmTooltip><a href="/a" data-tip="Resume">1</a><a href="/b" data-tip="Jobs">2</a><p>Text</p></WarmTooltip>);
    return [screen.getByText('1'), screen.getByText('2'), screen.getByText('Text')];
  }

  it('waits for the first name, then shows the next one at once', () => {
    const [resume, jobs, text] = show();
    over(resume);
    wait(300);
    expect(screen.queryByText('Resume')).not.toBeInTheDocument();
    wait(100);
    expect(screen.getByText('Resume')).toBeVisible();
    over(jobs);
    expect(screen.getByText('Jobs')).toBeVisible();
    over(text);
    expect(screen.queryByText('Jobs')).not.toBeInTheDocument();
    wait(1000);
    over(resume); // cold again
    expect(screen.queryByText('Resume')).not.toBeInTheDocument();
  });

  it('closes with Escape, and a finger never opens it', () => {
    const [resume, jobs] = show();
    over(resume, 'touch');
    wait(1000);
    expect(screen.queryByText('Resume')).not.toBeInTheDocument();
    over(jobs);
    wait(400);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByText('Jobs')).not.toBeInTheDocument();
  });
});
