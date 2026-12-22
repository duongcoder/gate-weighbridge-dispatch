import React, { useState, useMemo } from 'react';
import { CheckpointCode, OrderTrip, TripStepCode, TripTimelineStep, WarehouseScanLog } from '../../types';
import { useStore } from '../../store/dispatchStore';
import { orderApi } from '../../services/orderApi';
import { Modal } from '../common/Modal';
import { formatDateTime } from '../../utils/formatters';
import {
  QrCode,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  MapPin,
  Clock,
  FileText,
  Truck,
  Plus,
  Loader2,
  UserCheck,
} from 'lucide-react';
import {
  Step2WarehouseIcon,
  Step4SecurityGateIcon,
  Step5PortIcon,
} from '../common/TripStepIcons';

export interface WarehouseScanHistoryContext {
  plateNumber: string;
  driverName?: string;
  commandCode?: string;
  material?: string;
  weighTicketNo?: string;
  commandDepot?: string | null;
  partnerLabel?: string | null;
  steps?: TripTimelineStep[];
  warehouseScanLogs?: WarehouseScanLog[];
}

interface WarehouseScanHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  trip?: OrderTrip | null;
  context?: WarehouseScanHistoryContext | null;
  focusStepCode?: TripStepCode | null;
  onScanRecorded?: () => void;
}

const CHECKPOINT_OPTIONS: { code: CheckpointCode; label: string; icon: React.FC<{ className?: string }>; cls: string }[] = [
  {
    code: 'KHO',
    label: 'Kho',
    icon: Step2WarehouseIcon,
    cls: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/70 dark:text-sky-300 dark:border-sky-800',
  },
  {
    code: 'CONG_BAO_VE',
    label: 'Cổng (Bảo vệ)',
    icon: Step4SecurityGateIcon,
    cls: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/70 dark:text-indigo-300 dark:border-indigo-800',
  },
  {
    code: 'CANG',
    label: 'Cảng',
    icon: Step5PortIcon,
    cls: 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/70 dark:text-cyan-300 dark:border-cyan-800',
  },
];

function resolveNextIncompleteCheckpoint(
  steps?: TripTimelineStep[],
  logs?: WarehouseScanLog[]
): CheckpointCode {
  const ordered: CheckpointCode[] = ['KHO', 'CONG_BAO_VE', 'CANG'];
  if (steps && steps.length === 5) {
    for (const cp of ordered) {
      const s = steps.find((item) => item.stepCode === cp);
      if (s && s.status !== 'COMPLETED') return cp;
    }
    return 'KHO';
  }
  const doneCodes = new Set((logs ?? []).map((l) => resolveCheckpointCode(l)));
  for (const cp of ordered) {
    if (!doneCodes.has(cp)) return cp;
  }
  return 'KHO';
}

function getInitialSelectedCheckpoint(
  focusStepCode?: TripStepCode | null,
  steps?: TripTimelineStep[],
  logs?: WarehouseScanLog[]
): CheckpointCode {
  if (focusStepCode === 'KHO' || focusStepCode === 'CONG_BAO_VE' || focusStepCode === 'CANG') {
    return focusStepCode;
  }
  return resolveNextIncompleteCheckpoint(steps, logs);
}
function resolveCheckpointCode(log: WarehouseScanLog): CheckpointCode {
  if (log.checkpointCode === 'CONG_BAO_VE' || log.direction === 'CONG_BAO_VE') return 'CONG_BAO_VE';
  if (log.checkpointCode === 'CANG' || log.direction === 'CANG') return 'CANG';
  return 'KHO';
}

function getDirectionBadge(log: WarehouseScanLog) {
  if (log.direction === 'WAREHOUSE_IN') {
    return {
      label: 'Kho (Vào)',
      icon: Step2WarehouseIcon,
      cls: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/70 dark:text-sky-300 dark:border-sky-800',
    };
  }
  if (log.direction === 'WAREHOUSE_OUT') {
    return {
      label: 'Kho (Ra)',
      icon: Step2WarehouseIcon,
      cls: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/70 dark:text-indigo-300 dark:border-indigo-800',
    };
  }
  const cpCode = resolveCheckpointCode(log);
  const found = CHECKPOINT_OPTIONS.find((opt) => opt.code === cpCode) ?? CHECKPOINT_OPTIONS[0];
  return {
    label: log.checkpointLabel || found.label,
    icon: found.icon,
    cls: found.cls,
  };
}

