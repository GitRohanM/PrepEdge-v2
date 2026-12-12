'use client';
import { useState, useEffect, useRef } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { 
  LogOut, 
  ChevronLeft, 
  ChevronRight,
  Menu, 
  X, 
  Sparkles, 
  Zap, 
  Sun, 
  Moon, 
  Bell,
  LayoutDashboard,
  Mic,
  Code,
  FileText,
  Map,
  Bot,
  BarChart3,
  Clock,
  Briefcase,
  Calendar,
  Bookmark,
  Users,
  BookOpen,
  User,
  CreditCard,
  LifeBuoy
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { ProfileAvatar } from '@/components/ui/profile-avatar';
import { NotificationBell } from '@/components/ui/notification-bell';
import { AnimatedThemeToggler } from '@/components/ui/animated-theme-toggler';
import { UnifiedBackground } from '@/components/ui/unified-background';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';

// Plan badge configuration
const PLAN_BADGE = {
  free:  { label: 'Free',  bg: '#f1f5f9', color: '#475569', border: '#e2e8f0' },
  pro:   { label: 'Pro',   bg: 'linear-gradient(135deg,#3b82f6,#a855f7)', color: 'white', border: 'transparent' },
  elite: { label: 'Elite', bg: 'linear-gradient(135deg,#f59e0b,#d97706)', color: 'white', border: 'transparent' },
};

function PlanBadge({ user }) {
  const planId = user?.planSummary?.plan || 'free';
  const cfg = PLAN_BADGE[planId] || PLAN_BADGE.free;
  return (
    <Link href="/dashboard/billing"
      title={planId === 'free' ? 'Upgrade your plan' : 'Manage subscription'}
      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider text-decoration-none shrink-0"
      style={{
        background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.border}`,
        boxShadow: planId === 'pro' ? '0 2px 8px rgba(59,130,246,0.3)' : planId === 'elite' ? '0 2px 8px rgba(245,158,11,0.3)' : 'none',
      }}>
      {cfg.label}
    </Link>
  );
}

// Group NAV items dynamically in Sidebar
const getNavSections = (navItems) => {
  const sectionsMap = {};
  navItems.forEach(item => {
    const groupName = (item.group || 'MAIN').toUpperCase();
    if (!sectionsMap[groupName]) {
      sectionsMap[groupName] = [];
    }
    sectionsMap[groupName].push(item);
  });
  return Object.keys(sectionsMap).map(label => ({
    label,
    items: sectionsMap[label],
  }));
};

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

function Sidebar({ isMini, user, pathname, navItems, basePath, logout, onToggleMini, onClose, roleName = 'Student' }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [hoveredPath, setHoveredPath] = useState(null);
  const planId = user?.planSummary?.plan || 'free';
  const sections = getNavSections(navItems.filter(item => item.group?.toLowerCase() !== 'account'));

  return (
    <aside
      className="fixed left-0 top-0 bottom-0 flex flex-col bg-white dark:bg-slate-950 z-30 transition-all duration-300"
      style={{
        width: isMini ? 72 : 210,
        borderRight: '1px solid rgba(0, 0, 0, 0.06)',
      }}
    >
      {/* Logo */}
      <div className={cn(
        "px-4 pt-5 pb-3 flex items-center gap-2.5 relative flex-shrink-0",
        isMini && "justify-center px-0"
      )}>
        <img
          src="/logo-active.png?v=21"
          alt="PrepEdge Logo"
          className="w-9 h-9 object-contain flex-shrink-0 translate-y-[-2px] logo-dark-fix transition-all duration-300"
        />
        {!isMini && (
          <div className="flex flex-col min-w-0">
            <span className="text-[15px] font-bold text-[#0f172a] dark:text-white leading-tight truncate">
              PrepEdge
            </span>
            <span className="text-[10px] font-semibold uppercase text-[#94a3b8] tracking-[0.08em] truncate">
              {basePath === '/dashboard' ? (planId === 'free' ? 'Student Tier' : `${planId} Tier`) : `${roleName} Console`}
            </span>
          </div>
        )}
        <button 
          onClick={onToggleMini || onClose} 
          className={cn(
            "absolute top-1/2 -translate-y-1/2 transition-all duration-200 flex items-center justify-center text-[#94a3b8] z-30",
            isMini 
              ? "-right-3 w-6 h-6 rounded-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow hover:text-[#3b82f6] dark:hover:text-indigo-400" 
              : "right-3 w-6 h-6 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
          )}
        >
          {onClose ? <X size={14} /> : isMini ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-2 space-y-4">
        {sections.map((section) => (
          <div key={section.label}>
            {!isMini && (
              <div className="px-2 mb-1.5">
                <span className="text-[11px] font-semibold uppercase text-[#94a3b8] tracking-[0.08em]">
                  {section.label}
                </span>
              </div>
            )}
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const active = checkActiveNav(item, pathname, searchParams, basePath);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.path}
                    href={item.path}
                    onClick={onClose}
                    onMouseEnter={() => setHoveredPath(item.path)}
                    onMouseLeave={() => setHoveredPath(null)}
                    className={cn(
                      "w-full flex items-center transition-colors duration-150 relative overflow-hidden select-none",
                      isMini ? "justify-center px-0 py-2.5 rounded-xl" : "gap-3 px-3 py-2.5 rounded-lg text-[13.5px] font-semibold tracking-wide",
                      active ? "text-[#4f46e5] dark:text-indigo-400 font-bold" : "text-[#475569] dark:text-slate-400 hover:text-[#0f172a] dark:hover:text-white"
                    )}
                    style={{
                      background: active ? 'rgba(99, 102, 241, 0.10)' : undefined,
                    }}
                  >
                    {!active && hoveredPath === item.path && (
                      <motion.div
                        layoutId="hoverNavBackground"
                        className="absolute inset-0 bg-blue-500/5 dark:bg-white/[0.03] z-0 rounded-lg"
                        transition={{ type: "spring", stiffness: 300, damping: 25 }}
                      />
                    )}
                    <motion.div
                      className={cn(
                        "flex items-center relative z-10",
                        isMini ? "justify-center w-auto gap-0" : "gap-3 w-full"
                      )}
                      animate={{ x: (!isMini && hoveredPath === item.path) ? 4 : 0 }}
                      transition={{ type: "spring", stiffness: 300, damping: 25 }}
                    >
                      <Icon size={isMini ? 19 : 18} strokeWidth={active ? 2.2 : 1.8} className="shrink-0" />
                      {!isMini && <span>{item.label}</span>}
                    </motion.div>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom */}
      <div className="px-3 pb-4 space-y-3 flex-shrink-0">
        {!isMini && basePath === '/dashboard' && (
          <>
            {planId === 'free' ? (
              <button 
                onClick={() => router.push('/dashboard/billing')}
                className="gradient-btn w-full py-2.5 rounded-xl text-[13px] font-semibold flex items-center justify-center gap-2"
              >
                <Zap size={14} />
                Upgrade to Pro
              </button>
            ) : (
              <div className="w-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 font-extrabold text-[10px] uppercase tracking-wider text-center py-2 rounded-xl">
                Premium Tier Active
              </div>
            )}
          </>
        )}

        {user && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button 
                className={cn(
                  "flex items-center text-left rounded-xl transition-all duration-200 select-none",
                  isMini 
                    ? "w-11 h-11 mx-auto justify-center p-0 hover:bg-slate-100/80 dark:hover:bg-slate-800/60" 
                    : "w-full gap-3 px-3 py-2.5 hover:bg-slate-100/80 dark:hover:bg-slate-800/60",
                  "focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                )}
              >
                <ProfileAvatar 
                  src={user.profilePhoto} 
                  name={user.companyName || user.name} 
                  className={cn(
                    "font-bold shrink-0 text-white transition-all duration-200",
                    isMini ? "w-10 h-10 text-[13px]" : "w-9 h-9 text-[12px]"
                  )} 
                  fallbackClassName="text-white"
                  style={{
                    background: 'linear-gradient(135deg, #3b82f6, #a855f7)',
                  }}
                />
                {!isMini && (
                  <div className="flex flex-col flex-1 min-w-0">
                    <span className="text-[13.5px] font-bold text-[#0f172a] dark:text-slate-200 truncate leading-tight">
                      {user.companyName || user.name}
                    </span>
                    <span className="text-[10px] font-semibold uppercase text-[#94a3b8] tracking-[0.08em] leading-none mt-1">
                      {roleName}
                    </span>
                  </div>
                )}
                {!isMini && (
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400 opacity-60 ml-auto shrink-0">
                    <path d="m7 15 5 5 5-5"/>
                    <path d="m7 9 5-5 5 5"/>
                  </svg>
                )}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent 
              className="w-52 border border-slate-200/60 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-xl rounded-2xl p-1 z-50 mb-1.5" 
              side={isMini ? "right" : "top"} 
              align={isMini ? "end" : "start"}
              sideOffset={8}
            >
              <DropdownMenuGroup>
                <DropdownMenuItem 
                  onClick={() => {
                    const profilePath = basePath === '/interviewer' ? '/interviewer/profile' : basePath === '/company' ? '/company/profile' : basePath === '/admin' ? '/admin?tab=settings' : '/dashboard/profile';
                    router.push(profilePath);
                  }} 
                  className="cursor-pointer font-bold py-2 px-2.5 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white focus:text-slate-900 dark:focus:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60 focus:bg-slate-100 dark:focus:bg-slate-800/60 rounded-lg flex items-center gap-2 transition-colors"
                >
                  <User size={13} className="opacity-60" />
                  <span>Profile Settings</span>
                </DropdownMenuItem>
                {basePath === '/dashboard' && (
                  <DropdownMenuItem onClick={() => router.push('/dashboard/billing')} className="cursor-pointer font-bold py-2 px-2.5 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white focus:text-slate-900 dark:focus:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60 focus:bg-slate-100 dark:focus:bg-slate-800/60 rounded-lg flex items-center gap-2 transition-colors">
                    <CreditCard size={13} className="opacity-60" />
                    <span>Billing & Plan</span>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => router.push('/contact')} className="cursor-pointer font-bold py-2 px-2.5 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white focus:text-slate-900 dark:focus:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60 focus:bg-slate-100 dark:focus:bg-slate-800/60 rounded-lg flex items-center gap-2 transition-colors">
                  <LifeBuoy size={13} className="opacity-60" />
                  <span>Support Helpdesk</span>
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator className="bg-slate-100 dark:bg-slate-800/60 my-1" />
              <DropdownMenuItem onClick={logout} className="cursor-pointer font-bold py-2 px-2.5 text-xs text-red-500 hover:text-red-700 focus:text-red-700 hover:bg-red-500/10 focus:bg-red-500/10 rounded-lg flex items-center gap-2 transition-colors">
                <LogOut size={13} className="opacity-80" />
                <span>Sign Out</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </aside>
  );
}

export default function DashboardShell({
  children, navItems, roleName = 'Student', themeKey = 'student',
  accountTypeCheck, redirectOnFail = '/dashboard', topBarExtra, basePath = '/dashboard',
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [user, setUser] = useState(null);
  const [mini, setMini] = useState(false);
  const [mob, setMob] = useState(false);

  const [isDark, setIsDark] = useState(false);
  const containerRef = useRef(null);

  // Sync Dark mode state
  useEffect(() => {
    setIsDark(document.documentElement.classList.contains("dark"));
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains("dark"));
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, []);

  // Spotlight mouse listener
  useEffect(() => {
    const handleMouseMove = (e) => {
      if (containerRef.current) {
        containerRef.current.style.setProperty("--spotlight-x", `${e.clientX}px`);
        containerRef.current.style.setProperty("--spotlight-y", `${e.clientY}px`);
      }
    };
    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  // Fetch Current User
  useEffect(() => {
    fetch('/api/users/me', { credentials: 'include', cache: 'no-store' })
      .then(r => r.json())
      .then(d => {
        if (!d.success) return router.push('/login');
        if (accountTypeCheck && !accountTypeCheck(d.user)) {
          const dest = d.user.isAdmin ? '/admin'
                     : d.user.accountType === 'interviewer' ? '/interviewer'
                     : d.user.accountType === 'company' ? '/company'
                     : '/dashboard';
          if (pathname && pathname.startsWith(dest)) {
            return router.push('/login');
          }
          return router.push(dest);
        }
        setUser(d.user);
      })
      .catch(() => router.push('/login'));
      
    const onUserUpdated = e => setUser(e.detail || null);
    window.addEventListener('prepedge:user-updated', onUserUpdated);
    return () => window.removeEventListener('prepedge:user-updated', onUserUpdated);
  }, [router, accountTypeCheck, redirectOnFail, pathname]);

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    localStorage.removeItem('user');
    router.push('/login');
  };

  // Resolve Breadcrumbs
  const currentItem = navItems.find(n => checkActiveNav(n, pathname, searchParams, basePath));
  const sectionLabel = currentItem?.group || 'Main';
  const pageLabel = currentItem?.label || 'Overview';

  const sidebarWidth = mini ? 72 : 210;

  return (
    <UnifiedBackground
      ref={containerRef}
      isDark={isDark}
      className="spotlight-container"
      containerClassName="shell-root flex flex-row min-h-screen w-full relative bg-[#f8fafc] dark:bg-[#0a0d1a]"
    >
      {/* Desktop Sidebar */}
      <aside className="hidden md:block flex-shrink-0 transition-all duration-300" style={{ width: sidebarWidth }}>
        <Sidebar 
          isMini={mini} 
          user={user} 
          pathname={pathname} 
          navItems={navItems} 
          basePath={basePath} 
          logout={logout}
          roleName={roleName}
          onToggleMini={() => setMini(m => !m)}
        />
      </aside>

      {/* Mobile Drawer Overlay */}
      <AnimatePresence>
        {mob && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.4 }}
              exit={{ opacity: 0 }}
              onClick={() => setMob(false)}
              className="fixed inset-0 bg-black z-40 md:hidden"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed inset-y-0 left-0 z-50 md:hidden flex"
            >
              <Sidebar 
                isMini={false} 
                user={user} 
                pathname={pathname} 
                navItems={navItems} 
                basePath={basePath} 
                logout={logout}
                roleName={roleName}
                onClose={() => setMob(false)}
              />
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Main viewport */}
      <div 
        className="flex-1 flex flex-col min-w-0 transition-all duration-300"
        style={{
          marginLeft: 0,
        }}
      >
        {/* Spotlight cursor effect */}
        <div
          className="fixed inset-0 pointer-events-none z-10"
          style={{
            background:
              'radial-gradient(600px circle at var(--spotlight-x, 50%) var(--spotlight-y, 50%), rgba(139,92,246,0.05), transparent 70%)',
          }}
        />

        {/* Content background gradient */}
        <div
          className="fixed top-0 right-0 pointer-events-none z-0"
          style={{
            width: '100%',
            height: '100%',
            background:
              'radial-gradient(ellipse at top right, rgba(139,92,246,0.08), transparent 60%)',
          }}
        />

        <div className="relative z-20 flex flex-col flex-1 min-h-screen">
          {/* Header / TopBar */}
          <header className="h-14 flex items-center justify-between px-6 flex-shrink-0 bg-transparent border-b border-slate-100/50 dark:border-slate-800/50">
            {/* Breadcrumb / Left Cluster */}
            <div className="flex items-center gap-2 text-sm">
              <button 
                onClick={() => setMob(true)} 
                className="md:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Menu size={18} />
              </button>
              <span className="hidden md:inline text-[#94a3b8] font-medium capitalize">{sectionLabel}</span>
              <span className="hidden md:inline text-[#94a3b8]">/</span>
              <span className="hidden md:inline text-[#0f172a] dark:text-white font-bold">{pageLabel}</span>
            </div>

            {/* Right Cluster */}
            <div className="flex items-center gap-3">
              {user && basePath === '/dashboard' && <PlanBadge user={user} />}
              {topBarExtra}
              <AnimatedThemeToggler />
              <NotificationBell />
              {user && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center text-white text-[11px] font-bold focus:outline-none focus:ring-2 focus:ring-blue-500/25 transition-all select-none">
                      <ProfileAvatar 
                        src={user.profilePhoto} 
                        name={user.companyName || user.name} 
                        className="w-8 h-8 text-[11px] font-bold" 
                        fallbackClassName="text-white"
                        style={{
                          background: 'linear-gradient(135deg, #3b82f6, #a855f7)',
                        }}
                      />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-56 mt-1.5 border border-slate-200/60 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-xl rounded-2xl p-1" align="end">
                    <DropdownMenuLabel className="flex items-start gap-3 p-2.5">
                      <div className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center text-white text-[11px] font-bold flex-shrink-0">
                        <ProfileAvatar 
                          src={user.profilePhoto} 
                          name={user.companyName || user.name} 
                          className="w-8 h-8 text-[11px] font-bold" 
                          fallbackClassName="text-white"
                          style={{
                            background: 'linear-gradient(135deg, #3b82f6, #a855f7)',
                          }}
                        />
                      </div>
                      <div className="flex min-w-0 flex-col">
                        <span className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">{user.name}</span>
                        <span className="truncate text-[10px] font-semibold text-slate-400 dark:text-slate-500">
                          {user.email}
                        </span>
                      </div>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator className="bg-slate-100 dark:bg-slate-800/60" />
                    <DropdownMenuGroup>
                      <DropdownMenuItem 
                        onClick={() => {
                          const profilePath = basePath === '/interviewer' ? '/interviewer/profile' : basePath === '/company' ? '/company/profile' : basePath === '/admin' ? '/admin?tab=settings' : '/dashboard/profile';
                          router.push(profilePath);
                        }} 
                        className="cursor-pointer font-bold py-2 px-2.5 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white focus:text-slate-900 dark:focus:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60 focus:bg-slate-100 dark:focus:bg-slate-800/60 rounded-lg flex items-center gap-2 transition-colors"
                      >
                        <User size={13} className="opacity-60 shrink-0" />
                        <span>Profile Settings</span>
                      </DropdownMenuItem>
                      {basePath === '/dashboard' && (
                        <DropdownMenuItem onClick={() => router.push('/dashboard/billing')} className="cursor-pointer font-bold py-2 px-2.5 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white focus:text-slate-900 dark:focus:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60 focus:bg-slate-100 dark:focus:bg-slate-800/60 rounded-lg flex items-center gap-2 transition-colors">
                          <CreditCard size={13} className="opacity-60 shrink-0" />
                          <span>Billing & Plan</span>
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem onClick={() => router.push('/contact')} className="cursor-pointer font-bold py-2 px-2.5 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white focus:text-slate-900 dark:focus:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60 focus:bg-slate-100 dark:focus:bg-slate-800/60 rounded-lg flex items-center gap-2 transition-colors">
                        <LifeBuoy size={13} className="opacity-60 shrink-0" />
                        <span>Support Helpdesk</span>
                      </DropdownMenuItem>
                    </DropdownMenuGroup>
                    <DropdownMenuSeparator className="bg-slate-100 dark:bg-slate-800/60" />
                    <DropdownMenuItem onClick={logout} className="cursor-pointer font-bold py-2 px-2.5 text-xs text-red-500 hover:text-red-700 focus:text-red-700 hover:bg-red-500/10 focus:bg-red-500/10 rounded-lg flex items-center gap-2 transition-colors">
                      <LogOut size={13} className="opacity-80 shrink-0" />
                      <span>Sign Out</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </header>

          {/* Main scroll container */}
          <main className="flex-1 px-6 pb-8 pt-4 overflow-y-auto">
            <div className="max-w-[1280px] mx-auto w-full">
              {children}
            </div>
          </main>
        </div>
      </div>
    </UnifiedBackground>
  );
}
