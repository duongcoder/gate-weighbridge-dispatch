import React, { useMemo, useState } from 'react';
import {
  Award,
  Building2,
  Scale,
  Truck,
  Users,
  FileSpreadsheet,
  Layers,
  FolderTree,
} from 'lucide-react';
import { WeighingReportItem } from '../../services/reportApi';
import { formatWeightKg } from '../../utils/formatters';
import {
  ExcelSheetSpec,
  STANDARD_TICKET_HEADERS,
  STANDARD_TICKET_NUMERIC_COLS,
  STANDARD_TICKET_SUM_COLS,
  exportWorkbookToExcel,
  formatDateTimeVN,
  getDefaultReportDates,
  isInboundOp,
  isOutboundOp,
  mapTicketToStandardRow,
  normalizeTextKey,
} from './reportUtils';
import { usePeriodWeighings } from './usePeriodWeighings';
import { ReportToolbar } from './ReportToolbar';
import { ExcelExportOption } from './ExcelExportDropdown';
import { ReportDrilldownTicketsModal } from './ReportDrilldownTicketsModal';

type PartnerRoleFilter = 'ALL' | 'BUYER' | 'SELLER';
type PartnerRoleLabel = 'Bên mua' | 'Bên bán' | 'Mua & Bán';

interface PartnerAggregateRow {
  key: string;
  tenDoiTac: string;
  vaiTro: PartnerRoleLabel;
  soChuyen: number;
  nhapKg: number;
  xuatKg: number;
  tongKg: number;
  giaoDichGanNhat: string;
  tickets: WeighingReportItem[];
}

