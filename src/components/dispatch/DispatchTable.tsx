import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { OrderTrip, DispatchOrder, Command, OrderStatusFilter } from '../../types';
import { useStore } from '../../store/dispatchStore';
import { formatKgNumber, formatWeight, formatWeightKg } from '../../utils/formatters';
import { Authorize } from '../common/Authorize';
import { Printer, Eye, ChevronDown, X, Truck, Plus, Pencil } from 'lucide-react';

/**
 * ============================================================================
 * BẢNG ĐIỀU PHỐI — THÀNH PHẦN DÙNG CHUNG
 * ============================================================================
 * 1. Thành phần bảng phẳng 1 hàng / 1 Lệnh cho `DispatchOrderListView.tsx`:
 *    - `DispatchOrderFlatTableHead`
 *    - `DispatchOrderFlatRow`
 *    - `OrderVehiclesPopover` (Portal `position: fixed` cho lệnh >= 3 xe)
 * 2. Thành phần bảng chuyến xe giữ lại cho `DispatchTableView.tsx` (khi bật
 *    cờ `SHOW_DISPATCH_TABLE_VIEW = true` trong `src/config/features.ts`).
 */

// ============================================================================
// PHẦN 1: BẢNG PHẲNG 1 HÀNG / 1 LỆNH (ĐIỀU PHỐI GHÉP LỆNH MỚI)
// ============================================================================

export const ORDER_FLAT_TABLE_COL_SPAN = 8;
export const ORDER_FLAT_TABLE_MIN_WIDTH = 'min-w-[1060px]';

function getDispatchOperationBadge(op?: string): string {
  const lower = (op || '').toLowerCase();
  if (lower.includes('nhập')) {
    return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800';
  }
  if (lower.includes('xuất')) {
    return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800';
  }
  if (lower.includes('nội bộ')) {
    return 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800';
  }
  return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-industrial-800 dark:text-slate-300 dark:border-industrial-700';
}

function getDispatchOperationLabel(op?: string): string {
  if (!op) return 'Vận chuyển';
  if (op === 'Vận chuyển nội bộ') return 'Nội bộ';
  return op;
}

function getTripWeighStatus(trip: OrderTrip): {
  dotClass: string;
  label: string;
} {
  const hasFirst = trip.firstWeight !== undefined && trip.firstWeight !== null && trip.firstWeight > 0;
  const hasSecondOrNet =
    (trip.secondWeight !== undefined && trip.secondWeight !== null && trip.secondWeight > 0) ||
    (trip.netWeight !== undefined && trip.netWeight !== null && trip.netWeight > 0);

  if (hasSecondOrNet || trip.step === 'COMPLETED') {
    return {
      dotClass: 'bg-emerald-500',
      label: 'Hoàn tất 2 lần cân',
    };
  }
  if (hasFirst) {
    return {
      dotClass: 'bg-amber-500',
      label: 'Đã cân lần 1',
    };
  }
  return {
    dotClass: 'bg-slate-400 dark:bg-slate-500',
    label: 'Chưa cân',
  };
}

export const DispatchOrderFlatTableHead: React.FC = () => (
  <thead>
    <tr className="border-b border-slate-300 dark:border-industrial-800 divide-x divide-slate-300 dark:divide-industrial-800 bg-slate-100/90 dark:bg-industrial-950 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
      <th className="px-4 py-3 text-center w-12 min-w-[48px] whitespace-nowrap">STT</th>
      <th className="px-4 py-3 w-px min-w-[115px] whitespace-nowrap">Mã Lệnh</th>
      <th className="px-4 py-3 min-w-[165px] max-w-[230px] whitespace-nowrap">Khách Hàng / Đối Tác</th>
      <th className="px-4 py-3 min-w-[110px] max-w-[155px] whitespace-nowrap">Mặt Hàng</th>
      <th className="px-4 py-3 w-px min-w-[105px] text-center whitespace-nowrap">Nghiệp Vụ</th>
      <th className="px-4 py-3 w-full min-w-[280px] text-center whitespace-nowrap">Biển Số Xe</th>
      <th className="px-4 py-3 w-px min-w-[155px] text-right whitespace-nowrap">Sản Lượng (kg)</th>
      <th className="px-4 py-3 w-px min-w-[195px] text-center whitespace-nowrap">Thao Tác</th>
    </tr>
  </thead>
);

