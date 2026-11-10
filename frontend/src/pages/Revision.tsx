import React, { useState, useEffect } from 'react';
import {
  Repeat,
  CheckCircle2,
  AlertTriangle,
  RotateCw,
  Sparkles,
  BookOpen,
  ArrowRight,
  Flame
} from 'lucide-react';
import { api } from '../services/api';
import { DueRevisionResponse, FlashcardResponse } from '../types';

export const Revision: React.FC = () => {
  const [data, setData] = useState<DueRevisionResponse | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchDue = () => {
    setLoading(true);
    api.getDueFlashcards()
      .then(res => {
        setData(res);
        setCurrentIndex(0);
        setIsFlipped(false);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchDue();
  }, []);

  const handleRate = async (rating: number) => {
    if (!data || !data.due_cards[currentIndex]) return;
    const card = data.due_cards[currentIndex];

    try {
      await api.reviewFlashcard(card.id, rating);
      setIsFlipped(false);
      if (currentIndex + 1 < data.due_cards.length) {
        setCurrentIndex(currentIndex + 1);
      } else {
        fetchDue();
      }
    } catch (err: any) {
      alert(err.message || 'Failed to submit review');
    }
  };

  if (loading) {
    return <div className="p-12 text-center text-slate-400 text-xs">Loading due revisions...</div>;
  }

  const currentCard = data?.due_cards[currentIndex];
  const hasCards = data && data.due_cards.length > 0 && currentCard;

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
          Daily Revision & Flashcards
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          SuperMemo-2 active recall engine. Retain what you learn from your course videos.
        </p>
      </div>

      {hasCards ? (
        <div className="space-y-6">
          {/* Progress Header */}
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>
              Card {currentIndex + 1} of {data.due_cards.length}
            </span>
            <span className="font-mono text-emerald-400">
              Ease: {currentCard.ease_factor} · Reps: {currentCard.repetition_number}
            </span>
          </div>

          {/* Flashcard Component */}
          <div
            onClick={() => setIsFlipped(!isFlipped)}
            className="min-h-[280px] p-8 rounded-3xl bg-[#111827] border border-slate-800 hover:border-slate-700 transition cursor-pointer flex flex-col justify-between shadow-2xl relative select-none"
          >
            <div className="space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                {currentCard.topic || 'Core Concept'}
              </span>
              <p className="text-xs text-slate-400">
                {isFlipped ? 'Answer & Explanation' : 'Prompt / Question'}
              </p>
            </div>

            <div className="my-6 text-center">
              <h2 className="text-xl md:text-2xl font-bold text-white leading-relaxed">
                {isFlipped ? currentCard.back_response : currentCard.front_prompt}
              </h2>
            </div>

            <div className="text-center">
              <span className="text-[11px] text-slate-500 font-medium">
                {isFlipped ? 'Click card to flip back' : 'Click anywhere on card to reveal answer'}
              </span>
            </div>
          </div>

          {/* Rating Buttons (SM-2) */}
          {isFlipped ? (
            <div className="grid grid-cols-4 gap-3 animate-in fade-in duration-200">
              <button
                onClick={() => handleRate(1)}
                className="p-3 rounded-2xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-bold transition flex flex-col items-center gap-1"
              >
                <span>Again</span>
                <span className="text-[10px] font-normal opacity-70">&lt; 1 day</span>
              </button>
              <button
                onClick={() => handleRate(2)}
                className="p-3 rounded-2xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 text-xs font-bold transition flex flex-col items-center gap-1"
              >
                <span>Hard</span>
                <span className="text-[10px] font-normal opacity-70">1 day</span>
              </button>
              <button
                onClick={() => handleRate(4)}
                className="p-3 rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs font-bold transition flex flex-col items-center gap-1"
              >
                <span>Good</span>
                <span className="text-[10px] font-normal opacity-70">~3-6 days</span>
              </button>
              <button
                onClick={() => handleRate(5)}
                className="p-3 rounded-2xl bg-teal-500/10 hover:bg-teal-500/20 border border-teal-500/30 text-teal-300 text-xs font-bold transition flex flex-col items-center gap-1"
              >
                <span>Easy</span>
                <span className="text-[10px] font-normal opacity-70">~7+ days</span>
              </button>
            </div>
          ) : (
            <div className="text-center pt-2">
              <button
                onClick={() => setIsFlipped(true)}
                className="px-6 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs transition"
              >
                Reveal Answer
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Empty Queue State */
        <div className="p-12 rounded-3xl bg-[#111827] border border-slate-800 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-white">All caught up for today!</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              You have completed all scheduled flashcards. Great job keeping your memory fresh.
            </p>
          </div>
        </div>
      )}

      {/* Weak Topics Analysis Section */}
      {data?.weak_topics && data.weak_topics.length > 0 && (
        <div className="p-6 rounded-2xl bg-[#111827] border border-slate-800 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
            <AlertTriangle className="w-4 h-4" />
            Weak Topics to Review
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {data.weak_topics.map((t, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-300 font-medium truncate">{t.topic}</span>
                <span className="text-amber-400 font-mono text-[11px] bg-amber-500/10 px-2 py-0.5 rounded">
                  {t.count} reviews
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
