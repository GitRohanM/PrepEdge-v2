import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  LayoutGrid,
  Mic,
  FileText,
  Bot,
  Lightbulb,
  BarChart3,
  History,
  Briefcase,
  Users,
  Calendar,
  BookOpen,
  Users2,
  User,
  CreditCard,
  LogOut,
  X } from
'lucide-react';
interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}
export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const navSections = [
  {
    title: 'MAIN',
    items: [
    {
      label: 'Overview',
      icon: LayoutGrid,
      active: false
    },
    {
      label: 'Mock Interview',
      icon: Mic,
      active: true
    },
    {
      label: 'Resume',
      icon: FileText,
      active: false
    },
    {
      label: 'AI Coach',
      icon: Bot,
      active: false
    },
    {
      label: 'Study Plan',
      icon: Lightbulb,
      active: false
    }]

  },
  {
    title: 'INSIGHTS',
    items: [
    {
      label: 'Analytics',
      icon: BarChart3,
      active: false
    },
    {
      label: 'History',
      icon: History,
      active: false
    }]

  },
  {
    title: 'CONNECT',
    items: [
    {
      label: 'Job Board',
      icon: Briefcase,
      active: false
    },
    {
      label: 'Book Session',
      icon: Users,
      active: false
    },
    {
      label: 'My Bookings',
      icon: Calendar,
      active: false
    },
    {
      label: 'Resources',
      icon: BookOpen,
      active: false
    },
    {
      label: 'Community',
      icon: Users2,
      active: false
    }]

  },
  {
    title: 'ACCOUNT',
    items: [
    {
      label: 'Profile',
      icon: User,
      active: false
    },
    {
      label: 'Billing & Plan',
      icon: CreditCard,
      active: false
    }]

  }];

  const sidebarContent =
  <div className="flex flex-col h-full bg-white border-r border-slate-200/60 w-[260px] overflow-y-auto">
      {/* Logo Area */}
      <div className="flex items-center justify-between p-6 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-8 h-8 rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-200">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-bold text-slate-900 leading-tight">PrepEdge</h2>
            <p className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">
              Elite Tier
            </p>
          </div>
        </div>
        <button
        className="lg:hidden p-1 text-slate-400 hover:bg-slate-100 rounded-md"
        onClick={onClose}>
        
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <div className="flex-1 px-4 py-2 space-y-6">
        {navSections.map((section, idx) =>
      <div key={idx}>
            <h3 className="px-3 mb-2 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              {section.title}
            </h3>
            <nav className="space-y-0.5" role="navigation">
              {section.items.map((item) => {
            const Icon = item.icon;
            return (
              <a
                key={item.label}
                href="#"
                aria-current={item.active ? 'page' : undefined}
                className={`
                      flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors relative group
                      ${item.active ? 'text-indigo-700 bg-indigo-50/80' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'}
                    `}>
                
                    {item.active &&
                <motion.div
                  layoutId="activeNavIndicator"
                  className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-indigo-600 rounded-r-full" />

                }
                    <Icon
                  className={`w-4 h-4 ${item.active ? 'text-indigo-600' : 'text-slate-400 group-hover:text-slate-600'}`} />
                
                    {item.label}
                  </a>);

          })}
            </nav>
          </div>
      )}
      </div>

      {/* Bottom User Area */}
      <div className="p-4 mt-auto border-t border-slate-100">
        <div className="flex items-center justify-center px-3 py-1.5 mb-4 text-[10px] font-bold tracking-wider text-emerald-700 bg-emerald-50 rounded-lg uppercase border border-emerald-100/50">
          Premium Tier Active
        </div>
        <div className="flex items-center gap-3 px-2">
          <div className="flex items-center justify-center w-9 h-9 rounded-full bg-indigo-600 text-white text-sm font-medium shadow-sm">
            R
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-slate-900 truncate">
              Rohan Manav
            </p>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Student
            </p>
          </div>
          <button className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>;

  return (
    <>
      {/* Desktop Sidebar */}
      <div className="hidden lg:block h-full shrink-0 relative z-20">
        {sidebarContent}
      </div>

      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {isOpen &&
        <>
            <motion.div
            initial={{
              opacity: 0
            }}
            animate={{
              opacity: 1
            }}
            exit={{
              opacity: 0
            }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm z-40 lg:hidden" />
          
            <motion.div
            initial={{
              x: '-100%'
            }}
            animate={{
              x: 0
            }}
            exit={{
              x: '-100%'
            }}
            transition={{
              type: 'spring',
              bounce: 0,
              duration: 0.4
            }}
            className="fixed inset-y-0 left-0 z-50 lg:hidden shadow-2xl">
            
              {sidebarContent}
            </motion.div>
          </>
        }
      </AnimatePresence>
    </>);

}