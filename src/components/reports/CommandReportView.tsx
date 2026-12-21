import React, { useMemo, useState } from 'react';
import {
  ClipboardList,
  Filter,
  Gauge,
  Scale,
  Target,
  FileSpreadsheet,
  Layers,
  FolderTree,
} from 'lucide-react';
import { Command, CommandStatus } from '../../types';
import { WeighingReportItem } from '../../services/reportApi';
import { useStore } from '../../store/dispatchStore';
import { formatWeightKg } from '../../utils/formatters';
import {
  ExcelSheetSpec,
  STANDARD_TICKET_HEADERS,
  STANDARD_TICKET_NUMERIC_COLS,
  STANDARD_TICKET_SUM_COLS,
  exportWorkbookToExcel,
  getDefaultReportDates,
  mapTicketToStandardRow,
  normalizePlateKey,
  normalizeTextKey,
} from './reportUtils';
import { usePeriodWeighings } from './usePeriodWeighings';
import { ReportToolbar } from './ReportToolbar';
import { ExcelExportOption } from './ExcelExportDropdown';
import { ReportDrilldownTicketsModal } from './ReportDrilldownTicketsModal';

type CommandStatusFilter = 'ALL' | CommandStatus;

interface CommandReportRow {
  command: Command;
  soChuyen: number;
  keHoachKg: number;
  thucCanKg: number;
  chenhLechKg: number; // keHoachKg - thucCanKg (> 0 = còn lại, < 0 = vượt kế hoạch)
  tienDoPct: number;
  tickets: WeighingReportItem[];
}

