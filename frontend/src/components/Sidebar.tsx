import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  PlusCircle,
  MessageSquare,
  Repeat,
  Settings as SettingsIcon,
  Sun,
  Moon,
  GraduationCap,
  X
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { api } from '../services/api';

interface SidebarProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen = false, onCloseMobile }) => {
  const { theme, toggleTheme } = useTheme();
  const [streak, setStreak] = useState<number>(1);
  const [dueCards, setDueCards] = useState<number>(0);

  useEffect(() => {
    api.getDashboardStats()
      .then(stats => {
        setStreak(stats.current_streak_days || 1);
        setDueCards(stats.due_flashcards_count || 0);
      })
      .catch(() => {});
  }, []);

  const navItems = [
    { name: 'Dashboard', to: '/', icon: LayoutDashboard },
    { name: 'My Courses', to: '/courses', icon: BookOpen },
    { name: 'Create Course', to: '/create', icon: PlusCircle },
    { name: 'AI Tutor', to: '/tutor', icon: MessageSquare },
    { name: 'Revision', to: '/revision', icon: Repeat, badge: dueCards > 0 ? dueCards : undefined },
    { name: 'Settings', to: '/settings', icon: SettingsIcon },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden transition-opacity"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed lg:static top-0 bottom-0 left-0 z-50 w-60 flex-shrink-0 border-r border-slate-800/80 bg-[#0E121A] flex flex-col justify-between select-none transition-transform duration-200 ease-in-out ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div>
          {/* Brand Header */}
          <div className="h-14 flex items-center justify-between px-5 border-b border-slate-800/60">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                <GraduationCap className="w-4 h-4" />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-sm tracking-tight text-slate-100">CourseForge</span>
                <span className="text-[10px] font-mono font-medium px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 border border-slate-700/60">
                  v1.0
                </span>
              </div>
            </div>

            {/* Mobile Close Button */}
            {onCloseMobile && (
              <button
                onClick={onCloseMobile}
                className="lg:hidden p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/60"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Clean Streak Indicator */}
          <div className="px-3.5 py-3">
            <div className="px-3 py-2 rounded-lg bg-slate-900/60 border border-slate-800/70 flex items-center justify-between text-xs">
              <span className="text-slate-400 text-[11px] font-medium">Daily Streak</span>
              <span className="font-mono text-xs font-semibold text-emerald-400">
                {streak} {streak === 1 ? 'day' : 'days'}
              </span>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="px-2 space-y-0.5">
            {navItems.map(item => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onCloseMobile}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                      isActive
                        ? 'bg-slate-800/90 text-emerald-400 font-semibold'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                    }`
                  }
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 flex-shrink-0" />
                    <span>{item.name}</span>
                  </div>
                  {item.badge !== undefined && (
                    <span className="px-1.5 py-0.2 text-[10px] font-mono font-semibold rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Bottom Bar: Mode & Theme Toggle */}
        <div className="p-3 border-t border-slate-800/60 flex items-center justify-between">
          <span className="text-[11px] font-medium text-slate-500 px-2">Local Workspace</span>
          <button
            onClick={toggleTheme}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 transition"
            title="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        </div>
      </aside>
    </>
  );
};
