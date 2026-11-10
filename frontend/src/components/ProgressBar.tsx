import React from 'react';

interface ProgressBarProps {
  progress: number;
  className?: string;
  barClassName?: string;
  showText?: boolean;
  size?: 'sm' | 'md';
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  progress,
  className = '',
  barClassName = '',
  showText = false,
  size = 'md',
}) => {
  const clamped = Math.min(100, Math.max(0, progress));
  const heightClass = size === 'sm' ? 'h-1.5' : 'h-2';

  return (
    <div className={`w-full ${className}`}>
      <div className={`w-full bg-slate-800/60 rounded-full ${heightClass} overflow-hidden border border-slate-800/40`}>
        <div
          className={`bg-emerald-500 ${heightClass} rounded-full transition-all duration-300 ${barClassName}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
      {showText && (
        <div className="flex justify-between items-center text-[11px] text-slate-400 mt-1 font-medium">
          <span>Progress</span>
          <span>{clamped.toFixed(0)}%</span>
        </div>
      )}
    </div>
  );
};
