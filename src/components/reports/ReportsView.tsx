import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { 
  reportApi, 
  ReportFilter, 
  WeighingReportItem, 
  ReportSummary 
} from '../../services/reportApi';
import { 
  BarChart3, 
  Truck, 
  Scale, 
  ArrowDownToLine, 
  ArrowUpFromLine, 
  Search, 
  Filter, 
  Download, 
  Printer, 
  Calendar, 
  FileSpreadsheet, 
  Eye, 
  RefreshCw, 
  ChevronLeft, 
  ChevronRight, 
  FileText
} from 'lucide-react';
import { formatWeightKg } from '../../utils/formatters';
import { TripTimelineStep } from '../../types';
import { ReportTicketDetailModal } from './ReportTicketDetailModal';
import { TripTimelineStepper } from '../dispatch/TripTimelineStepper';
import {
  WarehouseScanHistoryModal,
  WarehouseScanHistoryContext,
} from '../dispatch/WarehouseScanHistoryModal';
import { DateInputVN } from '../common/DateInputVN';
import { usePolling, DEFAULT_POLL_INTERVAL_MS } from '../../hooks/usePolling';

function buildReportFallbackSteps(item: WeighingReportItem): TripTimelineStep[] {
  const hasWeigh1 = item.khoiLuongGross > 0;
  const hasWeigh2 = item.khoiLuongTare > 0 || item.khoiLuongNet > 0;
  const completed = [hasWeigh1, false, false, hasWeigh2];
  let highestIdx = -1;
  for (let i = completed.length - 1; i >= 0; i--) {
    if (completed[i]) {
      highestIdx = i;
      break;
    }
  }
  const currentIdx = !hasWeigh2 && highestIdx < 3 ? highestIdx + 1 : -1;
  const statusOf = (idx: number): TripTimelineStep['status'] =>
    completed[idx] ? 'COMPLETED' : idx === currentIdx ? 'CURRENT' : 'PENDING';

  return [
    {
      stepCode: 'WEIGH_1',
      stepNumber: 1,
      label: 'Vào cổng & Cân lần 1',
      status: statusOf(0),
      timestamp: item.ngayGioCan,
      locationOrReaderName: hasWeigh1 ? 'Bàn cân điện tử' : undefined,
      valueText: hasWeigh1 ? formatWeightKg(item.khoiLuongGross) : undefined,
      ticketNo: item.soPhieu,
    },
    { stepCode: 'WAREHOUSE_IN', stepNumber: 2, label: 'Vào kho', status: statusOf(1), ticketNo: item.soPhieu },
    { stepCode: 'WAREHOUSE_OUT', stepNumber: 3, label: 'Ra kho', status: statusOf(2), ticketNo: item.soPhieu },
    {
      stepCode: 'WEIGH_2',
      stepNumber: 4,
      label: 'Cân lần 2 & Ra cổng',
      status: statusOf(3),
      timestamp: hasWeigh2 ? item.ngayGioCan : undefined,
      locationOrReaderName: hasWeigh2 ? 'Bàn cân điện tử' : undefined,
      valueText: hasWeigh2
        ? `${formatWeightKg(item.khoiLuongTare)} · Hàng ${formatWeightKg(item.khoiLuongNet)}`
        : undefined,
      ticketNo: item.soPhieu,
    },
  ];
}

function toLocalIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const ReportsView: React.FC = () => {
  // Filter States (local YYYY-MM-DD, tránh lệch múi giờ UTC)
  // Mặc định hiển thị đủ 30 ngày gần nhất tính cả ngày hiện tại (today - 29 ngày -> today).
  const now = new Date();
  const todayStr = toLocalIsoDate(now);
  const firstDayOfMonth = toLocalIsoDate(new Date(now.getFullYear(), now.getMonth(), 1));
  const sevenDaysAgoStr = toLocalIsoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7));
  const thirtyDaysAgoStr = toLocalIsoDate(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29)
  );

  const [tuNgay, setTuNgay] = useState<string>(thirtyDaysAgoStr);
  const [denNgay, setDenNgay] = useState<string>(todayStr);
  const [nghiepVu, setNghiepVu] = useState<string>('Tất cả');
  const [searchInput, setSearchInput] = useState<string>('');
  const [appliedSearch, setAppliedSearch] = useState<string>('');
  const [filterTick, setFilterTick] = useState<number>(0);
  const [pageIndex, setPageIndex] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(20);

  // Data States
  const [loading, setLoading] = useState<boolean>(false);
  const [summary, setSummary] = useState<ReportSummary>({
    tongLuotCan: 0,
    tongSanLuongNet: 0,
    tongNhapNet: 0,
    tongXuatNet: 0,
    totalCount: 0,
    items: [],
  });

  // Selected item for Detail + Images Modal
  const [selectedTicket, setSelectedTicket] = useState<WeighingReportItem | null>(null);

  const liveSelectedTicket = selectedTicket
    ? summary.items.find((x) => x.soPhieu === selectedTicket.soPhieu) || selectedTicket
    : null;

  // Selected item for Warehouse QR Scan History Modal
  const [warehouseLogsState, setWarehouseLogsState] = useState<{
    soPhieu: string;
    fallbackItem: WeighingReportItem;
    focusStepCode: 'WAREHOUSE_IN' | 'WAREHOUSE_OUT';
  } | null>(null);

  const liveWarehouseItem = warehouseLogsState
    ? summary.items.find((x) => x.soPhieu === warehouseLogsState.soPhieu) || warehouseLogsState.fallbackItem
    : null;

  const warehouseModalContext = useMemo<WarehouseScanHistoryContext | null>(() => {
    if (!liveWarehouseItem) return null;
    return {
      plateNumber: liveWarehouseItem.bienSoXe,
      driverName: liveWarehouseItem.driverName?.trim() || liveWarehouseItem.laiXe,
      material: liveWarehouseItem.hangHoa,
      weighTicketNo: liveWarehouseItem.soPhieu,
      commandDepot: liveWarehouseItem.commandDepot,
      warehouseScanLogs: liveWarehouseItem.warehouseScanLogs,
    };
  }, [liveWarehouseItem]);

  // Fetch report data (silent = true → tải ngầm, không bật spinner)
  const fetchReport = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const filters: ReportFilter = {
        tuNgay: tuNgay || undefined,
        denNgay: denNgay || undefined,
        nghiepVu: nghiepVu !== 'Tất cả' ? nghiepVu : undefined,
        pageIndex,
        pageSize,
      };

      if (appliedSearch.trim()) {
        filters.search = appliedSearch.trim();
      }

      const res = await reportApi.getWeighingReport(filters);
      setSummary(res);
    } catch (err) {
      console.error('Lỗi khi tải báo cáo:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [tuNgay, denNgay, nghiepVu, appliedSearch, pageIndex, pageSize]);

  useEffect(() => {
    void filterTick;
    fetchReport();
  }, [fetchReport, filterTick]);

  const handleApplyFilter = () => {
    setAppliedSearch(searchInput.trim());
    setPageIndex(1);
    setFilterTick((t) => t + 1);
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setAppliedSearch('');
    setPageIndex(1);
    setFilterTick((t) => t + 1);
  };

  // Polling giám sát realtime: tự động làm mới nhật ký cân & KPI ngầm mỗi 2 giây
  usePolling(() => {
    fetchReport(true);
  }, DEFAULT_POLL_INTERVAL_MS);

  // Quick Preset Handlers
  const handlePresetToday = () => {
    setTuNgay(todayStr);
    setDenNgay(todayStr);
    setPageIndex(1);
  };

  const handlePreset7Days = () => {
    setTuNgay(sevenDaysAgoStr);
    setDenNgay(todayStr);
    setPageIndex(1);
  };

  const handlePresetThisMonth = () => {
    setTuNgay(firstDayOfMonth);
    setDenNgay(todayStr);
    setPageIndex(1);
  };

  const isPresetToday = tuNgay === todayStr && denNgay === todayStr;
  const isPreset7Days = tuNgay === sevenDaysAgoStr && denNgay === todayStr;
  const isPresetThisMonth = tuNgay === firstDayOfMonth && denNgay === todayStr;

  // Xuất file Excel thật (.xlsx) bằng SheetJS — nạp động thư viện, mỗi trường tách bạch một cột
  const handleExportExcel = async () => {
    const items = summary.items;
    if (!items || items.length === 0) {
      alert('Không có dữ liệu để xuất file.');
      return;
    }

    // Nạp động xlsx để không làm phình bundle chính
    const XLSX = await import('xlsx');

    const headers = [
      'STT',
      'Số Phiếu',
      'Ngày Giờ Cân',
      'Biển Số Xe',
      'Lái Xe',
      'Bên Mua',
      'Bên Bán',
      'Hàng Hóa',
      'Loại Nghiệp Vụ',
      'Tổng (kg)',
      'Bì (kg)',
      'Hàng (kg)',
      'Người Cân',
      'Trạng Thái'
    ];

    const rows: (string | number)[][] = items.map((it, idx) => [
      idx + 1 + (pageIndex - 1) * pageSize,
      it.soPhieu,
      new Date(it.ngayGioCan).toLocaleString('vi-VN'),
      it.bienSoXe,
      it.driverName?.trim() || it.laiXe || 'Tài xế vãng lai',
      it.buyer || it.khachHang || '',
      it.seller || '',
      it.hangHoa,
      it.nghiepVu,
      Number(it.khoiLuongGross.toFixed(2)),
      Number(it.khoiLuongTare.toFixed(2)),
      Number(it.khoiLuongNet.toFixed(2)),
      it.nguoiCan,
      it.trangThai
    ]);

    // Dòng tổng cộng: canh đúng cột khối lượng Net (index 11), các cột khác để trống
    const summaryRow: (string | number)[] = new Array(headers.length).fill('');
    summaryRow[0] = 'TỔNG CỘNG';
    summaryRow[1] = `${summary.tongLuotCan} lượt`;
    summaryRow[11] = Number(summary.tongSanLuongNet.toFixed(2));
    rows.push(summaryRow);

    const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);

    // Độ rộng cột hợp lý cho từng cột để mở file là đọc được ngay
    worksheet['!cols'] = [
      { wch: 6 },   // STT
      { wch: 16 },  // Số Phiếu
      { wch: 20 },  // Ngày Giờ Cân
      { wch: 14 },  // Biển Số Xe
      { wch: 20 },  // Lái Xe
      { wch: 28 },  // Bên Mua
      { wch: 24 },  // Bên Bán
      { wch: 24 },  // Hàng Hóa
      { wch: 16 },  // Loại Nghiệp Vụ
      { wch: 16 },  // Tổng (Gross)
      { wch: 14 },  // Bì (Tare)
      { wch: 16 },  // Hàng (Net)
      { wch: 18 },  // Người Cân
      { wch: 12 }   // Trạng Thái
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'NhatKyCan');

    const dateFormatted = toLocalIsoDate(new Date()).replace(/-/g, '');
    XLSX.writeFile(workbook, `BaoCao_TramCan_${dateFormatted}.xlsx`);
  };

  // Print Report
  const handlePrint = () => {
    window.print();
  };

  // Total pages
  const totalPages = Math.max(1, Math.ceil(summary.totalCount / pageSize));

  // Operation Badge Styling
  const getOperationBadge = (op: string) => {
    if (op.includes('Nhập')) {
      return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800';
    }
    if (op.includes('Xuất')) {
      return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800';
    }
    if (op.includes('Nội bộ')) {
      return 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800';
    }
    return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-industrial-800 dark:text-slate-300 dark:border-industrial-700';
  };

  return (
    <div className="space-y-4">
      {/* =========================================================================
          PRINT HEADER (Visible ONLY on window.print)
          ========================================================================= */}
      <div className="hidden print:block mb-6 text-center border-b pb-4">
        <h2 className="text-xl font-bold uppercase tracking-wider text-black">
          TRẠM CÂN ĐIỆN TỬ CÔNG NGHIỆP & KIỂM SOÁT CỔNG
        </h2>
        <h1 className="text-2xl font-black text-black mt-1">
          BÁO CÁO NHẬT KÝ CÂN XE & TỔNG HỢP SẢN LƯỢNG
        </h1>
        <p className="text-sm text-gray-600 mt-1">
          Khoảng thời gian: Từ ngày <b>{tuNgay}</b> đến ngày <b>{denNgay}</b> | Nghiệp vụ: <b>{nghiepVu}</b>
        </p>
        <p className="text-xs text-gray-500 mt-0.5">
          Thời điểm in: {new Date().toLocaleString('vi-VN')} | Đơn vị tính: kg
        </p>
      </div>

      {/* =========================================================================
          1. FILTER BAR (Screen only)
          ========================================================================= */}
      <div className="print:hidden bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-800 rounded-xl p-4 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Date Picker Group */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-amber-500" />
              <span>Thời gian:</span>
            </span>

            <div className="flex items-center gap-1.5">
              <DateInputVN
                value={tuNgay}
                onChange={(v) => {
                  setTuNgay(v);
                  setPageIndex(1);
                }}
                title="Từ ngày"
              />
              <span className="text-xs text-slate-400 font-bold">-</span>
              <DateInputVN
                value={denNgay}
                onChange={(v) => {
                  setDenNgay(v);
                  setPageIndex(1);
                }}
                title="Đến ngày"
              />
            </div>

            {/* Quick Presets */}
            <div className="flex items-center gap-1 pl-1">
              <button
                type="button"
                onClick={handlePresetToday}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition ${
                  isPresetToday
                    ? 'border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-600'
                    : 'border-slate-200 dark:border-industrial-700 bg-white dark:bg-industrial-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-industrial-700'
                }`}
              >
                Hôm nay
              </button>
              <button
                type="button"
                onClick={handlePreset7Days}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition ${
                  isPreset7Days
                    ? 'border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-600'
                    : 'border-slate-200 dark:border-industrial-700 bg-white dark:bg-industrial-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-industrial-700'
                }`}
              >
                7 ngày qua
              </button>
              <button
                type="button"
                onClick={handlePresetThisMonth}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition ${
                  isPresetThisMonth
                    ? 'border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-600'
                    : 'border-slate-200 dark:border-industrial-700 bg-white dark:bg-industrial-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-industrial-700'
                }`}
              >
                Tháng này
              </button>
            </div>
          </div>

          {/* Action Buttons: Export & Print */}
          <div className="flex items-center gap-2 self-end lg:self-auto">
            <button
              type="button"
              onClick={handleExportExcel}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg shadow-sm transition active:scale-95"
              title="Xuất file CSV mở trên Excel chuẩn UTF-8 tiếng Việt"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Xuất Excel</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-industrial-800 hover:bg-slate-200 dark:hover:bg-industrial-700 border border-slate-200 dark:border-industrial-700 rounded-lg shadow-sm transition active:scale-95"
              title="In bảng kê báo cáo chuẩn A4 ngang"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>In Báo Cáo</span>
            </button>
          </div>
        </div>

        {/* Second Row: Operations Dropdown + Search Box */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-industrial-800">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5" />
              <span>Nghiệp vụ:</span>
            </span>
            <select
              value={nghiepVu}
              onChange={(e) => {
                setNghiepVu(e.target.value);
                setPageIndex(1);
              }}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-industrial-700 bg-slate-50 dark:bg-industrial-950 text-industrial-900 dark:text-white font-medium focus:ring-2 focus:ring-amber-500 focus:outline-none"
            >
              <option value="Tất cả">Tất cả nghiệp vụ</option>
              <option value="Cân nhập">Cân nhập</option>
              <option value="Cân xuất">Cân xuất</option>
              <option value="Nội bộ">Vận chuyển nội bộ</option>
              <option value="Cân dịch vụ">Cân dịch vụ</option>
            </select>
          </div>

          <div className="relative flex-1 sm:max-w-xl">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => {
                const nextVal = e.target.value;
                setSearchInput(nextVal);
                if (nextVal === '' && appliedSearch !== '') {
                  setAppliedSearch('');
                  setPageIndex(1);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleApplyFilter();
                }
              }}
              placeholder="Tìm biển số xe, số phiếu, khách hàng, hàng hóa..."
              className="w-full pl-9 pr-24 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-industrial-950 border border-slate-300 dark:border-industrial-700 text-industrial-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-amber-500 focus:outline-none"
            />
            {searchInput && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="absolute right-16 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                title="Xóa từ khóa"
              >
                ✕
              </button>
            )}
            <button
              type="button"
              onClick={handleApplyFilter}
              className="absolute right-1 top-1 bottom-1 px-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded text-xs font-bold transition flex items-center gap-1"
            >
              <Search className="w-3 h-3" />
              <span>Lọc</span>
            </button>
          </div>
        </div>
      </div>

      {/* =========================================================================
          2. 4 METRIC KPI CARDS
          ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Card 1: Tổng Lượt Cân */}
        <div className="bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-800 rounded-xl p-3.5 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Tổng Lượt Cân
            </span>
            <div className="text-2xl font-black font-mono text-industrial-900 dark:text-white mt-1">
              {summary.tongLuotCan.toLocaleString('vi-VN')}{' '}
              <span className="text-xs font-sans font-semibold text-slate-500">Lượt</span>
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              Đã ghi nhận vào SQL Server
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-industrial-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5" />
          </div>
        </div>

        {/* Card 2: Tổng Sản Lượng Net */}
        <div className="bg-white dark:bg-industrial-900 border border-emerald-200 dark:border-emerald-900/50 rounded-xl p-3.5 shadow-sm flex items-center justify-between bg-gradient-to-br from-emerald-50/40 to-transparent dark:from-emerald-950/20">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Tổng Khối Lượng Hàng
            </span>
            <div className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-1">
              {formatWeightKg(summary.tongSanLuongNet, false)}{' '}
              <span className="text-xs font-sans font-semibold">kg</span>
            </div>
            <div className="text-[10px] text-emerald-600/70 dark:text-emerald-400/60 mt-0.5">
              Hàng hóa thực xuất/nhập tịnh
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Scale className="w-5 h-5" />
          </div>
        </div>

        {/* Card 3: Tổng Nhập */}
        <div className="bg-white dark:bg-industrial-900 border border-blue-200 dark:border-blue-900/50 rounded-xl p-3.5 shadow-sm flex items-center justify-between bg-gradient-to-br from-blue-50/40 to-transparent dark:from-blue-950/20">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
              Tổng Hàng Nhập
            </span>
            <div className="text-2xl font-black font-mono text-blue-600 dark:text-blue-400 mt-1">
              {formatWeightKg(summary.tongNhapNet, false)}{' '}
              <span className="text-xs font-sans font-semibold">kg</span>
            </div>
            <div className="text-[10px] text-blue-600/70 dark:text-blue-400/60 mt-0.5">
              Nguyên liệu vào trạm
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <ArrowDownToLine className="w-5 h-5" />
          </div>
        </div>

        {/* Card 4: Tổng Xuất */}
        <div className="bg-white dark:bg-industrial-900 border border-amber-200 dark:border-amber-900/50 rounded-xl p-3.5 shadow-sm flex items-center justify-between bg-gradient-to-br from-amber-50/40 to-transparent dark:from-amber-950/20">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
              Tổng Hàng Xuất
            </span>
            <div className="text-2xl font-black font-mono text-amber-600 dark:text-amber-400 mt-1">
              {formatWeightKg(summary.tongXuatNet, false)}{' '}
              <span className="text-xs font-sans font-semibold">kg</span>
            </div>
            <div className="text-[10px] text-amber-600/70 dark:text-amber-400/60 mt-0.5">
              Thành phẩm rời trạm
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <ArrowUpFromLine className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* =========================================================================
          3. DETAILED WEIGHING DATA TABLE
          ========================================================================= */}
      <div className="bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-800 rounded-xl shadow-sm overflow-hidden">
        <div className="p-3.5 border-b border-slate-200 dark:border-industrial-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-amber-500" />
            <h3 className="font-bold text-xs uppercase tracking-wider text-industrial-900 dark:text-white">
              Bảng Kê Nhật Ký Cân Xe Chi Tiết ({summary.totalCount} Bản Ghi)
            </h3>
          </div>
          {loading && (
            <div className="flex items-center gap-1.5 text-xs text-amber-600 animate-pulse">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>Đang tải dữ liệu...</span>
            </div>
          )}
        </div>

        <div className="overflow-x-auto w-full">
          <table className="w-full min-w-[1160px] text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-industrial-950 border-b border-slate-200 dark:border-industrial-800 text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-2 text-center w-10 min-w-[40px] whitespace-nowrap">STT</th>
                <th className="py-2.5 px-2.5 min-w-[88px] whitespace-nowrap">Số Phiếu</th>
                <th className="py-2.5 px-2.5 min-w-[108px] whitespace-nowrap">Ngày Giờ</th>
                <th className="py-2.5 px-2.5 min-w-[94px] whitespace-nowrap">Biển Số Xe</th>
                <th className="py-2.5 px-2.5 w-[155px] xl:w-[185px] whitespace-nowrap">Bên Mua</th>
                <th className="py-2.5 px-2.5 w-[155px] xl:w-[185px] whitespace-nowrap">Bên Bán</th>
                <th className="py-2.5 px-2.5 w-[135px] xl:w-[165px] whitespace-nowrap">Hàng Hóa</th>
                <th className="py-2.5 px-2 min-w-[82px] text-center whitespace-nowrap">Nghiệp Vụ</th>
                <th className="py-2.5 px-2.5 min-w-[70px] text-right whitespace-nowrap">Tổng</th>
                <th className="py-2.5 px-2.5 min-w-[66px] text-right whitespace-nowrap">Bì</th>
                <th className="py-2.5 px-2.5 min-w-[76px] text-right text-emerald-600 dark:text-emerald-400 whitespace-nowrap">Hàng</th>
                <th className="py-2.5 px-2.5 min-w-[90px] whitespace-nowrap">Cân Viên</th>
                <th className="py-2.5 px-2 text-center w-14 min-w-[56px] whitespace-nowrap print:hidden">Thao Tác</th>
                <th className="py-2.5 px-2.5 text-center w-[184px] min-w-[184px] whitespace-nowrap sticky right-0 z-20 bg-slate-50 dark:bg-industrial-950 border-l border-slate-200 dark:border-industrial-800 print:hidden">
                  Tiến Trình
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-industrial-800/80">
              {summary.items.length === 0 ? (
                <tr>
                  <td colSpan={14} className="py-12 text-center text-slate-400">
                    <FileText className="w-8 h-8 mx-auto mb-2 text-slate-300 dark:text-industrial-700" />
                    Không tìm thấy dữ liệu cân nào trong khoảng thời gian đã chọn.
                  </td>
                </tr>
              ) : (
                summary.items.map((it, idx) => (
                  <tr
                    key={it.soPhieu}
                    className="group hover:bg-slate-50/80 dark:hover:bg-industrial-800/50 transition-colors"
                  >
                    <td className="py-2.5 px-2 align-middle text-center font-mono text-slate-400 whitespace-nowrap">
                      {idx + 1 + (pageIndex - 1) * pageSize}
                    </td>
                    <td className="py-2.5 px-2.5 align-middle font-mono font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap">
                      {it.soPhieu}
                    </td>
                    <td className="py-2.5 px-2.5 align-middle text-slate-600 dark:text-slate-300 font-mono text-[11px] whitespace-nowrap">
                      {new Date(it.ngayGioCan).toLocaleDateString('vi-VN')} {new Date(it.ngayGioCan).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="py-2.5 px-2.5 align-middle whitespace-nowrap">
                      <span className="inline-block whitespace-nowrap font-mono font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-industrial-800 border border-slate-200 dark:border-industrial-700 text-industrial-900 dark:text-white">
                        {it.bienSoXe}
                      </span>
                    </td>
                    <td className="py-2.5 px-2.5 align-middle font-medium text-industrial-900 dark:text-white max-w-[155px] xl:max-w-[185px]" title={it.buyer || ''}>
                      <span className="block max-w-[155px] xl:max-w-[185px] overflow-hidden text-ellipsis whitespace-nowrap truncate">
                        {it.buyer || '---'}
                      </span>
                    </td>
                    <td className="py-2.5 px-2.5 align-middle text-slate-600 dark:text-slate-400 max-w-[155px] xl:max-w-[185px]" title={it.seller || ''}>
                      <span className="block max-w-[155px] xl:max-w-[185px] overflow-hidden text-ellipsis whitespace-nowrap truncate">
                        {it.seller || '---'}
                      </span>
                    </td>
                    <td className="py-2.5 px-2.5 align-middle text-slate-700 dark:text-slate-300 max-w-[135px] xl:max-w-[165px]" title={it.hangHoa}>
                      <span className="block max-w-[135px] xl:max-w-[165px] overflow-hidden text-ellipsis whitespace-nowrap truncate">
                        {it.hangHoa}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 align-middle text-center whitespace-nowrap">
                      <span className={`inline-block whitespace-nowrap text-[10px] font-bold px-2 py-0.5 rounded-full border ${getOperationBadge(it.nghiepVu)}`}>
                        {it.nghiepVu}
                      </span>
                    </td>
                    <td className="py-2.5 px-2.5 align-middle text-right font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {formatWeightKg(it.khoiLuongGross, false)}
                    </td>
                    <td className="py-2.5 px-2.5 align-middle text-right font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {formatWeightKg(it.khoiLuongTare, false)}
                    </td>
                    <td className="py-2.5 px-2.5 align-middle text-right font-mono font-black text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      {formatWeightKg(it.khoiLuongNet)}
                    </td>
                    <td className="py-2.5 px-2.5 align-middle text-slate-500 dark:text-slate-400 text-[11px] max-w-[115px] whitespace-nowrap" title={it.nguoiCan}>
                      <span className="block max-w-[115px] overflow-hidden text-ellipsis whitespace-nowrap truncate">
                        {it.nguoiCan}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 align-middle text-center w-14 whitespace-nowrap print:hidden">
                      <div className="flex items-center justify-center">
                        <button
                          type="button"
                          onClick={() => setSelectedTicket(it)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-industrial-800 transition"
                          title="Xem chi tiết & hình ảnh phiếu cân"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                    <td className="py-2 px-2.5 align-middle w-[184px] min-w-[184px] text-center whitespace-nowrap sticky right-0 z-10 bg-white dark:bg-industrial-900 group-hover:bg-slate-50 dark:group-hover:bg-industrial-800 border-l border-slate-200 dark:border-industrial-800 transition-colors print:hidden">
                      <TripTimelineStepper
                        steps={it.steps && it.steps.length === 4 ? it.steps : buildReportFallbackSteps(it)}
                        warehouseScanLogs={it.warehouseScanLogs}
                        commandDepot={it.commandDepot}
                        onOpenWarehouseLogs={(focusStepCode) =>
                          setWarehouseLogsState({
                            soPhieu: it.soPhieu,
                            fallbackItem: it,
                            focusStepCode,
                          })
                        }
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Toolbar */}
        <div className="print:hidden p-3 bg-slate-50 dark:bg-industrial-950 border-t border-slate-200 dark:border-industrial-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span>Hiển thị</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPageIndex(1);
              }}
              className="px-2 py-1 rounded border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-900 text-xs font-medium"
            >
              <option value={10}>10 dòng</option>
              <option value={20}>20 dòng</option>
              <option value={50}>50 dòng</option>
              <option value={100}>100 dòng</option>
            </select>
            <span>/ trang (Tổng số <b>{summary.totalCount}</b> lượt)</span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="mr-2">
              Trang <b>{pageIndex}</b> / <b>{totalPages}</b>
            </span>
            <button
              type="button"
              disabled={pageIndex <= 1}
              onClick={() => setPageIndex((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-900 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-industrial-800"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={pageIndex >= totalPages}
              onClick={() => setPageIndex((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-900 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-industrial-800"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* =========================================================================
          PRINT SIGNATURE BLOCK (Visible ONLY on window.print)
          ========================================================================= */}
      <div className="hidden print:grid grid-cols-3 gap-8 mt-12 text-center text-black pt-6">
        <div>
          <p className="font-bold text-sm">NGƯỜI LẬP BIỂU</p>
          <p className="text-xs text-gray-500 italic mt-0.5">(Ký, ghi rõ họ tên)</p>
          <div className="h-20" />
        </div>
        <div>
          <p className="font-bold text-sm">CÂN VIÊN TRỰC CA</p>
          <p className="text-xs text-gray-500 italic mt-0.5">(Ký, ghi rõ họ tên)</p>
          <div className="h-20" />
          <p className="font-bold text-xs">{summary.items[0]?.nguoiCan || ''}</p>
        </div>
        <div>
          <p className="font-bold text-sm">THỦ TRƯỞNG ĐƠN VỊ</p>
          <p className="text-xs text-gray-500 italic mt-0.5">(Ký, đóng dấu)</p>
          <div className="h-20" />
        </div>
      </div>

      {/* =========================================================================
          4. TICKET DETAIL & WEIGHING IMAGES MODAL (Gộp chi tiết + hình ảnh)
          ========================================================================= */}
      <ReportTicketDetailModal
        key={liveSelectedTicket?.soPhieu ?? 'closed'}
        ticket={liveSelectedTicket}
        onClose={() => setSelectedTicket(null)}
      />

      {/* =========================================================================
          5. WAREHOUSE QR SCAN HISTORY MODAL (Lịch sử quét QR vào/ra kho)
          ========================================================================= */}
      <WarehouseScanHistoryModal
        isOpen={!!warehouseLogsState}
        onClose={() => setWarehouseLogsState(null)}
        context={warehouseModalContext}
        focusStepCode={warehouseLogsState?.focusStepCode}
      />
    </div>
  );
};
