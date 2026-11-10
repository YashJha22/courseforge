import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  PlusCircle,
  MessageSquare,
  Repeat,
  Settings as SettingsIcon,
  Flame,
  Sun,
  Moon,
  GraduationCap
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { api } from '../services/api';

export const Sidebar: React.FC = () => {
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
    <aside className="w-64 flex-shrink-0 border-r border-slate-800 bg-[#0E131F] flex flex-col justify-between select-none">
      <div>
        {/* Brand Header */}
        <div className="h-16 flex items-center px-6 border-b border-slate-800/80 gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center shadow-lg shadow-emerald-500/20">
            <GraduationCap className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-base tracking-tight text-white flex items-center gap-1.5">
              CourseForge
              <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                Local
              </span>
            </h1>
            <p className="text-[11px] text-slate-400">AI Personal Academy</p>
          </div>
        </div>

        {/* Streak Pill */}
        <div className="px-4 py-3">
          <div className="px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-amber-500/5 border border-amber-500/20 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-orange-400 fill-orange-400/30 animate-pulse" />
              <span className="text-xs font-semibold text-slate-200">Daily Streak</span>
            </div>
            <span className="text-xs font-bold text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded-full border border-amber-400/20">
              {streak} Days
            </span>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="px-3 space-y-1">
          {navItems.map(item => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-sm font-semibold'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`
                }
              >
                <div className="flex items-center gap-3">
                  <Icon className="w-4 h-4 flex-shrink-0" />
                  <span>{item.name}</span>
                </div>
                {item.badge !== undefined && (
                  <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-emerald-500 text-slate-950">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom Footer & Theme Toggle */}
      <div className="p-4 border-t border-slate-800/80">
        <div className="flex items-center justify-between px-2">
          <div className="text-[11px] text-slate-400 font-medium">
            Local-First · Single User
          </div>
          <button
            onClick={toggleTheme}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition"
            title="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </aside>
  );
};
