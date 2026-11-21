import React, { useEffect, useState, useRef } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';

interface Props {
  children: React.ReactNode;
}

export const ServerWakeUpGate: React.FC<Props> = ({ children }) => {
  const [isReady, setIsReady] = useState(false);
  const [showWakeUpScreen, setShowWakeUpScreen] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const pollIntervalRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(Date.now());

  const checkHealth = async (): Promise<boolean> => {
    try {
      const base = import.meta.env.VITE_API_BASE_URL ? String(import.meta.env.VITE_API_BASE_URL).replace(/\/$/, '') : '';
      const res = await fetch(`${base}/health`, {
        cache: 'no-store',
        headers: { 'Accept': 'application/json' }
      });
      return res.ok;
    } catch {
      return false;
    }
  };

  const startChecking = () => {
    setHasFailed(false);
    setElapsedSeconds(0);
    startTimeRef.current = Date.now();

    // 1. Slow detection timer (3 seconds)
    const slowTimer = window.setTimeout(() => {
      setShowWakeUpScreen(true);
    }, 3000);

    const poll = async () => {
      const ok = await checkHealth();
      if (ok) {
        window.clearTimeout(slowTimer);
        if (pollIntervalRef.current) window.clearInterval(pollIntervalRef.current);
        setIsReady(true);
        return;
      }

      // If failed immediately on first ping, trigger wake-up screen
      setShowWakeUpScreen(true);

      const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
      setElapsedSeconds(elapsed);

      // If over 60 seconds of failure, show actionable error
      if (elapsed >= 60) {
        if (pollIntervalRef.current) window.clearInterval(pollIntervalRef.current);
        setHasFailed(true);
      }
    };

    // Initial ping
    poll();

    // Poll every 2.5 seconds
    pollIntervalRef.current = window.setInterval(poll, 2500);

    return () => {
      window.clearTimeout(slowTimer);
      if (pollIntervalRef.current) window.clearInterval(pollIntervalRef.current);
    };
  };

  useEffect(() => {
    const cleanup = startChecking();
    return cleanup;
  }, []);

  // 1. Fully ready: render application
  if (isReady) {
    return <>{children}</>;
  }

  // 2. Timeout/Failure screen after ~60s
  if (hasFailed) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#F6F2EA] text-[#1B1A17] px-6 py-12 text-center font-sans select-none">
        <div className="max-w-md space-y-4">
          <h1 className="font-serif italic text-3xl text-[#1B1A17]">Server is taking longer to start.</h1>
          <p className="text-sm text-[#6B655B] leading-relaxed">
            The free cloud container is still starting up or experiencing high traffic. Please wait a moment and try reconnecting.
          </p>
          <div className="pt-2">
            <button
              onClick={() => {
                setShowWakeUpScreen(true);
                startChecking();
              }}
              className="inline-flex items-center gap-2 bg-[#1B1A17] hover:bg-[#7A2E2A] text-[#F6F2EA] text-xs font-medium tracking-wider uppercase px-6 py-3 transition-colors rounded-none cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry Connection
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3. Wake-up screen shown if initial request takes >3s or fails with network error
  if (showWakeUpScreen) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#F6F2EA] text-[#1B1A17] px-6 py-12 text-center font-sans select-none">
        <div className="max-w-md space-y-5">
          <div className="flex justify-center">
            <Loader2 className="w-8 h-8 text-[#7A2E2A] animate-spin" />
          </div>
          <div className="space-y-2">
            <h1 className="font-serif italic text-2xl md:text-3xl text-[#1B1A17]">
              Waking up the server
            </h1>
            <p className="text-sm text-[#6B655B] leading-relaxed">
              This can take up to 30 seconds on free hosting. Preparing your learning environment...
            </p>
          </div>
          {elapsedSeconds > 5 && (
            <div className="text-xs text-[#8C8275] font-mono">
              Elapsed: {elapsedSeconds}s / 60s
            </div>
          )}
        </div>
      </div>
    );
  }

  // 4. Initial <3s grace period: render blank neutral canvas before 3s slow threshold
  return (
    <div className="min-h-screen w-full bg-[#F6F2EA]" />
  );
};