function renderValidationBadge(log: WarehouseScanLog) {
  if (log.isValid === true) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-950/80 dark:text-emerald-300 dark:border-emerald-800 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5" />
        Hợp lệ ({log.rawFlag || '1'})
      </span>
    );
  }
  if (log.isValid === false) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-300 dark:bg-rose-950/90 dark:text-rose-300 dark:border-rose-700 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5" />
        Cảnh báo ({log.rawFlag || '0'})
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
  onScanRecorded,
}) => {
  const { orders, commands } = useStore();

  const resolved = useMemo<WarehouseScanHistoryContext | null>(() => {
    if (context) return context;
    if (!trip) return null;
    const parentOrder = orders.find((o) => o.id === trip.orderId);
    const primaryCommand = parentOrder?.commandIds.length
      ? commands.find((c) => c.id === parentOrder.commandIds[0])
      : undefined;
    const partnerLabel =
      [primaryCommand?.customer, trip.buyer, trip.seller]
        .filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx)
        .join(' — ') || undefined;
    return {
      plateNumber: trip.plateNumber,
      driverName: trip.driverName,
      commandCode: primaryCommand?.code || parentOrder?.code,
      material: primaryCommand?.material || trip.material,
      weighTicketNo: trip.weighTicketNo,
      commandDepot: trip.commandDepot,
      partnerLabel,
      steps: trip.timeline,
      warehouseScanLogs: trip.warehouseScanLogs,
    };
  }, [context, trip, orders, commands]);

  const initialCp = getInitialSelectedCheckpoint(
    focusStepCode,
    resolved?.steps,
    resolved?.warehouseScanLogs
  );
  const modalKey = `${isOpen}-${focusStepCode || 'ALL'}-${resolved?.weighTicketNo || ''}-${resolved?.plateNumber || ''}`;
  const [prevModalKey, setPrevModalKey] = useState<string>(modalKey);
  const [filterCp, setFilterCp] = useState<'ALL' | CheckpointCode>('ALL');
  const [selectedCp, setSelectedCp] = useState<CheckpointCode>(initialCp);
  const [scanNote, setScanNote] = useState<string>('');
  const [isValidFlag, setIsValidFlag] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [extraLogs, setExtraLogs] = useState<WarehouseScanLog[]>([]);

  if (prevModalKey !== modalKey) {
    setPrevModalKey(modalKey);
    if (isOpen) {
      setSelectedCp(initialCp);
      setFilterCp('ALL');
      setScanNote('');
      setIsValidFlag(true);
      setFormError(null);
      setExtraLogs([]);
    }
  }

  const allLogs = useMemo<WarehouseScanLog[]>(() => {
    const base = resolved?.warehouseScanLogs ?? [];
    if (extraLogs.length === 0) return base;
    const seen = new Set(base.map((l) => l.inOutId));
    return [...base, ...extraLogs.filter((l) => !seen.has(l.inOutId))];
  }, [resolved?.warehouseScanLogs, extraLogs]);

  const filteredLogs = useMemo(() => {
    if (filterCp === 'ALL') return allLogs;
    return allLogs.filter((l) => resolveCheckpointCode(l) === filterCp);
  }, [allLogs, filterCp]);

  if (!resolved) return null;

  const wrongCount = allLogs.filter((l) => l.isValid === false).length;
  const validCount = allLogs.filter((l) => l.isValid === true).length;
  const expectedDepot =
    resolved.commandDepot ||
    allLogs.find((l) => l.expectedWarehouseName && resolveCheckpointCode(l) === 'KHO')?.expectedWarehouseName ||
    resolved.partnerLabel ||
    'Phiếu cân lẻ';

  const focusLabel =
    focusStepCode === 'TARE_WEIGH'
      ? 'Bước 1: Cân bì'
      : focusStepCode === 'KHO'
      ? 'Bước 2: Kho'
      : focusStepCode === 'GROSS_WEIGH'
      ? 'Bước 3: Cân tổng'
      : focusStepCode === 'CONG_BAO_VE'
      ? 'Bước 4: Cổng (Bảo vệ)'
      : focusStepCode === 'CANG'
      ? 'Bước 5: Cảng'
      : '3 Điểm kiểm soát (Kho · Cổng (Bảo vệ) · Cảng)';

  const handleRecordScan = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      const created = await orderApi.recordCheckpointScan({
        ticketNo: resolved.weighTicketNo || undefined,
        plate: resolved.plateNumber,
        checkpointCode: selectedCp,
        isValid: isValidFlag,
        note: scanNote.trim() || undefined,
      });
      setExtraLogs((prev) => [...prev, created]);
      setScanNote('');
      onScanRecorded?.();
    } catch {
      setFormError('Không ghi nhận được lượt quét điểm kiểm soát. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2">
          <QrCode className="w-5 h-5 text-amber-500" />
          <span>Lịch Sử Quét Điểm Kiểm Soát — Xe {resolved.plateNumber}</span>
        </div>
      }
      subtitle={`${focusLabel}${resolved.weighTicketNo ? ` · Phiếu cân: ${resolved.weighTicketNo}` : ''}${
        resolved.commandCode ? ` · Lệnh: ${resolved.commandCode}` : ''
      }`}
      maxWidth="4xl"
    >
      <div className="space-y-4">
        {/* Thông tin xe, phiếu/lệnh & tổng quan kiểm soát */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-industrial-950 border border-slate-200 dark:border-industrial-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <span className="text-slate-400 flex items-center gap-1">
              <Truck className="w-3.5 h-3.5 text-amber-500" />
              Phương tiện &amp; Lái xe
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
              Phiếu cân &amp; Hàng hóa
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
              Đối tác / Kho chỉ định
            </span>
            <div className="mt-1 font-bold text-industrial-900 dark:text-white truncate" title={expectedDepot}>
              {expectedDepot}
            </div>
          </div>

          <div className="flex flex-col justify-between">
            <span className="text-slate-400">Tổng hợp lượt quét</span>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-md font-mono font-bold bg-slate-200/80 dark:bg-industrial-800 text-slate-800 dark:text-slate-200">
                {allLogs.length} lượt quét
              </span>
              {wrongCount > 0 ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold bg-rose-100 text-rose-700 border border-rose-300 dark:bg-rose-950/80 dark:text-rose-300 dark:border-rose-700">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {wrongCount} cảnh báo
                </span>
              ) : allLogs.length > 0 ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold bg-emerald-100 text-emerald-700 border border-emerald-300 dark:bg-emerald-950/80 dark:text-emerald-300 dark:border-emerald-800">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {validCount > 0 ? `${validCount} hợp lệ` : 'Hợp lệ'}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {/* Ghi nhận nhanh điểm kiểm soát (Kho / Cổng (Bảo vệ) / Cảng) */}
        <form
          onSubmit={handleRecordScan}
          className="p-3.5 rounded-xl bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-800 space-y-2.5 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Ghi nhận xác nhận tại điểm kiểm soát
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {CHECKPOINT_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = selectedCp === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setSelectedCp(opt.code)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition ${
                      active
                        ? 'border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-600'
                        : 'border-slate-200 dark:border-industrial-700 bg-slate-50 dark:bg-industrial-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-industrial-700'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="text"
              value={scanNote}
              onChange={(e) => setScanNote(e.target.value)}
              maxLength={100}
              placeholder="Ghi chú xác nhận (không bắt buộc)..."
              className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-950 text-xs text-industrial-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/40"
            />
            <select
              value={isValidFlag ? '1' : '0'}
              onChange={(e) => setIsValidFlag(e.target.value === '1')}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-950 text-xs font-semibold text-industrial-900 dark:text-white"
            >
              <option value="1">Hợp lệ</option>
              <option value="0">Cảnh báo / Sai điểm</option>
            </select>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-white text-xs font-bold transition whitespace-nowrap"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              <span>Xác nhận lượt quét</span>
            </button>
          </div>
          {formError && <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">{formError}</p>}
        </form>

        {/* Bộ lọc theo điểm kiểm soát */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setFilterCp('ALL')}
            className={`px-2.5 py-1 rounded-lg border font-semibold transition ${
              filterCp === 'ALL'
                ? 'border-slate-900 bg-slate-900 text-white dark:border-amber-500 dark:bg-amber-500 dark:text-industrial-950'
                : 'border-slate-200 dark:border-industrial-700 bg-white dark:bg-industrial-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-industrial-800'
            }`}
          >
            Tất cả ({allLogs.length})
          </button>
          {CHECKPOINT_OPTIONS.map((opt) => {
            const count = allLogs.filter((l) => resolveCheckpointCode(l) === opt.code).length;
            const active = filterCp === opt.code;
            return (
              <button
                key={opt.code}
                type="button"
                onClick={() => setFilterCp(opt.code)}
                className={`px-2.5 py-1 rounded-lg border font-semibold transition ${
                  active
                    ? 'border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-600'
                    : 'border-slate-200 dark:border-industrial-700 bg-white dark:bg-industrial-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-industrial-800'
                }`}
              >
                {opt.label} ({count})
              </button>
            );
          })}
        </div>

        {/* Bảng danh sách các lần quét */}
        {filteredLogs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 px-4 text-center rounded-xl border border-dashed border-slate-300 dark:border-industrial-700 bg-slate-50/50 dark:bg-industrial-950/40">
            <QrCode className="w-10 h-10 text-slate-300 dark:text-industrial-700 mb-2.5" />
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
              Chưa ghi nhận lượt quét QR tại điểm kiểm soát cho chuyến xe này
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-industrial-800 overflow-hidden bg-white dark:bg-industrial-900">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs min-w-[720px]">
                <thead>
                  <tr className="bg-slate-50 dark:bg-industrial-950 border-b border-slate-200 dark:border-industrial-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="p-3 w-14 text-center">Lần</th>
                    <th className="p-3">Điểm kiểm soát</th>
                    <th className="p-3">Thời gian quét</th>
                    <th className="p-3">Số phiếu &amp; Biển số</th>
                    <th className="p-3 text-center">Kết quả</th>
                    <th className="p-3">Xác nhận &amp; Ghi chú</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-industrial-800">
                  {filteredLogs.map((log, index) => {
                    const dir = getDirectionBadge(log);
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
                            {log.warehouseName && log.warehouseName !== dir.label && (
                              <span className="font-bold text-industrial-900 dark:text-white">
                                {log.warehouseName}
                              </span>
                            )}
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
                        <td className="p-3 text-slate-600 dark:text-slate-300 max-w-[220px]">
                          {log.confirmedBy && (
                            <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-industrial-900 dark:text-white mr-2">
                              <UserCheck className="w-3 h-3 text-cyan-500" />
                              <span>{log.confirmedBy}</span>
                            </div>
                          )}
                          <div className="text-slate-600 dark:text-slate-300">
                            {log.note || <span className="text-slate-400 italic">---</span>}
                          </div>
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