export const CommandReportView: React.FC = () => {
  const { commands, orders, trips } = useStore();
  const { todayStr, thirtyDaysAgoStr } = useMemo(() => getDefaultReportDates(), []);
  const [tuNgay, setTuNgay] = useState<string>(thirtyDaysAgoStr);
  const [denNgay, setDenNgay] = useState<string>(todayStr);
  const [statusFilter, setStatusFilter] = useState<CommandStatusFilter>('ALL');
  const [search, setSearch] = useState<string>('');
  const [selectedRow, setSelectedRow] = useState<CommandReportRow | null>(null);

  const { items: rawItems, loading, refresh } = usePeriodWeighings(tuNgay, denNgay);

  const commandRows = useMemo<CommandReportRow[]>(() => {
    // 1. Ánh xạ SoPhieu (weighTicketNo) & Biển số xe gắn với từng Command thông qua orders / trips
    const cmdPlatesMap = new Map<string, Set<string>>();
    const plateToCmdIds = new Map<string, Set<string>>();
    const ticketNoToCmdIds = new Map<string, Set<string>>();

    for (const ord of orders) {
      const ordTrips = trips.filter((t) => t.orderId === ord.id);
      for (const cmdId of ord.commandIds) {
        let plateSet = cmdPlatesMap.get(cmdId);
        if (!plateSet) {
          plateSet = new Set<string>();
          cmdPlatesMap.set(cmdId, plateSet);
        }

        for (const t of ordTrips) {
          const pKey = normalizePlateKey(t.plateNumber);
          if (pKey) {
            plateSet.add(pKey);
            const owners = plateToCmdIds.get(pKey) ?? new Set<string>();
            owners.add(cmdId);
            plateToCmdIds.set(pKey, owners);
          }

          const ticketNo = (t.weighTicketNo || '').trim().toUpperCase();
          if (ticketNo) {
            const owners = ticketNoToCmdIds.get(ticketNo) ?? new Set<string>();
            owners.add(cmdId);
            ticketNoToCmdIds.set(ticketNo, owners);
          }
        }
      }
    }

    // Index phiếu cân theo biển số để tra cứu nhanh
    const itemsByPlate = new Map<string, WeighingReportItem[]>();
    for (const item of rawItems) {
      const pKey = normalizePlateKey(item.bienSoXe);
      if (!pKey) continue;
      const list = itemsByPlate.get(pKey) ?? [];
      list.push(item);
      itemsByPlate.set(pKey, list);
    }

    const q = search.trim().toLowerCase();

    return commands
      .filter((cmd) => statusFilter === 'ALL' || cmd.status === statusFilter)
      .filter((cmd) => {
        if (!q) return true;
        return (
          (cmd.code || '').toLowerCase().includes(q) ||
          (cmd.customer || '').toLowerCase().includes(q) ||
          (cmd.seller || '').toLowerCase().includes(q) ||
          (cmd.material || '').toLowerCase().includes(q)
        );
      })
      .map((cmd) => {
        const ticketMap = new Map<string, WeighingReportItem>();
        const assignedPlates = cmdPlatesMap.get(cmd.id);
        const cmdCustKey = normalizeTextKey(cmd.customer);
        const cmdMatKey = normalizeTextKey(cmd.material);

        // Ưu tiên 1: Phiếu gắn trực tiếp trên chuyến của lệnh
        for (const item of rawItems) {
          const tKey = item.soPhieu.trim().toUpperCase();
          if (ticketNoToCmdIds.get(tKey)?.has(cmd.id)) {
            ticketMap.set(item.soPhieu, item);
          }
        }

        // Ưu tiên 2: Các phiếu cân trong kỳ có biển số xe được điều phối cho lệnh
        if (assignedPlates) {
          for (const pKey of assignedPlates) {
            const plateOwners = plateToCmdIds.get(pKey);
            const isSharedPlate = (plateOwners?.size || 0) > 1;
            const candidates = itemsByPlate.get(pKey) || [];
            for (const cand of candidates) {
              if (ticketMap.has(cand.soPhieu)) continue;
              if (!isSharedPlate) {
                ticketMap.set(cand.soPhieu, cand);
              } else {
                const candCustKey = normalizeTextKey(cand.buyer || cand.khachHang);
                const candMatKey = normalizeTextKey(cand.hangHoa);
                if (
                  (cmdCustKey && candCustKey === cmdCustKey) ||
                  (cmdMatKey && candMatKey === cmdMatKey)
                ) {
                  ticketMap.set(cand.soPhieu, cand);
                }
              }
            }
          }
        }

        const matchedTickets = Array.from(ticketMap.values()).sort(
          (a, b) => new Date(b.ngayGioCan).getTime() - new Date(a.ngayGioCan).getTime()
        );

        const keHoachKg = Math.round((cmd.targetWeight || 0) * 100) / 100;
        const thucCanKg =
          Math.round(matchedTickets.reduce((sum, t) => sum + (t.khoiLuongNet || 0), 0) * 100) / 100;
        const chenhLechKg = Math.round((keHoachKg - thucCanKg) * 100) / 100;
        const tienDoPct = keHoachKg > 0 ? Math.round((thucCanKg / keHoachKg) * 1000) / 10 : 0;

        return {
          command: cmd,
          soChuyen: matchedTickets.length,
          keHoachKg,
          thucCanKg,
          chenhLechKg,
          tienDoPct,
          tickets: matchedTickets,
        };
      });
  }, [commands, orders, trips, rawItems, statusFilter, search]);

  const { totalPlannedKg, totalActualKg, overallPct } = useMemo(() => {
    const planned = commandRows.reduce((sum, r) => sum + r.keHoachKg, 0);
    const actual = commandRows.reduce((sum, r) => sum + r.thucCanKg, 0);
    const pct = planned > 0 ? Math.round((actual / planned) * 1000) / 10 : 0;
    return { totalPlannedKg: planned, totalActualKg: actual, overallPct: pct };
  }, [commandRows]);

  const liveSelectedRow = useMemo(() => {
    if (!selectedRow) return null;
    return commandRows.find((r) => r.command.id === selectedRow.command.id) ?? selectedRow;
  }, [commandRows, selectedRow]);

  const getProgressColorClass = (pct: number) => {
    if (pct > 100) return 'bg-rose-500';
    if (pct >= 90) return 'bg-amber-500';
    return 'bg-emerald-500';
  };

  const getProgressTextClass = (pct: number) => {
    if (pct > 100) return 'text-rose-600 dark:text-rose-400';
    if (pct >= 90) return 'text-amber-600 dark:text-amber-400';
    return 'text-emerald-600 dark:text-emerald-400';
  };

  const statusBadgeClass = (status: CommandStatus) => {
    if (status === 'Hoàn thành') {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800';
    }
    if (status === 'Đang chạy') {
      return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800';
    }
    return 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-industrial-800 dark:text-slate-400 dark:border-industrial-700';
  };

  const [exporting, setExporting] = useState<boolean>(false);

  const statusFilterText = statusFilter === 'ALL' ? 'Tất cả lệnh' : statusFilter;

  const runCommandExport = async (mode: 'summary' | 'with-detail' | 'split') => {
    if (commandRows.length === 0) {
      alert('Không có dữ liệu lệnh để xuất Excel.');
      return;
    }
    setExporting(true);
    try {
      const filterNote = [
        `Trạng thái: ${statusFilterText}`,
        search.trim() ? `Từ khóa: "${search.trim()}"` : '',
      ]
        .filter(Boolean)
        .join(' | ');

      const summarySheet: ExcelSheetSpec = {
        sheetName: 'TongHop_Lenh',
        title: 'BÁO CÁO TIẾN ĐỘ THỰC HIỆN THEO LỆNH VẬN CHUYỂN',
        tuNgay,
        denNgay,
        filterNote,
        headers: [
          'STT',
          'Mã Lệnh',
          'Trạng Thái',
          'Bên Mua',
          'Bên Bán',
          'Hàng Hóa',
          'Số Chuyến',
          'KL Kế Hoạch (kg)',
          'KL Thực Cân (kg)',
          'Còn Lại / Chênh Lệch (kg)',
          'Tiến Độ (%)',
        ],
        rows: commandRows.map((r, idx) => [
          idx + 1,
          r.command.code,
          r.command.status,
          r.command.customer || '',
          r.command.seller || '',
          r.command.material || '',
          r.soChuyen,
          Math.round(r.keHoachKg),
          Math.round(r.thucCanKg),
          Math.round(r.chenhLechKg),
          Number(r.tienDoPct.toFixed(1)),
        ]),
        numericCols: {
          0: '#,##0',
          6: '#,##0',
          7: '#,##0',
          8: '#,##0',
          9: '#,##0',
          10: '#,##0.0',
        },
        sumCols: [6, 7, 8, 9],
        summaryCells: {
          1: { value: `${commandRows.length} lệnh` },
          10: { value: Number(overallPct.toFixed(1)), format: '#,##0.0' },
        },
      };

      if (mode === 'summary') {
        await exportWorkbookToExcel([summarySheet], 'BaoCao_TheoLenh');
        return;
      }

      if (mode === 'with-detail') {
        const uniqueMap = new Map<string, WeighingReportItem>();
        for (const r of commandRows) {
          for (const tk of r.tickets) uniqueMap.set(tk.soPhieu, tk);
        }
        const detailTickets = Array.from(uniqueMap.values()).sort(
          (a, b) => new Date(b.ngayGioCan).getTime() - new Date(a.ngayGioCan).getTime()
        );
        const detailSheet: ExcelSheetSpec = {
          sheetName: 'ChiTiet_PhieuCan',
          title: 'CHI TIẾT PHIẾU CÂN THUỘC CÁC LỆNH TRONG KỲ',
          tuNgay,
          denNgay,
          filterNote,
          headers: STANDARD_TICKET_HEADERS,
          rows: detailTickets.map(mapTicketToStandardRow),
          numericCols: STANDARD_TICKET_NUMERIC_COLS,
          sumCols: STANDARD_TICKET_SUM_COLS,
          summaryCells: { 1: { value: `${detailTickets.length} phiếu` } },
        };
        await exportWorkbookToExcel([summarySheet, detailSheet], 'BaoCao_TheoLenh_KemChiTiet');
        return;
      }

      const splitSheets: ExcelSheetSpec[] = [
        summarySheet,
        ...commandRows.map<ExcelSheetSpec>((r) => ({
          sheetName: r.command.code,
          title: `CHI TIẾT PHIẾU CÂN LỆNH ${r.command.code} (${r.command.customer || '---'})`,
          tuNgay,
          denNgay,
          filterNote,
          headers: STANDARD_TICKET_HEADERS,
          rows: r.tickets.map(mapTicketToStandardRow),
          numericCols: STANDARD_TICKET_NUMERIC_COLS,
          sumCols: STANDARD_TICKET_SUM_COLS,
          summaryCells: { 1: { value: `${r.tickets.length} lượt` } },
        })),
      ];
      await exportWorkbookToExcel(splitSheets, 'BaoCao_TheoLenh_TachSheet');
    } catch (err) {
      console.error('Lỗi xuất Excel Theo lệnh:', err);
      alert('Không thể xuất file Excel. Vui lòng thử lại.');
    } finally {
      setExporting(false);
    }
  };

  const exportOptions: ExcelExportOption[] = [
    {
      id: 'summary',
      label: '1. Xuất bảng tổng hợp Lệnh',
      icon: FileSpreadsheet,
      onSelect: () => runCommandExport('summary'),
    },
    {
      id: 'with-detail',
      label: '2. Xuất kèm chi tiết phiếu cân',
      icon: Layers,
      onSelect: () => runCommandExport('with-detail'),
    },
    {
      id: 'split',
      label: '3. Tách riêng từng Sheet theo Mã lệnh',
      icon: FolderTree,
      onSelect: () => runCommandExport('split'),
    },
  ];

  const statusPillClass = (active: boolean) =>
    `px-3 py-1.5 rounded-lg text-xs font-semibold border transition whitespace-nowrap ${
      active
        ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
        : 'bg-slate-50 dark:bg-industrial-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-industrial-700 hover:bg-slate-100 dark:hover:bg-industrial-800'
    }`;

  return (
    <div className="space-y-4">
      <ReportToolbar
        title="Báo Cáo Theo Lệnh"
        subtitle="Đối chiếu sản lượng kế hoạch với khối lượng thực cân trong kỳ của từng lệnh vận chuyển"
        tuNgay={tuNgay}
        denNgay={denNgay}
        onChangeTuNgay={setTuNgay}
        onChangeDenNgay={setDenNgay}
        search={search}
        onChangeSearch={setSearch}
        searchPlaceholder="Tìm theo mã lệnh (CMD-...), bên mua, bên bán, hàng hóa..."
        exportOptions={exportOptions}
        exportLoading={exporting}
        onRefresh={refresh}
        loading={loading}
        extraFilters={
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1 mr-1">
              <Filter className="w-3.5 h-3.5" />
              <span>Trạng thái:</span>
            </span>
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className={statusPillClass(statusFilter === 'ALL')}
            >
              Tất cả lệnh
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('Đang chạy')}
              className={statusPillClass(statusFilter === 'Đang chạy')}
            >
              Đang chạy
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('Hoàn thành')}
              className={statusPillClass(statusFilter === 'Hoàn thành')}
            >
              Hoàn thành
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('Không kích hoạt')}
              className={statusPillClass(statusFilter === 'Không kích hoạt')}
            >
              Không kích hoạt
            </button>
          </div>
        }
      />

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-800 rounded-xl p-4 shadow-sm flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-bold uppercase text-slate-400">Tổng Số Lệnh</span>
            <p className="text-2xl font-black text-industrial-900 dark:text-white mt-1 font-mono">
              {commandRows.length}
            </p>
            <span className="text-[11px] text-slate-500">{statusFilterText}</span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-amber-50 dark:bg-amber-950/60 flex items-center justify-center text-amber-500 shrink-0">
            <ClipboardList className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-800 rounded-xl p-4 shadow-sm flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-bold uppercase text-slate-400">
              Tổng KL Kế Hoạch (kg)
            </span>
            <p className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1 font-mono truncate">
              {formatWeightKg(totalPlannedKg, false)}{' '}
              <span className="text-xs font-bold">kg</span>
            </p>
            <span className="text-[11px] text-slate-500">Chỉ tiêu đăng ký</span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center text-blue-500 shrink-0">
            <Target className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-800 rounded-xl p-4 shadow-sm flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-bold uppercase text-slate-400">
              Tổng KL Thực Cân (kg)
            </span>
            <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 font-mono truncate">
              {formatWeightKg(totalActualKg, false)}{' '}
              <span className="text-xs font-bold">kg</span>
            </p>
            <span className="text-[11px] text-slate-500">Phiếu cân trong kỳ</span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center text-emerald-500 shrink-0">
            <Scale className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-800 rounded-xl p-4 shadow-sm flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-bold uppercase text-slate-400">
              Tỷ Lệ Hoàn Thành Chung (%)
            </span>
            <p className={`text-2xl font-black mt-1 font-mono ${getProgressTextClass(overallPct)}`}>
              {overallPct.toFixed(1)}%
            </p>
            <span className="text-[11px] text-slate-500">Thực cân / Kế hoạch</span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-purple-50 dark:bg-purple-950/60 flex items-center justify-center text-purple-500 shrink-0">
            <Gauge className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Bảng tổng hợp theo Lệnh */}
      <div className="bg-white dark:bg-industrial-900 border border-slate-300/90 dark:border-industrial-800 rounded-xl shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-300/90 dark:border-industrial-800 flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-industrial-900 dark:text-white">
            Bảng Tổng Hợp Theo Lệnh ({commandRows.length} Lệnh)
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 print:hidden">
            Bấm vào dòng lệnh để xem các lượt cân &amp; tiến trình 4 bước
          </span>
        </div>

        <div className="overflow-x-auto w-full">
          <table className="w-full table-fixed min-w-[1160px] text-left text-xs border-collapse">
            <colgroup>
              <col className="w-[4.5%] min-w-[48px]" />
              <col className="w-[10%] min-w-[110px]" />
              <col className="w-[14.5%] min-w-[145px]" />
              <col className="w-[13.5%] min-w-[135px]" />
              <col className="w-[12.5%] min-w-[125px]" />
              <col className="w-[7.5%] min-w-[82px]" />
              <col className="w-[9.5%] min-w-[105px]" />
              <col className="w-[9.5%] min-w-[105px]" />
              <col className="w-[10%] min-w-[115px]" />
              <col className="w-[8.5%] min-w-[115px]" />
            </colgroup>
            <thead>
              <tr className="bg-slate-100/90 dark:bg-industrial-950 border-b border-slate-300 dark:border-industrial-800 divide-x divide-slate-300 dark:divide-industrial-800 text-[11px] font-bold uppercase text-slate-600 dark:text-slate-400">
                <th className="py-3 px-2 text-center whitespace-nowrap">STT</th>
                <th className="py-3 px-2.5 whitespace-nowrap">Mã Lệnh</th>
                <th className="py-3 px-2.5 whitespace-nowrap">Bên Mua</th>
                <th className="py-3 px-2.5 whitespace-nowrap">Bên Bán</th>
                <th className="py-3 px-2.5 whitespace-nowrap">Hàng Hóa</th>
                <th className="py-3 px-2 text-center whitespace-nowrap">Số Chuyến</th>
                <th className="py-3 px-2.5 text-right whitespace-nowrap">KL Kế Hoạch (kg)</th>
                <th className="py-3 px-2.5 text-right text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                  KL Thực Cân (kg)
                </th>
                <th className="py-3 px-2.5 text-right whitespace-nowrap">Còn Lại / Chênh (kg)</th>
                <th className="py-3 px-2.5 text-center whitespace-nowrap">Tiến Độ (%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300/75 dark:divide-industrial-800">
              {commandRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400 dark:text-slate-500">
                    {loading
                      ? 'Đang đối chiếu tiến độ lệnh...'
                      : 'Không tìm thấy lệnh vận chuyển nào phù hợp với bộ lọc.'}
                  </td>
                </tr>
              ) : (
                commandRows.map((row, idx) => {
                  const isExceeded = row.chenhLechKg < 0;
                  return (
                    <tr
                      key={row.command.id}
                      onClick={() => setSelectedRow(row)}
                      title={`Bấm để xem chi tiết ${row.soChuyen} lượt cân của lệnh ${row.command.code}`}
                      className="cursor-pointer divide-x divide-slate-300/90 dark:divide-industrial-800/75 hover:bg-amber-50/50 dark:hover:bg-industrial-800/60 transition-colors"
                    >
                      <td className="py-3 px-2 text-center font-mono text-slate-500 whitespace-nowrap">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-2.5 whitespace-nowrap">
                        <div className="font-mono font-bold text-amber-600 dark:text-amber-400">
                          {row.command.code}
                        </div>
                        <span
                          className={`inline-block mt-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded border ${statusBadgeClass(row.command.status)}`}
                        >
                          {row.command.status}
                        </span>
                      </td>
                      <td className="py-3 px-2.5" title={row.command.customer || ''}>
                        <span className="block font-medium text-industrial-900 dark:text-white truncate">
                          {row.command.customer || '---'}
                        </span>
                      </td>
                      <td className="py-3 px-2.5" title={row.command.seller || ''}>
                        <span className="block text-slate-600 dark:text-slate-400 truncate">
                          {row.command.seller || '---'}
                        </span>
                      </td>
                      <td className="py-3 px-2.5" title={row.command.material || ''}>
                        <span className="block text-slate-700 dark:text-slate-300 truncate">
                          {row.command.material || '---'}
                        </span>
                      </td>
                      <td className="py-3 px-2 text-center font-mono font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        {row.soChuyen}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {formatWeightKg(row.keHoachKg, false)}
                      </td>
                      <td className="py-3 px-2.5 text-right whitespace-nowrap">
                        <span className="font-mono font-black text-emerald-600 dark:text-emerald-400">
                          {formatWeightKg(row.thucCanKg, false)}
                        </span>
                        {row.command.completedWeight > row.thucCanKg && (
                          <span
                            className="block text-[10px] font-mono text-slate-400"
                            title="Tổng lũy kế toàn bộ thời gian của lệnh"
                          >
                            Lũy kế: {formatWeightKg(row.command.completedWeight, false)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono whitespace-nowrap">
                        {isExceeded ? (
                          <span className="font-bold text-rose-600 dark:text-rose-400">
                            Vượt +{formatWeightKg(Math.abs(row.chenhLechKg), false)}
                          </span>
                        ) : (
                          <span className="text-slate-700 dark:text-slate-300">
                            {formatWeightKg(row.chenhLechKg, false)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-2.5 whitespace-nowrap">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-1 text-[11px] font-mono font-bold">
                            <span className={getProgressTextClass(row.tienDoPct)}>
                              {row.tienDoPct.toFixed(1)}%
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-industrial-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${getProgressColorClass(
                                row.tienDoPct
                              )}`}
                              style={{ width: `${Math.min(100, row.tienDoPct)}%` }}
                            />
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ReportDrilldownTicketsModal
        isOpen={Boolean(liveSelectedRow)}
        onClose={() => setSelectedRow(null)}
        title={`Lịch Sử Phiếu Cân Của Lệnh ${liveSelectedRow?.command.code || ''}`}
        subtitle={`Kế hoạch: ${formatWeightKg(liveSelectedRow?.keHoachKg)} | Thực cân trong kỳ: ${formatWeightKg(
          liveSelectedRow?.thucCanKg
        )} | Tiến độ: ${liveSelectedRow?.tienDoPct.toFixed(1)}%`}
        tickets={liveSelectedRow?.tickets || []}
      />
    </div>
  );
};
