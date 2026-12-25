import React, { useState, useEffect } from 'react';
import { OrderTrip, TripTimelineStep } from '../../types';
import { useStore, buildDefaultTimeline } from '../../store/dispatchStore';
import { Modal } from '../common/Modal';
import { formatWeight, formatDateTime } from '../../utils/formatters';
import { buildImageViewUrl } from '../../services/reportApi';
import {
  Truck,
  Scale,
  Printer,
  UserMinus,
  FileText,
  Clock,
  MapPin,
  Camera,
  StickyNote,
  X,
  ZoomIn,
  Maximize2,
  AlertTriangle,
  QrCode,
  CheckCircle2,
  UserCheck,
} from 'lucide-react';
import {
  Step1TareWeighIcon,
  Step2WarehouseIcon,
  Step3GrossWeighIcon,
  Step4SecurityGateIcon,
  Step5PortIcon,
} from '../common/TripStepIcons';

interface TripDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  trip: OrderTrip | null;
  onOpenWeighing: (trip: OrderTrip) => void;
  onOpenTicket: (trip: OrderTrip) => void;
}

function getTimelineIcon(stepCode: TripTimelineStep['stepCode']) {
  switch (stepCode) {
    case 'TARE_WEIGH':
      return Step1TareWeighIcon;
    case 'KHO':
      return Step2WarehouseIcon;
    case 'GROSS_WEIGH':
      return Step3GrossWeighIcon;
    case 'CONG_BAO_VE':
      return Step4SecurityGateIcon;
    case 'CANG':
      return Step5PortIcon;
    default:
      return Clock;
  }
}

function isCheckpointStep(stepCode: TripTimelineStep['stepCode']): boolean {
  return stepCode === 'KHO' || stepCode === 'CONG_BAO_VE' || stepCode === 'CANG';
}

function getCheckpointLogLabel(log: { checkpointCode?: string; checkpointLabel?: string; direction?: string }) {
  if (log.checkpointLabel) return log.checkpointLabel;
  if (log.checkpointCode === 'CONG_BAO_VE' || log.direction === 'CONG_BAO_VE') return 'Cổng (Bảo vệ)';
  if (log.checkpointCode === 'CANG' || log.direction === 'CANG') return 'Cảng';
  if (log.direction === 'WAREHOUSE_IN') return 'Kho (Vào)';
  if (log.direction === 'WAREHOUSE_OUT') return 'Kho (Ra)';
  return 'Kho';
}

