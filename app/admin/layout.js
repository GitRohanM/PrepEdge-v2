'use client';
import { Suspense } from 'react';
import './admin.css';
import { LayoutGrid, Users, HelpCircle, Briefcase, Settings, UserCheck, ChartColumn, History, Library, MessagesSquare, Undo2 } from 'lucide-react';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import DashboardShell from '@/components/layout/DashboardShell';

const NAV = [
  { path: '/admin',              icon: LayoutGrid, label: 'Dashboard',  group: 'Administration' },
  { path: '/admin?tab=users',    icon: Users,      label: 'Users',      group: 'Administration' },
  { path: '/admin?tab=approvals', label: 'Approvals', icon: UserCheck, group: 'Administration' },
  { path: '/admin?tab=refunds', label: 'Refunds', icon: Undo2, group: 'Administration' },
  { path: '/admin?tab=questions', icon: HelpCircle, label: 'Questions', group: 'Administration' },
  { path: '/admin?tab=jobs',     icon: Briefcase,  label: 'Jobs',       group: 'Administration' },
  { path: '/admin?tab=resources', icon: Library, label: 'Resources', group: 'Administration' },
  { path: '/admin?tab=community', icon: MessagesSquare, label: 'Community', group: 'Administration' },
  { path: '/admin?tab=analytics', label: 'Analytics', icon: ChartColumn, group: 'Platform' },
  { path: '/admin?tab=activity', label: 'Activity log', icon: History, group: 'Platform' },
  { path: '/admin?tab=settings', icon: Settings,    label: 'Settings',  group: 'Platform' },
];

function AdminLayoutInner({ children }) {
  return (
    <DashboardShell
      navItems={NAV}
      roleName="Admin"
      basePath="/admin"
      accountTypeCheck={user => user.isAdmin === true}
    >
      {children}
    </DashboardShell>
  );
}

export default function AdminLayout({ children }) {
  return (
    <Suspense fallback={<SkeletonCard label="Loading admin" />}>
      <AdminLayoutInner>{children}</AdminLayoutInner>
    </Suspense>
  );
}
