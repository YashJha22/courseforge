import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../services/api';
import { CourseDetailResponse, LearningPlanResponse } from '../types';
import { formatTimeRange } from '../utils/format';
import { useSEO } from '../hooks/useSEO';

export const CourseWorkspace: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const courseId = parseInt(id || '0', 10);

  const [course, setCourse] = useState<CourseDetailResponse | null>(null);
  const [roadmap, setRoadmap] = useState<LearningPlanResponse | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'plan' | 'syllabus'>('overview');
  const [expandedModuleId, setExpandedModuleId] = useState<number | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useSEO({
    title: course ? `${course.title} — CourseForge` : 'Course Overview — CourseForge',
    description: course?.description || 'Study this course with structured modules, timestamped lessons, and AI tutoring.',
  });

  useEffect(() => {
    if (!courseId) return;

    Promise.all([
      api.getCourseDetail(courseId),
      api.getRoadmap(courseId).catch(() => null)
    ])
      .then(([courseData, roadmapData]) => {
        setCourse(courseData);
        setRoadmap(roadmapData);
        if (courseData?.modules?.length > 0) {
          // Default expand the first in-progress or first module
          setExpandedModuleId(courseData.modules[0].id);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [courseId]);

  if (loading) {
    return (
      <div className="py-20 text-center text-xs text-[#6B655B] font-serif">
        Opening course...
      </div>
    );
  }

  if (!course) {
    return (
      <div className="py-20 text-center space-y-3">
        <p className="font-serif text-lg text-[#1B1A17]">Course not found.</p>
        <Link to="/courses" className="text-xs underline text-[#1B1A17] hover:text-[#7A2E2A]">
          Return to My Courses
        </Link>
      </div>
    );
  }

  const hours = Math.floor(course.total_duration_seconds / 3600);
  const minutes = Math.floor((course.total_duration_seconds % 3600) / 60);
  const durationStr = hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;

  const romanNumerals = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

  return (
    <div className="py-10 px-8 md:px-14 max-w-5xl mx-auto space-y-10">
      {/* Top Breadcrumb Tabs */}
      <div className="flex items-center gap-6 text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B]">
        <span>Course ·</span>
        <button
          onClick={() => setActiveTab('overview')}
          className={`transition-colors ${activeTab === 'overview' ? 'text-[#7A2E2A] underline underline-offset-4' : 'hover:text-[#1B1A17]'}`}
        >
          Overview
        </button>
        <button
          onClick={() => setActiveTab('plan')}
          className={`transition-colors ${activeTab === 'plan' ? 'text-[#7A2E2A] underline underline-offset-4' : 'hover:text-[#1B1A17]'}`}
        >
          Study Plan
        </button>
        <button
          onClick={() => setActiveTab('syllabus')}
          className={`transition-colors ${activeTab === 'syllabus' ? 'text-[#7A2E2A] underline underline-offset-4' : 'hover:text-[#1B1A17]'}`}
        >
          Syllabus
        </button>
      </div>

      {/* Main Title & Description */}
      <div>
        <h1 className="font-serif text-4xl md:text-5xl font-normal text-[#1B1A17] tracking-tight mb-3">
          {course.title}
        </h1>
        <p className="font-serif text-base text-[#262522] max-w-3xl leading-relaxed mb-4 line-clamp-3">
          {course.description || 'Build, test and deploy with structured bite-sized lessons, interactive notes, and comprehensive practice assessments.'}
        </p>

        {/* Metadata */}
        <p className="text-xs text-[#6B655B] mb-4">
          {roadmap?.total_days ? `${roadmap.total_days} days · ` : ''}{course.total_modules} modules · {course.total_lessons} lessons · {durationStr} · {course.difficulty_level || 'All Levels'}
        </p>

        {/* Progress Bar */}
        <div className="w-full max-w-md bg-[#E1DBD0] h-[2px]">
          <div
            className="bg-[#7A2E2A] h-[2px] transition-all duration-300"
            style={{ width: `${Math.min(100, Math.max(0, course.completion_percentage ?? 0))}%` }}
          />
        </div>
        <p className="text-xs text-[#6B655B] mt-2 mb-10">
          {course.completion_percentage}% complete
        </p>
      </div>

      {/* 3 Columns: You Will Learn / Prerequisites / Placement Test */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-2 pb-6 border-b border-[#E1DBD0]">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B] mb-2.5">
            You will learn
          </p>
          <p className="font-serif text-sm text-[#262522] leading-relaxed">
            {course.learning_objectives.length > 0
              ? course.learning_objectives.slice(0, 3).join(', ') + '.'
              : 'Core principles, implementation patterns, and practical assessment questions.'}
          </p>
        </div>

        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B] mb-2.5">
            Prerequisites
          </p>
          <p className="font-serif text-sm text-[#262522] leading-relaxed">
            {course.prerequisites.length > 0
              ? course.prerequisites.join('. ')
              : 'No formal prerequisites. Designed to take learners from foundational concepts to practical mastery.'}
          </p>
        </div>

        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B] mb-2.5">
            Placement Test
          </p>
          <p className="font-serif text-sm text-[#262522] leading-relaxed mb-3">
            Diagnostic placement quiz to evaluate your current knowledge and optimize your roadmap.
          </p>
          <Link
            to={`/courses/${course.id}/placement`}
            className="text-xs underline text-[#1B1A17] hover:text-[#7A2E2A] font-medium inline-block"
          >
            Take the test
          </Link>
        </div>
      </div>

      {/* Study Plan View (if clicked) */}
      {activeTab === 'plan' && roadmap && (
        <div className="space-y-6 pt-2">
          <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B] pb-2 border-b border-[#E1DBD0]">
            Study Plan · {roadmap.total_days} Days ({roadmap.daily_minutes}m per day)
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {roadmap.days.map(d => (
              <div key={d.day_number} className="p-4 bg-[#EFE9DD] border border-[#E1DBD0] space-y-2">
                <div className="flex justify-between items-center pb-1 border-b border-[#BCB7AE]/40">
                  <span className="font-serif text-base text-[#1B1A17]">Day {d.day_number}</span>
                  <span className="font-mono text-xs text-[#6B655B]">~{d.estimated_minutes} min</span>
                </div>
                <div className="space-y-1">
                  {d.lessons.map(l => (
                    <Link
                      key={l.id}
                      to={`/courses/${course.id}/lessons/${l.id}`}
                      className="text-xs text-[#262522] hover:text-[#7A2E2A] flex justify-between py-1"
                    >
                      <span className="font-serif truncate">{l.title}</span>
                      <span className="text-[#6B655B] ml-2 font-mono flex-shrink-0">
                        {formatTimeRange(l.video_start_seconds, l.video_end_seconds)} · {l.estimated_minutes}m
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Syllabus View / Overview Modules List */}
      {(activeTab === 'overview' || activeTab === 'syllabus') && (
        <div className="space-y-4 pt-2">
          <div className="pb-2 border-b border-[#E1DBD0]">
            <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B]">
              Syllabus
            </p>
          </div>

          <div className="divide-y divide-[#E1DBD0]">
            {course.modules.map((mod, modIdx) => {
              const roman = romanNumerals[modIdx] || String(modIdx + 1);
              const isExpanded = expandedModuleId === mod.id;
              const allDone = mod.lessons.every(l => l.is_completed);
              const someDone = mod.lessons.some(l => l.is_completed);
              const statusText = allDone
                ? `${mod.lessons.length} lessons · Complete`
                : someDone
                ? `${mod.lessons.length} lessons · In progress`
                : modIdx === 0
                ? `${mod.lessons.length} lessons · Ready`
                : `${mod.lessons.length} lessons · Opens after ${romanNumerals[modIdx - 1]}`;

              return (
                <div key={mod.id} className="py-5">
                  <div
                    onClick={() => setExpandedModuleId(isExpanded ? null : mod.id)}
                    className="flex items-baseline justify-between cursor-pointer group"
                  >
                    <div className="flex items-baseline gap-4">
                      <span className="font-serif text-2xl text-[#1B1A17] group-hover:text-[#7A2E2A] transition-colors">
                        {roman}
                      </span>
                      <span className={`font-serif text-2xl transition-colors ${
                        isExpanded ? 'text-[#7A2E2A]' : 'text-[#1B1A17] group-hover:text-[#7A2E2A]'
                      }`}>
                        {mod.title}
                      </span>
                    </div>

                    <span className="text-xs text-[#6B655B]">
                      {statusText}
                    </span>
                  </div>

                  {/* Expanded Lessons */}
                  {isExpanded && (
                    <div className="mt-4 pl-10 space-y-2 border-t border-[#E1DBD0]/50 pt-3">
                      {mod.lessons.map(les => (
                        <Link
                          key={les.id}
                          to={`/courses/${course.id}/lessons/${les.id}`}
                          className="py-1.5 flex items-center justify-between text-xs group hover:opacity-80 transition"
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="font-serif text-base text-[#1B1A17] group-hover:text-[#7A2E2A] transition-colors">
                              {les.order_index} {les.title}
                            </span>
                            <span className="text-[10px] font-mono text-[#8C867D] bg-[#EFE9DD] px-1.5 py-0.5">
                              {formatTimeRange(les.video_start_seconds, les.video_end_seconds)}
                            </span>
                          </div>
                          <span className="text-xs text-[#6B655B] font-mono">
                            {les.is_completed ? 'Done' : `${les.estimated_minutes} min`}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
