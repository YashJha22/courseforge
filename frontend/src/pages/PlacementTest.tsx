import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  ArrowLeft,
  Check
} from 'lucide-react';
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
    return <div className="p-8 text-center text-slate-400 text-xs">Loading placement test...</div>;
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
    <div className="p-6 md:p-8 max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3 pb-1 border-b border-slate-800/60">
        <Link
          to={`/courses/${courseId}`}
          className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <span className="text-[10px] font-mono text-emerald-400 uppercase font-semibold">
            Diagnostic Assessment
          </span>
          <h1 className="text-xl font-bold tracking-tight text-slate-100">
            Placement Test: {course?.title}
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Answer these questions to evaluate existing mastery and skip lessons you already understand.
          </p>
        </div>
      </div>

      {!result ? (
        <div className="space-y-4">
          {placementQuiz?.questions.map((q, idx) => (
            <div key={q.id} className="p-4 rounded-xl bg-[#121721] border border-slate-800 space-y-3">
              <span className="text-[11px] font-mono text-slate-400">Question {idx + 1} of {placementQuiz.questions.length}</span>
              <h3 className="text-xs font-semibold text-slate-100 leading-snug">
                {q.question_text}
              </h3>
              <div className="space-y-1.5">
                {q.options.map((opt, optIdx) => {
                  const isSelected = answers[q.id] === optIdx;
                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => setAnswers({ ...answers, [q.id]: optIdx })}
                      className={`w-full p-2.5 rounded-lg border text-xs font-medium text-left transition flex items-center justify-between ${
                        isSelected
                          ? 'bg-emerald-500/10 border-emerald-500 text-emerald-300'
                          : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <span>{opt}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-emerald-400" />}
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
              className="px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-slate-950 font-semibold text-xs tracking-wide transition shadow-sm"
            >
              {submitting ? 'Evaluating...' : 'Calculate My Plan'}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5 animate-in fade-in duration-200">
          <div className="p-5 rounded-xl bg-[#121721] border border-slate-800 space-y-2">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-slate-100">Diagnostic Results</h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Overall diagnostic score: <strong className="font-mono text-emerald-400">{result.overall_score_percentage}%</strong>.
              You demonstrated mastery in {result.strong_modules.length} module(s).
              We recommend skipping {result.recommended_skip_lesson_ids.length} lessons from your roadmap.
            </p>
          </div>

          {/* Module Breakdown */}
          <div className="space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Module Performance
            </span>
            {course?.modules.map(mod => {
              const score = result.module_scores[mod.id] ?? 0;
              const isStrong = result.strong_modules.includes(mod.id);

              return (
                <div
                  key={mod.id}
                  className={`p-3 rounded-lg border flex items-center justify-between gap-3 text-xs ${
                    isStrong
                      ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-200'
                      : 'bg-[#121721] border-slate-800 text-slate-300'
                  }`}
                >
                  <div>
                    <h5 className="font-semibold text-slate-100">{mod.title}</h5>
                    <p className="text-[10px] text-slate-400">{mod.lessons.length} Lessons</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-[11px] font-bold">{score}%</span>
                    <span
                      className={`text-[9px] font-semibold uppercase px-1.5 py-0.2 rounded ${
                        isStrong
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {isStrong ? 'Can Skip' : 'To Learn'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              onClick={() => setResult(null)}
              className="px-3.5 py-1.5 rounded-lg bg-slate-800 text-slate-300 font-semibold text-xs"
            >
              Retake
            </button>
            <button
              onClick={handleApplySkips}
              className="px-5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-semibold text-xs tracking-wide transition shadow-sm"
            >
              Apply Recommended Plan
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
