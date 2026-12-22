import { fireEvent, render, screen } from '@testing-library/react';
import SignupPage from '@/app/signup/page';
import FileUpload from '@/components/ui/file-upload';
import { GradientButton } from '@/components/ui/GradientButton';
import { dashboardPath } from '@/lib/dashboard-path';

jest.mock('next-auth/react', () => ({ signIn: jest.fn() }));

test('signup fields and provider choices follow the selected account type', () => {
  render(<SignupPage />);
  fireEvent.click(screen.getByText('Student'));
  expect(screen.getByRole('combobox', { name: /Target role/ })).toBeVisible();
  expect(screen.getByRole('button', { name: /Google/ })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
  expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text');
  fireEvent.click(screen.getByRole('button', { name: /Step 2/ }));
  fireEvent.click(screen.getByText('Company'));
  expect(screen.getByLabelText('Company name')).toBeVisible();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Google/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Step 2/ }));
  fireEvent.click(screen.getByText('Interviewer'));
  expect(screen.queryByLabelText('Company name')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /GitHub/ })).not.toBeInTheDocument();
});

test('removing a chosen resume clears the selection for the parent form', () => {
  const onFileSelect = jest.fn();
  const { container } = render(<FileUpload onFileSelect={onFileSelect} />);
  const file = new File(['example'], 'resume.pdf', { type: 'application/pdf' });
  fireEvent.change(container.querySelector('input[type="file"]'), { target: { files: [file] } });
  expect(onFileSelect).toHaveBeenLastCalledWith(file);
  fireEvent.click(screen.getByRole('button', { name: 'Remove resume.pdf' }));
  expect(onFileSelect).toHaveBeenLastCalledWith(null);
  expect(screen.queryByText('resume.pdf')).not.toBeInTheDocument();
});

test('disabled actions cannot be clicked while a request is pending', () => {
  const submit = jest.fn();
  render(<GradientButton disabled onClick={submit}>Confirm booking</GradientButton>);
  fireEvent.click(screen.getByRole('button', { name: 'Confirm booking' }));
  expect(submit).not.toHaveBeenCalled();
});

test.each([
  [{ accountType: 'student' }, '/dashboard'],
  [{ accountType: 'interviewer' }, '/interviewer'],
  [{ accountType: 'company' }, '/company'],
  [{ accountType: 'student', isAdmin: true }, '/admin'],
])('routes %j to its own workspace', (user, destination) => {
  expect(dashboardPath(user)).toBe(destination);
});
