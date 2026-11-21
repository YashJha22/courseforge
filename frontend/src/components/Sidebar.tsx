import React from 'react';
import { NavLink, Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { PomodoroWidget } from './PomodoroWidget';
import { useConfig } from '../context/ConfigContext';

interface SidebarProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen = false, onCloseMobile }) => {
  const { demoMode } = useConfig();
  const navItems = [
    { name: 'Dashboard', to: '/' },
    { name: 'My Courses', to: '/courses' },
    { name: 'AI Tutor', to: '/tutor' },
    { name: 'Revision', to: '/revision' },
    { name: 'Settings', to: '/settings' },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-black/30 backdrop-blur-xs lg:hidden transition-opacity"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed lg:static top-0 bottom-0 left-0 z-50 w-60 flex-shrink-0 border-r border-[#E1DBD0] bg-[#F6F2EA] flex flex-col justify-between select-none transition-transform duration-200 ease-in-out ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div>
          {/* Brand Header */}
          <div className="pt-10 pb-8 px-8 flex items-center justify-between">
            <Link
              to="/"
              onClick={onCloseMobile}
              className="font-serif italic text-2xl font-normal text-[#1B1A17] tracking-tight hover:opacity-80 transition-opacity"
            >
              CourseForge
            </Link>

            {/* Mobile Close Button */}
            {onCloseMobile && (
              <button
                onClick={onCloseMobile}
                className="lg:hidden p-1 rounded text-[#6B655B] hover:text-[#1B1A17]"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Navigation Links */}
          <nav className="px-8 space-y-4">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onCloseMobile}
                className={({ isActive }) =>
                  `block text-[15px] transition-colors ${
                    isActive
                      ? 'text-[#7A2E2A] font-medium'
                      : 'text-[#1B1A17] hover:text-[#7A2E2A]'
                  }`
                }
              >
                {item.name}
              </NavLink>
            ))}
          </nav>

          {/* Pomodoro Focus Timer */}
          <div className="px-6 pt-8">
            <PomodoroWidget />
          </div>
        </div>

        {/* Bottom Bar: New course button */}
        <div className="p-8">
          {demoMode ? (
            <div className="py-2.5 px-3 bg-[#EFE9DD] border border-[#E1DBD0] text-[#6B655B] text-xs font-serif italic text-center rounded-xs select-none">
              Public demo: browse the sample courses.
            </div>
          ) : (
            <NavLink
              to="/create"
              onClick={onCloseMobile}
              className="block w-full py-3 px-4 bg-[#1B1A17] text-[#F6F2EA] text-xs font-medium tracking-wider text-center uppercase hover:bg-[#2C2B27] transition-colors rounded-none"
            >
              New course
            </NavLink>
          )}
        </div>
      </aside>
    </>
  );
};
