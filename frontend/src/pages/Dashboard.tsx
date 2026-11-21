import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Play } from 'lucide-react';
import { api } from '../services/api';
import { CourseResponse, UserStatsResponse, LearningPlanResponse, DueRevisionResponse } from '../types';
import { formatTimeRange, formatSegmentDuration } from '../utils/format';
import { useSEO } from '../hooks/useSEO';
import { useConfig } from '../context/ConfigContext';

export const Dashboard: React.FC = () => {
  const { demoMode } = useConfig();
  useSEO({
    title: 'Dashboard — CourseForge',
    description: 'Track your personalized daily study plan, learning streak, and course progress.',
  });
  const [stats, setStats] = useState<UserStatsResponse | null>(null);
  const [courses, setCourses] = useState<CourseResponse[]>([]);
  const [activePlan, setActivePlan] = useState<LearningPlanResponse | null>(null);
  const [activeCourseDetails, setActiveCourseDetails] = useState<any>(null);
  const [selectedDayNumber, setSelectedDayNumber] = useState<number | null>(null);
  const [dueRevision, setDueRevision] = useState<DueRevisionResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    Promise.all([
      api.getDashboardStats(),
      api.getCourses(),
      api.getDueFlashcards().catch(() => null)
    ])
      .then(async ([statsData, coursesData, dueData]) => {
        setStats(statsData);
        setCourses(coursesData);
        setDueRevision(dueData);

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

  // Active day in roadmap: first incomplete day or day 1
  const todayDay = activePlan?.days?.find(d => !d.is_completed) || activePlan?.days?.[0];
  const displayedDay = (activePlan?.days && selectedDayNumber)
    ? activePlan.days.find(d => d.day_number === selectedDayNumber) || todayDay
    : todayDay;

  // Dynamic greeting based on current hour
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  // Format today's date: e.g. WEDNESDAY, 11 NOVEMBER
  const formattedDate = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date()).toUpperCase();

  // Find all lessons in sequential order
  const allLessons = activeCourseDetails?.modules?.flatMap((m: any) =>
    m.lessons.map((l: any) => ({ ...l, moduleTitle: m.title, moduleNumber: m.order_index }))
  ) || [];

  const currentLesson = allLessons.find((l: any) => !l.is_completed) || allLessons[0];
  const continueUrl = activeCourse && currentLesson
    ? `/courses/${activeCourse.id}/lessons/${currentLesson.id}`
    : activeCourse
    ? `/courses/${activeCourse.id}`
    : '/create';

  // Calculation for current lesson remaining time & playback consistency
  let lessonRemainingText = '';
  if (currentLesson) {
    const totalSec = currentLesson.video_end_seconds && currentLesson.video_end_seconds > currentLesson.video_start_seconds
      ? currentLesson.video_end_seconds - currentLesson.video_start_seconds
      : (currentLesson.estimated_minutes * 60 || 600);
    const durationMin = Math.max(1, Math.round(totalSec / 60));

    if (currentLesson.is_completed) {
      lessonRemainingText = '0 minutes remaining (completed)';
    } else {
      const savedStr = localStorage.getItem(`courseforge_playback_${currentLesson.id}`);
      const savedSec = savedStr ? Math.min(totalSec, Math.max(0, parseFloat(savedStr))) : 0;
      const remSec = Math.max(0, totalSec - savedSec);
      const remMin = Math.ceil(remSec / 60);
      if (savedSec > 0 && remMin < durationMin) {
        const playedPct = Math.min(99, Math.round((savedSec / totalSec) * 100));
        lessonRemainingText = `${remMin} minutes remaining in this lesson (${playedPct}% watched)`;
      } else {
        lessonRemainingText = `${remMin} minutes remaining in this lesson`;
      }
    }
  }

  // Format relative timestamp for activity
  const formatRecentTime = (isoString?: string) => {
    if (!isoString) return '';
    const date = new Date(isoString);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  };

  // Lesson sequential availability
  const firstUncompletedId = allLessons.find((l: any) => !l.is_completed)?.id;

  const cardsDueCount = dueRevision?.total_due ?? stats?.due_flashcards_count ?? 0;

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
              {currentLesson && (
                <div className="flex items-center gap-2 mb-2">
                  <span className="px-2 py-0.5 bg-[#7A2E2A] text-[#F6F2EA] text-[11px] font-mono font-medium">
                    Target Video: {formatTimeRange(currentLesson.video_start_seconds, currentLesson.video_end_seconds)}
                  </span>
                  <span className="text-xs font-mono text-[#6B655B]">
                    ({formatSegmentDuration(currentLesson.video_start_seconds, currentLesson.video_end_seconds)} segment)
                  </span>
                </div>
              )}

              <h2 className="font-serif text-2xl md:text-3xl lg:text-[32px] font-normal text-[#1B1A17] mb-1.5 leading-snug">
                {currentLesson ? `${currentLesson.order_index} — ${currentLesson.title}` : activeCourse.title}
              </h2>
              <p className="text-sm text-[#6B655B] mb-6">
                {activeCourse.title} · {currentLesson?.moduleTitle ? `Module ${currentLesson.moduleNumber}, ${currentLesson.moduleTitle}` : `${activeCourse.total_modules} Modules`}
              </p>

              {/* Thin Editorial Progress Bar */}
              <div className="w-full max-w-md bg-[#E1DBD0] h-[2px]">
                <div
                  className="bg-[#7A2E2A] h-[2px] transition-all duration-300"
                  style={{ width: `${Math.min(100, Math.max(0, activeCourse.completion_percentage ?? 0))}%` }}
                />
              </div>

              <p className="text-xs text-[#6B655B] mt-2 mb-6">
                {activeCourse.completion_percentage}% complete{lessonRemainingText ? ` · ${lessonRemainingText}` : ''}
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
                {demoMode
                  ? "Public demo: browse the sample courses."
                  : "Paste any YouTube video or playlist to generate structured notes, quizzes, and a custom daily study plan."}
              </p>
            </div>
            {!demoMode && (
              <Link
                to="/create"
                className="inline-block bg-[#1B1A17] hover:bg-[#2C2B27] text-[#F6F2EA] text-xs font-medium tracking-wider uppercase px-6 py-3 rounded-none transition-colors whitespace-nowrap self-start md:self-auto"
              >
                Paste YouTube Link
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Bottom Grid: Today's Plan & Revision / Recently */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-12 pt-4">
        {/* Left Column: Today's Plan */}
        <div className="md:col-span-7 space-y-2">
          <div className="pb-2 border-b border-[#E1DBD0] flex flex-wrap items-center justify-between gap-3">
            {activePlan && displayedDay ? (
              <div className="flex items-center gap-2">
                <span className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B]">
                  Day {displayedDay.day_number} of {activePlan.total_days} · {Math.floor(displayedDay.estimated_minutes / 60) > 0 ? `${Math.floor(displayedDay.estimated_minutes / 60)}h ` : ''}{displayedDay.estimated_minutes % 60}m
                </span>
                {activeCourse && (
                  <span className="text-[10px] uppercase font-mono text-[#8C867D]">
                    (Course Total: {Math.floor(activeCourse.total_duration_seconds / 3600) > 0 ? `${Math.floor(activeCourse.total_duration_seconds / 3600)}h ` : ''}{Math.round((activeCourse.total_duration_seconds % 3600) / 60)}m)
                  </span>
                )}
              </div>
            ) : (
              <span className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B]">
                Study Schedule
              </span>
            )}

            {/* Plan Day Selector Tabs */}
            {activePlan?.days && activePlan.days.length > 1 && (
              <div className="flex items-center gap-1.5">
                {activePlan.days.map((d) => {
                  const isSelected = (selectedDayNumber || todayDay?.day_number) === d.day_number;
                  return (
                    <button
                      key={d.day_number}
                      onClick={() => setSelectedDayNumber(d.day_number)}
                      className={`text-[10px] uppercase tracking-wider font-mono px-2 py-0.5 border transition-colors ${
                        isSelected
                          ? 'border-[#7A2E2A] text-[#7A2E2A] bg-[#7A2E2A]/5 font-semibold'
                          : 'border-[#E1DBD0] text-[#6B655B] hover:border-[#BCB7AE]'
                      }`}
                    >
                      Day {d.day_number} ({d.estimated_minutes}m)
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="divide-y divide-[#E1DBD0]/70">
            {displayedDay && displayedDay.lessons && displayedDay.lessons.length > 0 ? (
              displayedDay.lessons.map((les) => {
                const isCompleted = les.is_completed;
                const isCurrent = !isCompleted && les.id === firstUncompletedId;
                const isAccessible = isCompleted || isCurrent || (!firstUncompletedId && isCompleted);

                if (isAccessible) {
                  return (
                    <Link
                      key={les.id}
                      to={`/courses/${activeCourse?.id}/lessons/${les.id}`}
                      className="py-3 flex items-center justify-between group transition"
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-serif text-base text-[#1B1A17] group-hover:text-[#7A2E2A] transition-colors">
                          {les.order_index} {les.title}
                        </span>
                        {isCurrent && (
                          <span className="text-[9px] uppercase tracking-wider text-[#7A2E2A] border border-[#7A2E2A]/30 px-1.5 py-0.5 font-mono">
                            Current
                          </span>
                        )}
                        {isCompleted && (
                          <span className="text-[9px] uppercase tracking-wider text-[#6B655B] border border-[#6B655B]/30 px-1.5 py-0.5 font-mono">
                            Done
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-[#6B655B] font-mono flex items-center gap-2">
                        <span className="text-[#8C867D] bg-[#EFE9DD] px-1.5 py-0.5">
                          {formatTimeRange(les.video_start_seconds, les.video_end_seconds)}
                        </span>
                        <span>Video · {les.estimated_minutes} min</span>
                      </span>
                    </Link>
                  );
                }

                // Upcoming (locked/subsequent) lesson
                return (
                  <div
                    key={les.id}
                    className="py-3 flex items-center justify-between text-[#8C867D]"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-serif text-base text-[#8C867D]">
                        {les.order_index} {les.title}
                      </span>
                      <span className="text-[9px] uppercase tracking-wider text-[#8C867D] border border-[#D5CEBF] px-1.5 py-0.5 font-mono">
                        Upcoming
                      </span>
                    </div>
                    <span className="text-xs text-[#8C867D] font-mono flex items-center gap-2">
                      <span className="bg-[#EFE9DD]/60 px-1.5 py-0.5">
                        {formatTimeRange(les.video_start_seconds, les.video_end_seconds)}
                      </span>
                      <span>Video · {les.estimated_minutes} min</span>
                    </span>
                  </div>
                );
              })
            ) : (
              <div className="py-6 text-center text-xs text-[#6B655B] font-serif italic">
                {activeCourse ? 'All lessons scheduled for today are completed.' : 'No active courses or scheduled lessons.'}
              </div>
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
                {cardsDueCount}
              </span>
              <span className="text-sm text-[#6B655B]">cards due</span>
            </div>
            <p className="text-xs text-[#6B655B] leading-relaxed mb-3">
              {dueRevision?.weak_topics && dueRevision.weak_topics.length > 0
                ? `Weakest topics: ${dueRevision.weak_topics.map(t => t.topic).join(', ')}.`
                : cardsDueCount > 0
                ? 'Spaced repetition cards due today for active recall.'
                : 'All caught up. No flashcards currently due for review.'}
            </p>
            {cardsDueCount > 0 ? (
              <Link
                to="/revision"
                className="text-xs text-[#1B1A17] underline hover:text-[#7A2E2A] font-medium inline-block"
              >
                Begin review
              </Link>
            ) : (
              <Link
                to="/revision"
                className="text-xs text-[#6B655B] hover:text-[#1B1A17] underline inline-block"
              >
                View card decks
              </Link>
            )}
          </div>

          {/* Recently */}
          <div>
            <div className="pb-2 border-b border-[#E1DBD0] mb-3">
              <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B]">
                Recently
              </p>
            </div>
            {stats?.recent_activity && stats.recent_activity.length > 0 ? (
              <div className="divide-y divide-[#E1DBD0]/70 text-xs">
                {stats.recent_activity.map((act, idx) => (
                  <div key={idx} className="py-2.5 flex items-center justify-between">
                    <span className="font-serif text-sm text-[#1B1A17] truncate max-w-[220px]">
                      {act.title}
                    </span>
                    <span className="text-[#6B655B] flex-shrink-0 ml-2">
                      {formatRecentTime(act.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-3 text-xs text-[#6B655B] font-serif italic">
                No recent activity yet.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
