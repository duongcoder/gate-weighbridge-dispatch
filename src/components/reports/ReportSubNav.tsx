import React from 'react';
import { BarChart3, Package, Building2, ClipboardList } from 'lucide-react';
import { AppTab, useStore } from '../../store/dispatchStore';

const REPORT_NAV_TABS: {
  tab: Extract<AppTab, 'reports' | 'reports-goods' | 'reports-partners' | 'reports-commands'>;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { tab: 'reports', label: 'Tổng hợp', Icon: BarChart3 },
  { tab: 'reports-goods', label: 'Hàng hóa', Icon: Package },
  { tab: 'reports-partners', label: 'Đối tác', Icon: Building2 },
  { tab: 'reports-commands', label: 'Theo lệnh', Icon: ClipboardList },
];

export const ReportSubNav: React.FC = () => {
  const { activeTab, setActiveTab } = useStore();

  return (
    <div className="lg:hidden print:hidden mb-4 bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-800 rounded-xl p-1.5 shadow-sm overflow-x-auto">
      <div className="flex items-center gap-1 min-w-max">
        {REPORT_NAV_TABS.map(({ tab, label, Icon }) => {
          const isActive = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                isActive
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-industrial-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
