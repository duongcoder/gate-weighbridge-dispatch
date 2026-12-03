import React from 'react';
import { OrderTrip, WarehouseScanLog } from '../../types';
import { useStore } from '../../store/dispatchStore';
import { Modal } from '../common/Modal';
import { formatDateTime } from '../../utils/formatters';
import {
  QrCode,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Warehouse,
  PackageCheck,
  MapPin,
  Clock,
  FileText,
  Truck,
} from 'lucide-react';

export interface WarehouseScanHistoryContext {
  plateNumber: string;
  driverName?: string;
  commandCode?: string;
  material?: string;
  weighTicketNo?: string;
  commandDepot?: string | null;
  warehouseScanLogs?: WarehouseScanLog[];
}

interface WarehouseScanHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  trip?: OrderTrip | null;
  context?: WarehouseScanHistoryContext | null;
  focusStepCode?: 'WAREHOUSE_IN' | 'WAREHOUSE_OUT' | null;
}

function getDirectionBadge(direction: string) {
  if (direction === 'WAREHOUSE_IN') {
    return {
      label: 'Vào kho',
      icon: Warehouse,
      cls: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/70 dark:text-sky-300 dark:border-sky-800',
    };
  }
  if (direction === 'WAREHOUSE_OUT') {
    return {
      label: 'Ra kho',
      icon: PackageCheck,
      cls: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/70 dark:text-indigo-300 dark:border-indigo-800',
    };
  }
  return {
    label: 'Quét kho',
    icon: QrCode,
    cls: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-industrial-800 dark:text-slate-300 dark:border-industrial-700',
  };
}

function renderValidationBadge(log: WarehouseScanLog) {
  if (log.isValid === true) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-950/80 dark:text-emerald-300 dark:border-emerald-800 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5" />
        Đúng kho ({log.rawFlag || '1'})
      </span>
    );
  }
  if (log.isValid === false) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-300 dark:bg-rose-950/90 dark:text-rose-300 dark:border-rose-700 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5" />
        Nhầm kho ({log.rawFlag || '0'})
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200 dark:bg-industrial-800 dark:text-slate-400 dark:border-industrial-700 whitespace-nowrap">
      <HelpCircle className="w-3.5 h-3.5" />
      Chưa gắn cờ
    </span>
  );
}

