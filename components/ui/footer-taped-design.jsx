"use client";

import { Linkedin, Twitter, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

const Tape = ({ className }) => (
  <div
    className={cn(
      "absolute h-6 w-48 rotate-[-4deg] bg-[#FFF07C]/80 shadow-md",
      "before:absolute before:inset-y-0 before:-left-1 before:w-2 before:bg-[radial-gradient(circle_at_center,transparent_2px,#FFF07C_2.5px)] before:bg-[length:6px_6px]",
      "after:absolute after:inset-y-0 after:-right-1 after:w-2 after:bg-[radial-gradient(circle_at_center,transparent_2px,#FFF07C_2.5px)] after:bg-[length:6px_6px]",
      className,
    )}
  />
);

export const Component = () => {
  const currentYear = new Date().getFullYear();

  const columns = [
    {
      title: "Resources",
      links: ["Freebies & Audits", "Tools", "Psychology", "Blog", "Components", "Playbooks"],
    },
    {
      title: "Company",
      links: ["Mission", "SaaS Ecosystem", "Affiliate Program", "Referral Program", "Partners", "About Us"],
    },
    {
      title: "Compare",
      links: ["DaaS", "PLG Boutique", "ProductLed", "Vulnabyl", "GrowthMates", "DelightPath"],
    },
  ];

  return (
    <footer className="relative mx-auto w-full max-w-7xl px-4 pb-10 pt-16 sm:px-6">
      <div className="relative overflow-hidden glass-mesh-card p-8 text-[#0A0A0A] shadow-elevated sm:p-12 dark:text-neutral-100">
        <Tape className="-top-3 left-10" />
        <Tape className="-top-3 right-10 rotate-[5deg]" />

        <div className="grid grid-cols-1 gap-12 md:grid-cols-4">
          <div className="md:col-span-1">
            <div className="flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-[#FF0F67] text-white">
                <Sparkles className="h-4 w-4" />
              </span>
              <span className="font-display text-xl font-semibold tracking-tight">PrepEdge</span>
            </div>
            <p className="mt-4 max-w-xs text-sm text-[#454545] dark:text-neutral-400">
              AI-powered interview prep that adapts to you — built to lift offer rates by 23%.
            </p>
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <div className="text-sm font-semibold uppercase tracking-wider">{col.title}</div>
              <ul className="mt-4 space-y-3">
                {col.links.map((link) => (
                  <li key={link}>
                    <a
                      href="#"
                      className="text-sm text-[#454545] transition-colors hover:text-[#FF0F67] dark:text-neutral-400 dark:hover:text-[#FF0F67]"
                    >
                      {link}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-6 border-t border-black/10 pt-6 sm:flex-row sm:items-center dark:border-white/10">
          <p className="text-xs text-[#454545] dark:text-neutral-400">© {currentYear} PrepEdge. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#454545] dark:text-neutral-400">
            <a href="#" className="hover:text-[#FF0F67]">
              Privacy Policy
            </a>
            <a href="#" className="hover:text-[#FF0F67]">
              Terms & Co
            </a>
            <span>
              Built by{" "}
              <a href="#" className="underline underline-offset-2 hover:text-[#FF0F67]">
                PrepEdge Team
              </a>
            </span>
          </div>
          <div className="flex items-center gap-3">
            <a
              href="#"
              aria-label="Twitter"
              className="grid h-9 w-9 place-items-center glass-mesh-btn bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900"
            >
              <Twitter className="h-4 w-4" />
            </a>
            <a
              href="#"
              aria-label="LinkedIn"
              className="grid h-9 w-9 place-items-center glass-mesh-btn bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900"
            >
              <Linkedin className="h-4 w-4" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};

