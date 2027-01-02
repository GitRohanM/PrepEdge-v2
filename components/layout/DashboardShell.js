'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import * as Dialog from '@radix-ui/react-dialog';
import { Menu, X, User, CreditCard, LifeBuoy, LogOut, ChevronRight, PanelLeft, Zap, ChevronsUpDown } from 'lucide-react';
import Logo from '@/components/ui/logo';
import { AnimatedThemeToggler } from '@/components/ui/animated-theme-toggler';
import { ProfileAvatar } from '@/components/ui/profile-avatar';
import { NotificationBell } from '@/components/ui/notification-bell';
import { ErrorCard } from '@/components/ui/error-card';
import { MainSiteLink } from '@/components/ui/main-site-link';
import WarmTooltip from '@/components/ui/react-bits/WarmTooltip';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { dashboardPath } from '@/lib/accounts/dashboard-path';
import { clearDrafts } from '@/components/practice/round';
import Loading from '@/app/loading';
import { DemoBar } from '@/components/demo/DemoBar';
import { DEMO } from '@/lib/demo/mode';
import { fetchWithSession } from '@/lib/fetch-with-session';
import { usePageTitle } from '@/lib/use-page-title';

const LOGIN_ENDED = [401, 403, 404]; // not logged in, suspended, or deleted
const entrance = () => DEMO ? '/demo' : '/login'; // the demo has no passwords
const UserContext = createContext(null);
export const useWorkspaceUser = () => useContext(UserContext);

const checkActiveNav = (item, pathname, searchParams, basePath) => {
  if (item.path.includes('?')) {
    const [itemPath, itemQuery] = item.path.split('?');
    if (pathname !== itemPath) return false;
    const itemParams = new URLSearchParams(itemQuery);
    for (const [key, value] of itemParams.entries()) {
      if (searchParams.get(key) !== value) return false;
    }
    return true;
  }
  if (item.path === basePath) {
    const currentTab = searchParams.get('tab');
    return pathname === basePath && (!currentTab || currentTab === 'overview');
  }
  return pathname === item.path || (item.path !== basePath && pathname.startsWith(item.path + '/'));
};

