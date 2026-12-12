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
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 5,
      padding: '4px 10px', borderRadius: 99,
      background: 'linear-gradient(135deg,#3b82f6,#a855f7)', color: 'white',
      fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em',
      boxShadow: '0 2px 8px rgba(59,130,246,0.35)',
    }}>
      <Shield size={10} /> Admin
    </span>
  );
}

function AdminLayoutInner({ children }) {
  return (
    <DashboardShell
      navItems={NAV}
      roleName="Admin"
      themeKey="admin"
      basePath="/admin"
      accountTypeCheck={user => user.isAdmin === true}
      redirectOnFail="/login"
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
