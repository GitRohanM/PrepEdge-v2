import { render, screen } from '@testing-library/react';
import ErrorPage from '@/app/error';

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  fetch.mockReset();
  fetch.mockRejectedValue(new Error('offline')); // reporting may fail without a second error
  window.history.replaceState(null, '', '/reset-password?token=secret');
});
afterEach(() => jest.restoreAllMocks());

test('a crash is reported without the query of the address', () => {
  render(<ErrorPage error={Object.assign(new Error('x is undefined'), { digest: 'd1' })} reset={() => {}} />);
  expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible();
  const [[url, { body }]] = fetch.mock.calls;
  expect(url).toBe('/api/errors');
  expect(JSON.parse(body)).toEqual({ page: '/reset-password', message: 'x is undefined', digest: 'd1' });
});

test('a file from before an update is not a crash', () => {
  render(<ErrorPage error={Object.assign(new Error('Loading chunk 12 failed.'), { name: 'ChunkLoadError' })} reset={() => {}} />);
  expect(fetch).not.toHaveBeenCalled();
});
