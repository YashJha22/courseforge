import React, { createContext, useContext, useState, useEffect, useRef } from 'react';

export type PomodoroMode = 'focus' | 'short_break' | 'long_break';

interface PomodoroSettings {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  longBreakInterval: number; // e.g. every 4 pomodoros
}

interface PomodoroContextType {
  mode: PomodoroMode;
  timeLeft: number; // in seconds
  isRunning: boolean;
  completedSessions: number;
  settings: PomodoroSettings;
  start: () => void;
  pause: () => void;
  toggle: () => void;
  reset: () => void;
  skip: () => void;
  setMode: (mode: PomodoroMode) => void;
  updateSettings: (newSettings: Partial<PomodoroSettings>) => void;
  formatTime: (seconds: number) => string;
}

const DEFAULT_SETTINGS: PomodoroSettings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakInterval: 4,
};

const PomodoroContext = createContext<PomodoroContextType | null>(null);

export const PomodoroProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<PomodoroSettings>(() => {
    try {
      const saved = localStorage.getItem('courseforge_pomodoro_settings');
      return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  const [mode, setModeState] = useState<PomodoroMode>('focus');

  const getDurationForMode = (m: PomodoroMode, s: PomodoroSettings = settings) => {
    if (m === 'short_break') return s.shortBreakMinutes * 60;
    if (m === 'long_break') return s.longBreakMinutes * 60;
    return s.focusMinutes * 60;
  };

  const [timeLeft, setTimeLeft] = useState<number>(() => getDurationForMode('focus', settings));
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [completedSessions, setCompletedSessions] = useState<number>(() => {
    try {
      return parseInt(localStorage.getItem('courseforge_pomodoro_completed') || '0', 10);
    } catch {
      return 0;
    }
  });

  const intervalRef = useRef<any>(null);

  // Play subtle chime on session completion using Web Audio API
  const playChime = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15); // A5

      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.6);
    } catch (e) {
      // Audio not permitted or supported
    }
  };

  // Timer tick
  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            playChime();
            // Advance phase
            if (mode === 'focus') {
              const newCompleted = completedSessions + 1;
              setCompletedSessions(newCompleted);
              localStorage.setItem('courseforge_pomodoro_completed', String(newCompleted));

              const isLong = newCompleted % settings.longBreakInterval === 0;
              const nextMode: PomodoroMode = isLong ? 'long_break' : 'short_break';
              setModeState(nextMode);
              return getDurationForMode(nextMode);
            } else {
              setModeState('focus');
              return getDurationForMode('focus');
            }
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isRunning, mode, completedSessions, settings]);

  // Tab title countdown when active
  useEffect(() => {
    const defaultTitle = 'CourseForge — Personal AI Learning Platform';
    if (isRunning) {
      const modeLabel = mode === 'focus' ? 'Focus' : 'Break';
      document.title = `(${formatTime(timeLeft)} ${modeLabel}) ${defaultTitle}`;
    } else {
      document.title = defaultTitle;
    }
  }, [timeLeft, isRunning, mode]);

  const start = () => setIsRunning(true);
  const pause = () => setIsRunning(false);
  const toggle = () => setIsRunning((prev) => !prev);

  const reset = () => {
    setIsRunning(false);
    setTimeLeft(getDurationForMode(mode));
  };

  const skip = () => {
    setIsRunning(false);
    if (mode === 'focus') {
      const nextCount = completedSessions + 1;
      setCompletedSessions(nextCount);
      localStorage.setItem('courseforge_pomodoro_completed', String(nextCount));
      const nextMode: PomodoroMode = nextCount % settings.longBreakInterval === 0 ? 'long_break' : 'short_break';
      setModeState(nextMode);
      setTimeLeft(getDurationForMode(nextMode));
    } else {
      setModeState('focus');
      setTimeLeft(getDurationForMode('focus'));
    }
  };

  const setMode = (newMode: PomodoroMode) => {
    setIsRunning(false);
    setModeState(newMode);
    setTimeLeft(getDurationForMode(newMode));
  };

  const updateSettings = (newSettings: Partial<PomodoroSettings>) => {
    setSettings((prev) => {
      const updated = { ...prev, ...newSettings };
      localStorage.setItem('courseforge_pomodoro_settings', JSON.stringify(updated));
      return updated;
    });
  };

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <PomodoroContext.Provider
      value={{
        mode,
        timeLeft,
        isRunning,
        completedSessions,
        settings,
        start,
        pause,
        toggle,
        reset,
        skip,
        setMode,
        updateSettings,
        formatTime,
      }}
    >
      {children}
    </PomodoroContext.Provider>
  );
};

export const usePomodoro = (): PomodoroContextType => {
  const context = useContext(PomodoroContext);
  if (!context) {
    throw new Error('usePomodoro must be used within a PomodoroProvider');
  }
  return context;
};
