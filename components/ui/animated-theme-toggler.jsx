'use client';

import { Sun, Moon } from 'lucide-react';

export function AnimatedThemeToggler() {
  function toggle() {
    const dark = document.documentElement.classList.toggle('dark');
    try {
      localStorage.setItem('prepedge-theme', dark ? 'dark' : 'light');
    } catch {
      // The current page can still switch themes when storage is disabled.
    }
  }
  return (
    <button className="icon-action" type="button" onClick={toggle} aria-label="Toggle theme">
      <Moon size={20} className="dark:hidden" />
      <Sun size={21} className="hidden dark:block" />
    </button>
  );
}

export default AnimatedThemeToggler;
