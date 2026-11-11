import React, { useState } from 'react';
import { Play, Pause, RotateCcw, SkipForward, Settings as SettingsIcon, Check } from 'lucide-react';
import { usePomodoro, PomodoroMode } from '../context/PomodoroContext';

interface PomodoroWidgetProps {
  compact?: boolean;
}

export const PomodoroWidget: React.FC<PomodoroWidgetProps> = ({ compact = false }) => {
  const {
    mode,
    timeLeft,
    isRunning,
    completedSessions,
    settings,
    toggle,
    reset,
    skip,
    setMode,
    updateSettings,
    formatTime,
  } = usePomodoro();

  const [showSettings, setShowSettings] = useState(false);
  const [customFocus, setCustomFocus] = useState(settings.focusMinutes);
  const [customBreak, setCustomBreak] = useState(settings.shortBreakMinutes);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      focusMinutes: Math.max(1, Math.min(120, customFocus)),
      shortBreakMinutes: Math.max(1, Math.min(60, customBreak)),
    });
    setShowSettings(false);
  };

  // Compact badge mode (for headers/workspaces)
  if (compact) {
    return (
      <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-[#EFE9DD] border border-[#E1DBD0] text-xs font-mono">
        <button
          onClick={toggle}
          className="text-[#7A2E2A] hover:opacity-80 transition-opacity flex items-center gap-1.5 font-medium"
          title={isRunning ? 'Pause Pomodoro' : 'Start Pomodoro'}
        >
          {isRunning ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
          <span>{formatTime(timeLeft)}</span>
        </button>
        <span className="text-[#8C867D]">·</span>
        <span className="text-[10px] uppercase text-[#6B655B] tracking-wider">
          {mode === 'focus' ? 'Focus' : 'Break'}
        </span>
      </div>
    );
  }

  // Full Editorial Sidebar Widget
  return (
    <div className="p-4 bg-[#EFE9DD]/60 border border-[#E1DBD0] space-y-3">
      {/* Header with Mode & Settings Toggle */}
      <div className="flex items-center justify-between text-[10px] uppercase font-mono tracking-wider text-[#6B655B]">
        <span>Pomodoro</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowSettings(!showSettings)}
            className="hover:text-[#1B1A17] transition-colors p-0.5"
            title="Timer Settings"
          >
            <SettingsIcon className="w-3 h-3" />
          </button>
        </div>
      </div>

      {showSettings ? (
        <form onSubmit={handleSaveSettings} className="space-y-2.5 pt-1 text-xs font-serif text-[#1B1A17]">
          <div className="flex items-center justify-between">
            <label className="text-[11px] text-[#6B655B]">Focus (min):</label>
            <input
              type="number"
              min="1"
              max="120"
              value={customFocus}
              onChange={(e) => setCustomFocus(parseInt(e.target.value, 10) || 25)}
              className="w-14 px-1.5 py-0.5 text-xs font-mono bg-[#FAF8F4] border border-[#BCB7AE] text-right"
            />
          </div>
          <div className="flex items-center justify-between">
            <label className="text-[11px] text-[#6B655B]">Break (min):</label>
            <input
              type="number"
              min="1"
              max="60"
              value={customBreak}
              onChange={(e) => setCustomBreak(parseInt(e.target.value, 10) || 5)}
              className="w-14 px-1.5 py-0.5 text-xs font-mono bg-[#FAF8F4] border border-[#BCB7AE] text-right"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowSettings(false)}
              className="text-[10px] text-[#6B655B] hover:text-[#1B1A17] uppercase tracking-wider"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="text-[10px] px-2 py-0.5 bg-[#1B1A17] text-[#F6F2EA] uppercase tracking-wider font-mono flex items-center gap-1"
            >
              <Check className="w-3 h-3" /> Save
            </button>
          </div>
        </form>
      ) : (
        <>
          {/* Phase Switcher Tabs */}
          <div className="grid grid-cols-3 gap-1 text-[10px] uppercase font-mono tracking-wider text-center">
            <button
              type="button"
              onClick={() => setMode('focus')}
              className={`py-1 transition-colors ${
                mode === 'focus'
                  ? 'bg-[#7A2E2A] text-[#F6F2EA] font-semibold'
                  : 'bg-[#FAF8F4] text-[#6B655B] hover:text-[#1B1A17]'
              }`}
            >
              Focus
            </button>
            <button
              type="button"
              onClick={() => setMode('short_break')}
              className={`py-1 transition-colors ${
                mode === 'short_break'
                  ? 'bg-[#2D5A43] text-[#F6F2EA] font-semibold'
                  : 'bg-[#FAF8F4] text-[#6B655B] hover:text-[#1B1A17]'
              }`}
            >
              Short
            </button>
            <button
              type="button"
              onClick={() => setMode('long_break')}
              className={`py-1 transition-colors ${
                mode === 'long_break'
                  ? 'bg-[#264653] text-[#F6F2EA] font-semibold'
                  : 'bg-[#FAF8F4] text-[#6B655B] hover:text-[#1B1A17]'
              }`}
            >
              Long
            </button>
          </div>

          {/* Large Countdown Display */}
          <div className="text-center py-1">
            <div
              className={`font-mono text-3xl tracking-tight font-medium ${
                mode === 'focus' ? 'text-[#7A2E2A]' : mode === 'short_break' ? 'text-[#2D5A43]' : 'text-[#264653]'
              }`}
            >
              {formatTime(timeLeft)}
            </div>
            <p className="text-[10px] uppercase font-mono tracking-widest text-[#8C867D] mt-0.5">
              {mode === 'focus' ? 'Study Block' : mode === 'short_break' ? 'Short Rest' : 'Long Rest'}
            </p>
          </div>

          {/* Controls: Play/Pause, Reset, Skip */}
          <div className="flex items-center justify-center gap-2 pt-1 border-t border-[#E1DBD0]/80">
            <button
              type="button"
              onClick={toggle}
              className="flex-1 py-1 px-2.5 bg-[#1B1A17] hover:bg-[#2C2B27] text-[#F6F2EA] text-[11px] uppercase font-mono tracking-wider flex items-center justify-center gap-1.5 transition-colors"
              title={isRunning ? 'Pause' : 'Start'}
            >
              {isRunning ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              <span>{isRunning ? 'Pause' : 'Start'}</span>
            </button>
            <button
              type="button"
              onClick={reset}
              className="p-1.5 bg-[#FAF8F4] hover:bg-[#EFE9DD] border border-[#BCB7AE] text-[#1B1A17] transition-colors"
              title="Reset Timer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={skip}
              className="p-1.5 bg-[#FAF8F4] hover:bg-[#EFE9DD] border border-[#BCB7AE] text-[#1B1A17] transition-colors"
              title="Skip Phase"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Session Progress Dots */}
          <div className="flex items-center justify-between text-[10px] font-mono text-[#8C867D] pt-1">
            <span>Intervals:</span>
            <div className="flex items-center gap-1.5">
              {[0, 1, 2, 3].map((idx) => {
                const isCompleted = idx < completedSessions % settings.longBreakInterval;
                return (
                  <span
                    key={idx}
                    className={`w-2 h-2 rounded-full transition-colors ${
                      isCompleted ? 'bg-[#7A2E2A]' : 'border border-[#BCB7AE] bg-transparent'
                    }`}
                    title={`Session ${idx + 1}`}
                  />
                );
              })}
            </div>
            <span className="text-[9px] text-[#6B655B]">#{completedSessions}</span>
          </div>
        </>
      )}
    </div>
  );
};
