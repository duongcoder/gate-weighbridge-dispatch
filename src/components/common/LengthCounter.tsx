import React from 'react';

interface LengthCounterProps {
  currentLength: number;
  maxLength: number;
}

export const LengthCounter: React.FC<LengthCounterProps> = ({ currentLength, maxLength }) => {
  const isAtLimit = currentLength >= maxLength;
  const isNearLimit = currentLength >= Math.floor(maxLength * 0.85);

  return (
    <span
      className={`text-[10px] font-mono font-semibold tabular-nums ${
        isAtLimit
          ? 'text-rose-600 dark:text-rose-400'
          : isNearLimit
          ? 'text-amber-600 dark:text-amber-400'
          : 'text-slate-400 dark:text-slate-500'
      }`}
    >
      {currentLength}/{maxLength}
    </span>
  );
};

interface LengthLimitHintProps {
  currentLength: number;
  maxLength: number;
}

export const LengthLimitHint: React.FC<LengthLimitHintProps> = ({ currentLength, maxLength }) => {
  if (currentLength < maxLength) return null;

  return (
    <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">
      Đã đạt giới hạn tối đa {maxLength} ký tự cho trường này.
    </p>
  );
};
