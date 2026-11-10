import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Clock,
  Play,
  Trash2,
  Plus,
  Layers,
  CheckCircle,
  MoreVertical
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
    if (!window.confirm(`Are you sure you want to delete "${title}"? This will remove all associated lessons, quizzes, and personal notes.`)) {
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
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">My Courses</h1>
          <p className="text-sm text-slate-400 mt-1">
            Your personal local library of synthesized video bootcamps and lectures.
          </p>
        </div>
        <Link
          to="/create"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs tracking-wide transition shadow-lg shadow-emerald-500/20 w-fit"
        >
          <Plus className="w-4 h-4" />
          Create Course
        </Link>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
        {(['all', 'active', 'completed'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize transition ${
              filter === tab
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Courses Grid */}
      {filteredCourses.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCourses.map(course => {
            const hours = Math.floor(course.total_duration_seconds / 3600);
            const minutes = Math.floor((course.total_duration_seconds % 3600) / 60);
            const durationStr = hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;

            return (
              <div
                key={course.id}
                className="group rounded-2xl bg-[#111827] border border-slate-800 overflow-hidden hover:border-slate-700/80 transition-all flex flex-col justify-between shadow-lg"
              >
                <div>
                  {/* Thumbnail / Header */}
                  <div className="relative aspect-video w-full bg-slate-800 overflow-hidden border-b border-slate-800">
                    {course.thumbnail_url ? (
                      <img
                        src={course.thumbnail_url}
                        alt=""
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-600">YT</div>
                    )}
                    <div className="absolute top-3 left-3 px-2 py-0.5 rounded bg-black/70 backdrop-blur-md text-[10px] font-bold text-emerald-400 border border-emerald-500/30">
                      {course.difficulty_level}
                    </div>
                    <div className="absolute top-3 right-3 px-2 py-0.5 rounded bg-black/70 backdrop-blur-md text-[10px] font-mono text-slate-300 border border-slate-700">
                      {durationStr}
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="p-5 space-y-3">
                    <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      {course.channel_name || 'YouTube Creator'}
                    </p>
                    <h3 className="text-base font-bold text-white line-clamp-2 leading-snug group-hover:text-emerald-400 transition">
                      {course.title}
                    </h3>
                    <div className="flex items-center gap-3 text-xs text-slate-400">
                      <span className="flex items-center gap-1">
                        <Layers className="w-3.5 h-3.5 text-slate-500" />
                        {course.total_modules} Modules
                      </span>
                      <span>·</span>
                      <span className="flex items-center gap-1">
                        <BookOpen className="w-3.5 h-3.5 text-slate-500" />
                        {course.total_lessons} Lessons
                      </span>
                    </div>

                    <div className="pt-2">
                      <ProgressBar progress={course.completion_percentage} showText />
                    </div>
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div className="p-4 bg-slate-900/60 border-t border-slate-800 flex items-center justify-between gap-3">
                  <Link
                    to={`/courses/${course.id}`}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs tracking-wide transition shadow"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Open Course
                  </Link>
                  <button
                    onClick={e => handleDelete(e, course.id, course.title)}
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition"
                    title="Delete course"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="p-12 rounded-2xl bg-[#111827] border border-slate-800 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mx-auto">
            <BookOpen className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-white">No courses match this filter</h3>
            <p className="text-xs text-slate-400">
              Create a new course from any YouTube video or playlist to begin learning.
            </p>
          </div>
          <Link
            to="/create"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs"
          >
            <Plus className="w-4 h-4" />
            Create Course
          </Link>
        </div>
      )}
    </div>
  );
};
