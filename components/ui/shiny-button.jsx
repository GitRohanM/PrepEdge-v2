'use client';

import * as React from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

export function ShinyButton({ children, onClick, href, className = "", ...props }) {
  const css = `
    @property --gradient-angle {
      syntax: "<angle>";
      initial-value: 0deg;
      inherits: false;
    }

    @property --gradient-angle-offset {
      syntax: "<angle>";
      initial-value: 0deg;
      inherits: false;
    }

    @property --gradient-percent {
      syntax: "<percentage>";
      initial-value: 5%;
      inherits: false;
    }

    @property --gradient-shine {
      syntax: "<color>";
      initial-value: white;
      inherits: false;
    }

    .shiny-cta {
      --shiny-cta-bg: #090d16;
      --shiny-cta-bg-subtle: #172033;
      --shiny-cta-fg: #ffffff;
      --shiny-cta-highlight: #3b82f6;
      --shiny-cta-highlight-subtle: #a855f7;
      --animation: gradient-angle linear infinite;
      --duration: 3s;
      --shadow-size: 2px;
      --transition: 800ms cubic-bezier(0.25, 1, 0.5, 1);
      
      isolation: isolate;
      position: relative;
      overflow: hidden;
      cursor: pointer;
      outline-offset: 4px;
      padding: 0.95rem 2.25rem;
      font-size: 1rem;
      line-height: 1.2;
      font-weight: 600;
      border: 1.5px solid transparent;
      border-radius: 360px;
      color: var(--shiny-cta-fg);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      background: linear-gradient(var(--shiny-cta-bg), var(--shiny-cta-bg)) padding-box,
        conic-gradient(
          from calc(var(--gradient-angle) - var(--gradient-angle-offset)),
          transparent,
          var(--shiny-cta-highlight) var(--gradient-percent),
          var(--gradient-shine) calc(var(--gradient-percent) * 2),
          var(--shiny-cta-highlight) calc(var(--gradient-percent) * 3),
          transparent calc(var(--gradient-percent) * 4)
        ) border-box;
      box-shadow: inset 0 0 0 1px var(--shiny-cta-bg-subtle), 0 8px 24px rgba(59, 130, 246, 0.15);
      transition: --gradient-angle-offset 800ms cubic-bezier(0.25, 1, 0.5, 1),
                  --gradient-percent 800ms cubic-bezier(0.25, 1, 0.5, 1),
                  --gradient-shine 800ms cubic-bezier(0.25, 1, 0.5, 1),
                  transform 300ms cubic-bezier(0.25, 1, 0.5, 1),
                  box-shadow 300ms cubic-bezier(0.25, 1, 0.5, 1);
      user-select: none;
    }

    .dark .shiny-cta {
      --shiny-cta-bg: #020617;
      --shiny-cta-bg-subtle: #0f172a;
      box-shadow: inset 0 0 0 1px var(--shiny-cta-bg-subtle), 0 8px 24px rgba(168, 85, 247, 0.1);
    }

    .shiny-cta::before,
    .shiny-cta::after {
      content: "";
      pointer-events: none;
      position: absolute;
      inset-inline-start: 50%;
      inset-block-start: 50%;
      translate: -50% -50%;
      z-index: -1;
    }

    .shiny-cta:active {
      transform: scale(0.97) translateY(1px);
    }

    /* Dots pattern */
    .shiny-cta::before {
      --size: calc(100% - var(--shadow-size) * 3);
      --position: 2px;
      --space: calc(var(--position) * 2);
      width: var(--size);
      height: var(--size);
      background: radial-gradient(
        circle at var(--position) var(--position),
        rgba(255, 255, 255, 0.45) calc(var(--position) / 4),
        transparent 0
      ) padding-box;
      background-size: var(--space) var(--space);
      background-repeat: space;
      mask-image: conic-gradient(
        from calc(var(--gradient-angle) + 45deg),
        black,
        transparent 10% 90%,
        black
      );
      border-radius: inherit;
      opacity: 0.35;
      z-index: -1;
    }

    /* Inner shimmer */
    .shiny-cta::after {
      --animation: shimmer linear infinite;
      width: 100%;
      aspect-ratio: 1;
      background: linear-gradient(
        -50deg,
        transparent,
        var(--shiny-cta-highlight),
        transparent
      );
      opacity: 0.45;
    }

    .shiny-cta span {
      z-index: 1;
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
    }

    /* Animate */
    .shiny-cta,
    .shiny-cta::before,
    .shiny-cta::after {
      animation: var(--animation) var(--duration),
        var(--animation) calc(var(--duration) / 0.4) reverse paused;
      animation-composition: add;
    }

    .shiny-cta:is(:hover, :focus-visible) {
      --gradient-percent: 20%;
      --gradient-angle-offset: 95deg;
      --gradient-shine: var(--shiny-cta-highlight-subtle);
      transform: scale(1.05);
      box-shadow: inset 0 0 0 1px var(--shiny-cta-bg-subtle), 0 0 25px rgba(59, 130, 246, 0.4);
    }

    .dark .shiny-cta:is(:hover, :focus-visible) {
      box-shadow: inset 0 0 0 1px var(--shiny-cta-bg-subtle), 0 0 25px rgba(168, 85, 247, 0.4);
    }

    .shiny-cta:is(:hover, :focus-visible),
    .shiny-cta:is(:hover, :focus-visible)::before,
    .shiny-cta:is(:hover, :focus-visible)::after {
      animation-play-state: running;
    }

    @keyframes gradient-angle {
      to {
        --gradient-angle: 360deg;
      }
    }

    @keyframes shimmer {
      to {
        rotate: 360deg;
      }
    }
  `;

  const content = (
    <>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <span className="relative z-10">{children}</span>
    </>
  );

  if (href) {
    return (
      <Link href={href} className={cn("shiny-cta text-decoration-none", className)} onClick={onClick} {...props}>
        {content}
      </Link>
    );
  }

  return (
    <button className={cn("shiny-cta", className)} onClick={onClick} {...props}>
      {content}
    </button>
  );
}
