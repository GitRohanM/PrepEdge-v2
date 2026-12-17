export function dashboardPath(user) {
  if (user?.isAdmin) return '/admin';
  if (user?.accountType === 'interviewer') return '/interviewer';
  if (user?.accountType === 'company') return '/company';
  return '/dashboard';
}
