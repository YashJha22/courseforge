import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import { api } from '../services/api';
import { QuizResponse, PlacementResultResponse, CourseDetailResponse } from '../types';

export const PlacementTest: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const courseId = parseInt(id || '0', 10);
  const navigate = useNavigate();

  const [course, setCourse] = useState<CourseDetailResponse | null>(null);
  const [placementQuiz, setPlacementQuiz] = useState<QuizResponse | null>(null);
  const [answers, setAnswers] = useState<Record<number, any>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<PlacementResultResponse | null>(null);
  const [selectedSkips, setSelectedSkips] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!courseId) return;

    Promise.all([
      api.getCourseDetail(courseId),
      api.getPlacementQuiz(courseId).catch(() => null)
    ])
      .then(([cData, qData]) => {
        setCourse(cData);
        setPlacementQuiz(qData);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [courseId]);

  if (loading) {
    return <div className="py-20 text-center text-xs text-[#6B655B] font-serif">Loading diagnostic test...</div>;
  }

  const handleSubmit = async () => {
    if (!placementQuiz) return;
    setSubmitting(true);
    try {
      const res = await api.submitPlacementTest(courseId, answers);
      setResult(res);
      setSelectedSkips(new Set(res.recommended_skip_lesson_ids));
    } catch (err: any) {
      alert(err.message || 'Failed to submit test');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApplySkips = async () => {
    try {
      await api.adjustRoadmap(courseId, {
        skipped_lesson_ids: Array.from(selectedSkips)
      });
      navigate(`/courses/${courseId}`);
    } catch (err: any) {
      alert(err.message || 'Failed to update schedule');
    }
  };

  return (
    <div className="py-10 px-8 md:px-14 max-w-4xl mx-auto space-y-10">
      {/* Header */}
      <div>
        <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B] mb-2">
          Diagnostic Test · {course?.title}
        </p>
        <h1 className="font-serif text-4xl md:text-5xl font-normal text-[#1B1A17] tracking-tight mb-2">
          What you already know.
        </h1>
        <p className="font-serif text-base text-[#262522]">
          Twelve questions, ten minutes. We will detect your mastery and skip lessons you don't need.
        </p>
      </div>

      {!result ? (
        <div className="space-y-8">
          {placementQuiz?.questions.map((q, idx) => (
            <div key={q.id} className="p-6 bg-[#EFE9DD] border border-[#E1DBD0] space-y-4">
              <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B]">
                Question {idx + 1} of {placementQuiz.questions.length}
              </p>
              <h3 className="font-serif text-xl text-[#1B1A17] leading-snug">
                {q.question_text}
              </h3>
              <div className="space-y-2">
                {q.options.map((opt, optIdx) => {
                  const isSelected = answers[q.id] === optIdx;
                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => setAnswers({ ...answers, [q.id]: optIdx })}
                      className={`w-full p-3 font-serif text-sm border text-left transition flex items-center justify-between ${
                        isSelected
                          ? 'bg-[#1B1A17] text-[#F6F2EA] border-[#1B1A17]'
                          : 'bg-[#F6F2EA] text-[#1B1A17] border-[#BCB7AE] hover:border-[#1B1A17]'
                      }`}
                    >
                      <span>{opt}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-[#F6F2EA]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="flex justify-end pt-2">
            <button
              onClick={handleSubmit}
              disabled={submitting || Object.keys(answers).length === 0}
              className="px-6 py-3 bg-[#1B1A17] hover:bg-[#2C2B27] disabled:opacity-50 text-[#F6F2EA] text-xs font-medium uppercase tracking-wider transition-colors rounded-none"
            >
              {submitting ? 'Calculating...' : 'Calculate My Plan'}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          <div className="p-6 bg-[#EFE9DD] border border-[#E1DBD0] space-y-2">
            <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B]">
              Diagnostic Results
            </p>
            <p className="font-serif text-lg text-[#1B1A17] leading-relaxed">
              Diagnostic score: <strong className="text-[#7A2E2A] font-semibold">{result.overall_score_percentage}%</strong>.
              Mastery demonstrated in {result.strong_modules.length} module(s). We recommend skipping {result.recommended_skip_lesson_ids.length} lessons from your schedule.
            </p>
          </div>

          {/* Module Breakdown */}
          <div className="divide-y divide-[#E1DBD0]">
            {course?.modules.map(mod => {
              const score = result.module_scores[mod.id] ?? 0;
              const isStrong = result.strong_modules.includes(mod.id);

              return (
                <div key={mod.id} className="py-4 flex items-center justify-between">
                  <div>
                    <h5 className="font-serif text-lg text-[#1B1A17]">{mod.title}</h5>
                    <p className="text-xs text-[#6B655B]">{mod.lessons.length} Lessons</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="font-mono text-sm text-[#1B1A17]">{score}%</span>
                    <span className={`text-xs uppercase tracking-wider ${isStrong ? 'text-[#7A2E2A] font-semibold' : 'text-[#6B655B]'}`}>
                      {isStrong ? 'Skip' : 'Study'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end gap-4 pt-4">
            <button
              onClick={() => setResult(null)}
              className="text-xs text-[#6B655B] underline"
            >
              Retake
            </button>
            <button
              onClick={handleApplySkips}
              className="px-6 py-3 bg-[#1B1A17] hover:bg-[#2C2B27] text-[#F6F2EA] text-xs font-medium uppercase tracking-wider rounded-none"
            >
              Apply Recommended Plan
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
