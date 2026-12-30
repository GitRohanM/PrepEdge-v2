'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, useRef } from 'react';
import { Menu, X, ArrowRight } from 'lucide-react';
import Logo from '@/components/ui/logo';
import { AnimatedThemeToggler } from '@/components/ui/animated-theme-toggler';
import { dashboardPath } from '@/lib/accounts/dashboard-path';

const links = [
  ['How it works', '/#how-it-works'],
  ['Features', '/#features'],
  ['Pricing', '/#pricing'],
  ['FAQ', '/#faq'],
  ['Contact', '/contact'],
];

export function useVisitor(enabled = true) {
  const [user, setUser] = useState(null);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    fetch('/api/users/me?visitor=1', { cache: 'no-store', signal: controller.signal })
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data?.success) setUser(data.user); })
      .catch(() => {});
    return () => controller.abort();
  }, [enabled]);
  return user;
}

export function Navbar({ user: providedUser }) {
  const visitor = useVisitor(providedUser === undefined);
  const user = providedUser === undefined ? visitor : providedUser;
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const menu = useRef(null);

  useEffect(() => {
    if (!open) return;
    function onKey(event) {
      if (event.key === 'Escape') {
        setOpen(false);
        menu.current?.focus();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header className="site-header">
      <nav aria-label="Main navigation" className="wrap main-nav">
        <Logo />
        <div className="site-links">
          {links.map(([label, href]) => (
            <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined}>{label}</Link>
          ))}
        </div>
        <div className="nav-actions">
          <AnimatedThemeToggler />
          {!user && <Link className="login-link" href="/login">Log in</Link>}
          <Link className="ink-button small" href={user ? dashboardPath(user) : '/signup'}>
            {user ? 'Dashboard' : 'Get started'} <ArrowRight size={17} />
          </Link>
          <button className="icon-action menu-trigger" aria-label={open ? 'Close menu' : 'Open menu'}
            ref={menu} aria-controls="mobile-nav" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </nav>
      {open && (
        <div className="mobile-nav" id="mobile-nav">
          {[...links, ...(!user ? [['Log in', '/login']] : [])].map(([label, href]) => (
            <Link key={href} onClick={() => setOpen(false)} href={href}>{label}<ArrowRight size={17} /></Link>
          ))}
        </div>
      )}
    </header>
  );
}
