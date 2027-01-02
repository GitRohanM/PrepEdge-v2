import { act, fireEvent, render, screen } from '@testing-library/react';
import FuseButton from '@/components/ui/react-bits/FuseButton';

describe('FuseButton', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const show = props => {
    const onCommit = jest.fn(async () => {});
    return { onCommit, ...render(<FuseButton label="Remove" busyLabel="Removing…" name="10:00 AM" onCommit={onCommit} {...props} />) };
  };
  const press = name => fireEvent.click(screen.getByRole('button', { name }));
  const wait = ms => act(() => jest.advanceTimersByTimeAsync(ms));

  it('does nothing until the time is up, and then does it once', async () => {
    const { onCommit } = show();
    press('Remove 10:00 AM');
    expect(screen.getByRole('status')).toHaveTextContent('You have 6 seconds to undo.');
    await wait(5800);
    expect(onCommit).not.toHaveBeenCalled();
    await wait(5000);
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Remove 10:00 AM' })).toBeEnabled(); // it failed, so try again
  });

  it('can be undone, but not by the second half of a double click', async () => {
    const { onCommit, unmount } = show();
    press('Remove 10:00 AM');
    press('Undo: remove 10:00 AM');
    expect(screen.getByRole('button', { name: 'Undo: remove 10:00 AM' })).toBeVisible();
    await wait(1000);
    press('Undo: remove 10:00 AM');
    await wait(10000);
    unmount();
    expect(onCommit).not.toHaveBeenCalled();
  });

  it.each([['opening another page', ({ unmount }) => unmount()], ['closing the tab', () => fireEvent(window, new Event('pagehide'))]])('%s does not cancel it', async (_, leave) => {
    const view = show();
    press('Remove 10:00 AM');
    await act(async () => leave(view));
    await wait(10000);
    expect(view.onCommit).toHaveBeenCalledTimes(1);
  });

  it('can do it at once', async () => {
    const { onCommit } = show({ seconds: 0 });
    await act(async () => press('Remove 10:00 AM'));
    expect(onCommit).toHaveBeenCalledTimes(1);
  });
});
