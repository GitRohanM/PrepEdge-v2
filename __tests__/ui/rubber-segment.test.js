import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import RubberSegment from '@/components/ui/react-bits/RubberSegment';

const items = [['month', '1 month'], ['year', '1 year']];
function Example({ onChange }) {
  const [value, setValue] = useState('month');
  return <RubberSegment label="Pay for" items={items} value={value} onChange={next => { setValue(next); onChange(next); }} />;
}

describe('RubberSegment', () => {
  // Each button is 100 pixels wide. The test browser has no layout and can't hold a pointer.
  beforeEach(() => {
    jest.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(100);
    jest.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(200);
    jest.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function () { return this.textContent === '1 year' ? 100 : 0; });
    HTMLElement.prototype.setPointerCapture = jest.fn();
  });
  afterEach(() => { jest.restoreAllMocks(); delete HTMLElement.prototype.setPointerCapture; });

  const point = (type, clientX) => {
    const event = new MouseEvent(type, { bubbles: true, clientX, button: 0 });
    fireEvent(screen.getByRole('button', { name: '1 month' }), event);
  };

  it('is a named group of buttons that say which one is chosen', () => {
    const onChange = jest.fn();
    render(<Example onChange={onChange} />);
    expect(screen.getByRole('group', { name: 'Pay for' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '1 year' }));
    expect(onChange).toHaveBeenCalledWith('year');
    expect(screen.getByRole('button', { name: '1 year' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '1 month' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('chooses the nearest one after a drag, and ignores a short one', () => {
    const onChange = jest.fn();
    render(<Example onChange={onChange} />);
    point('pointerdown', 50);
    point('pointermove', 80);
    point('pointerup', 80);
    expect(onChange).not.toHaveBeenCalled();
    jest.useFakeTimers().runAllTimers();
    jest.useRealTimers();
    point('pointerdown', 50);
    point('pointermove', 140);
    point('pointerup', 140);
    expect(onChange.mock.calls).toEqual([['year']]);
  });
});
