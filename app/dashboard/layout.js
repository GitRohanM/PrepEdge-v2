'use client';
import { useRef } from 'react';
import { InterviewRequest } from '@/components/student/interview-request';
import {
  LayoutGrid, Mic, Code, FileText, History, BarChart2, Bot,
  Users, BookOpen, Calendar, User, Lightbulb, Shield,
  Briefcase, CreditCard
} from 'lucide-react';
import DashboardShell from '@/components/layout/DashboardShell';

const NAV = [
  { path: '/dashboard',            icon: LayoutGrid, label: 'Overview',       group: 'Main' },
  { path: '/dashboard/interview',  icon: Mic,        label: 'Mock Interview', group: 'Main' },
  { path: '/dashboard/resume',     icon: FileText,   label: 'Resume',         group: 'Main' },
  { path: '/dashboard/coach',      icon: Bot,        label: 'AI Coach',       group: 'Main' },
  { path: '/dashboard/study-plan', icon: Lightbulb,  label: 'Study Plan',     group: 'Main' },
  { path: '/dashboard/analytics',  icon: BarChart2,  label: 'Analytics',      group: 'Insights' },
  { path: '/dashboard/history',    icon: History,    label: 'History',        group: 'Insights' },
  { path: '/dashboard/jobs',       icon: Briefcase,  label: 'Job Board',      group: 'Connect' },
  { path: '/dashboard/book',       icon: Users,      label: 'Book Session',   group: 'Connect' },
  { path: '/dashboard/bookings',   icon: Calendar,   label: 'My Bookings',    group: 'Connect' },
  { path: '/dashboard/resources',  icon: BookOpen,   label: 'Resources',      group: 'Connect' },
  { path: '/dashboard/community',  icon: Users,      label: 'Community',      group: 'Connect' },
  { path: '/dashboard/profile',    icon: User,       label: 'Profile',        group: 'Account' },
  { path: '/dashboard/billing',    icon: CreditCard, label: 'Billing & Plan', group: 'Account' },
];

// The interview room fills the screen. It has its own way back.
const FULL_SCREEN = ['/dashboard/interview'];

export default function DashboardLayout({ children }) {
  const request = useRef(null);
  return (
    <DashboardShell
      navItems={NAV}
      roleName="Student"
      basePath="/dashboard"
      fullScreenPaths={FULL_SCREEN}
      accountTypeCheck={user => user.accountType === 'student' && !user.isAdmin}
    >
      <InterviewRequest.Provider value={request}>{children}</InterviewRequest.Provider>
    </DashboardShell>
  );
}
