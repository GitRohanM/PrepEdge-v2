import { useRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import GradualBlur from '@/components/ui/react-bits/GradualBlur';

function Chat() {
  const pane = useRef(null);
  return <div><div ref={pane} data-testid="pane" /><GradualBlur pane={pane} /></div>;
}

test('the soft edge shows only while there is more below', () => {
  const size = (name, value) => jest.spyOn(HTMLElement.prototype, name, 'get').mockReturnValue(value);
  const total = size('scrollHeight', 300);
  size('clientHeight', 300);
  size('offsetHeight', 50);
  const { container, rerender } = render(<Chat />);
  const edge = container.querySelector('.gradual-blur');
  expect(edge).toHaveAttribute('aria-hidden', 'true');
  expect(edge).toHaveStyle({ opacity: 0 });
  total.mockReturnValue(900);
  rerender(<Chat />); // a longer reply
  expect(edge).toHaveStyle({ opacity: 1 });
  const pane = screen.getByTestId('pane');
  pane.scrollTop = 575;
  fireEvent.scroll(pane);
  expect(edge).toHaveStyle({ opacity: 0.5 });
  pane.scrollTop = 600;
  fireEvent.scroll(pane);
  expect(edge).toHaveStyle({ opacity: 0 });
  jest.restoreAllMocks();
});
