import React from 'react';
import { Calendar, Download, Printer, RefreshCw, Search, X } from 'lucide-react';
import { DateInputVN } from '../common/DateInputVN';
import { getDefaultReportDates } from './reportUtils';

interface ReportToolbarProps {
  title: string;
  subtitle?: string;
  tuNgay: string;
  denNgay: string;
  onChangeTuNgay: (v: string) => void;
  onChangeDenNgay: (v: string) => void;
  search: string;
  onChangeSearch: (v: string) => void;
  searchPlaceholder: string;
  onExportExcel: () => void;
  onPrint?: () => void;
  onRefresh?: () => void;
  loading?: boolean;
  extraFilters?: React.ReactNode;
}

export const ReportToolbar: React.FC<ReportToolbarProps> = ({
  title,
  subtitle,
  tuNgay,
  denNgay,
  onChangeTuNgay,
  onChangeDenNgay,
  search,
  onChangeSearch,
  searchPlaceholder,
  onExportExcel,
  onPrint = () => window.print(),
  onRefresh,
  loading = false,
  extraFilters,
}) => {
  const { todayStr, firstDayOfMonth, sevenDaysAgoStr } = getDefaultReportDates();

  const isPresetToday = tuNgay === todayStr && denNgay === todayStr;
  const isPreset7Days = tuNgay === sevenDaysAgoStr && denNgay === todayStr;
  const isPresetThisMonth = tuNgay === firstDayOfMonth && denNgay === todayStr;

  const presetBtnClass = (active: boolean) =>
    `px-2.5 py-1 text-xs font-semibold rounded-md border transition whitespace-nowrap ${
      active
        ? 'border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-600'
        : 'border-slate-200 dark:border-industrial-700 bg-white dark:bg-industrial-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-industrial-700'
    }`;

  return (
    <div className="print:hidden bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-800 rounded-xl p-4 shadow-sm space-y-3">
      {/* Title + Action Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm sm:text-base font-black uppercase tracking-wide text-industrial-900 dark:text-white">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 self-end lg:self-auto">
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-industrial-800 hover:bg-slate-200 dark:hover:bg-industrial-700 border border-slate-200 dark:border-industrial-700 rounded-lg transition disabled:opacity-50"
              title="Làm mới dữ liệu"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-amber-500' : ''}`} />
              <span>Làm mới</span>
            </button>
          )}
          <button
            type="button"
            onClick={onExportExcel}
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg shadow-sm transition active:scale-95"
            title="Xuất bảng tổng hợp ra Excel (.xlsx)"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Xuất Excel</span>
          </button>
          <button
            type="button"
            onClick={onPrint}
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-industrial-800 hover:bg-slate-200 dark:hover:bg-industrial-700 border border-slate-200 dark:border-industrial-700 rounded-lg shadow-sm transition active:scale-95"
            title="In báo cáo chuẩn A4"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>In Báo Cáo</span>
          </button>
        </div>
      </div>

      {/* Date Range + Quick Presets */}
      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-industrial-800">
        <span className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
          <Calendar className="w-4 h-4 text-amber-500" />
          <span>Thời gian:</span>
        </span>

        <div className="flex items-center gap-1.5">
          <DateInputVN value={tuNgay} onChange={onChangeTuNgay} title="Từ ngày" />
          <span className="text-xs text-slate-400 font-bold">-</span>
          <DateInputVN value={denNgay} onChange={onChangeDenNgay} title="Đến ngày" />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pl-1">
          <button
            type="button"
            onClick={() => {
              onChangeTuNgay(todayStr);
              onChangeDenNgay(todayStr);
            }}
            className={presetBtnClass(isPresetToday)}
          >
            Hôm nay
          </button>
          <button
            type="button"
            onClick={() => {
              onChangeTuNgay(sevenDaysAgoStr);
              onChangeDenNgay(todayStr);
            }}
            className={presetBtnClass(isPreset7Days)}
          >
            7 ngày qua
          </button>
          <button
            type="button"
            onClick={() => {
              onChangeTuNgay(firstDayOfMonth);
              onChangeDenNgay(todayStr);
            }}
            className={presetBtnClass(isPresetThisMonth)}
          >
            Tháng này
          </button>
        </div>
      </div>

      {/* Extra Filters + Keyword Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-industrial-800">
        <div className="flex flex-wrap items-center gap-2">{extraFilters}</div>

        <div className="relative flex-1 sm:max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full pl-9 pr-8 py-1.5 text-xs sm:text-sm rounded-lg border border-slate-300 dark:border-industrial-700 bg-slate-50 dark:bg-industrial-950 text-industrial-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => onChangeSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-500"
              title="Xóa từ khóa"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

interface ReportPrintChromeProps {
  reportHeading: string;
  tuNgay: string;
  denNgay: string;
  filterSummary?: string;
}

export const ReportPrintHeader: React.FC<ReportPrintChromeProps> = ({
  reportHeading,
  tuNgay,
  denNgay,
  filterSummary,
}) => (
  <div className="hidden print:block mb-6 text-center border-b pb-4">
    <h2 className="text-xl font-bold uppercase tracking-wider text-black">
      TRẠM CÂN ĐIỆN TỬ CÔNG NGHIỆP &amp; KIỂM SOÁT CỔNG
    </h2>
    <h1 className="text-2xl font-black text-black mt-1">{reportHeading}</h1>
    <p className="text-sm text-gray-600 mt-1">
      Kỳ báo cáo: Từ ngày <b>{tuNgay}</b> đến ngày <b>{denNgay}</b>
      {filterSummary ? ` | ${filterSummary}` : ''}
    </p>
    <p className="text-xs text-gray-500 mt-0.5">
      Thời điểm in: {new Date().toLocaleString('vi-VN')} | Đơn vị tính: kg
    </p>
  </div>
);

export const ReportPrintSignature: React.FC = () => (
  <div className="hidden print:grid grid-cols-3 gap-8 mt-12 text-center text-black pt-6">
    <div>
      <p className="font-bold text-sm">NGƯỜI LẬP BIỂU</p>
      <p className="text-xs text-gray-500 italic mt-0.5">(Ký, ghi rõ họ tên)</p>
      <div className="h-20" />
    </div>
    <div>
      <p className="font-bold text-sm">CÂN VIÊN / KẾ TOÁN</p>
      <p className="text-xs text-gray-500 italic mt-0.5">(Ký, ghi rõ họ tên)</p>
      <div className="h-20" />
    </div>
    <div>
      <p className="font-bold text-sm">THỦ TRƯỞNG ĐƠN VỊ</p>
      <p className="text-xs text-gray-500 italic mt-0.5">(Ký, đóng dấu)</p>
      <div className="h-20" />
    </div>
  </div>
);
