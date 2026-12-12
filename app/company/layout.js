'use client';
import { LayoutGrid, Briefcase, Users, Building2 } from 'lucide-react';
import DashboardShell from '@/components/layout/DashboardShell';

const NAV = [
  { path: '/company',            icon: LayoutGrid, label: 'Dashboard',       group: 'Navigation' },
  { path: '/company/jobs',       icon: Briefcase,  label: 'Job Listings',    group: 'Navigation' },
  { path: '/company/candidates', icon: Users,      label: 'Candidates',      group: 'Navigation' },
  { path: '/company/profile',    icon: Building2,  label: 'Company Profile', group: 'Account' },
];

export default function CompanyLayout({ children }) {
  return (
    <DashboardShell
      navItems={NAV}
      roleName="Company"
      themeKey="company"
      basePath="/company"
      accountTypeCheck={user => user.accountType === 'company'}
      redirectOnFail="/dashboard"
    >
      {children}
    </DashboardShell>
  );
}
