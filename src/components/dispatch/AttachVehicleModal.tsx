import React, { useState, useEffect } from 'react';
import { useStore } from '../../store/dispatchStore';
import { Modal } from '../common/Modal';
import { Truck } from 'lucide-react';

interface AttachVehicleModalProps {
  isOpen: boolean;
  onClose: () => void;
  orderId: string | null;
}

export const AttachVehicleModal: React.FC<AttachVehicleModalProps> = ({
  isOpen,
  onClose,
  orderId,
}) => {
  const { orders, trips, commands, vehicles, attachVehicleToOrder } = useStore();
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSelectedVehicleId('');
      setIsSubmitting(false);
    }
  }, [isOpen, orderId]);

  const order = orderId ? orders.find((o) => o.id === orderId) : undefined;
  const activeVehIdsInOrder = new Set(
    order
      ? trips
          .filter(
            (t) =>
              t.orderId === order.id &&
              t.step !== 'COMPLETED' &&
              t.isHistoricalRound !== true
          )
          .map((t) => String(t.vehicleId))
      : []
  );

  const availableVehicles = vehicles
    .filter(
      (v) =>
        !activeVehIdsInOrder.has(String(v.id)) &&
        (v.status === 'Rảnh (Idle)' || v.status === 'Đang trong trạm (In-Station)')
    )
    .sort((a, b) => {
      const aIdle = a.status === 'Rảnh (Idle)' ? 0 : 1;
      const bIdle = b.status === 'Rảnh (Idle)' ? 0 : 1;
      return aIdle - bIdle;
    });

  if (!order) return null;

  const handleAttach = () => {
    if (isSubmitting) return;
    if (!selectedVehicleId) {
      alert('Vui lòng chọn 1 xe.');
      return;
    }
    setIsSubmitting(true);
    attachVehicleToOrder(order.id, selectedVehicleId);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2">
          <Truck className="w-5 h-5 text-amber-500" />
          <span>Bổ Sung Xe Vào Lệnh: {order.code}</span>
        </div>
      }
      subtitle="Thêm phương tiện mới tham gia vận chuyển trong cùng lệnh điều phối"
      maxWidth="md"
    >
      <div className="space-y-4">
        <p className="text-xs text-slate-500">
          Chọn một phương tiện đang rảnh để cấp lốt vào trạm theo lệnh <b>{order.code}</b>:
        </p>

        <div className="max-h-60 overflow-y-auto space-y-2">
          {availableVehicles.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-400">
              Không còn xe rảnh. Hãy hoàn tất chuyến xe khác hoặc thêm xe mới.
            </div>
          ) : (
            availableVehicles.map((veh) => {
              const isSelected = selectedVehicleId === veh.id;
              return (
                <div
                  key={veh.id}
                  onClick={() => setSelectedVehicleId(veh.id)}
                  className={`p-3 rounded-lg border cursor-pointer transition ${
                    isSelected
                      ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 ring-1 ring-amber-500'
                      : 'border-slate-200 dark:border-industrial-800 hover:border-slate-300'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-black text-sm text-industrial-900 dark:text-white">
                        {veh.plateNumber}
                      </span>
                      {veh.status !== 'Rảnh (Idle)' && (() => {
                        const otherOrderIds = new Set(
                          trips
                            .filter(
                              (t) =>
                                String(t.vehicleId) === String(veh.id) &&
                                t.orderId !== order.id &&
                                t.step !== 'COMPLETED' &&
                                t.isHistoricalRound !== true
                            )
                            .map((t) => t.orderId)
                        );
                        const otherCodes = orders
                          .filter((o) => o.status === 'ACTIVE' && otherOrderIds.has(o.id))
                          .flatMap((o) =>
                            o.commandIds.map(
                              (cId) => commands.find((c) => c.id === cId)?.code || `CMD-${cId}`
                            )
                          );
                        return (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                            {otherCodes.length > 0
                              ? `Đang chạy ${Array.from(new Set(otherCodes)).join(', ')}`
                              : 'Đang trong trạm'}
                          </span>
                        );
                      })()}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Lái xe: {veh.driverName} ({veh.driverPhone || '---'})
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-industrial-800">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-industrial-800 rounded"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={!selectedVehicleId || isSubmitting}
            onClick={handleAttach}
            className="px-4 py-1.5 text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white rounded shadow disabled:opacity-50"
          >
            Thêm Xe Vào Lệnh
          </button>
        </div>
      </div>
    </Modal>
  );
};
