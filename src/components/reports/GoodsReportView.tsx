import React, { useMemo, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Package, Scale, Award, Truck } from 'lucide-react';
import { WeighingReportItem } from '../../services/reportApi';
import { formatWeightKg } from '../../utils/formatters';
import {
  exportRowsToExcel,
  getDefaultReportDates,
  isInboundOp,
  isOutboundOp,
  normalizeTextKey,
} from './reportUtils';
import { usePeriodWeighings } from './usePeriodWeighings';
import { ReportPrintHeader, ReportPrintSignature, ReportToolbar } from './ReportToolbar';
import { ReportDrilldownTicketsModal } from './ReportDrilldownTicketsModal';

interface GoodsAggregateRow {
  key: string;
  tenHangHoa: string;
  soLuotCan: number;
  nhapKg: number;
  xuatKg: number;
  tongKg: number;
  tbChuyenKg: number;
  tyTrongPct: number;
  tickets: WeighingReportItem[];
}

export const GoodsReportView: React.FC = () => {
  const { todayStr, thirtyDaysAgoStr } = useMemo(() => getDefaultReportDates(), []);
  const [tuNgay, setTuNgay] = useState<string>(thirtyDaysAgoStr);
  const [denNgay, setDenNgay] = useState<string>(todayStr);
  const [search, setSearch] = useState<string>('');
  const [selectedRow, setSelectedRow] = useState<GoodsAggregateRow | null>(null);

  const { items: rawItems, loading, refresh } = usePeriodWeighings(tuNgay, denNgay);

  const goodsRows = useMemo<GoodsAggregateRow[]>(() => {
    const map = new Map<
      string,
      {
        tenHangHoa: string;
        soLuotCan: number;
        nhapKg: number;
        xuatKg: number;
        tongKg: number;
        tickets: WeighingReportItem[];
      }
    >();

    for (const it of rawItems) {
      const displayName = (it.hangHoa || '').trim() || 'Vật tư tổng hợp';
      const key = normalizeTextKey(displayName);
      const netKg = it.khoiLuongNet || 0;
      const entry = map.get(key) ?? {
        tenHangHoa: displayName,
        soLuotCan: 0,
        nhapKg: 0,
        xuatKg: 0,
        tongKg: 0,
        tickets: [],
      };

      entry.soLuotCan += 1;
      if (isInboundOp(it.nghiepVu)) entry.nhapKg += netKg;
      else if (isOutboundOp(it.nghiepVu)) entry.xuatKg += netKg;
      entry.tongKg += netKg;
      entry.tickets.push(it);
      map.set(key, entry);
    }

    const q = search.trim().toLowerCase();
    const filtered = Array.from(map.entries())
      .filter(([, v]) => !q || v.tenHangHoa.toLowerCase().includes(q))
      .sort((a, b) => b[1].tongKg - a[1].tongKg);

    const grandTotalKg = filtered.reduce((sum, [, v]) => sum + v.tongKg, 0);

    return filtered.map(([key, v]) => ({
      key,
      tenHangHoa: v.tenHangHoa,
      soLuotCan: v.soLuotCan,
      nhapKg: Math.round(v.nhapKg * 100) / 100,
      xuatKg: Math.round(v.xuatKg * 100) / 100,
      tongKg: Math.round(v.tongKg * 100) / 100,
      tbChuyenKg: v.soLuotCan > 0 ? Math.round((v.tongKg / v.soLuotCan) * 100) / 100 : 0,
      tyTrongPct: grandTotalKg > 0 ? Math.round((v.tongKg / grandTotalKg) * 1000) / 10 : 0,
      tickets: v.tickets,
    }));
  }, [rawItems, search]);

  const totalNetKg = useMemo(
    () => goodsRows.reduce((sum, r) => sum + r.tongKg, 0),
    [goodsRows]
  );
  const totalTrips = useMemo(
    () => goodsRows.reduce((sum, r) => sum + r.soLuotCan, 0),
    [goodsRows]
  );
  const topGoods = goodsRows[0] ?? null;

  const liveSelectedRow = useMemo(() => {
    if (!selectedRow) return null;
    return goodsRows.find((r) => r.key === selectedRow.key) ?? selectedRow;
  }, [goodsRows, selectedRow]);

  const handleExportExcel = async () => {
    if (goodsRows.length === 0) {
      alert('Không có dữ liệu hàng hóa để xuất Excel.');
      return;
    }

    const headers = [
      'STT',
      'Tên Hàng Hóa',
      'Số Lượt Cân',
      'KL Hàng Nhập (kg)',
      'KL Hàng Xuất (kg)',
      'Tổng Khối Lượng (kg)',
      'TB / Chuyến (kg)',
      'Tỷ Trọng (%)',
    ];

    const rows: (string | number)[][] = goodsRows.map((r, idx) => [
      idx + 1,
      r.tenHangHoa,
      r.soLuotCan,
      Number(r.nhapKg.toFixed(2)),
      Number(r.xuatKg.toFixed(2)),
      Number(r.tongKg.toFixed(2)),
      Number(r.tbChuyenKg.toFixed(2)),
      Number(r.tyTrongPct.toFixed(1)),
    ]);

    const totalNhap = goodsRows.reduce((s, r) => s + r.nhapKg, 0);
    const totalXuat = goodsRows.reduce((s, r) => s + r.xuatKg, 0);
    rows.push([
      'TỔNG CỘNG',
      `${goodsRows.length} mặt hàng`,
      totalTrips,
      Number(totalNhap.toFixed(2)),
      Number(totalXuat.toFixed(2)),
      Number(totalNetKg.toFixed(2)),
      totalTrips > 0 ? Number((totalNetKg / totalTrips).toFixed(2)) : 0,
      100,
    ]);

    await exportRowsToExcel({
      headers,
      rows,
      colWidths: [8, 34, 14, 18, 18, 22, 18, 14],
      sheetName: 'BaoCaoHangHoa',
      filePrefix: 'BaoCao_HangHoa',
    });
  };

  return (
    <div className="space-y-4">
      <ReportPrintHeader
        reportHeading="BÁO CÁO TỔNG HỢP SẢN LƯỢNG THEO HÀNG HÓA"
        tuNgay={tuNgay}
        denNgay={denNgay}
        filterSummary={search.trim() ? `Từ khóa: ${search.trim()}` : undefined}
      />

      <ReportToolbar
        title="Báo Cáo Theo Hàng Hóa"
        subtitle="Tổng hợp sản lượng nhập/xuất, số lượt cân và tỷ trọng từng loại vật tư trong kỳ"
        tuNgay={tuNgay}
        denNgay={denNgay}
        onChangeTuNgay={setTuNgay}
        onChangeDenNgay={setDenNgay}
        search={search}
        onChangeSearch={setSearch}
        searchPlaceholder="Tìm theo tên hàng hóa / vật tư..."
        onExportExcel={() => void handleExportExcel()}
        onRefresh={refresh}
        loading={loading}
      />

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-800 rounded-xl p-4 shadow-sm flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-bold uppercase text-slate-400">
              Tổng Mặt Hàng Phát Sinh
            </span>
            <p className="text-2xl font-black text-industrial-900 dark:text-white mt-1 font-mono">
              {goodsRows.length}
            </p>
            <span className="text-[11px] text-slate-500">Chủng loại vật tư</span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-amber-50 dark:bg-amber-950/60 flex items-center justify-center text-amber-500 shrink-0">
            <Package className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-800 rounded-xl p-4 shadow-sm flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-bold uppercase text-slate-400">
              Tổng Khối Lượng Hàng (kg)
            </span>
            <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 font-mono truncate">
              {formatWeightKg(totalNetKg, false)}{' '}
              <span className="text-xs font-bold">kg</span>
            </p>
            <span className="text-[11px] text-slate-500">Sản lượng thực cân (Net)</span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center text-emerald-500 shrink-0">
            <Scale className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-800 rounded-xl p-4 shadow-sm flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-bold uppercase text-slate-400">
              Mặt Hàng Chủ Lực
            </span>
            <p
              className="text-base font-black text-blue-600 dark:text-blue-400 mt-1 truncate"
              title={topGoods?.tenHangHoa || ''}
            >
              {topGoods ? topGoods.tenHangHoa : '---'}
            </p>
            <span className="text-[11px] font-mono text-slate-500">
              {topGoods ? formatWeightKg(topGoods.tongKg) : '0 kg'}
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center text-blue-500 shrink-0">
            <Award className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-800 rounded-xl p-4 shadow-sm flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-bold uppercase text-slate-400">Tổng Lượt Cân</span>
            <p className="text-2xl font-black text-industrial-900 dark:text-white mt-1 font-mono">
              {totalTrips}
            </p>
            <span className="text-[11px] text-slate-500">Phiếu cân hợp lệ trong kỳ</span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-purple-50 dark:bg-purple-950/60 flex items-center justify-center text-purple-500 shrink-0">
            <Truck className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Bảng tổng hợp theo Hàng hóa */}
      <div className="bg-white dark:bg-industrial-900 border border-slate-300/90 dark:border-industrial-800 rounded-xl shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-300/90 dark:border-industrial-800 flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-industrial-900 dark:text-white">
            Bảng Tổng Hợp Theo Hàng Hóa ({goodsRows.length} Mặt Hàng)
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 print:hidden">
            Bấm vào từng dòng để xem chi tiết phiếu cân
          </span>
        </div>

        <div className="overflow-x-auto w-full">
          <table className="w-full table-fixed min-w-[980px] text-left text-xs border-collapse">
            <colgroup>
              <col className="w-[6%] min-w-[56px]" />
              <col className="w-[24%] min-w-[200px]" />
              <col className="w-[10%] min-w-[95px]" />
              <col className="w-[14%] min-w-[130px]" />
              <col className="w-[14%] min-w-[130px]" />
              <col className="w-[15%] min-w-[140px]" />
              <col className="w-[11%] min-w-[110px]" />
              <col className="w-[16%] min-w-[140px]" />
            </colgroup>
            <thead>
              <tr className="bg-slate-100/90 dark:bg-industrial-950 border-b border-slate-300 dark:border-industrial-800 divide-x divide-slate-300 dark:divide-industrial-800 text-[11px] font-bold uppercase text-slate-600 dark:text-slate-400">
                <th className="py-3 px-2.5 text-center whitespace-nowrap">STT</th>
                <th className="py-3 px-3 whitespace-nowrap">Tên Hàng Hóa</th>
                <th className="py-3 px-3 text-center whitespace-nowrap">Số Lượt Cân</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  <span className="inline-flex items-center gap-1 justify-end">
                    <ArrowDownToLine className="w-3.5 h-3.5 text-blue-500" />
                    KL Hàng Nhập (kg)
                  </span>
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">
                  <span className="inline-flex items-center gap-1 justify-end">
                    <ArrowUpFromLine className="w-3.5 h-3.5 text-amber-500" />
                    KL Hàng Xuất (kg)
                  </span>
                </th>
                <th className="py-3 px-3 text-right text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                  Tổng Khối Lượng (kg)
                </th>
                <th className="py-3 px-3 text-right whitespace-nowrap">TB / Chuyến (kg)</th>
                <th className="py-3 px-3 text-center whitespace-nowrap">Tỷ Trọng (%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300/75 dark:divide-industrial-800">
              {goodsRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400 dark:text-slate-500">
                    {loading
                      ? 'Đang tổng hợp dữ liệu hàng hóa...'
                      : 'Không tìm thấy mặt hàng nào phát sinh lượt cân trong kỳ.'}
                  </td>
                </tr>
              ) : (
                goodsRows.map((row, idx) => (
                  <tr
                    key={row.key}
                    onClick={() => setSelectedRow(row)}
                    title={`Bấm để xem ${row.soLuotCan} phiếu cân của "${row.tenHangHoa}"`}
                    className="cursor-pointer divide-x divide-slate-300/90 dark:divide-industrial-800/75 hover:bg-amber-50/50 dark:hover:bg-industrial-800/60 transition-colors"
                  >
                    <td className="py-3 px-2.5 text-center font-mono text-slate-500 whitespace-nowrap">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-3" title={row.tenHangHoa}>
                      <span className="block font-bold text-[13px] text-industrial-900 dark:text-white truncate">
                        {row.tenHangHoa}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center font-mono font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      {row.soLuotCan}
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
                    <td className="py-3 px-3 text-right font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {formatWeightKg(row.tbChuyenKg, false)}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 rounded-full bg-slate-200 dark:bg-industrial-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-amber-500 transition-all"
                            style={{ width: `${Math.min(100, row.tyTrongPct)}%` }}
                          />
                        </div>
                        <span className="font-mono font-bold text-slate-700 dark:text-slate-200 w-11 text-right">
                          {row.tyTrongPct.toFixed(1)}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ReportPrintSignature />

      <ReportDrilldownTicketsModal
        isOpen={Boolean(liveSelectedRow)}
        onClose={() => setSelectedRow(null)}
        title={`Chi Tiết Phiếu Cân: ${liveSelectedRow?.tenHangHoa || ''}`}
        subtitle={`Kỳ báo cáo: ${tuNgay} đến ${denNgay} | Bấm vào từng phiếu để xem Tiến trình 4 bước`}
        tickets={liveSelectedRow?.tickets || []}
      />
    </div>
  );
};
