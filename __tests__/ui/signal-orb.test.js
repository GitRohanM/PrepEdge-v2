import { act, render } from '@testing-library/react';
import SignalOrb from '@/components/ui/react-bits/SignalOrb';

describe('SignalOrb', () => {
  const size = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth');
  afterEach(() => {
    delete window.WebGL2RenderingContext;
    Object.defineProperty(Element.prototype, 'clientWidth', size);
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('draws nothing in a browser without WebGL 2, and screen readers skip it', () => {
    const { container } = render(<SignalOrb state="thinking" />);
    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('canvas')).toBeNull();
  });

  it('follows the voice only while it listens, and gives the graphics card back', () => {
    jest.useFakeTimers();
    window.WebGL2RenderingContext = function () {};
    window.matchMedia = jest.fn(() => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, value: 100 });
    const loseContext = jest.fn(), drawArrays = jest.fn();
    const gl = new Proxy({ getProgramParameter: () => true, getExtension: () => ({ loseContext }), drawArrays }, { get: (known, name) => known[name] ?? (() => ({})) });
    jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(gl);
    const level = jest.fn(() => 0.5);

    const { rerender, unmount, container } = render(<SignalOrb level={level} />);
    act(() => jest.advanceTimersByTime(100));
    expect(container.querySelector('canvas')).toBeInTheDocument();
    expect(drawArrays).toHaveBeenCalled();
    expect(level).not.toHaveBeenCalled();
    rerender(<SignalOrb state="listening" level={level} />);
    act(() => jest.advanceTimersByTime(100));
    expect(level).toHaveBeenCalled();

    unmount();
    expect(loseContext).toHaveBeenCalledTimes(1);
    const drawn = drawArrays.mock.calls.length;
    act(() => jest.advanceTimersByTime(200));
    expect(drawArrays).toHaveBeenCalledTimes(drawn);
  });
});
