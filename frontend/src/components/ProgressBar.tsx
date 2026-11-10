import React from 'react';

interface ProgressBarProps {
  progress: number;
  className?: string;
  barClassName?: string;
  showText?: boolean;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  progress,
  className = '',
  barClassName = '',
  showText = false,
}) => {
  const clamped = Math.min(100, Math.max(0, progress));

  return (
    <div className={`w-full ${className}`}>
      <div className="w-full bg-slate-800/80 rounded-full h-2 overflow-hidden">
        <div
          className={`bg-gradient-to-r from-emerald-500 to-teal-400 h-2 rounded-full transition-all duration-500 ${barClassName}`}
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