export const TripDetailModal: React.FC<TripDetailModalProps> = ({
  isOpen,
  onClose,
  trip,
  onOpenTicket,
}) => {
  const { orders, commands, vehicles, detachVehicleFromOrder } = useStore();
  const [zoomImage, setZoomImage] = useState<{ label: string; src: string } | null>(null);
  const [brokenPaths, setBrokenPaths] = useState<Set<string>>(new Set());

  const handleClose = () => {
    setZoomImage(null);
    setBrokenPaths(new Set());
    onClose();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && zoomImage) {
        setZoomImage(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomImage]);

  if (!trip) return null;

  const parentOrder = orders.find((o) => o.id === trip.orderId);
  const primaryCommand = parentOrder?.commandIds.length
    ? commands.find((c) => c.id === parentOrder.commandIds[0])
    : undefined;
  const vehicle = vehicles.find((v) => v.id === trip.vehicleId);

  const operationType = primaryCommand?.type || trip.operationType || '';
  const isInbound = operationType.toLowerCase().includes('nhập') || operationType.toLowerCase().includes('nhap');

  const steps: TripTimelineStep[] =
    trip.timeline && trip.timeline.length === 5
      ? trip.timeline
      : buildDefaultTimeline(trip);

  const currentStep = steps.find((s) => s.status === 'CURRENT');
  const khoStep = steps.find((s) => s.stepCode === 'KHO');
  const khoIsError = khoStep?.status === 'ERROR';
  const khoIsCorrected = khoStep?.status === 'CORRECTED';
  const completedCount = steps.filter(
    (s) => s.status === 'COMPLETED' || s.status === 'CORRECTED'
  ).length;
  const tareWeighDone = steps.find((s) => s.stepCode === 'TARE_WEIGH')?.status === 'COMPLETED';
  const grossWeighDone = steps.find((s) => s.stepCode === 'GROSS_WEIGH')?.status === 'COMPLETED';
  const allFiveCompleted = completedCount === 5 && !khoIsError;
  const isWeighedAwaitingCheckpoints =
    !allFiveCompleted && !khoIsError && !khoIsCorrected && tareWeighDone && grossWeighDone;

  const partnerFallback = [trip.buyer, trip.seller].filter(Boolean).join(' — ');
  const customerDisplay = primaryCommand?.customer || partnerFallback || '---';
  const materialDisplay = primaryCommand?.material || trip.material || '---';
  const commandCodeDisplay = primaryCommand?.code || parentOrder?.code || '---';
  const targetWeightDisplay = primaryCommand
    ? formatWeight(primaryCommand.targetWeight)
    : 'Phiếu cân lẻ (Không gắn lệnh)';
  const deliveredWeightDisplay = primaryCommand
    ? formatWeight(primaryCommand.completedWeight)
    : formatWeight(trip.netWeight);

  const handleDetach = () => {
    if (window.confirm(`Xác nhận tách xe ${trip.plateNumber} ra khỏi lệnh điều phối ${parentOrder?.code}?`)) {
      detachVehicleFromOrder(trip.id);
      handleClose();
    }
  };

  const markBroken = (path: string) => {
    setBrokenPaths((prev) => {
      const next = new Set(prev);
      next.add(path);
      return next;
    });
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleClose}
        title={
          <div className="flex items-center gap-2">
            <Truck className="w-5 h-5 text-amber-500" />
            <span>Chi Tiết Chuyến Xe: {trip.plateNumber}</span>
          </div>
        }
        subtitle={`Mã Lệnh: ${parentOrder?.code || '---'} | Lốt: ${trip.id.slice(-6)}${
          trip.weighTicketNo ? ` | Số phiếu: ${trip.weighTicketNo}` : ''
        }`}
        maxWidth="4xl"
      >
        <div className="space-y-4">
          {/* Status Header Banner */}
          <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-industrial-950 border border-slate-200 dark:border-industrial-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono font-black text-lg text-industrial-900 dark:text-white bg-white dark:bg-industrial-900 px-3 py-1 rounded-lg border border-slate-300 dark:border-industrial-700 shadow-sm">
                {trip.plateNumber}
              </span>
              {trip.weighTicketNo && (
                <span className="px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                  Phiếu: {trip.weighTicketNo}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-700 text-slate-700 dark:text-slate-300">
                {completedCount}/5 bước{currentStep ? ` · Đang: ${currentStep.label}` : ''}
              </span>
              {allFiveCompleted ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-950/80 dark:text-emerald-300 dark:border-emerald-700">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  Hoàn tất chuyến
                </span>
              ) : khoIsError ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300 dark:bg-rose-950/80 dark:text-rose-300 dark:border-rose-700">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Sai kho ({completedCount}/5 bước)
                </span>
              ) : khoIsCorrected ? (
                <span
                  style={{ background: 'linear-gradient(135deg, #f43f5e 50%, #10b981 50%)' }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold text-white shadow-sm"
                >
                  Đã quẹt lại đúng kho ({completedCount}/5 bước)
                </span>
              ) : isWeighedAwaitingCheckpoints ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-sky-100 text-sky-800 border border-sky-300 dark:bg-sky-950/80 dark:text-sky-300 dark:border-sky-700">
                  <span className="w-2 h-2 rounded-full bg-sky-500" />
                  Đã cân • Chờ điểm kiểm soát
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-950/80 dark:text-amber-300 dark:border-amber-700">
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  Đang thực hiện ({completedCount}/5 bước)
                </span>
              )}
            </div>
          </div>

          {/* 2-Column Info Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Column 1: Vehicle & Driver */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-industrial-800 bg-white dark:bg-industrial-900/60 space-y-2 text-xs">
              <h4 className="font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 pb-1 border-b border-slate-100 dark:border-industrial-800">
                <Truck className="w-4 h-4 text-amber-500" />
                Thông Tin Phương Tiện & Lái Xe
              </h4>
              <div className="flex justify-between py-0.5">
                <span className="text-slate-500">Biển Số Xe:</span>
                <span className="font-mono font-bold text-amber-600 dark:text-amber-400">{trip.plateNumber}</span>
              </div>
              <div className="flex justify-between py-0.5">
                <span className="text-slate-500">Lái xe:</span>
                <span className="font-bold text-industrial-900 dark:text-white">{trip.driverName}</span>
              </div>
              <div className="flex justify-between py-0.5">
                <span className="text-slate-500">Số điện thoại:</span>
                <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">{trip.driverPhone || '---'}</span>
              </div>
              <div className="flex justify-between py-0.5">
                <span className="text-slate-500">Đơn vị vận tải:</span>
                <span className="font-medium text-right">{trip.transportCompany || vehicle?.transportCompany || '---'}</span>
              </div>
            </div>

            {/* Column 2: Order & Cargo */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-industrial-800 bg-white dark:bg-industrial-900/60 space-y-2 text-xs">
              <h4 className="font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 pb-1 border-b border-slate-100 dark:border-industrial-800">
                <FileText className="w-4 h-4 text-amber-500" />
                Hàng Hóa & Khách Hàng
              </h4>
              <div className="flex justify-between py-0.5 gap-2">
                <span className="text-slate-500 shrink-0">Mã Lệnh Điều Động:</span>
                <span className="font-mono font-bold text-amber-600 text-right">{commandCodeDisplay}</span>
              </div>
              <div className="flex justify-between py-0.5 gap-2">
                <span className="text-slate-500 shrink-0">Nghiệp vụ:</span>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-industrial-800 text-slate-800 dark:text-slate-200">
                  {operationType || 'Vận chuyển'}
                </span>
              </div>
              <div className="flex justify-between py-0.5 gap-2">
                <span className="text-slate-500 shrink-0">Mặt hàng:</span>
                <span className="font-bold text-industrial-900 dark:text-white text-right">{materialDisplay}</span>
              </div>
              <div className="flex justify-between py-0.5 gap-2">
                <span className="text-slate-500 shrink-0">Chủ hàng / Khách hàng:</span>
                <span className="font-medium text-right">{customerDisplay}</span>
              </div>
              <div className="flex justify-between py-0.5 gap-2">
                <span className="text-slate-500 shrink-0">Kế hoạch lệnh:</span>
                <span className="font-mono font-bold text-right">{targetWeightDisplay}</span>
              </div>
              <div className="flex justify-between py-0.5 gap-2">
                <span className="text-slate-500 shrink-0">Đã giao lũy kế:</span>
                <span className="font-mono font-bold text-emerald-600 text-right">{deliveredWeightDisplay}</span>
              </div>
            </div>
          </div>

          {/* 5-Step Real-time Timeline (Cân bì · Kho · Cân tổng · Cổng (Bảo vệ) · Cảng) */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-industrial-800 bg-slate-50 dark:bg-industrial-950 space-y-3">
            <h4 className="font-bold text-xs uppercase tracking-wider text-slate-500 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-amber-500" />
                Tiến Trình 5 Bước Thực Tế (Cân bì · Kho · Cân tổng · Cổng · Cảng)
              </span>
              {trip.weighTicketNo && (
                <span className="text-[11px] font-mono font-bold text-amber-600 dark:text-amber-400">
                  SoHD: {trip.weighTicketNo}
                </span>
              )}
            </h4>

            <div className="space-y-2.5">
              {steps.map((step, idx) => {
                const isCp = isCheckpointStep(step.stepCode);
                const isKho = step.stepCode === 'KHO';
                const isErrorStep = isKho && step.status === 'ERROR';
                const isCorrectedStep = isKho && step.status === 'CORRECTED';
                const isStepDone = step.status === 'COMPLETED' && !isErrorStep && !isCorrectedStep;
                const Icon = getTimelineIcon(step.stepCode);

                const imageItems =
                  step.imageItems && step.imageItems.length > 0
                    ? step.imageItems
                    : (step.images || []).map((path, imgIdx) => ({
                        key: `img-${imgIdx}`,
                        label: `Ảnh #${imgIdx + 1}`,
                        path,
                      }));
                const visibleImages = imageItems.filter((img) => !brokenPaths.has(img.path));

                return (
                  <div key={step.stepCode} className="relative flex gap-3">
                    {/* Left Vertical Line & Node */}
                    <div className="flex flex-col items-center">
                      <div
                        style={
                          isCorrectedStep
                            ? { background: 'linear-gradient(135deg, #f43f5e 50%, #10b981 50%)' }
                            : undefined
                        }
                        className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 z-10 ${
                          isErrorStep
                            ? 'bg-rose-500 border-rose-400 text-white ring-4 ring-rose-300/40 shadow-sm shadow-rose-500/30'
                            : isCorrectedStep
                            ? 'border-emerald-400/70 text-white shadow-sm'
                            : isStepDone
                            ? 'bg-gradient-to-br from-emerald-500 to-emerald-600 border-emerald-500 text-white shadow-sm shadow-emerald-500/25'
                            : 'bg-slate-100 dark:bg-industrial-900 border-slate-200 dark:border-industrial-700 text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        <Icon className="w-7 h-7" />
                      </div>
                      {idx < steps.length - 1 && (
                        <div
                          style={
                            isCorrectedStep
                              ? { background: 'linear-gradient(180deg, #f43f5e 50%, #10b981 50%)' }
                              : undefined
                          }
                          className={`w-0.5 flex-1 my-1 rounded-full ${
                            isErrorStep
                              ? 'bg-rose-400'
                              : isCorrectedStep
                              ? ''
                              : isStepDone
                              ? 'bg-emerald-500'
                              : 'bg-slate-200 dark:bg-industrial-800'
                          }`}
                        />
                      )}
                    </div>

                    {/* Right Step Content Card */}
                    <div
                      className={`flex-1 rounded-xl border p-3 text-xs transition ${
                        isErrorStep
                          ? 'bg-rose-50/75 dark:bg-rose-950/35 border-rose-300 dark:border-rose-800'
                          : isCorrectedStep
                          ? 'bg-gradient-to-r from-rose-50/60 via-white to-emerald-50/70 dark:from-rose-950/30 dark:via-industrial-900 dark:to-emerald-950/30 border-emerald-300/80 dark:border-emerald-800'
                          : isStepDone
                          ? 'bg-white dark:bg-industrial-900 border-emerald-200 dark:border-emerald-900/60'
                          : 'bg-white/60 dark:bg-industrial-900/40 border-slate-200 dark:border-industrial-800 opacity-75'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-industrial-900 dark:text-white">
                            {step.stepNumber}. {step.label}
                          </span>
                          {isErrorStep ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/80 dark:text-rose-300 dark:border-rose-700">
                              <AlertTriangle className="w-3 h-3" />
                              Sai kho
                            </span>
                          ) : isCorrectedStep ? (
                            <span
                              style={{ background: 'linear-gradient(135deg, #f43f5e 50%, #10b981 50%)' }}
                              className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full text-white shadow-sm"
                            >
                              Quẹt lại đúng kho
                            </span>
                          ) : isStepDone ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800">
                              <CheckCircle2 className="w-3 h-3" />
                              {isKho ? 'Đúng kho' : 'Hoàn thành'}
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-slate-100 text-slate-500 border-slate-200 dark:bg-industrial-800 dark:text-slate-400 dark:border-industrial-700">
                              Chưa quẹt
                            </span>
                          )}
                        </div>

                        <span className="font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          {step.timestamp ? formatDateTime(step.timestamp) : 'Chưa ghi nhận'}
                        </span>
                      </div>

                      {isErrorStep && (
                        <div className="mt-2 flex items-start gap-1.5 text-[11px] font-medium text-rose-700 dark:text-rose-300">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span>{step.errorMessage || 'Lỗi: Quẹt sai kho — Đang chờ quẹt lại đúng kho'}</span>
                        </div>
                      )}

                      {isCorrectedStep && (
                        <div className="mt-2 flex items-start gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-500" />
                          <span>
                            {step.errorMessage || 'Đã từng quẹt sai kho, sau đó đã quẹt lại đúng kho'}
                          </span>
                        </div>
                      )}

                      {/* Details Grid */}
                      {(step.locationOrReaderName || step.valueText || step.ticketNo || step.note || step.confirmedBy) && (
                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                          {step.locationOrReaderName && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-sky-500" />
                              <span>Điểm xác nhận:</span>
                              <b className="text-industrial-900 dark:text-white">{step.locationOrReaderName}</b>
                            </span>
                          )}
                          {step.valueText && !isCp && (
                            <span className="inline-flex items-center gap-1 font-mono">
                              <Scale className="w-3.5 h-3.5 text-emerald-500" />
                              <b className="text-emerald-600 dark:text-emerald-400">{step.valueText}</b>
                            </span>
                          )}
                          {step.confirmedBy && (
                            <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                              <UserCheck className="w-3.5 h-3.5 text-cyan-500" />
                              <span>Xác nhận: <b>{step.confirmedBy}</b></span>
                            </span>
                          )}
                          {step.ticketNo && (
                            <span className="inline-flex items-center gap-1 font-mono text-slate-500 dark:text-slate-400">
                              <FileText className="w-3 h-3 text-amber-500" />
                              Phiếu: {step.ticketNo}
                            </span>
                          )}
                          {step.note && (
                            <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                              <StickyNote className="w-3 h-3 text-amber-500" />
                              {step.note}
                            </span>
                          )}
                        </div>
                      )}

                      {/* InOut Camera & Plate Images */}
                      {visibleImages.length > 0 && (
                        <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-industrial-800">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1 mb-1.5">
                            <Camera className="w-3 h-3 text-indigo-500" />
                            Hình ảnh ghi nhận ({visibleImages.length})
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {visibleImages.map((img) => {
                              const src = buildImageViewUrl(img.path);
                              return (
                                <button
                                  key={`${img.key}-${img.path}`}
                                  type="button"
                                  onClick={() => setZoomImage({ label: `${step.label} — ${img.label}`, src })}
                                  className="group relative aspect-[4/3] rounded-lg overflow-hidden border border-slate-200 dark:border-industrial-700 bg-slate-100 dark:bg-industrial-950 cursor-zoom-in"
                                  title={`Phóng to: ${img.label}`}
                                >
                                  <img
                                    src={src}
                                    alt={img.label}
                                    loading="lazy"
                                    onError={() => markBroken(img.path)}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                                  />
                                  <span className="absolute inset-x-0 bottom-0 px-1.5 py-0.5 text-[9px] font-semibold bg-black/60 text-white truncate text-left">
                                    {img.label}
                                  </span>
                                  <span className="absolute top-1 right-1 p-1 rounded bg-black/50 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                                    <Maximize2 className="w-3 h-3" />
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Checkpoint QR/Card Scan Logs (Kho, Cổng (Bảo vệ), Cảng) */}
          {trip.warehouseScanLogs && trip.warehouseScanLogs.length > 0 && (
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-industrial-800 bg-slate-50 dark:bg-industrial-950 space-y-2.5">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-500 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <QrCode className="w-4 h-4 text-amber-500" />
                  Lịch Sử Quét Điểm Kiểm Soát ({trip.warehouseScanLogs.length} lần)
                </span>
                {trip.commandDepot && (
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Kho theo lệnh: <b className="text-industrial-900 dark:text-white">{trip.commandDepot}</b>
                  </span>
                )}
              </h4>
              <div className="rounded-lg border border-slate-200 dark:border-industrial-800 overflow-x-auto bg-white dark:bg-industrial-900">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-industrial-950 border-b border-slate-200 dark:border-industrial-800 text-slate-500 dark:text-slate-400 font-bold uppercase">
                      <th className="p-2 text-center w-10">#</th>
                      <th className="p-2">Điểm kiểm soát</th>
                      <th className="p-2">Thời gian</th>
                      <th className="p-2">Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-industrial-800">
                    {trip.warehouseScanLogs.map((log, i) => (
                      <tr key={`${log.inOutId}-${i}`}>
                        <td className="p-2 text-center font-mono text-slate-400">#{i + 1}</td>
                        <td className="p-2 font-semibold text-industrial-900 dark:text-white">
                          <span>{getCheckpointLogLabel(log)}</span>
                          {log.warehouseName && log.warehouseName !== getCheckpointLogLabel(log) && (
                            <span className="block text-[10px] font-normal text-slate-500 dark:text-slate-400">
                              {log.warehouseName}
                            </span>
                          )}
                        </td>
                        <td className="p-2 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {log.scanTime ? formatDateTime(log.scanTime) : '---'}
                        </td>
                        <td className="p-2 text-slate-500 dark:text-slate-400">{log.note || '---'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Summary Weight Cards */}
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-industrial-800 bg-slate-50 dark:bg-industrial-950 space-y-3">
            <h4 className="font-bold text-xs uppercase tracking-wider text-slate-500 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Scale className="w-4 h-4 text-amber-500" />
                Tổng Hợp Số Cân Điện Tử
              </span>
              <span className="text-[11px] text-slate-400 font-mono">Làn: {trip.lane || 'Làn Cân #01 (Vào/Ra)'}</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center text-xs">
              <div className="p-2.5 rounded-lg bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-800 font-mono">
                <span className="text-[10px] text-slate-400 uppercase block">{isInbound ? 'Cân Lần 1 (Cân Tổng)' : 'Cân Lần 1'}</span>
                <span className="text-base font-black text-amber-600 dark:text-amber-400 block mt-1">
                  {formatWeight(trip.firstWeight)}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  {trip.firstWeightTime ? formatDateTime(trip.firstWeightTime) : 'Chưa cân'}
                </span>
              </div>

              <div className="p-2.5 rounded-lg bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-800 font-mono">
                <span className="text-[10px] text-slate-400 uppercase block">{isInbound ? 'Cân Lần 2 (Cân Bì)' : 'Cân Lần 2'}</span>
                <span className="text-base font-black text-indigo-600 dark:text-indigo-400 block mt-1">
                  {formatWeight(trip.secondWeight)}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  {trip.secondWeightTime ? formatDateTime(trip.secondWeightTime) : 'Chưa cân'}
                </span>
              </div>

              <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 font-mono">
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold uppercase block">Khối Lượng Hàng Ròng</span>
                <span className="text-lg font-black text-emerald-600 dark:text-emerald-400 block mt-0.5">
                  {formatWeight(trip.netWeight)}
                </span>
                <span className="text-[10px] text-emerald-700 dark:text-emerald-500 block mt-0.5">
                  {trip.completedTime ? `Hoàn tất: ${formatDateTime(trip.completedTime)}` : 'Đang tính toán'}
                </span>
              </div>
            </div>

            <div className="flex items-center text-[11px] text-slate-500 pt-1">
              <span>Ghi chú: {trip.notes || 'Không có ghi chú'}</span>
            </div>
          </div>

          {/* Action Buttons Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-industrial-800">
            <div className="flex items-center gap-2">
              {trip.orderId && !allFiveCompleted && (
                <button
                  type="button"
                  onClick={handleDetach}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-lg border border-rose-200 dark:border-rose-900 transition"
                >
                  <UserMinus className="w-3.5 h-3.5" />
                  <span>Tách Xe Khỏi Lệnh</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onOpenTicket(trip);
                }}
                className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-lg border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-900 hover:bg-slate-100 dark:hover:bg-industrial-800 text-slate-700 dark:text-slate-200 transition"
              >
                <Printer className="w-3.5 h-3.5 text-amber-500" />
                <span>In Phiếu Cân (A5 / 80mm)</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-industrial-800 hover:bg-slate-200 dark:hover:bg-industrial-700 text-slate-700 dark:text-slate-200 transition"
            >
              Đóng
            </button>
          </div>
        </div>
      </Modal>

      {/* Zoom Image Lightbox */}
      {zoomImage && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 sm:p-8 bg-black/90 backdrop-blur-sm animate-in fade-in"
          onClick={() => setZoomImage(null)}
        >
          <button
            type="button"
            onClick={() => setZoomImage(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white hover:bg-white/20 transition"
            title="Đóng (Esc)"
          >
            <X className="w-6 h-6" />
          </button>

          <div className="flex flex-col items-center max-w-5xl w-full max-h-full">
            <span className="mb-3 flex items-center gap-1.5 text-sm font-bold text-white">
              <ZoomIn className="w-4 h-4" />
              {zoomImage.label}
            </span>
            <img
              src={zoomImage.src}
              alt={zoomImage.label}
              className="max-w-full max-h-[80vh] object-contain rounded-lg shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}
    </>
  );
};
