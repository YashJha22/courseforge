import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Repeat,
  ArrowRight,
  Play,
  Plus,
  Calendar,
  Layers,
  Sparkles,
  TrendingUp
} from 'lucide-react';
import { api } from '../services/api';
import { CourseResponse, UserStatsResponse, LearningPlanResponse, LearningPlanDayResponse } from '../types';
import { ProgressBar } from '../components/ProgressBar';

export const Dashboard: React.FC = () => {
  const [stats, setStats] = useState<UserStatsResponse | null>(null);
  const [courses, setCourses] = useState<CourseResponse[]>([]);
  const [activePlan, setActivePlan] = useState<LearningPlanResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    Promise.all([api.getDashboardStats(), api.getCourses()])
      .then(async ([statsData, coursesData]) => {
        setStats(statsData);
        setCourses(coursesData);

        // Fetch today's plan from the most recent active course if available
        if (coursesData.length > 0) {
          try {
            const planData = await api.getRoadmap(coursesData[0].id);
            setActivePlan(planData);
          } catch (_) {}
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const activeCourse = courses.length > 0 ? courses[0] : null;
  const todayDay: LearningPlanDayResponse | undefined = activePlan?.days?.find(d => d.day_number === 1) || activePlan?.days?.[0];

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1 border-b border-slate-800/60">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-slate-100">
            Welcome back
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Your personal learning workspace for YouTube courses and structured mastery.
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

      {/* Compact Statistics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-[#121721] border border-slate-800/80 flex items-center justify-between">
          <div className="space-y-0.5">
            <span className="text-[11px] font-medium text-slate-400">Active Courses</span>
            <p className="text-lg font-bold text-slate-100 font-mono">{stats?.total_courses || 0}</p>
          </div>
          <BookOpen className="w-4 h-4 text-emerald-400 opacity-80" />
        </div>

        <div className="p-3.5 rounded-xl bg-[#121721] border border-slate-800/80 flex items-center justify-between">
          <div className="space-y-0.5">
            <span className="text-[11px] font-medium text-slate-400">Lessons Completed</span>
            <p className="text-lg font-bold text-slate-100 font-mono">{stats?.total_lessons_completed || 0}</p>
          </div>
          <CheckCircle2 className="w-4 h-4 text-teal-400 opacity-80" />
        </div>

        <div className="p-3.5 rounded-xl bg-[#121721] border border-slate-800/80 flex items-center justify-between">
          <div className="space-y-0.5">
            <span className="text-[11px] font-medium text-slate-400">Study Time</span>
            <p className="text-lg font-bold text-slate-100 font-mono">
              {Math.floor((stats?.total_study_minutes || 0) / 60)}h {(stats?.total_study_minutes || 0) % 60}m
            </p>
          </div>
          <Clock className="w-4 h-4 text-blue-400 opacity-80" />
        </div>

        <div className="p-3.5 rounded-xl bg-[#121721] border border-slate-800/80 flex items-center justify-between">
          <div className="space-y-0.5">
            <span className="text-[11px] font-medium text-slate-400">Flashcards Due</span>
            <p className="text-lg font-bold text-slate-100 font-mono">{stats?.due_flashcards_count || 0}</p>
          </div>
          <Repeat className="w-4 h-4 text-amber-400 opacity-80" />
        </div>
      </div>

      {/* Main Content: Balanced Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (7 cols): Continue Learning & Recent Courses */}
        <div className="lg:col-span-7 space-y-6">
          {activeCourse ? (
            /* Continue Learning Card */
            <div className="p-5 rounded-xl bg-[#121721] border border-slate-800/80 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                  <Play className="w-3 h-3 fill-current" />
                  Continue Learning
                </span>
                <span className="text-[11px] font-mono text-slate-400">
                  {activeCourse.completion_percentage}% done
                </span>
              </div>

              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-slate-100 line-clamp-1">
                  {activeCourse.title}
                </h3>
                <p className="text-xs text-slate-400">
                  {activeCourse.channel_name} · {activeCourse.total_modules} Modules · {activeCourse.total_lessons} Lessons
                </p>
              </div>

              <div className="space-y-2">
                <ProgressBar progress={activeCourse.completion_percentage} size="sm" />
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-slate-400">
                    {activeCourse.completed_lessons} of {activeCourse.total_lessons} lessons completed
                  </span>
                  <Link
                    to={`/courses/${activeCourse.id}`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-semibold text-xs transition"
                  >
                    Resume Course
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            /* Compact Empty State (as requested: not occupying half the screen) */
            <div className="p-6 rounded-xl bg-[#121721] border border-slate-800/80 flex flex-col sm:flex-row items-center gap-5">
              <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 flex-shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <div className="space-y-1 text-center sm:text-left flex-1 min-w-0">
                <h3 className="text-sm font-semibold text-slate-100">No courses created yet</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Import any YouTube lecture or multi-hour playlist. CourseForge converts it into bite-sized lessons, notes, and a paced roadmap.
                </p>
              </div>
              <Link
                to="/create"
                className="flex-shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-semibold text-xs transition shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                Import Video
              </Link>
            </div>
          )}

          {/* Recent Courses Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Recent Courses
              </h2>
              {courses.length > 0 && (
                <Link to="/courses" className="text-xs text-emerald-400 hover:underline flex items-center gap-1 font-medium">
                  View all ({courses.length}) <ArrowRight className="w-3 h-3" />
                </Link>
              )}
            </div>

            {courses.length > 0 ? (
              <div className="space-y-2">
                {courses.slice(0, 4).map(course => (
                  <Link
                    key={course.id}
                    to={`/courses/${course.id}`}
                    className="p-3 rounded-xl bg-[#121721] hover:bg-slate-800/50 border border-slate-800/80 transition flex items-center justify-between gap-3 group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-slate-800 flex-shrink-0 overflow-hidden border border-slate-700/50">
                        {course.thumbnail_url ? (
                          <img src={course.thumbnail_url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-slate-500 text-[10px]">YT</div>
                        )}
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <h4 className="text-xs font-semibold text-slate-200 group-hover:text-emerald-400 transition truncate">
                          {course.title}
                        </h4>
                        <p className="text-[11px] text-slate-400">
                          {course.channel_name} · {course.completed_lessons}/{course.total_lessons} done
                        </p>
                      </div>
                    </div>
                    <div className="w-20 flex-shrink-0 hidden sm:block">
                      <ProgressBar progress={course.completion_percentage} size="sm" />
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-[#121721]/50 border border-slate-800/60 text-center text-xs text-slate-500">
                Your course library will appear here once created.
              </div>
            )}
          </div>
        </div>

        {/* Right Column (5 cols): Today's Learning Plan, Revision, Progress */}
        <div className="lg:col-span-5 space-y-4">
          {/* Today's Learning Plan Card */}
          <div className="p-4 rounded-xl bg-[#121721] border border-slate-800/80 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                Today's Learning Plan
              </span>
              {activePlan && (
                <span className="text-[10px] font-mono text-slate-400">
                  ~{todayDay?.estimated_minutes || 0}m scheduled
                </span>
              )}
            </div>

            {todayDay && todayDay.lessons && todayDay.lessons.length > 0 ? (
              <div className="space-y-1.5">
                {todayDay.lessons.slice(0, 3).map((les, idx) => (
                  <Link
                    key={les.id}
                    to={`/courses/${activeCourse?.id}/lessons/${les.id}`}
                    className="p-2.5 rounded-lg bg-slate-900/60 hover:bg-slate-800/50 border border-slate-800/60 flex items-center justify-between text-xs transition group"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-4 font-mono text-[10px] text-slate-500">#{les.order_index}</span>
                      <span className="text-slate-300 font-medium truncate group-hover:text-emerald-400">
                        {les.title}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-slate-400 flex-shrink-0">
                      {les.estimated_minutes}m
                    </span>
                  </Link>
                ))}
                {todayDay.lessons.length > 3 && (
                  <p className="text-[10px] text-slate-500 text-center pt-1">
                    +{todayDay.lessons.length - 3} more lessons scheduled for today
                  </p>
                )}
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-slate-900/40 border border-slate-800/40 text-center text-xs text-slate-400">
                {activeCourse ? 'Today\'s quota is complete or all lessons finished!' : 'Create a course to generate a daily roadmap.'}
              </div>
            )}
          </div>

          {/* Daily Revision Card */}
          <div className="p-4 rounded-xl bg-[#121721] border border-slate-800/80 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Repeat className="w-3.5 h-3.5 text-amber-400" />
                Spaced Revision
              </span>
              <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                {stats?.due_flashcards_count || 0} due
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              SuperMemo-2 interval algorithm. Review concepts right before memory decay occurs.
            </p>
            <Link
              to="/revision"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-750 text-slate-200 font-medium text-xs border border-slate-700/80 transition"
            >
              Start Revision Queue
              <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
            </Link>
          </div>

          {/* Learning Progress Summary */}
          <div className="p-4 rounded-xl bg-[#121721] border border-slate-800/80 space-y-2.5">
            <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-teal-400" />
              Learning Retention
            </span>
            <div className="space-y-1 text-xs text-slate-400">
              <div className="flex justify-between">
                <span>Completed Courses</span>
                <span className="font-mono text-slate-200">{stats?.completed_courses || 0}</span>
              </div>
              <div className="flex justify-between">
                <span>Cards Reviewed</span>
                <span className="font-mono text-slate-200">{stats?.total_flashcards_reviewed || 0}</span>
              </div>
              <div className="flex justify-between">
                <span>Study Streak</span>
                <span className="font-mono text-emerald-400">{stats?.current_streak_days || 1} days</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
