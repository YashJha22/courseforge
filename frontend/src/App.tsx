import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { ThemeProvider } from './context/ThemeContext';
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
    <div className="flex h-screen w-screen overflow-hidden bg-[#0B0E14] text-slate-100 font-sans">
      {/* Sidebar (Desktop fixed, Mobile off-canvas) */}
      <Sidebar
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Mobile Top Bar with Hamburger (hidden on desktop and in lesson view) */}
        {!isLessonView && (
          <header className="lg:hidden h-12 border-b border-slate-800/80 bg-[#0E121A] flex items-center justify-between px-4 flex-shrink-0 z-30">
            <button
              onClick={() => setMobileSidebarOpen(true)}
              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/60"
              aria-label="Open sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-xs font-semibold tracking-tight text-slate-200">CourseForge</span>
            <div className="w-6" /> {/* spacer */}
          </header>
        )}

        <main className="flex-1 overflow-y-auto bg-[#0B0E14]">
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
        </main>
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AppLayout />
      </BrowserRouter>
    </ThemeProvider>
  );
};

export default App;
