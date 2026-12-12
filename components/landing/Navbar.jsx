"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Menu, X, Sparkles } from "lucide-react";
import { AnimatedThemeToggler } from "@/components/ui/animated-theme-toggler";
import { ShinyButton } from "@/components/ui/shiny-button";

const links = [
  { label: "Features", href: "/#features" },
  { label: "How It Works", href: "/#how-it-works" },
  { label: "Testimonials", href: "/#testimonials" },
  { label: "FAQ", href: "/#faq" },
  { label: "Pricing", href: "/pricing" },
  { label: "Contact", href: "/contact" },
];

/* ── scroll helpers ── */

export function smoothScrollTo(targetY, duration = 950) {
  if (typeof window === "undefined") return;
  const startY = window.scrollY;
  const distance = targetY - startY;
  if (Math.abs(distance) < 2) return;

  const startTime = performance.now();

  function animate(currentTime) {
    const timeElapsed = currentTime - startTime;
    const progress = Math.min(timeElapsed / duration, 1);

    // easeOutExpo curve: 1 - 2^(-10 * progress)
    const ease = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);

    window.scrollTo(0, startY + distance * ease);

    if (progress < 1) {
      requestAnimationFrame(animate);
    }
  }

  requestAnimationFrame(animate);
}

function getCenteredSectionScrollY(el) {
  const navHeight = window.innerWidth >= 640 ? 80 : 64;
  const viewportH = window.innerHeight;
  const sectionH = el.offsetHeight;
  const rect = el.getBoundingClientRect();
  const sectionTop = rect.top + window.scrollY;

  // If the section fits in the viewport (minus navbar), center it vertically
  const availableH = viewportH - navHeight;
  let targetY;
  if (sectionH < availableH) {
    // Center: offset so section's midpoint aligns with viewport's midpoint
    targetY = sectionTop - navHeight - (availableH - sectionH) / 2;
  } else {
    // Section is taller than viewport — just align top edge below navbar
    targetY = sectionTop - navHeight;
  }

  const maxY = document.documentElement.scrollHeight - viewportH;
  return Math.max(0, Math.min(targetY, maxY));
}

function scrollToSection(href) {
  const hash = href.includes("#") ? "#" + href.split("#")[1] : href;
  if (!hash.startsWith("#") || hash === "#") return false;
  const el = document.getElementById(hash.slice(1));
  if (!el) return false;
  const targetY = getCenteredSectionScrollY(el);
  smoothScrollTo(targetY, 950);
  return true;
}

function handleNavClick(e, href) {
  if (href.includes("#")) {
    const isHomePage = window.location.pathname === "/";
    if (isHomePage) {
      if (scrollToSection(href)) {
        e.preventDefault();
      }
    }
  }
}

/* ── NavLink with 2px bottom-border hover ── */

function NavLink({ children, href, isActive }) {
  return (
    <li className="group relative list-none">
      <Link
        href={href}
        onClick={(e) => handleNavClick(e, href)}
        className={`relative block cursor-pointer py-2 text-[14px] font-medium tracking-[-0.01em] transition-colors duration-200 ${
          isActive
            ? "text-[#3b82f6] dark:text-[#a78bfa]"
            : "text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white"
        }`}
        style={{ fontFamily: "'Satoshi', 'Inter', system-ui, sans-serif" }}
      >
        {children}
        <span
          className={`absolute bottom-0 left-0 h-[2px] w-full bg-gradient-to-r from-[#3b82f6] to-[#a78bfa] transition-transform duration-300 origin-left ${
            isActive ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"
          }`}
        />
      </Link>
    </li>
  );
}

/* ═══════════════════════════════════════════════════
   NAVBAR — matches reference prompt exactly:
   Sticky · glassmorphism (60% white, 12px blur) · 80px
   Left: logo 40×40 gradient icon, 12px corners
   Center: horizontal links, 2px bottom-border hover
   Right: Login text + pill CTA (glow hover)
   ═══════════════════════════════════════════════════ */