export interface PopoverAnchorRect {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

interface OrderVehiclesPopoverProps {
  orderCode: string;
  commandCode?: string;
  trips: OrderTrip[];
  anchorRect: PopoverAnchorRect;
  onClose: () => void;
  onOpenTicket: (trip: OrderTrip) => void;
  onSelectTrip: (trip: OrderTrip) => void;
}

/**
 * Popup sổ xuống danh sách toàn bộ xe của một lệnh (>= 3 xe).
 * Render qua `createPortal(..., document.body)` với `position: fixed` để không
 * bị cắt bởi `overflow-x-auto` của bảng. Tự đóng khi click ngoài / Esc / cuộn bảng.
 */
export const OrderVehiclesPopover: React.FC<OrderVehiclesPopoverProps> = ({
  orderCode,
  commandCode,
  trips,
  anchorRect,
  onClose,
  onOpenTicket,
  onSelectTrip,
}) => {
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (popoverRef.current?.contains(target)) return;
      if (target.closest('[data-popover-ignore="true"]')) {
        onClose();
        return;
      }
      if (target.closest('[data-vehicle-popover-trigger="true"]')) return;
      onClose();
    };

    const handleScroll = (e: Event) => {
      const target = e.target as Node | null;
      if (target && popoverRef.current?.contains(target)) {
        return;
      }
      onClose();
    };

    const handleResize = () => onClose();

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleResize);
    };
  }, [onClose]);

  if (typeof document === 'undefined') return null;

  const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const viewportH = typeof window !== 'undefined' ? window.innerHeight : 800;
  const popoverWidth = Math.min(540, viewportW - 24);
  const margin = 12;

  const clampedLeft = Math.max(
    margin,
    Math.min(anchorRect.left, viewportW - popoverWidth - margin)
  );
  const spaceBelow = viewportH - anchorRect.bottom;
  const placeAbove = spaceBelow < 320 && anchorRect.top > spaceBelow;
  const fixedTop = placeAbove ? anchorRect.top - 6 : anchorRect.bottom + 6;

  return createPortal(
    <div
      ref={popoverRef}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      style={{
        left: `${clampedLeft}px`,
        top: `${fixedTop}px`,
        width: `${popoverWidth}px`,
        transform: placeAbove ? 'translateY(-100%)' : 'none',
      }}
      className="fixed z-[95] rounded-xl bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-700 shadow-2xl overflow-hidden text-xs"
      role="dialog"
      aria-label={`Danh sách xe thuộc lệnh ${commandCode || orderCode}`}
    >
      {/* Header Popup */}
      <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-industrial-950 border-b border-slate-200 dark:border-industrial-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Truck className="w-4 h-4 text-amber-500 shrink-0" />
          <span className="font-mono font-bold text-amber-600 dark:text-amber-400 truncate">
            {commandCode || orderCode}
          </span>
          {commandCode && commandCode !== orderCode && (
            <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500 truncate hidden sm:inline">
              ({orderCode})
            </span>
          )}
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300 border border-amber-200 dark:border-amber-800 whitespace-nowrap">
            {trips.length} xe
          </span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-industrial-800 transition shrink-0"
          title="Đóng danh sách (Esc)"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Danh sách xe cuộn mượt */}
      <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-industrial-800">
        {trips.length === 0 ? (
          <div className="px-4 py-6 text-center text-xs text-slate-400 dark:text-slate-500">
            Lệnh này hiện chưa có phương tiện nào được ghép.
          </div>
        ) : (
          trips.map((trip, idx) => {
          const weighStatus = getTripWeighStatus(trip);
          return (
            <div
              key={trip.id}
              className="px-3.5 py-2.5 hover:bg-slate-50/90 dark:hover:bg-industrial-800/50 transition-colors flex items-center justify-between gap-3"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-[11px] text-slate-400 w-5 text-center shrink-0">
                    {idx + 1}
                  </span>
                  <span
                    className="inline-flex items-center gap-1.5 font-mono font-bold text-xs text-industrial-900 dark:text-white bg-slate-100 dark:bg-industrial-800 px-2 py-0.5 rounded border border-slate-200 dark:border-industrial-700 whitespace-nowrap"
                    title={weighStatus.label}
                  >
                    <span className={`w-2 h-2 rounded-full shrink-0 ${weighStatus.dotClass}`} />
                    {trip.plateNumber}
                  </span>
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate">
                    {trip.driverName || 'Tài xế vãng lai'}
                  </span>
                </div>

                <div className="pl-7 font-mono text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span>
                    #1: <b className="text-slate-700 dark:text-slate-200">{formatWeight(trip.firstWeight)}</b>
                  </span>
                  <span className="text-slate-300 dark:text-industrial-700">|</span>
                  <span>
                    #2: <b className="text-slate-700 dark:text-slate-200">{formatWeight(trip.secondWeight)}</b>
                  </span>
                  <span className="text-slate-300 dark:text-industrial-700">|</span>
                  <span>
                    Hàng:{' '}
                    <b
                      className={
                        trip.netWeight !== undefined && trip.netWeight !== null
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }
                    >
                      {formatWeight(trip.netWeight)}
                    </b>
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <Authorize form="Frm_WeighingTicket" action="baoCao" mode="disable">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenTicket(trip);
                      onClose();
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-industrial-800 transition"
                    title="In phiếu cân"
                  >
                    <Printer className="w-4 h-4" />
                  </button>
                </Authorize>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectTrip(trip);
                    onClose();
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-industrial-800 transition"
                  title="Xem chi tiết / Gỡ xe"
                >
                  <Eye className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })
        )}
      </div>
    </div>,
    document.body
  );
};

