import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  BookOpen,
  Clock,
  Layers,
  Sparkles,
  ChevronRight,
  CheckCircle2,
  Calendar,
  Play,
  HelpCircle,
  ArrowRight,
  Flame,
  Award
} from 'lucide-react';
import { api } from '../services/api';
import { CourseDetailResponse, LearningPlanResponse } from '../types';
import { ProgressBar } from '../components/ProgressBar';

export const CourseWorkspace: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const courseId = parseInt(id || '0', 10);

  const [course, setCourse] = useState<CourseDetailResponse | null>(null);
  const [roadmap, setRoadmap] = useState<LearningPlanResponse | null>(null);
  const [selectedDayNumber, setSelectedDayNumber] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<'plan' | 'syllabus'>('plan');
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    if (!courseId) return;

    Promise.all([
      api.getCourseDetail(courseId),
      api.getRoadmap(courseId).catch(() => null)
    ])
      .then(([courseData, roadmapData]) => {
        setCourse(courseData);
        setRoadmap(roadmapData);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [courseId]);

  if (loading) {
    return (
      <div className="p-12 text-center text-slate-400">
        <p className="text-xs">Loading course workspace...</p>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="p-12 text-center text-slate-400">
        <p className="text-sm">Course not found.</p>
        <Link to="/courses" className="text-xs text-emerald-400 hover:underline mt-2 inline-block">
          Back to Courses
        </Link>
      </div>
    );
  }

  const hours = Math.floor(course.total_duration_seconds / 3600);
  const minutes = Math.floor((course.total_duration_seconds % 3600) / 60);
  const durationStr = hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;

  const selectedDay = roadmap?.days.find(d => d.day_number === selectedDayNumber);

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      {/* Course Header Banner */}
      <div className="p-6 md:p-8 rounded-3xl bg-[#111827] border border-slate-800 space-y-6 shadow-xl relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                {course.difficulty_level}
              </span>
              <span className="text-xs text-slate-400 font-medium">
                {course.channel_name} · {durationStr} · {course.total_lessons} Lessons
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight leading-tight">
              {course.title}
            </h1>
            {course.description && (
              <p className="text-xs md:text-sm text-slate-400 line-clamp-2 leading-relaxed">
                {course.description}
              </p>
            )}
          </div>

          <div className="w-full md:w-56 p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2 flex-shrink-0">
            <div className="flex justify-between items-center text-xs font-semibold text-slate-300">
              <span>Overall Progress</span>
              <span className="text-emerald-400">{course.completion_percentage}%</span>
            </div>
            <ProgressBar progress={course.completion_percentage} />
            <p className="text-[11px] text-slate-400 text-center">
              {course.completed_lessons} of {course.total_lessons} lessons done
            </p>
          </div>
        </div>

        {/* Learning Objectives Preview */}
        {course.learning_objectives.length > 0 && (
          <div className="pt-4 border-t border-slate-800/80">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-emerald-400" />
              What You Will Master
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-400">
              {course.learning_objectives.slice(0, 4).map((obj, i) => (
                <div key={i} className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0 mt-0.5" />
                  <span className="line-clamp-1">{obj}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Placement Test CTA Banner (Inspired by CourseIt) */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-emerald-950/30 via-slate-900/60 to-slate-900/60 border border-emerald-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-white">Already familiar with parts of this?</h3>
          </div>
          <p className="text-xs text-slate-400">
            A 2-minute diagnostic placement test evaluates what you already know and skips those lessons from your daily plan.
          </p>
        </div>
        <Link
          to={`/courses/${course.id}/placement`}
          className="flex-shrink-0 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs tracking-wide transition shadow"
        >
          Take Placement Test
        </Link>
      </div>

      {/* View Switcher: The Plan vs Full Syllabus */}
      <div className="flex items-center gap-4 border-b border-slate-800 pb-3">
        <button
          onClick={() => setActiveTab('plan')}
          className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider pb-1 transition ${
            activeTab === 'plan'
              ? 'text-emerald-400 border-b-2 border-emerald-400'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Calendar className="w-4 h-4" />
          The Plan ({roadmap?.total_days || 1} Days at {roadmap?.daily_minutes || 60}m/day)
        </button>
        <button
          onClick={() => setActiveTab('syllabus')}
          className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider pb-1 transition ${
            activeTab === 'syllabus'
              ? 'text-emerald-400 border-b-2 border-emerald-400'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Layers className="w-4 h-4" />
          Full Syllabus ({course.total_modules} Modules)
        </button>
      </div>

      {/* TAB 1: PACED DAILY ROADMAP */}
      {activeTab === 'plan' && roadmap && (
        <div className="space-y-6">
          {/* Day Selector Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2">
            {roadmap.days.map(d => (
              <button
                key={d.day_number}
                onClick={() => setSelectedDayNumber(d.day_number)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold flex-shrink-0 transition border ${
                  selectedDayNumber === d.day_number
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-bold shadow'
                    : 'bg-[#111827] text-slate-400 border-slate-800 hover:text-white'
                }`}
              >
                Day {d.day_number} {d.day_number === 1 ? '(Today)' : ''}
              </button>
            ))}
          </div>

          {/* Day Schedule Panel */}
          {selectedDay && (
            <div className="p-6 rounded-2xl bg-[#111827] border border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-white">
                    Day {selectedDay.day_number} · {selectedDay.lessons.length} Lessons
                  </h3>
                  <p className="text-xs text-slate-400">
                    Estimated commitment: ~{selectedDay.estimated_minutes} minutes
                  </p>
                </div>
              </div>

              <div className="space-y-3 pt-2">
                {selectedDay.lessons.map(les => (
                  <Link
                    key={les.id}
                    to={`/courses/${course.id}/lessons/${les.id}`}
                    className={`p-4 rounded-xl border transition flex items-center justify-between gap-4 block group ${
                      les.is_completed
                        ? 'bg-emerald-950/10 border-emerald-500/20 text-slate-300'
                        : 'bg-slate-900/60 border-slate-800 hover:border-slate-700 text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                          les.is_completed
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-slate-800 text-slate-400 group-hover:text-emerald-400'
                        }`}
                      >
                        {les.is_completed ? <CheckCircle2 className="w-4 h-4" /> : les.order_index}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-white group-hover:text-emerald-400 transition truncate">
                          {les.title}
                        </h4>
                        <p className="text-[11px] text-slate-400 line-clamp-1">{les.summary}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 flex-shrink-0">
                      <span className="text-[11px] font-mono text-slate-400">
                        {les.estimated_minutes}m
                      </span>
                      <Play className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-400 transition" />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: FULL MODULE SYLLABUS */}
      {activeTab === 'syllabus' && (
        <div className="space-y-4">
          {course.modules.map(mod => (
            <div key={mod.id} className="p-6 rounded-2xl bg-[#111827] border border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                    Module {mod.order_index}
                  </span>
                  <h3 className="text-base font-bold text-white mt-0.5">{mod.title}</h3>
                  {mod.description && <p className="text-xs text-slate-400 mt-1">{mod.description}</p>}
                </div>
                <span className="text-xs font-mono text-slate-400">{mod.estimated_minutes}m total</span>
              </div>

              <div className="space-y-2 pt-2">
                {mod.lessons.map(les => (
                  <Link
                    key={les.id}
                    to={`/courses/${course.id}/lessons/${les.id}`}
                    className="p-3.5 rounded-xl bg-slate-900/60 hover:bg-slate-800/60 border border-slate-800/80 transition flex items-center justify-between gap-4 block group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-xs font-mono text-slate-500 w-5">#{les.order_index}</span>
                      <div className="min-w-0">
                        <h4 className="text-xs font-semibold text-slate-200 group-hover:text-emerald-400 transition truncate">
                          {les.title}
                        </h4>
                        <p className="text-[11px] text-slate-400 line-clamp-1">{les.summary}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0">
                      {les.is_completed && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          Completed
                        </span>
                      )}
                      <span className="text-xs font-mono text-slate-400">{les.estimated_minutes}m</span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
