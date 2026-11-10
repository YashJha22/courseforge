import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Trash2,
  Plus,
  Layers,
  ArrowRight
} from 'lucide-react';
import { api } from '../services/api';
import { CourseResponse } from '../types';
import { ProgressBar } from '../components/ProgressBar';

export const MyCourses: React.FC = () => {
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
    <div className="p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1 border-b border-slate-800/60">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-slate-100">My Courses</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Your personal local library of synthesized video courses.
          </p>
        </div>
        <Link
          to="/create"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-semibold text-xs tracking-wide transition shadow-sm w-fit"
        >
          <Plus className="w-3.5 h-3.5" />
          Create Course
        </Link>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5">
        {(['all', 'active', 'completed'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition ${
              filter === tab
                ? 'bg-slate-800 text-emerald-400 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Course Cards Grid */}
      {filteredCourses.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCourses.map(course => {
            const hours = Math.floor(course.total_duration_seconds / 3600);
            const minutes = Math.floor((course.total_duration_seconds % 3600) / 60);
            const durationStr = hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;

            return (
              <div
                key={course.id}
                className="group rounded-xl bg-[#121721] border border-slate-800/80 overflow-hidden hover:border-slate-700/80 transition flex flex-col justify-between"
              >
                <div>
                  {/* Thumbnail / Header */}
                  <div className="relative aspect-video w-full bg-slate-900 overflow-hidden border-b border-slate-800/80">
                    {course.thumbnail_url ? (
                      <img
                        src={course.thumbnail_url}
                        alt=""
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-600 text-xs font-mono">YT</div>
                    )}
                    <div className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/70 backdrop-blur-sm text-[10px] font-mono text-emerald-400 border border-slate-800">
                      {course.difficulty_level}
                    </div>
                    <div className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-black/70 backdrop-blur-sm text-[10px] font-mono text-slate-300 border border-slate-800">
                      {durationStr}
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="p-4 space-y-2.5">
                    <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider block">
                      {course.channel_name || 'YouTube Creator'}
                    </span>
                    <h3 className="text-sm font-semibold text-slate-100 line-clamp-2 leading-snug group-hover:text-emerald-400 transition">
                      {course.title}
                    </h3>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400">
                      <span>{course.total_modules} Modules</span>
                      <span>·</span>
                      <span>{course.total_lessons} Lessons</span>
                    </div>

                    <div className="pt-1">
                      <ProgressBar progress={course.completion_percentage} size="sm" showText />
                    </div>
                  </div>
                </div>

                {/* Footer Controls */}
                <div className="p-3 bg-slate-900/40 border-t border-slate-800/80 flex items-center justify-between gap-2">
                  <Link
                    to={`/courses/${course.id}`}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-md bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-semibold text-xs transition"
                  >
                    Open Course
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                  <button
                    onClick={e => handleDelete(e, course.id, course.title)}
                    className="p-1.5 rounded-md text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
                    title="Delete course"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="p-8 rounded-xl bg-[#121721] border border-slate-800 text-center space-y-3">
          <BookOpen className="w-6 h-6 text-slate-500 mx-auto" />
          <div className="space-y-0.5">
            <h3 className="text-sm font-semibold text-slate-200">No courses in this view</h3>
            <p className="text-xs text-slate-400">
              Create a course from any YouTube video or playlist to begin learning.
            </p>
          </div>
          <Link
            to="/create"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-500 text-slate-950 font-semibold text-xs"
          >
            <Plus className="w-3 h-3" />
            Create Course
          </Link>
        </div>
      )}
    </div>
  );
};
