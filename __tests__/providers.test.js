import { render, screen } from '@testing-library/react';
import Providers from '@/app/providers';

test('opening a page asks the server for nothing by itself', async () => {
  fetch.mockClear();
  render(<Providers><p>Page</p></Providers>);
  expect(screen.getByText('Page')).toBeVisible();
  await new Promise(resolve => setTimeout(resolve, 50));
  expect(fetch).not.toHaveBeenCalled();
});
