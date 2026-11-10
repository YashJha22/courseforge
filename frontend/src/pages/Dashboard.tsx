import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Repeat,
  ArrowRight,
  Sparkles,
  Play,
  Flame,
  Plus
} from 'lucide-react';
import { api } from '../services/api';
import { CourseResponse, UserStatsResponse } from '../types';
import { ProgressBar } from '../components/ProgressBar';

export const Dashboard: React.FC = () => {
  const [stats, setStats] = useState<UserStatsResponse | null>(null);
  const [courses, setCourses] = useState<CourseResponse[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    Promise.all([api.getDashboardStats(), api.getCourses()])
      .then(([statsData, coursesData]) => {
        setStats(statsData);
        setCourses(coursesData);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const activeCourse = courses.length > 0 ? courses[0] : null;

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            Welcome to CourseForge
            <span className="text-sm font-normal text-slate-400">· Personal Academy</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Turn unstructured YouTube bootcamps and lectures into structured courses you finish.
          </p>
        </div>
        <Link
          to="/create"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-semibold text-xs tracking-wide transition shadow-lg shadow-emerald-500/20 w-fit"
        >
          <Plus className="w-4 h-4" />
          Create New Course
        </Link>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-[#111827] border border-slate-800/80 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-400">Active Courses</p>
            <p className="text-2xl font-bold text-white mt-1">{stats?.total_courses || 0}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <BookOpen className="w-5 h-5" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#111827] border border-slate-800/80 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-400">Lessons Completed</p>
            <p className="text-2xl font-bold text-white mt-1">{stats?.total_lessons_completed || 0}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#111827] border border-slate-800/80 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-400">Study Time</p>
            <p className="text-2xl font-bold text-white mt-1">
              {Math.floor((stats?.total_study_minutes || 0) / 60)}h {(stats?.total_study_minutes || 0) % 60}m
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#111827] border border-slate-800/80 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-400">Flashcards Due</p>
            <p className="text-2xl font-bold text-white mt-1">{stats?.due_flashcards_count || 0}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
            <Repeat className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Continue Learning Spotlight */}
      {activeCourse ? (
        <div className="p-6 rounded-2xl bg-gradient-to-r from-emerald-950/40 via-[#111827] to-[#111827] border border-emerald-500/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative overflow-hidden">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              Pick Up Where You Left Off
            </div>
            <h2 className="text-xl font-bold text-white leading-tight">
              {activeCourse.title}
            </h2>
            <p className="text-xs text-slate-400 line-clamp-1">
              {activeCourse.channel_name} · {activeCourse.total_modules} Modules · {activeCourse.total_lessons} Lessons
            </p>
            <div className="w-full max-w-md pt-1">
              <ProgressBar progress={activeCourse.completion_percentage} showText />
            </div>
          </div>
          <Link
            to={`/courses/${activeCourse.id}`}
            className="flex-shrink-0 inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs tracking-wide transition shadow-lg shadow-emerald-500/25"
          >
            <Play className="w-4 h-4 fill-current" />
            Resume Course
          </Link>
        </div>
      ) : (
        <div className="p-8 rounded-2xl bg-[#111827] border border-slate-800 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mx-auto">
            <BookOpen className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-white">No courses created yet</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Paste a YouTube video or playlist URL to generate your first complete structured course.
            </p>
          </div>
          <Link
            to="/create"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs transition"
          >
            <Plus className="w-4 h-4" />
            Create Your First Course
          </Link>
        </div>
      )}

      {/* Grid: Courses Overview & Due Flashcards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Active Courses List */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white">Your Courses</h3>
            <Link to="/courses" className="text-xs text-emerald-400 hover:underline flex items-center gap-1 font-medium">
              View all ({courses.length}) <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-3">
            {courses.slice(0, 3).map(course => (
              <Link
                key={course.id}
                to={`/courses/${course.id}`}
                className="p-4 rounded-xl bg-[#111827] hover:bg-slate-800/60 border border-slate-800 transition flex items-center justify-between gap-4 block group"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-14 h-14 rounded-lg bg-slate-800 flex-shrink-0 overflow-hidden border border-slate-700/60">
                    {course.thumbnail_url ? (
                      <img src={course.thumbnail_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-500 text-xs">YT</div>
                    )}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <h4 className="text-sm font-semibold text-slate-200 group-hover:text-emerald-400 transition truncate">
                      {course.title}
                    </h4>
                    <p className="text-xs text-slate-400">
                      {course.channel_name} · {course.completed_lessons} of {course.total_lessons} completed
                    </p>
                  </div>
                </div>
                <div className="w-28 flex-shrink-0 hidden sm:block">
                  <ProgressBar progress={course.completion_percentage} showText />
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Spaced Repetition Due Card Widget */}
        <div className="p-6 rounded-2xl bg-[#111827] border border-slate-800 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
              <Repeat className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-white">Daily Spaced Revision</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              SuperMemo-2 schedule. Review core concepts at the exact moment before you forget them.
            </p>
            <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-center">
              <span className="text-3xl font-extrabold text-white">{stats?.due_flashcards_count || 0}</span>
              <p className="text-[11px] text-slate-400 font-medium uppercase tracking-wider mt-0.5">Cards due today</p>
            </div>
          </div>
          <Link
            to="/revision"
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition border border-slate-700"
          >
            Start Revision
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
};