interface DispatchOrderFlatRowProps {
  index: number;
  order: DispatchOrder;
  commands: Command[];
  orderTrips: OrderTrip[];
  statusFilter: OrderStatusFilter;
  isPopoverOpen: boolean;
  onTogglePopover: (order: DispatchOrder, anchorRect: PopoverAnchorRect) => void;
  onSelectTrip: (trip: OrderTrip) => void;
  onAttachVehicle: (orderId: string) => void;
  onCompleteOrder: (order: DispatchOrder) => void;
  onEditOrder?: (order: DispatchOrder) => void;
}

/**
 * Một hàng duy nhất cho mỗi Lệnh điều phối (`OrderGroup`) trên bảng phẳng:
 *   STT | MÃ LỆNH | KHÁCH HÀNG / ĐỐI TÁC | MẶT HÀNG | NGHIỆP VỤ | BIỂN SỐ XE | SẢN LƯỢNG (KG) | THAO TÁC
 */
export const DispatchOrderFlatRow: React.FC<DispatchOrderFlatRowProps> = ({
  index,
  order,
  commands,
  orderTrips,
  statusFilter,
  isPopoverOpen,
  onTogglePopover,
  onSelectTrip,
  onAttachVehicle,
  onCompleteOrder,
  onEditOrder,
}) => {
  const matchedCommands = order.commandIds
    .filter((id) => typeof id === 'string' && id.trim().length > 0)
    .map((id) => commands.find((c) => Boolean(c.id) && String(c.id).trim() === String(id).trim()))
    .filter((c): c is Command => Boolean(c));

  const primaryCmd = matchedCommands[0];
  const commandCodeText =
    matchedCommands.length > 0
      ? matchedCommands.map((c) => c.code).join(', ')
      : order.code;

  const customerText =
    [...new Set(matchedCommands.map((c) => c.customer?.trim()).filter(Boolean))].join(', ') || '---';

  const materialText =
    [...new Set(matchedCommands.map((c) => c.material?.trim()).filter(Boolean))].join(', ') || '---';

  const opType = primaryCmd?.type;
  const opLabel = getDispatchOperationLabel(opType);

  // Tổng sản lượng đã cân (kg) & định mức (kg)
  const completedFromCommands = matchedCommands.reduce((sum, c) => sum + (c.completedWeight ?? 0), 0);
  const weighedKg = Math.max(order.weighedTons ?? 0, completedFromCommands);
  const targetKg = matchedCommands.reduce((sum, c) => sum + (c.targetWeight ?? 0), 0);

  // Đo chiều rộng khả dụng thực tế của ô Biển Số Xe bằng ResizeObserver
  // để hiển thị tối đa trên 1 hàng ngang duy nhất, tự thu gọn phần dư vào +N xe ▾.
  const vehiclesCellRef = useRef<HTMLDivElement | null>(null);
  const moreBtnRef = useRef<HTMLButtonElement | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(() =>
    typeof window !== 'undefined'
      ? Math.max(280, Math.min(960, window.innerWidth - 960))
      : 680
  );

  useEffect(() => {
    const el = vehiclesCellRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    const updateWidth = (rawWidth: number) => {
      const nextWidth = Math.round(rawWidth);
      if (nextWidth > 0) {
        setContainerWidth((prev) => (prev === nextWidth ? prev : nextWidth));
      }
    };

    updateWidth(el.clientWidth);

    const observer = new ResizeObserver((entries) => {
      const measured = entries[0]?.contentRect.width || el.clientWidth;
      updateWidth(measured);
    });

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const singleRowNoOverflow = Math.max(2, Math.floor((containerWidth + 6) / 112));
  const singleRowWithOverflow = Math.max(2, Math.floor((containerWidth - 82 + 6) / 112));
  const shouldCollapse = orderTrips.length > singleRowNoOverflow;
  const visibleTrips = shouldCollapse
    ? orderTrips.slice(0, singleRowWithOverflow)
    : orderTrips;
  const remainingCount = shouldCollapse
    ? Math.max(0, orderTrips.length - visibleTrips.length)
    : 0;
  const isEditableRow = statusFilter === 'ACTIVE' && order.status !== 'COMPLETED' && Boolean(onEditOrder);

  const handleRowTogglePopover = (fallbackEl: HTMLElement) => {
    const anchorEl = moreBtnRef.current ?? vehiclesCellRef.current ?? fallbackEl;
    const rect = anchorEl.getBoundingClientRect();
    onTogglePopover(order, {
      top: rect.top,
      bottom: rect.bottom,
      left: rect.left,
      right: rect.right,
    });
  };

  return (
    <tr
      data-vehicle-popover-trigger="true"
      onClick={(e) => handleRowTogglePopover(e.currentTarget)}
      title="Bấm vào dòng để xem toàn bộ danh sách xe của lệnh này"
      className={`cursor-pointer divide-x divide-slate-300/90 dark:divide-industrial-800/75 transition-colors ${
        isPopoverOpen
          ? 'bg-amber-50/75 dark:bg-amber-950/30'
          : 'hover:bg-amber-50/55 dark:hover:bg-amber-950/20'
      }`}
    >
      {/* 1. STT */}
      <td className="px-4 py-3 align-middle text-center font-mono text-slate-400 w-12 min-w-[48px] whitespace-nowrap">
        {index + 1}
      </td>

      {/* 2. MÃ LỆNH */}
      <td className="px-4 py-3 align-middle w-px min-w-[115px] whitespace-nowrap">
        <span
          className="inline-flex items-center gap-1 font-mono font-bold text-amber-600 dark:text-amber-400"
          title={primaryCmd ? `${commandCodeText} (${order.code})` : order.code}
        >
          <span>{commandCodeText}</span>
          {isEditableRow && (
            <button
              type="button"
              data-popover-ignore="true"
              onClick={(e) => {
                e.stopPropagation();
                onEditOrder?.(order);
              }}
              title="Chỉnh sửa điều phối & thông tin lệnh"
              className="inline-flex items-center justify-center p-1 rounded hover:bg-amber-100 dark:hover:bg-amber-900/60 text-slate-400 hover:text-amber-600 dark:text-slate-500 dark:hover:text-amber-400 transition-colors shrink-0"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}
        </span>
      </td>

      {/* 3. KHÁCH HÀNG / ĐỐI TÁC */}
      <td className="px-4 py-3 align-middle font-medium text-industrial-900 dark:text-white min-w-[165px] max-w-[230px]">
        <div className="line-clamp-2 break-words" title={customerText}>
          {customerText}
        </div>
      </td>

      {/* 4. MẶT HÀNG */}
      <td className="px-4 py-3 align-middle font-semibold text-slate-700 dark:text-slate-200 min-w-[110px] max-w-[155px]">
        <div className="line-clamp-2 break-words" title={materialText}>
          {materialText}
        </div>
      </td>

      {/* 5. NGHIỆP VỤ */}
      <td className="px-4 py-3 align-middle text-center w-px min-w-[105px] whitespace-nowrap">
        <span
          className={`inline-block whitespace-nowrap text-[10px] font-bold px-2 py-0.5 rounded-full border ${getDispatchOperationBadge(opType)}`}
          title={opType || opLabel}
        >
          {opLabel}
        </span>
      </td>

      {/* 6. BIỂN SỐ XE */}
      <td className="px-4 py-3 align-middle w-full min-w-[280px]">
        <div ref={vehiclesCellRef} className="w-full min-w-0">
          {orderTrips.length === 0 ? (
            <span className="text-[11px] italic text-slate-400 dark:text-slate-500 whitespace-nowrap">
              Chưa có xe
            </span>
          ) : (
            <div className="flex flex-nowrap items-center gap-1.5">
              {visibleTrips.map((trip) => {
                const weighStatus = getTripWeighStatus(trip);
                return (
                  <button
                    key={trip.id}
                    type="button"
                    data-popover-ignore="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectTrip(trip);
                    }}
                    className="inline-flex shrink-0 items-center gap-1.5 font-mono font-bold text-xs text-industrial-900 dark:text-white bg-slate-100 dark:bg-industrial-800 hover:bg-amber-50 dark:hover:bg-amber-950/50 px-2 py-0.5 rounded border border-slate-300 dark:border-industrial-700 hover:border-amber-400 dark:hover:border-amber-600 transition whitespace-nowrap"
                    title={`${trip.plateNumber} · ${trip.driverName || 'Tài xế vãng lai'} · ${weighStatus.label} (#1: ${formatWeight(trip.firstWeight)} | #2: ${formatWeight(trip.secondWeight)} | Hàng: ${formatWeight(trip.netWeight)}) — Bấm để xem chi tiết`}
                  >
                    <span className={`w-2 h-2 rounded-full shrink-0 ${weighStatus.dotClass}`} />
                    <span>{trip.plateNumber}</span>
                  </button>
                );
              })}

              {remainingCount > 0 && (
                <button
                  ref={moreBtnRef}
                  type="button"
                  data-vehicle-popover-trigger="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    const rect = e.currentTarget.getBoundingClientRect();
                    onTogglePopover(order, {
                      top: rect.top,
                      bottom: rect.bottom,
                      left: rect.left,
                      right: rect.right,
                    });
                  }}
                  aria-expanded={isPopoverOpen}
                  className={`inline-flex shrink-0 items-center gap-1 font-bold text-[11px] px-2 py-0.5 rounded border transition whitespace-nowrap ${
                    isPopoverOpen
                      ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                      : 'bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/80'
                  }`}
                  title={`Xem toàn bộ ${orderTrips.length} xe của lệnh ${commandCodeText}`}
                >
                  <span>+{remainingCount} xe</span>
                  <ChevronDown className={`w-3 h-3 transition-transform ${isPopoverOpen ? 'rotate-180' : ''}`} />
                </button>
              )}
            </div>
          )}
        </div>
      </td>

      {/* 7. SẢN LƯỢNG (KG) */}
      <td className="px-4 py-3 align-middle text-right font-mono w-px min-w-[155px] whitespace-nowrap">
        <span className="font-bold text-emerald-600 dark:text-emerald-400">
          {formatKgNumber(weighedKg)}
        </span>
        <span className="text-slate-400 dark:text-slate-500"> / </span>
        <span className="font-semibold text-slate-700 dark:text-slate-300">
          {targetKg > 0 ? formatWeightKg(targetKg, true) : '0 kg'}
        </span>
      </td>

      {/* 8. THAO TÁC */}
      <td className="px-4 py-3 align-middle text-center w-px min-w-[195px] whitespace-nowrap">
        {statusFilter === 'ACTIVE' && order.status !== 'COMPLETED' ? (
          <div className="inline-flex items-center justify-center gap-1.5">
            <button
              type="button"
              data-popover-ignore="true"
              onClick={(e) => {
                e.stopPropagation();
                onAttachVehicle(order.id);
              }}
              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-industrial-800 hover:bg-slate-200 dark:hover:bg-industrial-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-industrial-700 transition whitespace-nowrap"
              title="Bổ sung thêm xe vào lệnh này"
            >
              <Plus className="w-3 h-3" />
              <span>Bổ sung xe</span>
            </button>
            <button
              type="button"
              data-popover-ignore="true"
              disabled={!order.id || order.commandIds.length === 0}
              onClick={(e) => {
                e.stopPropagation();
                onCompleteOrder(order);
              }}
              className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm transition whitespace-nowrap disabled:opacity-40"
              title="Hoàn tất toàn bộ lệnh điều phối này"
            >
              Hoàn tất lệnh
            </button>
          </div>
        ) : (
          <span className="text-[11px] italic text-slate-400 dark:text-slate-500">
            Đã kết thúc
          </span>
        )}
      </td>
    </tr>
  );
};

