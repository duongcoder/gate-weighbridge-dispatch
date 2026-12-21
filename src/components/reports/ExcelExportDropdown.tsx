import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, Loader2 } from 'lucide-react';

export interface ExcelExportOption {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void | Promise<void>;
}

interface ExcelExportDropdownProps {
  options: ExcelExportOption[];
  loading?: boolean;
  disabled?: boolean;
  buttonLabel?: string;
}

export const ExcelExportDropdown: React.FC<ExcelExportDropdownProps> = ({
  options,
  loading = false,
  disabled = false,
  buttonLabel = 'Xuất Excel',
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const handleSelectOption = (opt: ExcelExportOption) => {
    setOpen(false);
    void opt.onSelect();
  };

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        disabled={disabled || loading}
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm transition active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap"
        title="Chọn mẫu xuất file Excel (.xlsx)"
      >
        {loading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <Download className="w-3.5 h-3.5" />
        )}
        <span>{loading ? 'Đang xuất...' : buttonLabel}</span>
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-1.5 z-50 w-[310px] max-w-[calc(100vw-2rem)] rounded-xl bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-700 shadow-2xl p-1.5 space-y-0.5"
        >
          <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 border-b border-slate-100 dark:border-industrial-800 mb-1">
            CHỌN MẪU XUẤT EXCEL
          </div>
          {options.map((opt) => {
            const Icon = opt.icon;
            return (
              <button
                key={opt.id}
                type="button"
                role="menuitem"
                onClick={() => handleSelectOption(opt)}
                className="w-full text-left flex items-center gap-3 py-2.5 px-3 rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors group"
              >
                <span className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 group-hover:bg-emerald-100 dark:group-hover:bg-emerald-900/60">
                  <Icon className="w-4 h-4" />
                </span>
                <span className="min-w-0 flex-1 text-[13.5px] font-semibold leading-snug text-industrial-900 dark:text-white">
                  {opt.label}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
