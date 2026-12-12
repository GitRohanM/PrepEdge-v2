import React from 'react';
import { Sun, Bell, Menu } from 'lucide-react';
interface TopBarProps {
  onOpenSidebar: () => void;
}
export function TopBar({ onOpenSidebar }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 w-full border-b border-slate-200/60 bg-white/60 backdrop-blur-xl">
      <div className="flex h-16 items-center justify-between px-6">
        <div className="flex items-center gap-3">
          <button
            onClick={onOpenSidebar}
            className="lg:hidden p-2 -ml-2 text-slate-500 hover:bg-slate-100 rounded-lg transition-colors"
            aria-label="Open menu">
            
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-slate-400 font-medium">Main</span>
            <span className="text-slate-300">/</span>
            <span className="text-slate-900 font-semibold">Mock Interview</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden sm:flex items-center justify-center px-2.5 py-1 text-[10px] font-bold tracking-wider text-amber-900 bg-amber-100 rounded-full uppercase">
            Elite
          </div>

          <div className="flex items-center gap-1">
            <button
              className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100/80 rounded-full transition-colors"
              aria-label="Toggle theme">
              
              <Sun className="w-4 h-4" />
            </button>
            <button
              className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100/80 rounded-full transition-colors relative"
              aria-label="Notifications">
              
              <Bell className="w-4 h-4" />
              <span className="absolute top-2 right-2 w-1.5 h-1.5 bg-indigo-500 rounded-full"></span>
            </button>
          </div>

          <div className="hidden sm:block w-px h-4 bg-slate-200 mx-1"></div>

          <button
            className="hidden sm:flex items-center justify-center w-8 h-8 rounded-full bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition-colors shadow-sm"
            aria-label="User profile">
            
            R
          </button>
        </div>
      </div>
    </header>);

}