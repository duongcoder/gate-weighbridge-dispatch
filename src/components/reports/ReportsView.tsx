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
  Calendar, 
  FileSpreadsheet, 
  RefreshCw, 
  ChevronLeft, 
  ChevronRight, 
  FileText,
  Layers,
  ListChecks,
  FolderTree,
  AlertTriangle,
} from 'lucide-react';
import { formatWeightKg } from '../../utils/formatters';
import { TripStepCode } from '../../types';
import { useStore } from '../../store/dispatchStore';
import { ReportTicketDetailModal } from './ReportTicketDetailModal';
import { TripTimelineStepper } from '../dispatch/TripTimelineStepper';
import {
  WarehouseScanHistoryModal,
  WarehouseScanHistoryContext,
} from '../dispatch/WarehouseScanHistoryModal';
import { DateInputVN } from '../common/DateInputVN';
import { usePolling, DEFAULT_POLL_INTERVAL_MS } from '../../hooks/usePolling';
import { ExcelExportDropdown, ExcelExportOption } from './ExcelExportDropdown';
import {
  DETAILED_TICKET_HEADERS,
  DETAILED_TICKET_NUMERIC_COLS,
  DETAILED_TICKET_SUM_COLS,
  ExcelSheetSpec,
  STANDARD_TICKET_HEADERS,
  STANDARD_TICKET_NUMERIC_COLS,
  STANDARD_TICKET_SUM_COLS,
  buildReportFallbackSteps,
  buildTicketEnrichmentIndex,
  classifyTicketProgress,
  exportWorkbookToExcel,
  isInboundOp,
  isOutboundOp,
  mapTicketToDetailedRow,
  mapTicketToStandardRow,
  normalizeTextKey,
} from './reportUtils';

function toLocalIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const ReportsView: React.FC = () => {
  const { commands, orders, trips, vehicles, cards } = useStore();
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
  const [onlyAbnormal, setOnlyAbnormal] = useState<boolean>(false);

  // Data States
  const [loading, setLoading] = useState<boolean>(false);
  const [exporting, setExporting] = useState<boolean>(false);
  const [summary, setSummary] = useState<ReportSummary>({
    tongLuotCan: 0,
    tongSanLuongNet: 0,
    tongNhapNet: 0,
    tongXuatNet: 0,
    totalCount: 0,
    items: [],
  });

  // Selected item for Detail + Images Modal (bấm trực tiếp vào hàng)
  const [selectedTicket, setSelectedTicket] = useState<WeighingReportItem | null>(null);

  const liveSelectedTicket = selectedTicket
    ? summary.items.find((x) => x.soPhieu === selectedTicket.soPhieu) || selectedTicket
    : null;

  // Selected item for Checkpoint QR Scan History Modal (bấm bất kỳ icon nào trong 5 bước)
  const [warehouseLogsState, setWarehouseLogsState] = useState<{
    soPhieu: string;
    fallbackItem: WeighingReportItem;
    focusStepCode: TripStepCode;
  } | null>(null);

  const liveWarehouseItem = warehouseLogsState
    ? summary.items.find((x) => x.soPhieu === warehouseLogsState.soPhieu) || warehouseLogsState.fallbackItem
    : null;

  const warehouseModalContext = useMemo<WarehouseScanHistoryContext | null>(() => {
    if (!liveWarehouseItem) return null;
    const partnerLabel = [liveWarehouseItem.buyer || liveWarehouseItem.khachHang, liveWarehouseItem.seller]
      .filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx)
      .join(' — ');
    return {
      plateNumber: liveWarehouseItem.bienSoXe,
      driverName: liveWarehouseItem.driverName?.trim() || liveWarehouseItem.laiXe,
      material: liveWarehouseItem.hangHoa,
      weighTicketNo: liveWarehouseItem.soPhieu,
      commandDepot: liveWarehouseItem.commandDepot,
      partnerLabel: partnerLabel || undefined,
      steps:
        liveWarehouseItem.steps && liveWarehouseItem.steps.length === 5
          ? liveWarehouseItem.steps
          : buildReportFallbackSteps(liveWarehouseItem),
      warehouseScanLogs: liveWarehouseItem.warehouseScanLogs,
    };
  }, [liveWarehouseItem]);

  // Fetch full filtered report data so KPI #5 (TIẾN TRÌNH BẤT THƯỜNG) and quick filter
  // stay 100% accurate across all pages without touching Backend C#.
  const fetchReport = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const filters: ReportFilter = {
        tuNgay: tuNgay || undefined,
        denNgay: denNgay || undefined,
        nghiepVu: nghiepVu !== 'Tất cả' ? nghiepVu : undefined,
      };

      if (appliedSearch.trim()) {
        filters.search = appliedSearch.trim();
      }

      const res = await reportApi.getAllWeighingReport(filters);
      setSummary(res);
    } catch (err) {
      console.error('Lỗi khi tải báo cáo:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [tuNgay, denNgay, nghiepVu, appliedSearch]);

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

  const runReportExport = async (
    mode: 'quick' | 'detailed' | 'multi-sheet' | 'split-goods'
  ) => {
    if (exporting) return;
    setExporting(true);
    try {
      const fullSummary = await reportApi.getAllWeighingReport({
        tuNgay: tuNgay || undefined,
        denNgay: denNgay || undefined,
        nghiepVu: nghiepVu !== 'Tất cả' ? nghiepVu : undefined,
        search: appliedSearch.trim() || undefined,
      });
      const rawItems = fullSummary.items || [];
      const allItems = onlyAbnormal
        ? rawItems.filter((it) => classifyTicketProgress(it).isAbnormal)
        : rawItems;
      if (allItems.length === 0) {
        alert(
          onlyAbnormal
            ? 'Không có phiếu tiến trình bất thường nào trong kỳ lọc để xuất file Excel.'
            : 'Không có dữ liệu trong kỳ lọc để xuất file Excel.'
        );
        return;
      }

      const filterParts = [
        `Nghiệp vụ: ${nghiepVu}`,
        onlyAbnormal ? 'Tiến trình: Bất thường' : '',
        appliedSearch.trim() ? `Từ khóa: "${appliedSearch.trim()}"` : '',
      ].filter(Boolean);
      const filterNote = filterParts.join(' | ');
      const enrichIdx = buildTicketEnrichmentIndex(commands, orders, trips, vehicles, cards);

      const aggregateGoods = () => {
        const map = new Map<
          string,
          { name: string; count: number; nhapKg: number; xuatKg: number; totalKg: number; tickets: WeighingReportItem[] }
        >();
        for (const it of allItems) {
          const name = (it.hangHoa || '').trim() || 'Vật tư tổng hợp';
          const key = normalizeTextKey(name);
          const entry = map.get(key) ?? { name, count: 0, nhapKg: 0, xuatKg: 0, totalKg: 0, tickets: [] };
          const net = it.khoiLuongNet || 0;
          entry.count += 1;
          if (isInboundOp(it.nghiepVu)) entry.nhapKg += net;
          else if (isOutboundOp(it.nghiepVu)) entry.xuatKg += net;
          entry.totalKg += net;
          entry.tickets.push(it);
          map.set(key, entry);
        }
        return Array.from(map.values()).sort((a, b) => b.totalKg - a.totalKg);
      };

      const aggregatePartners = () => {
        const map = new Map<
          string,
          { name: string; hasBuyer: boolean; hasSeller: boolean; count: number; nhapKg: number; xuatKg: number; totalKg: number; latest: string }
        >();
        const touch = (rawName: string, isBuyer: boolean, it: WeighingReportItem) => {
          const name = rawName.trim();
          const key = normalizeTextKey(name);
          const entry = map.get(key) ?? {
            name,
            hasBuyer: false,
            hasSeller: false,
            count: 0,
            nhapKg: 0,
            xuatKg: 0,
            totalKg: 0,
            latest: it.ngayGioCan,
          };
          if (isBuyer) entry.hasBuyer = true;
          else entry.hasSeller = true;
          entry.count += 1;
          const net = it.khoiLuongNet || 0;
          if (isInboundOp(it.nghiepVu)) entry.nhapKg += net;
          else if (isOutboundOp(it.nghiepVu)) entry.xuatKg += net;
          entry.totalKg += net;
          if (new Date(it.ngayGioCan).getTime() > new Date(entry.latest).getTime()) {
            entry.latest = it.ngayGioCan;
          }
          map.set(key, entry);
        };
        for (const it of allItems) {
          const buyer = (it.buyer || '').trim() || (!(it.seller || '').trim() ? (it.khachHang || '').trim() : '');
          const seller = (it.seller || '').trim();
          if (buyer) touch(buyer, true, it);
          if (seller && normalizeTextKey(seller) !== normalizeTextKey(buyer)) touch(seller, false, it);
          else if (seller) {
            const entry = map.get(normalizeTextKey(seller));
            if (entry) entry.hasSeller = true;
          }
        }
        return Array.from(map.values()).sort((a, b) => b.totalKg - a.totalKg);
      };

      if (mode === 'quick') {
        await exportWorkbookToExcel(
          [
            {
              sheetName: 'NhatKyCan',
              title: 'BÁO CÁO NHẬT KÝ CÂN XE CHI TIẾT',
              tuNgay,
              denNgay,
              filterNote,
              headers: STANDARD_TICKET_HEADERS,
              rows: allItems.map(mapTicketToStandardRow),
              numericCols: STANDARD_TICKET_NUMERIC_COLS,
              sumCols: STANDARD_TICKET_SUM_COLS,
              summaryCells: { 1: { value: `${allItems.length} lượt` } },
            },
          ],
          'BaoCao_NhatKyCan_Nhanh'
        );
        return;
      }

      if (mode === 'detailed') {
        await exportWorkbookToExcel(
          [
            {
              sheetName: 'ChiTiet_DayDu',
              title: 'BÁO CÁO NHẬT KÝ CÂN XE CHI TIẾT ĐẦY ĐỦ (LỆNH, THẺ & 5 BƯỚC)',
              tuNgay,
              denNgay,
              filterNote,
              headers: DETAILED_TICKET_HEADERS,
              rows: allItems.map((it, idx) => mapTicketToDetailedRow(it, idx, enrichIdx)),
              numericCols: DETAILED_TICKET_NUMERIC_COLS,
              sumCols: DETAILED_TICKET_SUM_COLS,
              summaryCells: { 1: { value: `${allItems.length} lượt` } },
            },
          ],
          'BaoCao_NhatKyCan_DayDu'
        );
        return;
      }

      if (mode === 'multi-sheet') {
        const goodsList = aggregateGoods();
        const partnersList = aggregatePartners();
        const totalNetKg = allItems.reduce((s, x) => s + (x.khoiLuongNet || 0), 0);
        const totalNhapKg = allItems.filter((x) => isInboundOp(x.nghiepVu)).reduce((s, x) => s + (x.khoiLuongNet || 0), 0);
        const totalXuatKg = allItems.filter((x) => isOutboundOp(x.nghiepVu)).reduce((s, x) => s + (x.khoiLuongNet || 0), 0);

        const overviewRows: (string | number)[][] = [
          [1, 'Tổng số lượt cân trong kỳ', allItems.length, 'lượt'],
          [2, 'Tổng khối lượng hàng thực cân (Net)', Math.round(totalNetKg), 'kg'],
          [3, 'Tổng khối lượng hàng Nhập (kg)', Math.round(totalNhapKg), 'kg'],
          [4, 'Tổng khối lượng hàng Xuất (kg)', Math.round(totalXuatKg), 'kg'],
          [5, 'Số mặt hàng phát sinh', goodsList.length, 'mặt hàng'],
          [6, 'Số đối tác giao dịch', partnersList.length, 'đơn vị'],
        ];
        goodsList.slice(0, 5).forEach((g, idx) => {
          overviewRows.push([
            7 + idx,
            `Top ${idx + 1} Hàng hóa: ${g.name}`,
            Math.round(g.totalKg),
            `kg (${g.count} lượt)`,
          ]);
        });
        partnersList.slice(0, 5).forEach((p, idx) => {
          overviewRows.push([
            7 + Math.min(5, goodsList.length) + idx,
            `Top ${idx + 1} Đối tác: ${p.name}`,
            Math.round(p.totalKg),
            `kg (${p.count} lượt)`,
          ]);
        });

        const sheets: ExcelSheetSpec[] = [
          {
            sheetName: 'TongHop_Chung',
            title: 'BÁO CÁO TỔNG HỢP CHUNG TRẠM CÂN',
            tuNgay,
            denNgay,
            filterNote,
            headers: ['STT', 'Chỉ Tiêu Thống Kê', 'Giá Trị', 'Đơn Vị / Ghi Chú'],
            rows: overviewRows,
            numericCols: { 0: '#,##0', 2: '#,##0' },
            hideSummaryRow: true,
          },
          {
            sheetName: 'ChiTiet_LuotCan',
            title: 'CHI TIẾT TOÀN BỘ LƯỢT CÂN TRONG KỲ',
            tuNgay,
            denNgay,
            filterNote,
            headers: DETAILED_TICKET_HEADERS,
            rows: allItems.map((it, idx) => mapTicketToDetailedRow(it, idx, enrichIdx)),
            numericCols: DETAILED_TICKET_NUMERIC_COLS,
            sumCols: DETAILED_TICKET_SUM_COLS,
            summaryCells: { 1: { value: `${allItems.length} lượt` } },
          },
          {
            sheetName: 'Theo_HangHoa',
            title: 'TỔNG HỢP SẢN LƯỢNG THEO HÀNG HÓA',
            tuNgay,
            denNgay,
            filterNote,
            headers: [
              'STT',
              'Tên Hàng Hóa',
              'Số Lượt Cân',
              'KL Nhập (kg)',
              'KL Xuất (kg)',
              'Tổng Khối Lượng (kg)',
              'TB / Chuyến (kg)',
              'Tỷ Trọng (%)',
            ],
            rows: goodsList.map((g, idx) => [
              idx + 1,
              g.name,
              g.count,
              Math.round(g.nhapKg),
              Math.round(g.xuatKg),
              Math.round(g.totalKg),
              g.count > 0 ? Math.round(g.totalKg / g.count) : 0,
              totalNetKg > 0 ? Number(((g.totalKg / totalNetKg) * 100).toFixed(1)) : 0,
            ]),
            numericCols: {
              0: '#,##0',
              2: '#,##0',
              3: '#,##0',
              4: '#,##0',
              5: '#,##0',
              6: '#,##0',
              7: '#,##0.0',
            },
            sumCols: [2, 3, 4, 5],
            summaryCells: { 7: { value: 100, format: '#,##0.0' } },
          },
          {
            sheetName: 'Theo_DoiTac',
            title: 'TỔNG HỢP SẢN LƯỢNG THEO ĐỐI TÁC',
            tuNgay,
            denNgay,
            filterNote,
            headers: [
              'STT',
              'Tên Đối Tác',
              'Vai Trò',
              'Số Chuyến',
              'KL Nhập (kg)',
              'KL Xuất (kg)',
              'Tổng Khối Lượng (kg)',
              'Giao Dịch Gần Nhất',
            ],
            rows: partnersList.map((p, idx) => [
              idx + 1,
              p.name,
              p.hasBuyer && p.hasSeller ? 'Mua & Bán' : p.hasSeller ? 'Bên bán' : 'Bên mua',
              p.count,
              Math.round(p.nhapKg),
              Math.round(p.xuatKg),
              Math.round(p.totalKg),
              new Date(p.latest).toLocaleString('vi-VN'),
            ]),
            numericCols: { 0: '#,##0', 3: '#,##0', 4: '#,##0', 5: '#,##0', 6: '#,##0' },
            sumCols: [3, 4, 5, 6],
          },
        ];

        await exportWorkbookToExcel(sheets, 'BaoCao_TongHop_DaSheet');
        return;
      }

      // mode === 'split-goods'
      const goodsList = aggregateGoods();
      const totalNetKg = allItems.reduce((s, x) => s + (x.khoiLuongNet || 0), 0);
      const sheets: ExcelSheetSpec[] = [
        {
          sheetName: 'MucLuc_HangHoa',
          title: 'MỤC LỤC TỔNG HỢP SẢN LƯỢNG THEO MẶT HÀNG',
          tuNgay,
          denNgay,
          filterNote,
          headers: [
            'STT',
            'Tên Hàng Hóa',
            'Số Lượt Cân',
            'KL Nhập (kg)',
            'KL Xuất (kg)',
            'Tổng Khối Lượng (kg)',
            'Tỷ Trọng (%)',
          ],
          rows: goodsList.map((g, idx) => [
            idx + 1,
            g.name,
            g.count,
            Math.round(g.nhapKg),
            Math.round(g.xuatKg),
            Math.round(g.totalKg),
            totalNetKg > 0 ? Number(((g.totalKg / totalNetKg) * 100).toFixed(1)) : 0,
          ]),
          numericCols: { 0: '#,##0', 2: '#,##0', 3: '#,##0', 4: '#,##0', 5: '#,##0', 6: '#,##0.0' },
          sumCols: [2, 3, 4, 5],
          summaryCells: { 6: { value: 100, format: '#,##0.0' } },
        },
        ...goodsList.map<ExcelSheetSpec>((g) => ({
          sheetName: g.name,
          title: `CHI TIẾT PHIẾU CÂN MẶT HÀNG: ${g.name}`,
          tuNgay,
          denNgay,
          filterNote,
          headers: STANDARD_TICKET_HEADERS,
          rows: g.tickets.map(mapTicketToStandardRow),
          numericCols: STANDARD_TICKET_NUMERIC_COLS,
          sumCols: STANDARD_TICKET_SUM_COLS,
          summaryCells: { 1: { value: `${g.tickets.length} lượt` } },
        })),
      ];

      await exportWorkbookToExcel(sheets, 'BaoCao_TachSheet_MatHang');
    } catch (err) {
      console.error('Lỗi xuất Excel:', err);
      alert('Không thể xuất file Excel. Vui lòng thử lại.');
    } finally {
      setExporting(false);
    }
  };

  const reportExportOptions: ExcelExportOption[] = [
    {
      id: 'quick',
      label: '1. Xuất bảng đang xem',
      icon: FileSpreadsheet,
      onSelect: () => runReportExport('quick'),
    },
    {
      id: 'detailed',
      label: '2. Xuất dữ liệu đầy đủ',
      icon: ListChecks,
      onSelect: () => runReportExport('detailed'),
    },
    {
      id: 'multi-sheet',
      label: '3. Xuất tổng hợp các Sheet',
      icon: Layers,
      onSelect: () => runReportExport('multi-sheet'),
    },
    {
      id: 'split-goods',
      label: '4. Tách riêng từng Sheet theo Mặt hàng',
      icon: FolderTree,
      onSelect: () => runReportExport('split-goods'),
    },
  ];

  // Thống kê thẻ KPI thứ 5: Tiến trình bất thường (toàn bộ danh sách đang lọc)
  const abnormalStats = useMemo(() => {
    let hadErrorCount = 0;
    let pendingOnlyCount = 0;
    const abnormalItems: WeighingReportItem[] = [];

    for (const it of summary.items) {
      const cls = classifyTicketProgress(it);
      if (cls.hasErrorHistory) {
        hadErrorCount += 1;
        abnormalItems.push(it);
      } else if (cls.hasPendingOnly) {
        pendingOnlyCount += 1;
        abnormalItems.push(it);
      }
    }

    return {
      hadErrorCount,
      pendingOnlyCount,
      abnormalCount: hadErrorCount + pendingOnlyCount,
      abnormalItems,
    };
  }, [summary.items]);

  const filteredTableItems = onlyAbnormal ? abnormalStats.abnormalItems : summary.items;
  const displayTotalCount = filteredTableItems.length;
  const totalPages = Math.max(1, Math.ceil(displayTotalCount / pageSize));
  const safePageIndex = Math.min(pageIndex, totalPages);
  const pagedItems = useMemo(
    () => filteredTableItems.slice((safePageIndex - 1) * pageSize, safePageIndex * pageSize),
    [filteredTableItems, safePageIndex, pageSize]
  );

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

          {/* Action Buttons: Export */}
          <div className="flex items-center gap-2 self-end lg:self-auto">
            <ExcelExportDropdown options={reportExportOptions} loading={exporting} />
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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
        {/* Card 1: Tổng Lượt Cân */}
        <button
          type="button"
          onClick={() => {
            setOnlyAbnormal(false);
            setPageIndex(1);
          }}
          title="Hiển thị toàn bộ danh sách phiếu cân"
          className="text-left bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-800 hover:border-slate-300 dark:hover:border-industrial-700 rounded-xl p-3.5 shadow-sm flex items-center justify-between gap-2 cursor-pointer transition"
        >
          <div className="min-w-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Tổng Lượt Cân
            </span>
            <div className="text-2xl font-black font-mono text-industrial-900 dark:text-white mt-1">
              {summary.tongLuotCan.toLocaleString('vi-VN')}{' '}
              <span className="text-xs font-sans font-semibold text-slate-500">Lượt</span>
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5 truncate">
              Đã ghi nhận vào SQL Server
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-industrial-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5" />
          </div>
        </button>

        {/* Card 2: Tổng Sản Lượng Net */}
        <div className="bg-white dark:bg-industrial-900 border border-emerald-200 dark:border-emerald-900/50 rounded-xl p-3.5 shadow-sm flex items-center justify-between gap-2 bg-gradient-to-br from-emerald-50/40 to-transparent dark:from-emerald-950/20">
          <div className="min-w-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Tổng Khối Lượng Hàng
            </span>
            <div className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-1">
              {formatWeightKg(summary.tongSanLuongNet, false)}{' '}
              <span className="text-xs font-sans font-semibold">kg</span>
            </div>
            <div className="text-[10px] text-emerald-600/70 dark:text-emerald-400/60 mt-0.5 truncate">
              Hàng hóa thực xuất/nhập tịnh
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Scale className="w-5 h-5" />
          </div>
        </div>

        {/* Card 3: Tổng Nhập */}
        <div className="bg-white dark:bg-industrial-900 border border-blue-200 dark:border-blue-900/50 rounded-xl p-3.5 shadow-sm flex items-center justify-between gap-2 bg-gradient-to-br from-blue-50/40 to-transparent dark:from-blue-950/20">
          <div className="min-w-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
              Tổng Hàng Nhập
            </span>
            <div className="text-2xl font-black font-mono text-blue-600 dark:text-blue-400 mt-1">
              {formatWeightKg(summary.tongNhapNet, false)}{' '}
              <span className="text-xs font-sans font-semibold">kg</span>
            </div>
            <div className="text-[10px] text-blue-600/70 dark:text-blue-400/60 mt-0.5 truncate">
              Nguyên liệu vào trạm
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <ArrowDownToLine className="w-5 h-5" />
          </div>
        </div>

        {/* Card 4: Tổng Xuất */}
        <div className="bg-white dark:bg-industrial-900 border border-amber-200 dark:border-amber-900/50 rounded-xl p-3.5 shadow-sm flex items-center justify-between gap-2 bg-gradient-to-br from-amber-50/40 to-transparent dark:from-amber-950/20">
          <div className="min-w-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
              Tổng Hàng Xuất
            </span>
            <div className="text-2xl font-black font-mono text-amber-600 dark:text-amber-400 mt-1">
              {formatWeightKg(summary.tongXuatNet, false)}{' '}
              <span className="text-xs font-sans font-semibold">kg</span>
            </div>
            <div className="text-[10px] text-amber-600/70 dark:text-amber-400/60 mt-0.5 truncate">
              Thành phẩm rời trạm
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <ArrowUpFromLine className="w-5 h-5" />
          </div>
        </div>

        {/* Card 5: Tiến Trình Bất Thường (Bấm để bật/tắt lọc nhanh) */}
        <button
          type="button"
          onClick={() => {
            setOnlyAbnormal((prev) => !prev);
            setPageIndex(1);
          }}
          title={onlyAbnormal ? 'Bấm để bỏ lọc và xem tất cả phiếu cân' : 'Bấm để lọc riêng các phiếu có tiến trình bất thường'}
          className={`text-left bg-rose-50/40 dark:bg-rose-950/20 border border-rose-200/80 dark:border-rose-900/50 rounded-xl p-3.5 shadow-sm flex items-center justify-between gap-2 cursor-pointer transition hover:border-rose-300 dark:hover:border-rose-700 ${
            onlyAbnormal ? 'ring-2 ring-rose-400 dark:ring-rose-500' : ''
          }`}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">
                Tiến Trình Bất Thường
              </span>
              {onlyAbnormal && (
                <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-rose-600 text-white leading-none">
                  Đang lọc
                </span>
              )}
            </div>
            <div className="text-2xl font-black font-mono text-rose-600 dark:text-rose-400 mt-1">
              {abnormalStats.abnormalCount.toLocaleString('vi-VN')}{' '}
              <span className="text-xs font-sans font-semibold">Lượt</span>
            </div>
            <div className="text-[10px] text-rose-600/80 dark:text-rose-400/75 mt-0.5 truncate">
              {abnormalStats.abnormalCount === 0
                ? 'Tất cả đạt chuẩn 5/5 bước'
                : `${abnormalStats.hadErrorCount} đã từng lỗi · ${abnormalStats.pendingOnlyCount} chưa quẹt`}
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-rose-100/80 dark:bg-rose-950 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </button>
      </div>

      {/* =========================================================================
          3. DETAILED WEIGHING DATA TABLE
          ========================================================================= */}
      <div className="bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-800 rounded-xl shadow-sm overflow-hidden">
        <div className="p-3.5 border-b border-slate-200 dark:border-industrial-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-amber-500" />
            <h3 className="font-bold text-xs uppercase tracking-wider text-industrial-900 dark:text-white">
              Bảng Kê Nhật Ký Cân Xe Chi Tiết ({displayTotalCount} Bản Ghi)
            </h3>
            {onlyAbnormal && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800">
                Chỉ hiển thị tiến trình bất thường
              </span>
            )}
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
                <th className="py-2.5 px-2.5 text-center w-[232px] min-w-[232px] whitespace-nowrap sticky right-0 z-20 bg-slate-50 dark:bg-industrial-950 border-l border-slate-200 dark:border-industrial-800 print:hidden">
                  Tiến Trình
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-industrial-800/80">
              {pagedItems.length === 0 ? (
                <tr>
                  <td colSpan={13} className="py-12 text-center text-slate-400">
                    <FileText className="w-8 h-8 mx-auto mb-2 text-slate-300 dark:text-industrial-700" />
                    {onlyAbnormal
                      ? 'Không có phiếu cân nào có tiến trình bất thường trong khoảng thời gian đã chọn.'
                      : 'Không tìm thấy dữ liệu cân nào trong khoảng thời gian đã chọn.'}
                  </td>
                </tr>
              ) : (
                pagedItems.map((it, idx) => (
                  <tr
                    key={it.soPhieu}
                    onClick={() => setSelectedTicket(it)}
                    title="Bấm vào dòng để xem chi tiết phiếu cân"
                    className="group cursor-pointer hover:bg-emerald-50/50 dark:hover:bg-industrial-800/70 transition-colors"
                  >
                    <td className="py-2.5 px-2 align-middle text-center font-mono text-slate-400 whitespace-nowrap">
                      {idx + 1 + (safePageIndex - 1) * pageSize}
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
                    <td className="py-2 px-2.5 align-middle w-[232px] min-w-[232px] text-center whitespace-nowrap sticky right-0 z-10 bg-white dark:bg-industrial-900 group-hover:bg-emerald-50/80 dark:group-hover:bg-industrial-800 border-l border-slate-200 dark:border-industrial-800 transition-colors print:hidden">
                      <TripTimelineStepper
                        steps={it.steps && it.steps.length === 5 ? it.steps : buildReportFallbackSteps(it)}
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
            <span>/ trang (Tổng số <b>{displayTotalCount}</b> lượt)</span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="mr-2">
              Trang <b>{safePageIndex}</b> / <b>{totalPages}</b>
            </span>
            <button
              type="button"
              disabled={safePageIndex <= 1}
              onClick={() => setPageIndex((p) => Math.max(1, Math.min(p, totalPages) - 1))}
              className="p-1.5 rounded border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-900 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-industrial-800"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={safePageIndex >= totalPages}
              onClick={() => setPageIndex((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-900 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-industrial-800"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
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
          5. CHECKPOINT QR SCAN HISTORY MODAL (Bấm bất kỳ icon nào trong 5 bước)
          ========================================================================= */}
      <WarehouseScanHistoryModal
        isOpen={!!warehouseLogsState}
        onClose={() => setWarehouseLogsState(null)}
        context={warehouseModalContext}
        focusStepCode={warehouseLogsState?.focusStepCode}
        onScanRecorded={() => {
          void fetchReport(true);
        }}
      />
    </div>
  );
};
