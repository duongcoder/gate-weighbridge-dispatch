import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '4xl' | 'full' | 'wide';
  backdropClassName?: string;
  bodyClassName?: string;
  headerAction?: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'lg',
  backdropClassName,
  bodyClassName,
  headerAction,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const maxWidthClass = {
    sm: 'w-full max-w-sm',
    md: 'w-full max-w-md',
    lg: 'w-full max-w-lg',
    xl: 'w-full max-w-xl',
    '2xl': 'w-full max-w-2xl',
    '4xl': 'w-full max-w-4xl',
    full: 'w-full max-w-6xl',
    wide: 'w-[96vw] max-w-[1400px]',
  }[maxWidth];

  const resolvedBackdropClass =
    backdropClassName ?? 'p-0 sm:p-4';

  const resolvedBodyClass =
    bodyClassName ?? 'p-5 sm:p-7 overflow-y-auto flex-1 text-industrial-800 dark:text-industrial-200';

  return (
    <div className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center ${resolvedBackdropClass} overflow-y-auto bg-black/60 backdrop-blur-sm animate-in fade-in duration-200`}>
      <div
        className={`${maxWidthClass} bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-700 rounded-t-2xl sm:rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] sm:max-h-[90vh] transition-all transform scale-100`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="shrink-0 flex items-center justify-between px-5 py-4 sm:px-7 sm:py-5 border-b border-slate-200 dark:border-industrial-800 bg-slate-50 dark:bg-industrial-950/70">
          <div>
            <div className="text-lg sm:text-xl font-bold text-industrial-900 dark:text-industrial-100 flex items-center gap-3">
              {title}
            </div>
            {subtitle && (
              <p className="text-xs sm:text-sm text-slate-500 dark:text-industrial-400 mt-1">
                {subtitle}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {headerAction}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-industrial-800 transition-colors"
              title="Đóng (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className={resolvedBodyClass}>
          {children}
        </div>
      </div>
    </div>
  );
};