function AccountMenu({ user, basePath, roleName, logout, compact = false }) {
  const name = user.companyName || user.name;
  const profile = basePath === '/admin' ? '/admin?tab=settings' : basePath + '/profile';
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="account-menu" data-tip={compact ? 'Account' : undefined}>
          <ProfileAvatar src={user.profilePhoto} name={name} showInitials={basePath === '/company'} className="w-9 h-9 text-sm shrink-0" fallbackClassName="account-initial" />
          <span className="sr-only">{compact ? name + ', Account menu' : 'Account menu'}</span>
          {!compact && <>
            <span className="min-w-0 text-left"><b className="block truncate">{name}</b><small>{roleName}</small></span>
            <ChevronsUpDown className="ml-auto shrink-0" size={16}/>
          </>}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="workspace-menu" side={compact ? 'bottom' : 'top'} align={compact ? 'end' : 'start'} sideOffset={8}>
        <DropdownMenuLabel className="truncate">{user.email}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild><Link href={profile}><User size={16} /> Profile settings</Link></DropdownMenuItem>
        {basePath === '/dashboard' && <DropdownMenuItem asChild><Link href="/dashboard/billing"><CreditCard size={16}/> Billing & plan</Link></DropdownMenuItem>}
        <DropdownMenuItem asChild><MainSiteLink href="/contact"><LifeBuoy size={16}/> Contact support</MainSiteLink></DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={logout} className="text-red-600"><LogOut size={16} /> Log out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Sidebar({ mini, navItems, current, onClose, onToggle, ...account }) {
  const groups = new Map();
  for (const item of navItems) {
    const label = item.group || 'Menu';
    if (label === 'Account') continue;
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(item);
  }
  return (
    <div className="rail">
      <div className="rail-logo">
        <Logo size={35} compact={mini} />
        {onClose ? <Dialog.Close className="icon-action" aria-label="Close navigation"><X size={20}/></Dialog.Close>
          : <button className="icon-action" onClick={onToggle} data-tip={mini ? 'Expand sidebar' : undefined} aria-label={mini ? 'Expand sidebar' : 'Collapse sidebar'}><PanelLeft size={18} /></button>}
      </div>
      <nav aria-label="Workspace">
        {[...groups].map(([label, items]) => (
          <div key={label}>
            {!mini && <h2>{label}</h2>}
            {items.map(({ path, label, icon: Icon }) => (
              <Link href={path} key={path} data-tip={mini ? label : undefined} aria-label={label} onClick={onClose}
                aria-current={current?.path === path ? 'page' : undefined}>
                <Icon size={18} />{!mini && label}
              </Link>
            ))}
          </div>
        ))}
      </nav>
      <div className="rail-footer">
        {!mini && account.basePath === '/dashboard' && (account.user.planSummary?.plan || 'free') === 'free' &&
          <Link href="/dashboard/billing" className="upgrade-link" onClick={onClose}><Zap size={16} fill="currentColor" />Upgrade to Pro</Link>}
        <AccountMenu {...account} compact={mini} />
      </div>
    </div>
  );
}

export default function DashboardShell({ children, navItems, roleName, accountTypeCheck, basePath, fullScreenPaths = [] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [user, setUser] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [mini, setMini] = useState(false);
  const [open, setOpen] = useState(false);
  const current = navItems.find(item => checkActiveNav(item, pathname, searchParams, basePath));

  useEffect(() => {
    setOpen(false);
  }, [pathname, searchParams]);

  const place = current?.label || 'Notifications';
  usePageTitle(place);

  // Asked again on every page, because this is how an ended login or a suspension is noticed.
  useEffect(() => {
    const controller = new AbortController();
    fetchWithSession('/api/users/me', { cache: 'no-store', signal: controller.signal })
      .then(async response => {
        if (LOGIN_ENDED.includes(response.status)) return router.replace(entrance());
        const data = await response.json();
        if (controller.signal.aborted) return;
        if (!data.success || !data.user) throw new Error(data.message);
        if (accountTypeCheck && !accountTypeCheck(data.user)) {
          const destination = dashboardPath(data.user);
          return router.replace(destination === basePath ? entrance() : destination);
        }
        setUser(data.user);
      })
      // A server or connection problem says nothing about the login. An open page simply stays.
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    const refresh = e => { if (e.detail) setUser(e.detail); };
    window.addEventListener('prepedge:user-updated', refresh);
    return () => {
      controller.abort();
      window.removeEventListener('prepedge:user-updated', refresh);
    };
  }, [accountTypeCheck, attempt, basePath, pathname, router]);

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    localStorage.removeItem('user'); // earlier versions left the name and email here
    clearDrafts(user._id);
    router.replace(entrance());
  }

  if (!user && failed) return (
    <main className="status-page">
      <ErrorCard message="We couldn’t open your workspace. Check your connection, or try again in a moment." onRetry={() => { setFailed(false); setAttempt(n => n + 1); }} />
    </main>
  );
  if (!user) return <Loading />;
  if (fullScreenPaths.includes(pathname)) return <UserContext.Provider value={user}>{children}</UserContext.Provider>;
  const account = { user, basePath, roleName, logout };
  const sidebar = { ...account, navItems, current };
  return (
    <UserContext.Provider value={user}>
      <div className="workspace" data-mini={mini}>
        <aside className="workspace-aside" aria-label="Sidebar">
          <WarmTooltip><Sidebar {...sidebar} mini={mini} onToggle={() => setMini(!mini)} /></WarmTooltip>
        </aside>
        <div className="workspace-body">
          {DEMO && <DemoBar roleName={roleName} />}
          <header className="workspace-header">
            <Dialog.Root open={open} onOpenChange={setOpen}>
              <Dialog.Trigger className="icon-action rail-trigger" aria-label="Open navigation"><Menu size={21}/></Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="drawer-mask" />
                <Dialog.Content className="drawer" aria-describedby={undefined}>
                  <Dialog.Title className="sr-only">Workspace navigation</Dialog.Title>
                  <Sidebar {...sidebar} onClose={() => setOpen(false)} />
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
            <div className="crumbs">
              <span>{roleName} workspace</span><ChevronRight size={15}/>
              <b className="truncate">{place}</b>
            </div>
            {basePath === '/dashboard' && <Link href="/dashboard/billing" className="plan-link">{user.planSummary?.plan || 'Free'} plan</Link>}
            <AnimatedThemeToggler />
            <NotificationBell basePath={basePath} />
            <AccountMenu {...account} compact />
          </header>
          <main className="workspace-content">{children}</main>
        </div>
      </div>
    </UserContext.Provider>
  );
}
