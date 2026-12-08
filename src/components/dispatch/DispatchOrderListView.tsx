import React, { useState } from 'react';
import { DispatchOrder, OrderTrip, OrderStatusFilter } from '../../types';
import { useStore } from '../../store/dispatchStore';
import {
  DispatchOrderFlatTableHead,
  DispatchOrderFlatRow,
  OrderVehiclesPopover,
  PopoverAnchorRect,
  ORDER_FLAT_TABLE_COL_SPAN,
  ORDER_FLAT_TABLE_MIN_WIDTH,
} from './DispatchTable';

interface DispatchOrderListViewProps {
  orders: DispatchOrder[];
  onOpenWeighing: (trip: OrderTrip) => void;
  onOpenTicket: (trip: OrderTrip) => void;
  onSelectTrip: (trip: OrderTrip) => void;
  onAttachVehicle: (orderId: string) => void;
  /** Chế độ lọc đang chọn: ACTIVE (Đang chạy) / COMPLETED (Hoàn thành) */
  statusFilter: OrderStatusFilter;
  /** Nhãn trạng thái lệnh đang lọc (Đang chạy / Hoàn thành) — dùng cho thông báo rỗng */
  statusLabel?: string;
}

/**
 * ============================================================================
 * BẢNG PHẲNG 1 HÀNG / 1 LỆNH — TAB ĐIỀU PHỐI GHÉP LỆNH
 * ============================================================================
 * Mỗi lệnh điều phối hiển thị trọn vẹn trên 1 hàng duy nhất, đồng bộ phong cách
 * bảng "Bảng Kê Nhật Ký Cân Xe Chi Tiết" bên tab Báo Cáo:
 *   STT | MÃ LỆNH | KHÁCH HÀNG / ĐỐI TÁC | MẶT HÀNG | NGHIỆP VỤ |
 *   BIỂN SỐ XE (tối đa 2 badge + nút "+N xe ▾" mở Portal Popup) |
 *   SẢN LƯỢNG (KG) | THAO TÁC
 */
export const DispatchOrderListView: React.FC<DispatchOrderListViewProps> = ({
  orders,
  statusFilter,
  statusLabel,
  onOpenTicket,
  onSelectTrip,
  onAttachVehicle,
}) => {
  const { trips, commands, completeOrder } = useStore();
  const [popoverState, setPopoverState] = useState<{
    orderId: string;
    anchorRect: PopoverAnchorRect;
  } | null>(null);

  const getOrderTrips = (order: DispatchOrder): OrderTrip[] => {
    if (!order.id) return [];
    const allOrderTrips = trips.filter((t) => Boolean(t.orderId) && t.orderId === order.id);
    if (statusFilter === 'ACTIVE') {
      const activeTrips = allOrderTrips.filter((t) => t.step !== 'COMPLETED' && t.isHistoricalRound !== true);
      const seenVehicles = new Set<string>();
      return activeTrips.filter((t) => {
        const key = String(t.vehicleId ?? '').trim() || String(t.plateNumber ?? '').trim();
        if (!key) return true;
        if (seenVehicles.has(key)) return false;
        seenVehicles.add(key);
        return true;
      });
    }
    return order.status === 'COMPLETED'
      ? allOrderTrips
      : allOrderTrips.filter((t) => t.isHistoricalRound === true || t.step === 'COMPLETED');
  };

  const handleTogglePopover = (order: DispatchOrder, anchorRect: PopoverAnchorRect) => {
    setPopoverState((prev) =>
      prev?.orderId === order.id ? null : { orderId: order.id, anchorRect }
    );
  };

  const handleCompleteOrder = (order: DispatchOrder) => {
    if (!order?.id || !order.commandIds || order.commandIds.length === 0) {
      alert('Không xác định được mã lệnh hợp lệ để hoàn tất.');
      return;
    }

    const validCommandIds = order.commandIds
      .map((id) => String(id ?? '').trim())
      .filter((id) => id.length > 0 && !isNaN(Number(id)) && Number(id) > 0);
    if (validCommandIds.length === 0) {
      alert('Mã lệnh không hợp lệ, không thể hoàn tất.');
      return;
    }

    const primaryCmdCode = validCommandIds
      .map((id) => commands.find((c) => Boolean(c.id) && String(c.id).trim() === id)?.code)
      .filter(Boolean)
      .join(', ');
    const displayLabel = primaryCmdCode || order.code;
    if (window.confirm(`Hoàn tất toàn bộ các chuyến của lệnh ${displayLabel}?`)) {
      setPopoverState(null);
      completeOrder(order.id);
    }
  };

  const activePopoverOrder = popoverState
    ? orders.find((o) => o.id === popoverState.orderId) || null
    : null;
  const activePopoverTrips = activePopoverOrder ? getOrderTrips(activePopoverOrder) : [];
  const activePopoverCommandCode = activePopoverOrder
    ? activePopoverOrder.commandIds
        .map((id) => commands.find((c) => c.id === id)?.code)
        .filter(Boolean)
        .join(', ')
    : undefined;

  return (
    <div className="bg-white dark:bg-industrial-900 rounded-xl border border-slate-200 dark:border-industrial-800 shadow-sm overflow-hidden">
      <div className="overflow-x-auto w-full">
        <table className={`w-full text-left border-collapse text-xs ${ORDER_FLAT_TABLE_MIN_WIDTH}`}>
          <DispatchOrderFlatTableHead />

          <tbody className="divide-y divide-slate-100 dark:divide-industrial-800/80">
            {orders.length === 0 ? (
              <tr>
                <td colSpan={ORDER_FLAT_TABLE_COL_SPAN} className="p-8 text-center text-slate-400 dark:text-slate-500">
                  Không tìm thấy lệnh điều phối nào ở trạng thái «{statusLabel || 'Đang chạy'}» phù hợp với từ khóa tìm kiếm.
                </td>
              </tr>
            ) : (
              orders.map((order, idx) => (
                <DispatchOrderFlatRow
                  key={order.id}
                  index={idx}
                  order={order}
                  commands={commands}
                  orderTrips={getOrderTrips(order)}
                  statusFilter={statusFilter}
                  isPopoverOpen={popoverState?.orderId === order.id}
                  onTogglePopover={handleTogglePopover}
                  onSelectTrip={onSelectTrip}
                  onAttachVehicle={onAttachVehicle}
                  onCompleteOrder={handleCompleteOrder}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      {popoverState && activePopoverOrder && activePopoverTrips.length > 0 && (
        <OrderVehiclesPopover
          orderCode={activePopoverOrder.code}
          commandCode={activePopoverCommandCode || undefined}
          trips={activePopoverTrips}
          anchorRect={popoverState.anchorRect}
          onClose={() => setPopoverState(null)}
          onOpenTicket={onOpenTicket}
          onSelectTrip={onSelectTrip}
        />
      )}
    </div>
  );
};
