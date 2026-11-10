import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Repeat
} from 'lucide-react';
import { api } from '../services/api';
import { DueRevisionResponse } from '../types';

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
    return <div className="p-8 text-center text-slate-400 text-xs">Loading revisions...</div>;
  }

  const currentCard = data?.due_cards[currentIndex];
  const hasCards = data && data.due_cards.length > 0 && currentCard;

  return (
    <div className="p-6 md:p-8 max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="pb-1 border-b border-slate-800/60">
        <h1 className="text-xl md:text-2xl font-bold tracking-tight text-slate-100">
          Spaced Revision
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          SuperMemo-2 active recall engine. Retain what you study right before memory decay occurs.
        </p>
      </div>

      {hasCards ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>
              Card {currentIndex + 1} of {data.due_cards.length}
            </span>
            <span className="font-mono text-[11px] text-emerald-400">
              Ease: {currentCard.ease_factor} · Reps: {currentCard.repetition_number}
            </span>
          </div>

          {/* Flashcard Component */}
          <div
            onClick={() => setIsFlipped(!isFlipped)}
            className="min-h-[220px] p-6 rounded-xl bg-[#121721] border border-slate-800 hover:border-slate-700/80 transition cursor-pointer flex flex-col justify-between select-none shadow-sm"
          >
            <div className="space-y-1">
              <span className="text-[10px] font-mono font-semibold text-emerald-400 uppercase">
                {currentCard.topic || 'Concept'}
              </span>
              <p className="text-[11px] text-slate-400">
                {isFlipped ? 'Answer & Explanation' : 'Prompt / Concept'}
              </p>
            </div>

            <div className="my-4 text-center">
              <h2 className="text-lg md:text-xl font-bold text-slate-100 leading-snug">
                {isFlipped ? currentCard.back_response : currentCard.front_prompt}
              </h2>
            </div>

            <div className="text-center">
              <span className="text-[10px] text-slate-500 font-mono">
                {isFlipped ? 'Click to flip back' : 'Click anywhere on card to reveal answer'}
              </span>
            </div>
          </div>

          {/* Rating Buttons */}
          {isFlipped ? (
            <div className="grid grid-cols-4 gap-2 animate-in fade-in duration-150">
              <button
                onClick={() => handleRate(1)}
                className="p-2.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-semibold transition flex flex-col items-center gap-0.5"
              >
                <span>Again</span>
                <span className="text-[10px] font-mono opacity-70">&lt; 1d</span>
              </button>
              <button
                onClick={() => handleRate(2)}
                className="p-2.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 text-xs font-semibold transition flex flex-col items-center gap-0.5"
              >
                <span>Hard</span>
                <span className="text-[10px] font-mono opacity-70">1d</span>
              </button>
              <button
                onClick={() => handleRate(4)}
                className="p-2.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs font-semibold transition flex flex-col items-center gap-0.5"
              >
                <span>Good</span>
                <span className="text-[10px] font-mono opacity-70">~3-6d</span>
              </button>
              <button
                onClick={() => handleRate(5)}
                className="p-2.5 rounded-lg bg-teal-500/10 hover:bg-teal-500/20 border border-teal-500/30 text-teal-300 text-xs font-semibold transition flex flex-col items-center gap-0.5"
              >
                <span>Easy</span>
                <span className="text-[10px] font-mono opacity-70">~7d+</span>
              </button>
            </div>
          ) : (
            <div className="text-center pt-1">
              <button
                onClick={() => setIsFlipped(true)}
                className="px-5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition border border-slate-700/80"
              >
                Reveal Answer
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="p-8 rounded-xl bg-[#121721] border border-slate-800 text-center space-y-3">
          <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
          <div className="space-y-0.5">
            <h3 className="text-sm font-semibold text-slate-100">All caught up for today</h3>
            <p className="text-xs text-slate-400 max-w-xs mx-auto">
              No flashcards are due right now. New review cards will appear as intervals elapse.
            </p>
          </div>
        </div>
      )}

      {/* Weak Topics */}
      {data?.weak_topics && data.weak_topics.length > 0 && (
        <div className="p-4 rounded-xl bg-[#121721] border border-slate-800 space-y-3">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" />
            Weak Topics to Review
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {data.weak_topics.map((t, idx) => (
              <div key={idx} className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-300 truncate">{t.topic}</span>
                <span className="text-amber-400 font-mono text-[10px] bg-amber-500/10 px-1.5 py-0.2 rounded">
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
