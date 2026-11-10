import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Check,
  RotateCcw,
  Layers,
  ArrowRight
} from 'lucide-react';
import { api } from '../services/api';
import { QuizResponse, PlacementResultResponse, CourseDetailResponse } from '../types';
import { ProgressBar } from '../components/ProgressBar';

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
    return <div className="p-12 text-center text-slate-400 text-xs">Loading placement test...</div>;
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
    <div className="p-8 max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link
          to={`/courses/${courseId}`}
          className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
            Adaptive Pre-Assessment
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Placement Test: {course?.title}
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Answer these diagnostic questions. We'll skip lessons you already understand to save you hours.
          </p>
        </div>
      </div>

      {!result ? (
        <div className="space-y-6">
          {placementQuiz?.questions.map((q, idx) => (
            <div key={q.id} className="p-6 rounded-2xl bg-[#111827] border border-slate-800 space-y-4">
              <span className="text-xs font-mono text-slate-400">Question {idx + 1} of {placementQuiz.questions.length}</span>
              <h3 className="text-sm font-semibold text-white leading-relaxed">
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
                      className={`w-full p-3.5 rounded-xl border text-xs font-medium text-left transition flex items-center justify-between ${
                        isSelected
                          ? 'bg-emerald-500/10 border-emerald-500 text-emerald-300'
                          : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <span>{opt}</span>
                      {isSelected && <Check className="w-4 h-4 text-emerald-400" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="flex justify-end pt-4">
            <button
              onClick={handleSubmit}
              disabled={submitting || Object.keys(answers).length === 0}
              className="px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-slate-950 font-bold text-xs tracking-wide transition shadow"
            >
              {submitting ? 'Evaluating Knowledge...' : 'Calculate My Personalized Plan'}
            </button>
          </div>
        </div>
      ) : (
        /* Results Card */
        <div className="space-y-6 animate-in fade-in duration-300">
          <div className="p-6 rounded-2xl bg-[#111827] border border-slate-800 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Placement Diagnostic Results</h3>
                <p className="text-xs text-slate-400">
                  Overall diagnostic score: {result.overall_score_percentage}%
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Based on your answers, you've demonstrated strong mastery in{' '}
              <strong className="text-emerald-400">{result.strong_modules.length} module(s)</strong>.
              We recommend skipping {result.recommended_skip_lesson_ids.length} lessons from your schedule.
            </p>
          </div>

          {/* Module-by-Module Breakdown */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Module Diagnostic Breakdown
            </h4>
            {course?.modules.map(mod => {
              const score = result.module_scores[mod.id] ?? 0;
              const isStrong = result.strong_modules.includes(mod.id);

              return (
                <div
                  key={mod.id}
                  className={`p-4 rounded-xl border flex items-center justify-between gap-4 ${
                    isStrong
                      ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-200'
                      : 'bg-[#111827] border-slate-800 text-slate-300'
                  }`}
                >
                  <div>
                    <h5 className="text-xs font-bold text-white">{mod.title}</h5>
                    <p className="text-[11px] text-slate-400">{mod.lessons.length} Lessons</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-xs font-mono font-bold">{score}% score</span>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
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

          <div className="flex justify-end gap-3 pt-4">
            <button
              onClick={() => setResult(null)}
              className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-300 font-bold text-xs"
            >
              Retake Test
            </button>
            <button
              onClick={handleApplySkips}
              className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs tracking-wide shadow"
            >
              Apply Recommended Plan
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
