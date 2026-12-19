'use client';
import './interviewer.css';
import { LayoutGrid, Calendar, Clock, Star, User } from 'lucide-react';
import DashboardShell from '@/components/layout/DashboardShell';

const NAV = [
  { path: '/interviewer',          icon: LayoutGrid, label: 'Dashboard',    group: 'Navigation' },
  { path: '/interviewer/bookings', icon: Calendar,   label: 'Bookings',     group: 'Navigation' },
  { path: '/interviewer/slots',    icon: Clock,      label: 'Availability', group: 'Navigation' },
  { path: '/interviewer/services', icon: Star,       label: 'Services',     group: 'Navigation' },
  { path: '/interviewer/profile',  icon: User,       label: 'Profile',      group: 'Account' },
];

export default function InterviewerLayout({ children }) {
  return (
    <DashboardShell
      navItems={NAV}
      roleName="Interviewer"
      basePath="/interviewer"
      accountTypeCheck={user => user.accountType === 'interviewer'}
    >
      {children}
    </DashboardShell>
  );
}
