import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  CheckCircle2,
  Calendar,
  Play,
  Layers,
  Sparkles,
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
  const [activeTab, setActiveTab] = useState<'plan' | 'syllabus'>('syllabus');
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
        if (roadmapData && roadmapData.days && roadmapData.days.length > 0) {
          setActiveTab('plan');
        } else {
          setActiveTab('syllabus');
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [courseId]);

  if (loading) {
    return (
      <div className="p-8 text-center text-slate-400 text-xs">
        Loading course workspace...
      </div>
    );
  }

  if (!course) {
    return (
      <div className="p-8 text-center text-slate-400">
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

  const selectedDay = roadmap?.days?.find(d => d.day_number === selectedDayNumber) || roadmap?.days?.[0];

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto space-y-5">
      {/* Course Header Overview */}
      <div className="p-5 md:p-6 rounded-xl bg-[#121721] border border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-emerald-400 border border-slate-700">
                {course.difficulty_level}
              </span>
              <span className="text-[11px] text-slate-400 font-medium">
                {course.channel_name} · {durationStr} · {course.total_lessons} Lessons
              </span>
            </div>
            <h1 className="text-lg md:text-xl font-bold text-slate-100 tracking-tight">
              {course.title}
            </h1>
            {course.description && (
              <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                {course.description}
              </p>
            )}
          </div>

          <div className="w-full sm:w-48 p-3 rounded-lg bg-slate-900/60 border border-slate-800 space-y-1.5 flex-shrink-0">
            <div className="flex justify-between items-center text-[11px] font-semibold text-slate-300">
              <span>Overall Progress</span>
              <span className="font-mono text-emerald-400">{course.completion_percentage}%</span>
            </div>
            <ProgressBar progress={course.completion_percentage} size="sm" />
            <p className="text-[10px] text-slate-400 text-center">
              {course.completed_lessons} of {course.total_lessons} lessons done
            </p>
          </div>
        </div>

        {/* Objectives */}
        {course.learning_objectives.length > 0 && (
          <div className="pt-3 border-t border-slate-800/60">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5 flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-emerald-400" />
              Learning Objectives
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-300">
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

      {/* Placement Test Callout Banner */}
      <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            Already familiar with parts of this?
          </span>
          <p className="text-[11px] text-slate-400">
            A 2-minute diagnostic test calculates what you already know and skips those lessons from your schedule.
          </p>
        </div>
        <Link
          to={`/courses/${course.id}/placement`}
          className="flex-shrink-0 px-3 py-1.5 rounded-md bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-semibold text-xs transition"
        >
          Take Placement Test
        </Link>
      </div>

      {/* Plan vs Syllabus Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
        <button
          onClick={() => setActiveTab('plan')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition ${
            activeTab === 'plan'
              ? 'bg-slate-800 text-emerald-400'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Calendar className="w-3.5 h-3.5" />
          The Plan {roadmap ? `(${roadmap.total_days} Days @ ${roadmap.daily_minutes}m)` : ''}
        </button>
        <button
          onClick={() => setActiveTab('syllabus')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition ${
            activeTab === 'syllabus'
              ? 'bg-slate-800 text-emerald-400'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          Full Syllabus ({course.total_modules} Modules)
        </button>
      </div>

      {/* Plan View */}
      {activeTab === 'plan' && (
        roadmap && roadmap.days && roadmap.days.length > 0 ? (
          <div className="space-y-4">
            {/* Day Selector */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {roadmap.days.map(d => (
                <button
                  key={d.day_number}
                  onClick={() => setSelectedDayNumber(d.day_number)}
                  className={`px-3 py-1.5 rounded-md text-xs font-mono font-medium flex-shrink-0 transition ${
                    selectedDayNumber === d.day_number
                      ? 'bg-emerald-500 text-slate-950 font-semibold'
                      : 'bg-[#121721] text-slate-400 hover:text-white border border-slate-800'
                  }`}
                >
                  Day {d.day_number} {d.day_number === 1 ? '(Today)' : ''}
                </button>
              ))}
            </div>

            {/* Selected Day Schedule */}
            {selectedDay && (
              <div className="p-4 rounded-xl bg-[#121721] border border-slate-800 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-800/60">
                  <h3 className="text-xs font-bold text-slate-200">
                    Day {selectedDay.day_number} · {selectedDay.lessons.length} Lessons
                  </h3>
                  <span className="text-[11px] font-mono text-slate-400">
                    ~{selectedDay.estimated_minutes} min
                  </span>
                </div>

                <div className="space-y-2">
                  {selectedDay.lessons.map(les => (
                    <Link
                      key={les.id}
                      to={`/courses/${course.id}/lessons/${les.id}`}
                      className={`p-3 rounded-lg border transition flex items-center justify-between gap-3 text-xs group ${
                        les.is_completed
                          ? 'bg-slate-900/40 border-slate-800/60 text-slate-400'
                          : 'bg-slate-900/80 border-slate-800 hover:border-slate-700 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-mono font-bold ${
                            les.is_completed
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-slate-800 text-slate-400 group-hover:text-emerald-400'
                          }`}
                        >
                          {les.is_completed ? <CheckCircle2 className="w-3.5 h-3.5" /> : les.order_index}
                        </div>
                        <div className="min-w-0">
                          <span className="font-semibold text-slate-200 group-hover:text-emerald-400 transition truncate block">
                            {les.title}
                          </span>
                          <span className="text-[11px] text-slate-400 line-clamp-1">{les.summary}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="text-[10px] font-mono text-slate-400">
                          {les.estimated_minutes}m
                        </span>
                        <Play className="w-3 h-3 text-slate-400 group-hover:text-emerald-400" />
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="p-6 rounded-xl bg-[#121721] border border-slate-800 text-center space-y-2">
            <Calendar className="w-6 h-6 text-slate-500 mx-auto" />
            <p className="text-xs text-slate-400">Switch to the Full Syllabus tab to start learning lessons.</p>
          </div>
        )
      )}

      {/* Syllabus View */}
      {activeTab === 'syllabus' && (
        <div className="space-y-3">
          {course.modules.map(mod => (
            <div key={mod.id} className="p-4 rounded-xl bg-[#121721] border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono font-semibold text-emerald-400 uppercase">
                    Module {mod.order_index}
                  </span>
                  <h3 className="text-sm font-bold text-slate-100">{mod.title}</h3>
                </div>
                <span className="text-[11px] font-mono text-slate-400">{mod.estimated_minutes}m total</span>
              </div>

              <div className="space-y-1.5 pt-1">
                {mod.lessons.map(les => (
                  <Link
                    key={les.id}
                    to={`/courses/${course.id}/lessons/${les.id}`}
                    className="p-2.5 rounded-lg bg-slate-900/60 hover:bg-slate-800/60 border border-slate-800/60 flex items-center justify-between text-xs transition group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono text-[10px] text-slate-500 w-4">#{les.order_index}</span>
                      <span className="font-medium text-slate-200 group-hover:text-emerald-400 truncate">
                        {les.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {les.is_completed && (
                        <span className="text-[9px] font-semibold px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          Done
                        </span>
                      )}
                      <span className="font-mono text-[10px] text-slate-400">{les.estimated_minutes}m</span>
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
