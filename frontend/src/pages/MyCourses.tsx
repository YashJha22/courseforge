import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { CourseResponse } from '../types';
import { useSEO } from '../hooks/useSEO';
import { useConfig } from '../context/ConfigContext';

export const MyCourses: React.FC = () => {
  const { demoMode } = useConfig();
  useSEO({
    title: 'My Courses — CourseForge',
    description: 'Explore all your generated courses, view overall progress, and continue learning.',
  });
  const [courses, setCourses] = useState<CourseResponse[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('all');

  const fetchCourses = () => {
    setLoading(true);
    api.getCourses()
      .then(setCourses)
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchCourses();
  }, []);

  const handleDelete = async (e: React.MouseEvent, courseId: number, title: string) => {
    e.preventDefault();
    if (!window.confirm(`Delete "${title}"? This will remove all associated lessons and notes.`)) {
      return;
    }
    try {
      await api.deleteCourse(courseId);
      setCourses(courses.filter(c => c.id !== courseId));
    } catch (err: any) {
      alert(err.message || 'Failed to delete course');
    }
  };

  const filteredCourses = courses.filter(c => {
    if (filter === 'active') return c.completion_percentage < 100;
    if (filter === 'completed') return c.completion_percentage >= 100;
    return true;
  });

  return (
    <div className="py-10 px-8 md:px-14 max-w-6xl mx-auto space-y-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-4 pb-2 border-b border-[#E1DBD0]">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B] mb-2">
            Library
          </p>
          <h1 className="font-serif text-4xl md:text-5xl font-normal text-[#1B1A17] tracking-tight">
            My Courses.
          </h1>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-6 text-xs font-medium uppercase tracking-wider text-[#6B655B]">
          {(['all', 'active', 'completed'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`transition-colors ${
                filter === tab
                  ? 'text-[#7A2E2A] underline underline-offset-4'
                  : 'hover:text-[#1B1A17]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Course Cards Grid */}
      {filteredCourses.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filteredCourses.map(course => {
            const hours = Math.floor(course.total_duration_seconds / 3600);
            const minutes = Math.floor((course.total_duration_seconds % 3600) / 60);
            const durationStr = hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;

            return (
              <div
                key={course.id}
                className="bg-[#EFE9DD] border border-[#E1DBD0] flex flex-col justify-between group hover:border-[#1B1A17] transition-colors"
              >
                <div>
                  {/* Thumbnail */}
                  <div className="relative aspect-video w-full bg-[#1B1A17] overflow-hidden">
                    {course.thumbnail_url ? (
                      <img
                        src={course.thumbnail_url}
                        alt=""
                        className="w-full h-full object-cover opacity-80 group-hover:opacity-90 transition-opacity"
                      />
                    ) : (
                      <div className="w-full h-full bg-[#1B1A17]" />
                    )}
                    <div className="absolute top-2 right-2 px-2 py-0.5 bg-[#1B1A17] text-[#F6F2EA] text-[10px] font-mono">
                      {durationStr}
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="p-5 space-y-2">
                    <p className="text-[10px] uppercase tracking-[0.2em] font-medium text-[#6B655B]">
                      {course.channel_name || 'Course'} · {course.total_modules} Modules
                    </p>
                    <h3 className="font-serif text-xl text-[#1B1A17] leading-snug line-clamp-2">
                      {course.title}
                    </h3>

                    {/* Thin Progress line */}
                    <div className="w-full bg-[#E1DBD0] h-[2px] mt-4">
                      <div
                        className="bg-[#7A2E2A] h-[2px]"
                        style={{ width: `${course.completion_percentage || 0}%` }}
                      />
                    </div>
                    <p className="text-xs text-[#6B655B] pt-1">
                      {course.completion_percentage}% complete · {course.completed_lessons} of {course.total_lessons} done
                    </p>
                  </div>
                </div>

                {/* Footer Controls */}
                <div className="p-5 pt-0 flex items-center justify-between gap-3">
                  <Link
                    to={`/courses/${course.id}`}
                    className="flex-1 py-2.5 px-4 bg-[#1B1A17] hover:bg-[#2C2B27] text-[#F6F2EA] text-xs font-medium uppercase tracking-wider text-center transition-colors rounded-none"
                  >
                    Open Course
                  </Link>
                  {!demoMode && (
                    <button
                      onClick={e => handleDelete(e, course.id, course.title)}
                      className="p-2 text-[#6B655B] hover:text-[#7A2E2A] transition-colors"
                      title="Delete course"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="py-20 text-center space-y-4">
          <p className="font-serif text-xl text-[#1B1A17]">No courses in this view.</p>
          {!demoMode ? (
            <Link
              to="/create"
              className="inline-block bg-[#1B1A17] hover:bg-[#2C2B27] text-[#F6F2EA] text-xs font-medium uppercase tracking-wider px-6 py-3"
            >
              Create New Course
            </Link>
          ) : (
            <p className="text-sm text-[#6B655B] font-serif italic">Public demo: browse the sample courses.</p>
          )}
        </div>
      )}
    </div>
  );
};
