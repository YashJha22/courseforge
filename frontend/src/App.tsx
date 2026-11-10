import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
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

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <div className="flex h-screen w-screen overflow-hidden bg-[#0B0F17] text-slate-100 font-sans">
          {/* Main App Navigation Sidebar */}
          <Sidebar />

          {/* Main Content Area */}
          <main className="flex-1 overflow-y-auto bg-[#0B0F17]">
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
      </BrowserRouter>
    </ThemeProvider>
  );
};
export default App;