// ============================================================================
// PHẦN 2: THÀNH PHẦN BẢNG CHUYẾN XE CŨ (GIỮ LẠI CHO DispatchTableView.tsx)
// ============================================================================

/** Tổng số cột của bảng danh sách chuyến xe */
export const DISPATCH_TABLE_COL_SPAN = 5;

/** Độ rộng tối thiểu của bảng danh sách chuyến xe */
export const DISPATCH_TABLE_MIN_WIDTH = 'min-w-[720px]';

/** Header cột dùng cho DispatchTableView */
export const DispatchTableHead: React.FC = () => (
  <thead>
    <tr className="border-b border-slate-200 dark:border-industrial-800 bg-slate-50 dark:bg-industrial-950 text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">
      <th className="p-3 w-48 whitespace-nowrap">Biển Số Xe & Lái Xe</th>
      <th className="p-3 whitespace-nowrap">Lệnh & Mặt Hàng</th>
      <th className="p-3 w-36 whitespace-nowrap">Nghiệp Vụ</th>
      <th className="p-3 w-52 text-center whitespace-nowrap">Số Cân (Lần 1 / 2 / Hàng)</th>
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
 * Một HÀNG XE (1 chuyến) trong bảng danh sách chuyến xe — gồm 5 cột trên 1 hàng ngang:
 *   1. Biển số xe & Lái xe
 *   2. Lệnh & Mặt hàng
 *   3. Nghiệp vụ
 *   4. Số cân (Lần 1 / 2 / Hàng)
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
        </div>
        <div className="font-bold text-industrial-900 dark:text-white truncate max-w-[260px] xl:max-w-[380px]" title={primaryCommand?.material}>
          {primaryCommand?.material || '---'}
        </div>
      </td>

      {/* 3. Nghiệp vụ */}
      <td className="p-2.5 align-middle whitespace-nowrap">
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getDispatchOperationBadge(primaryCommand?.type)}`}>
          {getDispatchOperationLabel(primaryCommand?.type)}
        </span>
      </td>

      {/* 4. Số cân (Lần 1 / 2 / Hàng) — nguồn: dbo.Weighing ghép theo BIỂN SỐ XE */}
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
                : 'Chưa chốt hàng'}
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
