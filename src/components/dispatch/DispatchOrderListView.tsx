import React, { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { DispatchOrder, OrderTrip, OrderStatusFilter } from '../../types';
import { useStore } from '../../store/dispatchStore';
import {
  DispatchOrderFlatTableColGroup,
  DispatchOrderFlatTableHead,
  DispatchOrderFlatRow,
  OrderVehiclesPopover,
  PopoverAnchorRect,
  ORDER_FLAT_TABLE_COL_SPAN,
  ORDER_FLAT_TABLE_MIN_WIDTH,
} from './DispatchTable';
import { EditDispatchModal } from './EditDispatchModal';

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
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  useEffect(() => {
    if (!saveToast) return;
    const timer = window.setTimeout(() => setSaveToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [saveToast]);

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
    <div className="space-y-3">
      {saveToast && (
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300 shadow-sm">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{saveToast}</span>
          </div>
          <button
            type="button"
            onClick={() => setSaveToast(null)}
            className="text-[11px] underline hover:no-underline"
          >
            Đóng
          </button>
        </div>
      )}

      <div className="bg-white dark:bg-industrial-900 rounded-xl border border-slate-300/90 dark:border-industrial-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto w-full">
          <table className={`w-full table-fixed text-left border-collapse text-xs ${ORDER_FLAT_TABLE_MIN_WIDTH}`}>
            <DispatchOrderFlatTableColGroup />
            <DispatchOrderFlatTableHead />

            <tbody className="divide-y divide-slate-300/75 dark:divide-industrial-800">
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
                    onEditOrder={
                      statusFilter === 'ACTIVE' && order.status !== 'COMPLETED'
                        ? (ord) => {
                            setPopoverState(null);
                            setEditingOrderId(ord.id);
                          }
                        : undefined
                    }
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

      <EditDispatchModal
        isOpen={Boolean(editingOrderId)}
        orderId={editingOrderId}
        onClose={() => setEditingOrderId(null)}
        onSaved={(msg) => setSaveToast(msg)}
      />
    </div>
  );
};
