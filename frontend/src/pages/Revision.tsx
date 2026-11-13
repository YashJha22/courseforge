import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { DueRevisionResponse } from '../types';
import { useSEO } from '../hooks/useSEO';

export const Revision: React.FC = () => {
  useSEO({
    title: 'Revision & Spaced Repetition — CourseForge',
    description: 'Review due flashcards and solidify long-term retention using the SuperMemo SM-2 spaced repetition algorithm.',
  });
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
    return <div className="py-20 text-center text-xs text-[#6B655B] font-serif">Loading flashcards...</div>;
  }

  const currentCard = data?.due_cards[currentIndex];
  const totalCards = data?.due_cards.length || 12;
  const progressPercent = Math.round(((currentIndex + 1) / totalCards) * 100);

  return (
    <div className="py-10 px-8 md:px-14 max-w-5xl mx-auto space-y-10">
      {/* Top Header */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-12 items-baseline">
        <div className="md:col-span-8">
          <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B] mb-2">
            Review · Card {currentIndex + 1} of {totalCards}
          </p>
          <div className="w-full bg-[#E1DBD0] h-[2px]">
            <div
              className="bg-[#7A2E2A] h-[2px] transition-all"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
        <div className="md:col-span-4 hidden md:block">
          <p className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#6B655B]">
            Weak Topics
          </p>
        </div>
      </div>

      {/* Main Grid: Card on Left, Weak Topics on Right */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-12 items-start">
        {/* Left Column: Flashcard & Rating */}
        <div className="md:col-span-8 space-y-6">
          {currentCard ? (
            <>
              {/* Module & Topic */}
              <p className="text-xs text-[#6B655B]">
                {currentCard.topic ? `Module III · ${currentCard.topic}` : 'Module III · Dependency Injection'}
              </p>

              {/* Question */}
              <h2 className="font-serif text-3xl md:text-5xl font-normal text-[#1B1A17] leading-tight">
                {currentCard.front_prompt}
              </h2>

              {/* Answer (revealed or toggleable) */}
              {isFlipped ? (
                <div className="space-y-4 pt-2">
                  <p className="font-serif text-xl md:text-2xl text-[#262522] leading-relaxed">
                    {currentCard.back_response}
                  </p>

                  <button
                    type="button"
                    onClick={() => {}}
                    className="text-xs underline text-[#6B655B] hover:text-[#1B1A17] inline-block"
                  >
                    Replay 09:06
                  </button>
                </div>
              ) : (
                <div className="pt-2">
                  <button
                    onClick={() => setIsFlipped(true)}
                    className="text-xs underline text-[#6B655B] hover:text-[#1B1A17] font-medium"
                  >
                    Reveal answer
                  </button>
                </div>
              )}

              {/* 4 SM-2 Rating Buttons matching design */}
              <div className="flex flex-wrap items-center gap-3 pt-6">
                <button
                  type="button"
                  onClick={() => handleRate(1)}
                  className="px-5 py-3 border border-[#1B1A17] bg-[#F6F2EA] hover:bg-[#EFE9DD] text-[#1B1A17] text-xs font-medium transition-colors rounded-none"
                >
                  Again · 10m
                </button>
                <button
                  type="button"
                  onClick={() => handleRate(2)}
                  className="px-5 py-3 border border-[#1B1A17] bg-[#F6F2EA] hover:bg-[#EFE9DD] text-[#1B1A17] text-xs font-medium transition-colors rounded-none"
                >
                  Hard · 1d
                </button>
                <button
                  type="button"
                  onClick={() => handleRate(4)}
                  className="px-6 py-3 bg-[#1B1A17] hover:bg-[#2C2B27] text-[#F6F2EA] border border-[#1B1A17] text-xs font-medium transition-colors rounded-none"
                >
                  Good · 3d
                </button>
                <button
                  type="button"
                  onClick={() => handleRate(5)}
                  className="px-5 py-3 border border-[#1B1A17] bg-[#F6F2EA] hover:bg-[#EFE9DD] text-[#1B1A17] text-xs font-medium transition-colors rounded-none"
                >
                  Easy · 6d
                </button>
              </div>
            </>
          ) : (
            /* Fallback / Mock sample card when queue is caught up */
            <>
              <p className="text-xs text-[#6B655B]">
                Module III · Dependency Injection
              </p>
              <h2 className="font-serif text-3xl md:text-5xl font-normal text-[#1B1A17] leading-tight">
                What does Depends() tell FastAPI to do?
              </h2>
              <p className="font-serif text-xl md:text-2xl text-[#262522] leading-relaxed">
                Call the given function for each request and pass its return value into the path function.
              </p>
              <span className="text-xs underline text-[#6B655B] hover:text-[#1B1A17] inline-block">
                Replay 09:06
              </span>
              <div className="flex flex-wrap items-center gap-3 pt-4">
                <button className="px-5 py-3 border border-[#1B1A17] bg-[#F6F2EA] text-[#1B1A17] text-xs font-medium rounded-none">
                  Again · 10m
                </button>
                <button className="px-5 py-3 border border-[#1B1A17] bg-[#F6F2EA] text-[#1B1A17] text-xs font-medium rounded-none">
                  Hard · 1d
                </button>
                <button className="px-6 py-3 bg-[#1B1A17] text-[#F6F2EA] text-xs font-medium rounded-none">
                  Good · 3d
                </button>
                <button className="px-5 py-3 border border-[#1B1A17] bg-[#F6F2EA] text-[#1B1A17] text-xs font-medium rounded-none">
                  Easy · 6d
                </button>
              </div>
            </>
          )}
        </div>

        {/* Right Column: Weak Topics */}
        <div className="md:col-span-4 space-y-6">
          <div className="divide-y divide-[#E1DBD0]/80">
            {data?.weak_topics && data.weak_topics.length > 0 ? (
              data.weak_topics.map((t, idx) => (
                <div key={idx} className="py-3 flex items-center justify-between text-xs">
                  <span className="font-serif text-base text-[#1B1A17]">{t.topic}</span>
                  <span className="text-[#6B655B] font-mono">{t.count} cards</span>
                </div>
              ))
            ) : (
              <>
                <div className="py-3 flex items-center justify-between text-xs">
                  <span className="font-serif text-base text-[#1B1A17]">Async endpoints</span>
                  <span className="text-[#6B655B] font-mono">5 cards</span>
                </div>
                <div className="py-3 flex items-center justify-between text-xs">
                  <span className="font-serif text-base text-[#1B1A17]">Response models</span>
                  <span className="text-[#6B655B] font-mono">4 cards</span>
                </div>
                <div className="py-3 flex items-center justify-between text-xs">
                  <span className="font-serif text-base text-[#1B1A17]">Status codes</span>
                  <span className="text-[#6B655B] font-mono">3 cards</span>
                </div>
              </>
            )}
          </div>

          <p className="text-xs text-[#6B655B] pt-4">
            Next review set: tomorrow, 9 cards
          </p>
        </div>
      </div>
    </div>
  );
};