export const PartnerReportView: React.FC = () => {
  const { todayStr, thirtyDaysAgoStr } = useMemo(() => getDefaultReportDates(), []);
  const [tuNgay, setTuNgay] = useState<string>(thirtyDaysAgoStr);
  const [denNgay, setDenNgay] = useState<string>(todayStr);
  const [roleFilter, setRoleFilter] = useState<PartnerRoleFilter>('ALL');
  const [search, setSearch] = useState<string>('');
  const [selectedRow, setSelectedRow] = useState<PartnerAggregateRow | null>(null);

  const { items: rawItems, loading, refresh } = usePeriodWeighings(tuNgay, denNgay);

  const partnerRows = useMemo<PartnerAggregateRow[]>(() => {
    const map = new Map<
      string,
      {
        tenDoiTac: string;
        asBuyer: Map<string, WeighingReportItem>;
        asSeller: Map<string, WeighingReportItem>;
        allTickets: Map<string, WeighingReportItem>;
      }
    >();

    const ensurePartner = (rawName: string) => {
      const displayName = rawName.trim();
      const key = normalizeTextKey(displayName);
      let entry = map.get(key);
      if (!entry) {
        entry = {
          tenDoiTac: displayName,
          asBuyer: new Map(),
          asSeller: new Map(),
          allTickets: new Map(),
        };
        map.set(key, entry);
      }
      return entry;
    };

    for (const it of rawItems) {
      const rawBuyer = (it.buyer || '').trim();
      const rawSeller = (it.seller || '').trim();
      const fallbackCust = !rawBuyer && !rawSeller ? (it.khachHang || '').trim() : '';

      const effectiveBuyer = rawBuyer || fallbackCust;
      if (effectiveBuyer) {
        const entry = ensurePartner(effectiveBuyer);
        entry.asBuyer.set(it.soPhieu, it);
        entry.allTickets.set(it.soPhieu, it);
      }

      if (rawSeller) {
        const entry = ensurePartner(rawSeller);
        entry.asSeller.set(it.soPhieu, it);
        entry.allTickets.set(it.soPhieu, it);
      }
    }

    const q = search.trim().toLowerCase();
    const list: PartnerAggregateRow[] = [];

    for (const [key, entry] of map.entries()) {
      if (q && !entry.tenDoiTac.toLowerCase().includes(q)) continue;

      if (roleFilter === 'BUYER' && entry.asBuyer.size === 0) continue;
      if (roleFilter === 'SELLER' && entry.asSeller.size === 0) continue;

      const activeMap =
        roleFilter === 'BUYER'
          ? entry.asBuyer
          : roleFilter === 'SELLER'
            ? entry.asSeller
            : entry.allTickets;

      const activeTickets = Array.from(activeMap.values()).sort(
        (a, b) => new Date(b.ngayGioCan).getTime() - new Date(a.ngayGioCan).getTime()
      );

      let nhapKg = 0;
      let xuatKg = 0;
      let tongKg = 0;
      for (const tk of activeTickets) {
        const netKg = tk.khoiLuongNet || 0;
        if (isInboundOp(tk.nghiepVu)) nhapKg += netKg;
        else if (isOutboundOp(tk.nghiepVu)) xuatKg += netKg;
        tongKg += netKg;
      }

      const vaiTro: PartnerRoleLabel =
        roleFilter === 'BUYER'
          ? 'Bên mua'
          : roleFilter === 'SELLER'
            ? 'Bên bán'
            : entry.asBuyer.size > 0 && entry.asSeller.size > 0
              ? 'Mua & Bán'
              : entry.asSeller.size > 0
                ? 'Bên bán'
                : 'Bên mua';

      list.push({
        key,
        tenDoiTac: entry.tenDoiTac,
        vaiTro,
        soChuyen: activeTickets.length,
        nhapKg: Math.round(nhapKg * 100) / 100,
        xuatKg: Math.round(xuatKg * 100) / 100,
        tongKg: Math.round(tongKg * 100) / 100,
        giaoDichGanNhat: activeTickets[0]?.ngayGioCan || '',
        tickets: activeTickets,
      });
    }

    return list.sort((a, b) => b.tongKg - a.tongKg);
  }, [rawItems, roleFilter, search]);

  // Tổng hợp KPI theo tập phiếu duy nhất thuộc các đối tác hiển thị để không đếm trùng phiếu vừa có Bên mua vừa có Bên bán
  const { totalUniqueKg, totalUniqueTrips } = useMemo(() => {
    const unique = new Map<string, WeighingReportItem>();
    for (const row of partnerRows) {
      for (const tk of row.tickets) {
        unique.set(tk.soPhieu, tk);
      }
    }
    const items = Array.from(unique.values());
    return {
      totalUniqueTrips: items.length,
      totalUniqueKg: items.reduce((sum, t) => sum + (t.khoiLuongNet || 0), 0),
    };
  }, [partnerRows]);

  const topPartner = partnerRows[0] ?? null;

  const liveSelectedRow = useMemo(() => {
    if (!selectedRow) return null;
    return partnerRows.find((r) => r.key === selectedRow.key) ?? selectedRow;
  }, [partnerRows, selectedRow]);

  const roleBadgeClass = (role: PartnerRoleLabel) => {
    if (role === 'Mua & Bán') {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800';
    }
    if (role === 'Bên bán') {
      return 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800';
    }
    return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800';
  };

  const [exporting, setExporting] = useState<boolean>(false);

  const filterRoleLabel =
    roleFilter === 'BUYER' ? 'Bên mua' : roleFilter === 'SELLER' ? 'Bên bán' : 'Tất cả đối tác';

  const runPartnerExport = async (mode: 'summary' | 'with-detail' | 'split') => {
    if (partnerRows.length === 0) {
      alert('Không có dữ liệu đối tác để xuất Excel.');
      return;
    }
    setExporting(true);
    try {
      const filterNote = [
        `Vai trò: ${filterRoleLabel}`,
        search.trim() ? `Từ khóa: "${search.trim()}"` : '',
      ]
        .filter(Boolean)
        .join(' | ');

      const summarySheet: ExcelSheetSpec = {
        sheetName: 'TongHop_DoiTac',
        title: 'BÁO CÁO ĐỐI SOÁT SẢN LƯỢNG THEO ĐỐI TÁC',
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
        rows: partnerRows.map((r, idx) => [
          idx + 1,
          r.tenDoiTac,
          r.vaiTro,
          r.soChuyen,
          Math.round(r.nhapKg),
          Math.round(r.xuatKg),
          Math.round(r.tongKg),
          r.giaoDichGanNhat ? formatDateTimeVN(r.giaoDichGanNhat) : '',
        ]),
        numericCols: { 0: '#,##0', 3: '#,##0', 4: '#,##0', 5: '#,##0', 6: '#,##0' },
        sumCols: [3, 4, 5, 6],
        summaryCells: {
          1: { value: `${partnerRows.length} đối tác (${totalUniqueTrips} phiếu duy nhất)` },
        },
      };

      if (mode === 'summary') {
        await exportWorkbookToExcel([summarySheet], 'BaoCao_DoiTac');
        return;
      }

      if (mode === 'with-detail') {
        const uniqueMap = new Map<string, WeighingReportItem>();
        for (const row of partnerRows) {
          for (const tk of row.tickets) uniqueMap.set(tk.soPhieu, tk);
        }
        const uniqueTickets = Array.from(uniqueMap.values()).sort(
          (a, b) => new Date(b.ngayGioCan).getTime() - new Date(a.ngayGioCan).getTime()
        );
        const detailSheet: ExcelSheetSpec = {
          sheetName: 'ChiTiet_PhieuCan',
          title: 'CHI TIẾT PHIẾU CÂN ĐỐI SOÁT THEO ĐỐI TÁC',
          tuNgay,
          denNgay,
          filterNote,
          headers: STANDARD_TICKET_HEADERS,
          rows: uniqueTickets.map(mapTicketToStandardRow),
          numericCols: STANDARD_TICKET_NUMERIC_COLS,
          sumCols: STANDARD_TICKET_SUM_COLS,
          summaryCells: { 1: { value: `${uniqueTickets.length} phiếu` } },
        };
        await exportWorkbookToExcel([summarySheet, detailSheet], 'BaoCao_DoiTac_KemChiTiet');
        return;
      }

      const splitSheets: ExcelSheetSpec[] = [
        summarySheet,
        ...partnerRows.map<ExcelSheetSpec>((r) => ({
          sheetName: r.tenDoiTac,
          title: `ĐỐI SOÁT PHIẾU CÂN ĐỐI TÁC: ${r.tenDoiTac} (${r.vaiTro})`,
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
      await exportWorkbookToExcel(splitSheets, 'BaoCao_DoiTac_TachSheet');
    } catch (err) {
      console.error('Lỗi xuất Excel Đối tác:', err);
      alert('Không thể xuất file Excel. Vui lòng thử lại.');
    } finally {
      setExporting(false);
    }
  };

  const exportOptions: ExcelExportOption[] = [
    {
      id: 'summary',
      label: '1. Xuất bảng tổng hợp Đối tác',
      icon: FileSpreadsheet,
      onSelect: () => runPartnerExport('summary'),
    },
    {
      id: 'with-detail',
      label: '2. Xuất kèm chi tiết phiếu cân',
      icon: Layers,
      onSelect: () => runPartnerExport('with-detail'),
    },
    {
      id: 'split',
      label: '3. Tách riêng từng Sheet theo Đối tác',
      icon: FolderTree,
      onSelect: () => runPartnerExport('split'),
    },
  ];

  const roleButtonClass = (active: boolean) =>
    `px-3 py-1.5 rounded-lg text-xs font-semibold border transition whitespace-nowrap ${
      active
        ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
        : 'bg-slate-50 dark:bg-industrial-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-industrial-700 hover:bg-slate-100 dark:hover:bg-industrial-800'
    }`;

  return (
    <div className="space-y-4">
      <ReportToolbar
        title="Báo Cáo Theo Đối Tác"
        subtitle="Theo dõi khối lượng giao nhận theo từng Khách hàng (Bên mua) & Nhà cung cấp (Bên bán)"
        tuNgay={tuNgay}
        denNgay={denNgay}
        onChangeTuNgay={setTuNgay}
        onChangeDenNgay={setDenNgay}
        search={search}
        onChangeSearch={setSearch}
        searchPlaceholder="Tìm tên đối tác / khách hàng / nhà cung cấp..."
        exportOptions={exportOptions}
        exportLoading={exporting}
        onRefresh={refresh}
        loading={loading}
        extraFilters={
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 mr-1">
              Vai trò:
            </span>
            <button
              type="button"
              onClick={() => setRoleFilter('ALL')}
              className={roleButtonClass(roleFilter === 'ALL')}
            >
              Tất cả đối tác
            </button>
            <button
              type="button"
              onClick={() => setRoleFilter('BUYER')}
              className={roleButtonClass(roleFilter === 'BUYER')}
            >
              Bên mua
            </button>
            <button
              type="button"
              onClick={() => setRoleFilter('SELLER')}
              className={roleButtonClass(roleFilter === 'SELLER')}
            >
              Bên bán
            </button>
          </div>
        }
      />

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-800 rounded-xl p-4 shadow-sm flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-bold uppercase text-slate-400">Tổng Số Đối Tác</span>
            <p className="text-2xl font-black text-industrial-900 dark:text-white mt-1 font-mono">
              {partnerRows.length}
            </p>
            <span className="text-[11px] text-slate-500">{filterRoleLabel}</span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-amber-50 dark:bg-amber-950/60 flex items-center justify-center text-amber-500 shrink-0">
            <Users className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-800 rounded-xl p-4 shadow-sm flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-bold uppercase text-slate-400">
              Tổng Khối Lượng Giao Nhận (kg)
            </span>
            <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 font-mono truncate">
              {formatWeightKg(totalUniqueKg, false)}{' '}
              <span className="text-xs font-bold">kg</span>
            </p>
            <span className="text-[11px] text-slate-500">Tổng sản lượng qua trạm</span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center text-emerald-500 shrink-0">
            <Scale className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-800 rounded-xl p-4 shadow-sm flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-bold uppercase text-slate-400">
              Đối Tác Sản Lượng Cao Nhất
            </span>
            <p
              className="text-base font-black text-blue-600 dark:text-blue-400 mt-1 truncate"
              title={topPartner?.tenDoiTac || ''}
            >
              {topPartner ? topPartner.tenDoiTac : '---'}
            </p>
            <span className="text-[11px] font-mono text-slate-500">
              {topPartner ? formatWeightKg(topPartner.tongKg) : '0 kg'}
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center text-blue-500 shrink-0">
            <Award className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-800 rounded-xl p-4 shadow-sm flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-bold uppercase text-slate-400">Tổng Lượt Xe</span>
            <p className="text-2xl font-black text-industrial-900 dark:text-white mt-1 font-mono">
              {totalUniqueTrips}
            </p>
            <span className="text-[11px] text-slate-500">Lượt cân phát sinh trong kỳ</span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-purple-50 dark:bg-purple-950/60 flex items-center justify-center text-purple-500 shrink-0">
            <Truck className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Bảng tổng hợp theo Đối tác */}
      <div className="bg-white dark:bg-industrial-900 border border-slate-300/90 dark:border-industrial-800 rounded-xl shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-300/90 dark:border-industrial-800 flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-industrial-900 dark:text-white flex items-center gap-2">
            <Building2 className="w-4 h-4 text-amber-500" />
            <span>Bảng Tổng Hợp Theo Đối Tác ({partnerRows.length} Đơn Vị)</span>
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 print:hidden">
            Bấm vào dòng đối tác để đối soát từng phiếu cân
          </span>
        </div>

        <div className="overflow-x-auto w-full">
          <table className="w-full table-fixed min-w-[1000px] text-left text-xs border-collapse">
            <colgroup>
              <col className="w-[6%] min-w-[56px]" />
              <col className="w-[27%] min-w-[220px]" />
              <col className="w-[11%] min-w-[105px]" />
              <col className="w-[9%] min-w-[90px]" />
              <col className="w-[12%] min-w-[120px]" />
              <col className="w-[12%] min-w-[120px]" />
              <col className="w-[13%] min-w-[130px]" />
              <col className="w-[14%] min-w-[140px]" />
            </colgroup>
            <thead>
              <tr className="bg-slate-100/90 dark:bg-industrial-950 border-b border-slate-300 dark:border-industrial-800 divide-x divide-slate-300 dark:divide-industrial-800 text-[11px] font-bold uppercase text-slate-600 dark:text-slate-400">
                <th className="py-3 px-2.5 text-center whitespace-nowrap">STT</th>
                <th className="py-3 px-3 whitespace-nowrap">Tên Đối Tác</th>
                <th className="py-3 px-2.5 text-center whitespace-nowrap">Vai Trò</th>
                <th className="py-3 px-2.5 text-center whitespace-nowrap">Số Chuyến</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">KL Nhập (kg)</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">KL Xuất (kg)</th>
                <th className="py-3 px-3 text-right text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                  Tổng Khối Lượng (kg)
                </th>
                <th className="py-3 px-3 text-center whitespace-nowrap">Giao Dịch Gần Nhất</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300/75 dark:divide-industrial-800">
              {partnerRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400 dark:text-slate-500">
                    {loading
                      ? 'Đang tổng hợp dữ liệu đối tác...'
                      : 'Không tìm thấy đối tác nào phù hợp với điều kiện lọc.'}
                  </td>
                </tr>
              ) : (
                partnerRows.map((row, idx) => (
                  <tr
                    key={row.key}
                    onClick={() => setSelectedRow(row)}
                    title={`Bấm để đối soát ${row.soChuyen} phiếu cân của "${row.tenDoiTac}"`}
                    className="cursor-pointer divide-x divide-slate-300/90 dark:divide-industrial-800/75 hover:bg-amber-50/50 dark:hover:bg-industrial-800/60 transition-colors"
                  >
                    <td className="py-3 px-2.5 text-center font-mono text-slate-500 whitespace-nowrap">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-3" title={row.tenDoiTac}>
                      <span className="block font-bold text-[13px] text-industrial-900 dark:text-white truncate">
                        {row.tenDoiTac}
                      </span>
                    </td>
                    <td className="py-3 px-2.5 text-center whitespace-nowrap">
                      <span
                        className={`inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${roleBadgeClass(row.vaiTro)}`}
                      >
                        {row.vaiTro}
                      </span>
                    </td>
                    <td className="py-3 px-2.5 text-center font-mono font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      {row.soChuyen}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-blue-700 dark:text-blue-400 whitespace-nowrap">
                      {formatWeightKg(row.nhapKg, false)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-amber-700 dark:text-amber-400 whitespace-nowrap">
                      {formatWeightKg(row.xuatKg, false)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-black text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      {formatWeightKg(row.tongKg, false)}
                    </td>
                    <td className="py-3 px-3 text-center font-mono text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {row.giaoDichGanNhat
                        ? `${new Date(row.giaoDichGanNhat).toLocaleDateString('vi-VN')} ${new Date(
                            row.giaoDichGanNhat
                          ).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`
                        : '---'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ReportDrilldownTicketsModal
        isOpen={Boolean(liveSelectedRow)}
        onClose={() => setSelectedRow(null)}
        title={`Đối Soát Phiếu Cân: ${liveSelectedRow?.tenDoiTac || ''}`}
        subtitle={`Vai trò: ${liveSelectedRow?.vaiTro || ''} | Kỳ: ${tuNgay} đến ${denNgay}`}
        tickets={liveSelectedRow?.tickets || []}
        highlightPartnerName={liveSelectedRow?.tenDoiTac}
      />
    </div>
  );
};