export function Navbar({ user: propUser }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [user, setUser] = useState(null);
  const pathname = usePathname();

  useEffect(() => {
    if (propUser !== undefined) {
      setUser(propUser);
    }
  }, [propUser]);

  useEffect(() => {
    if (propUser === undefined) {
      fetch("/api/users/me", { credentials: "include", cache: "no-store" })
        .then((r) => r.json())
        .then((d) => {
          if (d?.success) {
            setUser(d.user);
          } else {
            setUser(null);
          }
        })
        .catch(() => setUser(null));
    }
  }, [propUser]);

  useEffect(() => {
    if (window.location.hash) {
      setTimeout(() => {
        scrollToSection(window.location.hash);
      }, 200);
    }
  }, []);

  const getDashboardUrl = () => {
    if (!user) return "/dashboard";
    if (user.isAdmin) return "/admin";
    if (user.accountType === "student") return "/dashboard";
    if (user.accountType === "interviewer") return "/interviewer";
    if (user.accountType === "company") return "/company";
    return "/dashboard";
  };

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 w-full transition-all duration-300 ${
        mobileOpen
          ? "bg-white/[0.97] dark:bg-[#080d22]/[0.97] backdrop-blur-[20px] h-screen overflow-y-auto border-b border-slate-200 dark:border-white/10"
          : "navbar-glass"
      }`}
    >

      <nav className="mx-auto flex h-[64px] sm:h-[80px] max-w-7xl items-center justify-between px-4 sm:px-6">

        {/* ─── LEFT: Logo + Brand ─── */}
        <Link
          href="/"
          onClick={(e) => {
            if (window.location.pathname === "/") {
              e.preventDefault();
              smoothScrollTo(0, 950);
            }
          }}
          className="flex shrink-0 items-center gap-3"
        >
          <img
            src="/logo-active.png?v=21"
            alt="PrepEdge Logo"
            className="w-10 h-10 object-contain flex-shrink-0 translate-y-[-2px] logo-dark-fix transition-all duration-300"
          />
          <span
            className="text-slate-900 dark:text-white inline"
            style={{
              fontFamily: "'Clash Display', 'Inter', system-ui, sans-serif",
              fontWeight: 700,
              fontSize: "20px",
              letterSpacing: "-0.03em",
              lineHeight: 1,
            }}
          >
            PrepEdge
          </span>
        </Link>

        {/* ─── CENTER: Horizontal links ─── */}
        <ul className="hidden flex-1 items-center justify-center gap-7 lg:flex">
          {links.map((l) => {
            const isActive = pathname === l.href;
            return (
              <NavLink key={l.label} href={l.href} isActive={isActive}>
                {l.label}
              </NavLink>
            );
          })}
        </ul>

        {/* ─── RIGHT: Theme toggle + Login + CTA + Mobile toggle ─── */}
        <div className="flex shrink-0 items-center gap-4">
          {/* Animated sun/moon theme toggle */}
          <AnimatedThemeToggler />

          {user ? (
            <div className="hidden lg:block">
              <ShinyButton
                href={getDashboardUrl()}
                className="group h-[40px] px-6 flex items-center justify-center text-[14px] font-semibold"
                style={{
                  fontFamily: "'Satoshi', 'Inter', system-ui, sans-serif"
                }}
              >
                Go to Dashboard
              </ShinyButton>
            </div>
          ) : (
            <>
              {/* Login ShinyButton — matching secondary Hero CTA */}
              <div className="hidden lg:block">
                <ShinyButton
                  href="/login"
                  className="group h-[40px] px-5 flex items-center justify-center text-[14px] font-semibold"
                  style={{
                    "--shiny-cta-bg": "#0f172a",
                    "--shiny-cta-bg-subtle": "#1e293b",
                    fontFamily: "'Satoshi', 'Inter', system-ui, sans-serif"
                  }}
                >
                  Log in
                </ShinyButton>
              </div>

              {/* Primary Get Started ShinyButton — matching primary Hero CTA */}
              <div className="hidden lg:block">
                <ShinyButton
                  href="/signup"
                  className="group h-[40px] px-6 flex items-center justify-center text-[14px] font-semibold"
                  style={{
                    fontFamily: "'Satoshi', 'Inter', system-ui, sans-serif"
                  }}
                >
                  Get Started
                </ShinyButton>
              </div>
            </>
          )}

          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/30 bg-white/60 text-slate-600 backdrop-blur-[12px] shadow-sm transition-all duration-200 hover:bg-white/80 dark:border-white/10 dark:bg-white/[0.08] dark:text-zinc-400 dark:hover:bg-white/[0.14] lg:hidden focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </nav>

      {/* ─── Mobile drawer ─── */}
      {mobileOpen && (
        <div
          className="w-full px-4 py-5 sm:p-6 flex flex-col gap-2 sm:gap-3 h-[calc(100vh-64px)] sm:h-[calc(100vh-80px)] overflow-y-auto bg-white/[0.97] dark:bg-[#080d22]/[0.97] border-t border-slate-200/60 dark:border-white/10"
        >
          {links.map((l) => (
            <Link
              key={l.label}
              href={l.href}
              onClick={(e) => {
                handleNavClick(e, l.href);
                setMobileOpen(false);
              }}
              className="block px-3 sm:px-4 py-2 sm:py-2.5 text-[13px] sm:text-[14px] font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100/60 dark:text-zinc-400 dark:hover:text-white dark:hover:bg-white/5 rounded-xl transition-colors"
              style={{ fontFamily: "'Satoshi', 'Inter', system-ui, sans-serif" }}
            >
              {l.label}
            </Link>
          ))}
          <div className="mt-4 flex flex-col gap-3.5 border-t border-slate-200/60 pt-4 dark:border-white/10">
            {user ? (
              <ShinyButton
                href={getDashboardUrl()}
                onClick={() => setMobileOpen(false)}
                className="group h-[50px] w-full flex items-center justify-center text-[14px] font-semibold"
              >
                Go to Dashboard
              </ShinyButton>
            ) : (
              <>
                <ShinyButton
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="group h-[50px] w-full flex items-center justify-center text-[14px] font-semibold"
                  style={{ '--shiny-cta-bg': '#0f172a', '--shiny-cta-bg-subtle': '#1e293b' }}
                >
                  Log in
                </ShinyButton>
                <ShinyButton
                  href="/signup"
                  onClick={() => setMobileOpen(false)}
                  className="group h-[50px] w-full flex items-center justify-center text-[14px] font-semibold"
                >
                  Get Started
                </ShinyButton>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
