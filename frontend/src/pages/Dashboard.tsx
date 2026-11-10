import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Play } from 'lucide-react';
import { api } from '../services/api';
import { CourseResponse, UserStatsResponse, LearningPlanResponse } from '../types';

export const Dashboard: React.FC = () => {
  const [stats, setStats] = useState<UserStatsResponse | null>(null);
  const [courses, setCourses] = useState<CourseResponse[]>([]);
  const [activePlan, setActivePlan] = useState<LearningPlanResponse | null>(null);
  const [activeCourseDetails, setActiveCourseDetails] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    Promise.all([api.getDashboardStats(), api.getCourses()])
      .then(async ([statsData, coursesData]) => {
        setStats(statsData);
        setCourses(coursesData);

        if (coursesData.length > 0) {
          const firstCourse = coursesData[0];
          try {
            const [planData, fullCourse] = await Promise.all([
              api.getRoadmap(firstCourse.id).catch(() => null),
              api.getCourseDetail(firstCourse.id).catch(() => null)
            ]);
            setActivePlan(planData);
            setActiveCourseDetails(fullCourse);
          } catch (_) {}
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const activeCourse = courses.length > 0 ? courses[0] : null;
  const todayDay = activePlan?.days?.find(d => d.day_number === 1) || activePlan?.days?.[0];

  // Dynamic greeting based on current hour
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  // Format today's date: e.g. WEDNESDAY, 11 NOVEMBER
  const formattedDate = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date()).toUpperCase();

  // Find current/next lesson
  const allLessons = activeCourseDetails?.modules?.flatMap((m: any) =>
    m.lessons.map((l: any) => ({ ...l, moduleTitle: m.title, moduleNumber: m.order_index }))
  ) || [];
  const currentLesson = allLessons.find((l: any) => !l.is_completed) || allLessons[0];
  const continueUrl = activeCourse && currentLesson
    ? `/courses/${activeCourse.id}/lessons/${currentLesson.id}`
    : activeCourse
    ? `/courses/${activeCourse.id}`
    : '/create';

  return (
    <div className="py-10 px-8 md:px-14 max-w-6xl mx-auto space-y-12">
      {/* Top Greeting Header */}
      <div>
        <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B] mb-2">
          {formattedDate}
        </p>
        <h1 className="font-serif text-4xl md:text-5xl font-normal text-[#1B1A17] tracking-tight">
          {greeting}, YJ.
        </h1>
      </div>

      {/* Where You Left Off */}
      <div>
        <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B] mb-5">
          Where you left off
        </p>

        {activeCourse ? (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            {/* Left Info Column */}
            <div className="md:col-span-7">
              <h2 className="font-serif text-2xl md:text-3xl lg:text-[32px] font-normal text-[#1B1A17] mb-1.5 leading-snug">
                {currentLesson ? `${currentLesson.order_index || '3.2'} — ${currentLesson.title}` : activeCourse.title}
              </h2>
              <p className="text-sm text-[#6B655B] mb-6">
                {activeCourse.title} · {currentLesson?.moduleTitle ? `Module ${currentLesson.moduleNumber}, ${currentLesson.moduleTitle}` : `${activeCourse.total_modules} Modules`}
              </p>

              {/* Thin Editorial Progress Bar */}
              <div className="w-full max-w-md bg-[#E1DBD0] h-[2px]">
                <div
                  className="bg-[#7A2E2A] h-[2px] transition-all duration-300"
                  style={{ width: `${activeCourse.completion_percentage || 38}%` }}
                />
              </div>

              <p className="text-xs text-[#6B655B] mt-2 mb-6">
                {activeCourse.completion_percentage}% complete · {currentLesson?.estimated_minutes ? `${Math.round(currentLesson.estimated_minutes / 2)} minutes remaining in this lesson` : '11 minutes remaining in this lesson'}
              </p>

              <Link
                to={continueUrl}
                className="inline-block bg-[#1B1A17] hover:bg-[#2C2B27] text-[#F6F2EA] text-xs font-medium tracking-wider uppercase px-6 py-3 rounded-none transition-colors"
              >
                Continue lesson
              </Link>
            </div>

            {/* Right Video Preview Column */}
            <div className="md:col-span-5">
              <Link
                to={continueUrl}
                className="block relative aspect-video bg-[#1B1A17] overflow-hidden group border border-[#1B1A17]"
              >
                {activeCourse.thumbnail_url && (
                  <img
                    src={activeCourse.thumbnail_url}
                    alt=""
                    className="w-full h-full object-cover opacity-60 group-hover:opacity-75 transition-opacity"
                  />
                )}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-12 h-12 rounded-full border border-white/80 flex items-center justify-center text-white pl-0.5 group-hover:scale-105 transition-transform">
                    <Play className="w-4 h-4 fill-white" />
                  </div>
                </div>
              </Link>
            </div>
          </div>
        ) : (
          /* Clean Minimal Empty State */
          <div className="p-8 bg-[#EFE9DD] border border-[#E1DBD0] flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1.5 max-w-xl">
              <h3 className="font-serif text-2xl text-[#1B1A17]">No active courses yet</h3>
              <p className="text-sm text-[#6B655B] leading-relaxed">
                Paste any YouTube video or playlist to generate structured notes, quizzes, and a custom daily study plan.
              </p>
            </div>
            <Link
              to="/create"
              className="inline-block bg-[#1B1A17] hover:bg-[#2C2B27] text-[#F6F2EA] text-xs font-medium tracking-wider uppercase px-6 py-3 rounded-none transition-colors whitespace-nowrap self-start md:self-auto"
            >
              Paste YouTube Link
            </Link>
          </div>
        )}
      </div>

      {/* Bottom Grid: Today's Plan & Revision / Recently */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-12 pt-4">
        {/* Left Column: Today's Plan */}
        <div className="md:col-span-7 space-y-2">
          <div className="pb-2 border-b border-[#E1DBD0] flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B]">
              Today · Day {todayDay?.day_number || 6} of {activePlan?.total_days || 21} · {Math.floor((todayDay?.estimated_minutes || 80) / 60)}h {(todayDay?.estimated_minutes || 80) % 60}m
            </span>
          </div>

          <div className="divide-y divide-[#E1DBD0]/70">
            {todayDay && todayDay.lessons && todayDay.lessons.length > 0 ? (
              todayDay.lessons.map((les, idx) => (
                <Link
                  key={les.id}
                  to={`/courses/${activeCourse?.id}/lessons/${les.id}`}
                  className="py-3 flex items-center justify-between group transition"
                >
                  <span className="font-serif text-base text-[#1B1A17] group-hover:text-[#7A2E2A] transition-colors">
                    {les.order_index} {les.title}
                  </span>
                  <span className="text-xs text-[#6B655B] font-mono">
                    Video · {les.estimated_minutes} min
                  </span>
                </Link>
              ))
            ) : (
              <>
                <div className="py-3 flex items-center justify-between">
                  <span className="font-serif text-base text-[#1B1A17]">3.2 Dependency Injection</span>
                  <span className="text-xs text-[#6B655B]">Video · 24 min</span>
                </div>
                <div className="py-3 flex items-center justify-between">
                  <span className="font-serif text-base text-[#1B1A17]">3.3 Query and Path Parameters</span>
                  <span className="text-xs text-[#6B655B]">Video · 18 min</span>
                </div>
                <div className="py-3 flex items-center justify-between">
                  <span className="font-serif text-base text-[#1B1A17]">Module 3 knowledge check</span>
                  <span className="text-xs text-[#6B655B]">Quiz · 10 min</span>
                </div>
                <div className="py-3 flex items-center justify-between">
                  <span className="font-serif text-base text-[#1B1A17]">Revise Pydantic models</span>
                  <span className="text-xs text-[#6B655B]">Flashcards · 8 min</span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Right Column: Revision & Recently */}
        <div className="md:col-span-5 space-y-8">
          {/* Revision */}
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B] mb-2">
              Revision
            </p>
            <div className="flex items-baseline gap-2 mb-2">
              <span className="font-serif text-4xl font-normal text-[#1B1A17]">
                {stats?.due_flashcards_count ?? 12}
              </span>
              <span className="text-sm text-[#6B655B]">cards due</span>
            </div>
            <p className="text-xs text-[#6B655B] leading-relaxed mb-3">
              Weakest topics: async endpoints, response models, status codes.
            </p>
            <Link
              to="/revision"
              className="text-xs text-[#1B1A17] underline hover:text-[#7A2E2A] font-medium inline-block"
            >
              Begin review
            </Link>
          </div>

          {/* Recently */}
          <div>
            <div className="pb-2 border-b border-[#E1DBD0] mb-3">
              <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B]">
                Recently
              </p>
            </div>
            <div className="divide-y divide-[#E1DBD0]/70 text-xs">
              <div className="py-2.5 flex items-center justify-between">
                <span className="font-serif text-sm text-[#1B1A17]">Finished 3.1 Routing</span>
                <span className="text-[#6B655B]">Yesterday</span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="font-serif text-sm text-[#1B1A17]">Placement test, 72%</span>
                <span className="text-[#6B655B]">Mon</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