export const WarehouseScanHistoryModal: React.FC<WarehouseScanHistoryModalProps> = ({
  isOpen,
  onClose,
  trip,
  context,
  focusStepCode,
}) => {
  const { orders, commands } = useStore();

  const resolved = React.useMemo<WarehouseScanHistoryContext | null>(() => {
    if (context) return context;
    if (!trip) return null;
    const parentOrder = orders.find((o) => o.id === trip.orderId);
    const primaryCommand = parentOrder?.commandIds.length
      ? commands.find((c) => c.id === parentOrder.commandIds[0])
      : undefined;
    return {
      plateNumber: trip.plateNumber,
      driverName: trip.driverName,
      commandCode: primaryCommand?.code || parentOrder?.code,
      material: primaryCommand?.material,
      weighTicketNo: trip.weighTicketNo,
      commandDepot: trip.commandDepot,
      warehouseScanLogs: trip.warehouseScanLogs,
    };
  }, [context, trip, orders, commands]);

  if (!resolved) return null;

  const logs = resolved.warehouseScanLogs ?? [];
  const wrongCount = logs.filter((l) => l.isValid === false).length;
  const validCount = logs.filter((l) => l.isValid === true).length;
  const expectedDepot =
    resolved.commandDepot ||
    logs.find((l) => l.expectedWarehouseName)?.expectedWarehouseName ||
    'Chưa chỉ định kho trên lệnh';

  const focusLabel =
    focusStepCode === 'WAREHOUSE_IN'
      ? 'Bước 2: Vào kho'
      : focusStepCode === 'WAREHOUSE_OUT'
      ? 'Bước 3: Ra kho'
      : 'Vào / Ra kho';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2">
          <QrCode className="w-5 h-5 text-amber-500" />
          <span>Lịch Sử Quét QR Kho — Xe {resolved.plateNumber}</span>
        </div>
      }
      subtitle={`${focusLabel}${resolved.weighTicketNo ? ` · Phiếu cân: ${resolved.weighTicketNo}` : ''}${
        resolved.commandCode ? ` · Lệnh: ${resolved.commandCode}` : ''
      }`}
      maxWidth="4xl"
    >
      <div className="space-y-4">
        {/* Thông tin xe, phiếu/lệnh & tổng quan kiểm soát kho */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-industrial-950 border border-slate-200 dark:border-industrial-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <span className="text-slate-400 flex items-center gap-1">
              <Truck className="w-3.5 h-3.5 text-amber-500" />
              Phương tiện & Lái xe
            </span>
            <div className="mt-1 font-mono font-black text-sm text-industrial-900 dark:text-white">
              {resolved.plateNumber}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {resolved.driverName || '---'}
            </div>
          </div>

          <div>
            <span className="text-slate-400 flex items-center gap-1">
              <FileText className="w-3.5 h-3.5 text-amber-500" />
              Phiếu cân & Hàng hóa
            </span>
            <div className="mt-1 font-mono font-bold text-amber-600 dark:text-amber-400">
              {resolved.weighTicketNo || resolved.commandCode || '---'}
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate" title={resolved.material}>
              {resolved.material || '---'}
            </div>
          </div>

          <div>
            <span className="text-slate-400 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-sky-500" />
              Kho chỉ định theo lệnh
            </span>
            <div className="mt-1 font-bold text-industrial-900 dark:text-white">
              {expectedDepot}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Đối chiếu với SetInput.Name
            </div>
          </div>

          <div className="flex flex-col justify-between">
            <span className="text-slate-400">Tổng hợp kiểm soát QR</span>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-md font-mono font-bold bg-slate-200/80 dark:bg-industrial-800 text-slate-800 dark:text-slate-200">
                {logs.length} lượt quét
              </span>
              {wrongCount > 0 ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold bg-rose-100 text-rose-700 border border-rose-300 dark:bg-rose-950/80 dark:text-rose-300 dark:border-rose-700">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {wrongCount} lần nhầm kho
                </span>
              ) : logs.length > 0 ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold bg-emerald-100 text-emerald-700 border border-emerald-300 dark:bg-emerald-950/80 dark:text-emerald-300 dark:border-emerald-800">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {validCount > 0 ? `${validCount} lần đúng kho` : 'Hợp lệ'}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {/* Bảng danh sách các lần quét QR vào/ra kho */}
        {logs.length === 0 ? (
          <div className="py-12 px-4 text-center rounded-xl border border-dashed border-slate-300 dark:border-industrial-700 bg-slate-50/50 dark:bg-industrial-950/40">
            <QrCode className="w-10 h-10 mx-auto text-slate-300 dark:text-industrial-700 mb-2" />
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
              Chưa ghi nhận lượt quét QR vào/ra kho cho chuyến xe này
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
              Dữ liệu sẽ tự động cập nhật khi xe quẹt QR tại đầu đọc kho trong bảng dbo.InOut.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-industrial-800 overflow-hidden bg-white dark:bg-industrial-900">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs min-w-[700px]">
                <thead>
                  <tr className="bg-slate-50 dark:bg-industrial-950 border-b border-slate-200 dark:border-industrial-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="p-3 w-14 text-center">Lần</th>
                    <th className="p-3">Loại sự kiện / Đầu đọc</th>
                    <th className="p-3">Thời gian quét</th>
                    <th className="p-3">Số phiếu & Biển số</th>
                    <th className="p-3 text-center">Kết quả kiểm soát</th>
                    <th className="p-3">Ghi chú</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-industrial-800">
                  {logs.map((log, index) => {
                    const dir = getDirectionBadge(log.direction);
                    const DirIcon = dir.icon;
                    const isWrong = log.isValid === false;

                    return (
                      <tr
                        key={`${log.inOutId}-${index}`}
                        className={
                          isWrong
                            ? 'bg-rose-50/85 dark:bg-rose-950/35 hover:bg-rose-100/70 dark:hover:bg-rose-950/50 transition-colors'
                            : 'hover:bg-slate-50/80 dark:hover:bg-industrial-800/50 transition-colors'
                        }
                      >
                        <td className="p-3 text-center font-mono font-bold text-slate-500 dark:text-slate-400">
                          #{index + 1}
                        </td>
                        <td className="p-3">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold ${dir.cls}`}>
                              <DirIcon className="w-3 h-3" />
                              {dir.label}
                            </span>
                            <span className="font-bold text-industrial-900 dark:text-white">
                              {log.warehouseName}
                            </span>
                          </div>
                          {log.readerId !== undefined && log.readerId !== null && (
                            <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                              Id_Input #{log.readerId} · InOut #{log.inOutId}
                            </div>
                          )}
                        </td>
                        <td className="p-3 font-mono text-slate-700 dark:text-slate-200 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            <span>{log.scanTime ? formatDateTime(log.scanTime) : '---'}</span>
                          </div>
                        </td>
                        <td className="p-3 font-mono">
                          <div className="font-bold text-amber-600 dark:text-amber-400">
                            {log.ticketNo || '---'}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {log.plate || resolved.plateNumber}
                          </div>
                        </td>
                        <td className="p-3 text-center">
                          {renderValidationBadge(log)}
                        </td>
                        <td className="p-3 text-slate-600 dark:text-slate-300 max-w-[200px]">
                          {log.note || <span className="text-slate-400 italic">---</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="flex justify-end pt-2 border-t border-slate-200 dark:border-industrial-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-industrial-800 hover:bg-slate-200 dark:hover:bg-industrial-700 text-slate-700 dark:text-slate-200 transition"
          >
            Đóng
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default WarehouseScanHistoryModal;
