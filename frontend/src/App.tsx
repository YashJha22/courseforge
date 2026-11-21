import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { ThemeProvider } from './context/ThemeContext';
import { PomodoroProvider } from './context/PomodoroContext';
import { ConfigProvider } from './context/ConfigContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ServerWakeUpGate } from './components/ServerWakeUpGate';
import { Sidebar } from './components/Sidebar';
import { Dashboard } from './pages/Dashboard';
import { MyCourses } from './pages/MyCourses';
import { CreateCourse } from './pages/CreateCourse';
import { CourseWorkspace } from './pages/CourseWorkspace';
import { LessonWorkspace } from './pages/LessonWorkspace';
import { PlacementTest } from './pages/PlacementTest';
import { AITutor } from './pages/AITutor';
import { Revision } from './pages/Revision';
import { Settings } from './pages/Settings';

const AppLayout: React.FC = () => {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const location = useLocation();

  // Lesson workspace has its own dedicated top bar
  const isLessonView = location.pathname.includes('/lessons/');

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#F6F2EA] text-[#1B1A17] font-sans">
      {/* Sidebar (Desktop fixed, Mobile off-canvas) — hidden in focused lesson workspace view */}
      {!isLessonView && (
        <Sidebar
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Mobile Top Bar with Hamburger (hidden on desktop and in lesson view) */}
        {!isLessonView && (
          <header className="lg:hidden h-14 border-b border-[#E1DBD0] bg-[#F6F2EA] flex items-center justify-between px-5 flex-shrink-0 z-30">
            <button
              onClick={() => setMobileSidebarOpen(true)}
              className="p-1.5 rounded text-[#1B1A17] hover:bg-[#EFE9DD]"
              aria-label="Open sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-serif italic text-lg text-[#1B1A17]">CourseForge</span>
            <div className="w-6" /> {/* spacer */}
          </header>
        )}

        <main className="flex-1 overflow-y-auto bg-[#F6F2EA] flex flex-col">
          <div className="flex-1">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/courses" element={<MyCourses />} />
              <Route path="/create" element={<CreateCourse />} />
              <Route path="/courses/:id" element={<CourseWorkspace />} />
              <Route path="/courses/:id/lessons/:lessonId" element={<LessonWorkspace />} />
              <Route path="/courses/:id/placement" element={<PlacementTest />} />
              <Route path="/tutor" element={<AITutor />} />
              <Route path="/revision" element={<Revision />} />
              <Route path="/settings" element={<Settings />} />
            </Routes>
          </div>
          {/* Subtle portfolio footer */}
          {!isLessonView && (
            <footer className="py-2.5 px-6 border-t border-[#E1DBD0]/60 bg-[#F6F2EA] text-center text-xs text-[#8C8275] font-sans flex-shrink-0">
              Portfolio project. Hosted on free tier, first load may take ~30s.
            </footer>
          )}
        </main>
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <ServerWakeUpGate>
        <ThemeProvider>
          <ConfigProvider>
            <PomodoroProvider>
              <BrowserRouter>
                <AppLayout />
              </BrowserRouter>
            </PomodoroProvider>
          </ConfigProvider>
        </ThemeProvider>
      </ServerWakeUpGate>
    </ErrorBoundary>
  );
};

export default App;
