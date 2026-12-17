'use client';
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { LayoutGrid, Users, HelpCircle, Briefcase, Settings, Shield } from 'lucide-react';
import DashboardShell from '@/components/layout/DashboardShell';

const NAV = [
  { path: '/admin',              icon: LayoutGrid, label: 'Dashboard',  group: 'Administration' },
  { path: '/admin?tab=users',    icon: Users,      label: 'Users',      group: 'Administration' },
  { path: '/admin?tab=questions', icon: HelpCircle, label: 'Questions', group: 'Administration' },
  { path: '/admin?tab=jobs',     icon: Briefcase,  label: 'Jobs',       group: 'Administration' },
  { path: '/admin?tab=settings', icon: Settings,    label: 'Settings',  group: 'Administration' },
];

function AdminBadge() {
  return (
    <span className="plan-link inline-flex items-center gap-1">
      <Shield size={10} /> Admin
    </span>
  );
}

function AdminLayoutInner({ children }) {
  return (
    <DashboardShell
      navItems={NAV}
      roleName="Admin"
      basePath="/admin"
      accountTypeCheck={user => user.isAdmin === true}
      topBarExtra={<AdminBadge />}
    >
      {children}
    </DashboardShell>
  );
}

export default function AdminLayout({ children }) {
  return (
    <Suspense fallback={
      <div className="loading-root">
        <div className="loading-brand">
          <div className="loading-logo">
            <Shield size={16} color="white" />
          </div>
          <span className="loading-name">PrepEdge</span>
        </div>
        <div className="loading-spinner" />
        <span className="loading-text">Loading admin panel…</span>
      </div>
    }>
      <AdminLayoutInner>{children}</AdminLayoutInner>
    </Suspense>
  );
}
