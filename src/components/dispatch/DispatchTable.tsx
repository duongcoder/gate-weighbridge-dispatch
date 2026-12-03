import React from 'react';
import { OrderTrip } from '../../types';
import { useStore } from '../../store/dispatchStore';
import { formatWeight } from '../../utils/formatters';
import { Authorize } from '../common/Authorize';
import { Printer, Eye } from 'lucide-react';

/**
 * ============================================================================
 * BẢNG ĐIỀU PHỐI — THÀNH PHẦN DÙNG CHUNG
 * ============================================================================
 * Được dùng bởi cả 2 giao diện của tab Điều Phối Ghép Lệnh:
 *   1. `DispatchTableView.tsx`     — Bảng Danh Sách Xe (phẳng; tạm ẩn theo cờ
 *                                    `SHOW_DISPATCH_TABLE_VIEW`).
 *   2. `DispatchOrderListView.tsx` — Gộp Theo Lệnh (nhóm lệnh + danh sách xe).
 * Nhờ dùng chung nên 2 giao diện luôn đồng bộ style và 5 cột chuẩn.
 */

/** Tổng số cột của bảng Điều Phối Ghép Lệnh (5 cột gọn gàng) */
export const DISPATCH_TABLE_COL_SPAN = 5;

/** Độ rộng tối thiểu của bảng (đủ gọn để hiển thị trọn vẹn trên desktop không cuộn ngang) */
export const DISPATCH_TABLE_MIN_WIDTH = 'min-w-[720px]';

/** Header cột dùng chung cho mọi bảng điều phối */
export const DispatchTableHead: React.FC = () => (
  <thead>
    <tr className="border-b border-slate-200 dark:border-industrial-800 bg-slate-50 dark:bg-industrial-950 text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">
      <th className="p-3 w-48 whitespace-nowrap">Biển Số Xe & Lái Xe</th>
      <th className="p-3 whitespace-nowrap">Lệnh & Mặt Hàng</th>
      <th className="p-3 w-36 whitespace-nowrap">Nghiệp Vụ</th>
      <th className="p-3 w-52 text-center whitespace-nowrap">Số Cân (Lần 1 / 2 / Ròng)</th>
      <th className="p-3 w-28 text-right whitespace-nowrap">Xử Lý Nhanh</th>
    </tr>
  </thead>
);

interface TripTableRowProps {
  trip: OrderTrip;
  onOpenWeighing: (trip: OrderTrip) => void;
  onOpenTicket: (trip: OrderTrip) => void;
  onSelectTrip: (trip: OrderTrip) => void;
}

/**
 * Một HÀNG XE (1 chuyến) trong bảng điều phối — gồm 5 cột trên 1 hàng ngang:
 *   1. Biển số xe & Lái xe
 *   2. Lệnh & Mặt hàng
 *   3. Nghiệp vụ
 *   4. Số cân (Lần 1 / 2 / Ròng)
 *   5. Xử lý nhanh
 */
export const TripTableRow: React.FC<TripTableRowProps> = ({
  trip,
  onOpenTicket,
  onSelectTrip,
}) => {
  const { orders, commands } = useStore();

  const parentOrder = orders.find((o) => o.id === trip.orderId);
  const primaryCommand = parentOrder?.commandIds.length
    ? commands.find((c) => c.id === parentOrder.commandIds[0])
    : undefined;

  const handleTicketClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onOpenTicket(trip);
  };

  return (
    <tr
      onClick={() => onSelectTrip(trip)}
      className="hover:bg-amber-50/40 dark:hover:bg-industrial-800/60 transition-colors cursor-pointer group"
    >
      {/* 1. Biển số xe & Lái xe */}
      <td className="p-2.5 align-middle">
        <div className="flex items-center gap-2">
          <span className="font-mono font-black text-xs text-industrial-900 dark:text-white bg-slate-100 dark:bg-industrial-800 px-2 py-0.5 rounded border border-slate-300 dark:border-industrial-700 group-hover:border-amber-400 whitespace-nowrap">
            {trip.plateNumber}
          </span>
        </div>
        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5 max-w-[200px] xl:max-w-[260px]">
          {trip.driverName}
        </div>
      </td>

      {/* 2. Lệnh & Mặt hàng */}
      <td className="p-2.5 align-middle">
        <div className="flex items-center gap-1.5 font-mono text-[11px]">
          <span className="font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap">
            {parentOrder?.code || '---'}
          </span>
          <span className="text-[10px] text-slate-400">({parentOrder?.relationType})</span>
        </div>
        <div className="font-bold text-industrial-900 dark:text-white truncate max-w-[260px] xl:max-w-[380px]" title={primaryCommand?.material}>
          {primaryCommand?.material || '---'}
        </div>
      </td>

      {/* 3. Nghiệp vụ */}
      <td className="p-2.5 align-middle whitespace-nowrap">
        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-industrial-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-industrial-700">
          {primaryCommand?.type || 'Vận chuyển'}
        </span>
      </td>

      {/* 4. Số cân (Lần 1 / 2 / Ròng) — nguồn: dbo.Weighing ghép theo BIỂN SỐ XE */}
      <td className="p-2.5 align-middle text-center font-mono">
        <div className="text-[11px] space-y-0.5">
          {trip.weighTicketNo && (
            <div
              className="text-[10px] text-slate-400 truncate max-w-[160px] mx-auto"
              title={`Phiếu cân ${trip.weighTicketNo} — ${trip.weighDate ?? '--'} ${trip.weighTime ?? ''}`}
            >
              Phiếu {trip.weighTicketNo} · {trip.weighDate} {trip.weighTime}
            </div>
          )}
          <div className="text-slate-600 dark:text-slate-300 whitespace-nowrap">
            #1: <b>{formatWeight(trip.firstWeight)}</b> | #2: <b>{formatWeight(trip.secondWeight)}</b>
          </div>
          {trip.netWeight !== undefined ? (
            <div className="font-black text-emerald-600 dark:text-emerald-400 text-xs whitespace-nowrap">
              Hàng: {formatWeight(trip.netWeight)}
            </div>
          ) : (
            <div className="text-[10px] text-slate-400 italic whitespace-nowrap">
              {trip.firstWeight !== undefined || trip.secondWeight !== undefined
                ? 'Đã cân 1 lần'
                : 'Chưa chốt hàng ròng'}
            </div>
          )}
        </div>
      </td>

      {/* 5. Xử lý nhanh */}
      <td className="p-2.5 align-middle text-right whitespace-nowrap">
        <div className="flex items-center justify-end gap-1">
          {/* In phiếu */}
          <Authorize form="Frm_WeighingTicket" action="baoCao" mode="disable">
            <button
              type="button"
              onClick={handleTicketClick}
              className="p-1.5 rounded-lg text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-industrial-800 transition"
              title="In phiếu cân"
            >
              <Printer className="w-4 h-4" />
            </button>
          </Authorize>

          {/* Xem chi tiết */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectTrip(trip);
            }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-industrial-800 transition"
            title="Xem chi tiết chuyến xe"
          >
            <Eye className="w-4 h-4" />
          </button>
        </div>
      </td>
    </tr>
  );
};
