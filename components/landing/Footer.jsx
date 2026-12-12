"use client";

import Link from "next/link";
import { Twitter, Linkedin, Github, Mail, Sparkles } from "lucide-react";

export function Footer() {
  const currentYear = new Date().getFullYear();

  const sections = [
    {
      title: "Product",
      links: [
        { label: "Mock Interviews", href: "/dashboard/interview" },
        { label: "Resume Analyser", href: "/dashboard/resume" },
        { label: "AI Coach", href: "/dashboard/coach" },
        { label: "Study Plans", href: "/dashboard/study-plan" },
        { label: "Analytics", href: "/dashboard/analytics" },
      ],
    },
    {
      title: "Company",
      links: [
        { label: "About Us", href: "/contact" },
        { label: "Careers", href: "/contact?type=Collaboration&subject=Careers" },
        { label: "Partners", href: "/contact?type=Collaboration&subject=Partnerships" },
        { label: "Press Kit", href: "/contact?type=General%20Inquiry&subject=Press%20Kit" },
      ],
    },
    {
      title: "Resources",
      links: [
        { label: "Documentation", href: "/dashboard/resources" },
        { label: "API Reference", href: "/dashboard" },
        { label: "Community", href: "/dashboard/community" },
        { label: "Help Support", href: "/contact?type=General%20Inquiry&subject=Customer%20Support" },
      ],
    },
    {
      title: "Legal",
      links: [
        { label: "Privacy Policy", href: "/privacy" },
        { label: "Terms of Service", href: "/terms" },
        { label: "Cookie Settings", href: "/privacy#cookies" },
        { label: "Security", href: "/privacy#security" },
      ],
    },
  ];

  return (
    <footer className="relative w-full border-t border-slate-200 bg-[#f8fafc] text-slate-600 dark:border-white/10 dark:bg-[#080d22] dark:text-neutral-400">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 sm:py-16 lg:px-12">
        <div className="grid grid-cols-1 gap-8 sm:gap-10 md:grid-cols-5 lg:gap-12">
          {/* Column 1: Brand */}
          <div className="md:col-span-1 flex flex-col items-start gap-4">
            <Link href="/" className="flex items-center gap-2.5">
              <img
                src="/logo-active.png?v=21"
                alt="PrepEdge Logo"
                className="w-10 h-10 object-contain flex-shrink-0 translate-y-[-2px] logo-dark-fix transition-all duration-300"
              />
              <span className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                PrepEdge
              </span>
            </Link>
            <p className="text-xs sm:text-sm leading-relaxed max-w-xs">
              AI-powered interview prep that adapts to you — built to lift top-tier offer rates.
            </p>
            {/* Social Icons */}
            <div className="mt-2 flex items-center gap-3">
              {[
                { icon: Twitter, href: "https://twitter.com/prepedge", label: "Twitter" },
                { icon: Linkedin, href: "https://linkedin.com/company/prepedge", label: "LinkedIn" },
                { icon: Github, href: "https://github.com/prepedge", label: "GitHub" },
                { icon: Mail, href: "mailto:prepedge.app@gmail.com", label: "Email" },
              ].map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  className="grid h-9 w-9 place-items-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 transition-all hover:bg-brand hover:text-white dark:border-white/10 dark:bg-white/5 dark:text-neutral-400 dark:hover:bg-[#3b82f6] dark:hover:text-white"
                >
                  <s.icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>

          {/* Columns 2-5: Link Sections — 2-col grid on mobile */}
          <div className="grid grid-cols-2 gap-6 sm:gap-8 md:contents">
          {sections.map((sec) => (
            <div key={sec.title} className="flex flex-col gap-3 sm:gap-4">
              <h3 className="font-display text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-white">
                {sec.title}
              </h3>
              <ul className="flex flex-col gap-1.5 sm:gap-2.5">
                {sec.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-xs sm:text-sm transition-colors hover:text-[#3b82f6] dark:hover:text-[#3b82f6]"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-10 sm:mt-16 flex flex-col items-start justify-between gap-4 sm:gap-6 border-t border-slate-200 pt-6 sm:pt-8 sm:flex-row sm:items-center dark:border-white/10">
          <p className="text-xs">
            © {currentYear} PrepEdge Technologies Pvt. Ltd. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
            <span className="text-[#3b82f6] font-semibold">● Online 24/7 Support</span>
            <a href="mailto:prepedge.app@gmail.com" className="hover:underline">
              prepedge.app@gmail.com
            </a>
            <span>+91 1800-123-456 (Toll Free)</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
