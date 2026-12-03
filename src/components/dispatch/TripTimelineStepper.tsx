import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { TripTimelineStep, OrderTrip, WarehouseScanLog } from '../../types';
import { buildDefaultTimeline } from '../../store/dispatchStore';
import { formatDateTime } from '../../utils/formatters';
import {
  Scale,
  Warehouse,
  PackageCheck,
  CheckCircle2,
  Clock,
  MapPin,
  FileText,
  Camera,
  StickyNote,
  Hourglass,
  AlertTriangle,
  QrCode,
} from 'lucide-react';

interface TripTimelineStepperProps {
  trip?: OrderTrip;
  steps?: TripTimelineStep[];
  warehouseScanLogs?: WarehouseScanLog[];
  commandDepot?: string | null;
  onClickStep?: (e: React.MouseEvent) => void;
  onOpenWarehouseLogs?: (focusStepCode: 'WAREHOUSE_IN' | 'WAREHOUSE_OUT') => void;
}

interface HoveredTooltipState {
  step: TripTimelineStep;
  x: number;
  y: number;
  placeBelow: boolean;
}

function getWaitingMessage(stepCode: TripTimelineStep['stepCode']): string {
  switch (stepCode) {
    case 'WEIGH_1':
      return 'Đang chờ cân lần 1...';
    case 'WAREHOUSE_IN':
      return 'Đang chờ tín hiệu vào kho...';
    case 'WAREHOUSE_OUT':
      return 'Đang chờ tín hiệu ra kho...';
    case 'WEIGH_2':
      return 'Đang chờ cân lần 2...';
    default:
      return 'Đang chờ xử lý...';
  }
}

function getStepIcon(stepCode: TripTimelineStep['stepCode']) {
  switch (stepCode) {
    case 'WEIGH_1':
      return Scale;
    case 'WAREHOUSE_IN':
      return Warehouse;
    case 'WAREHOUSE_OUT':
      return PackageCheck;
    case 'WEIGH_2':
      return CheckCircle2;
    default:
      return Clock;
  }
}

function isWarehouseStep(stepCode: TripTimelineStep['stepCode']): stepCode is 'WAREHOUSE_IN' | 'WAREHOUSE_OUT' {
  return stepCode === 'WAREHOUSE_IN' || stepCode === 'WAREHOUSE_OUT';
}

export const TripTimelineStepper: React.FC<TripTimelineStepperProps> = ({
  trip,
  steps: stepsProp,
  warehouseScanLogs,
  commandDepot,
  onClickStep,
  onOpenWarehouseLogs,
}) => {
  const [tooltip, setTooltip] = useState<HoveredTooltipState | null>(null);

  const resolvedDepot = commandDepot ?? trip?.commandDepot ?? null;
  const resolvedScanLogs = warehouseScanLogs ?? trip?.warehouseScanLogs ?? [];
  const steps: TripTimelineStep[] =
    stepsProp && stepsProp.length === 4
      ? stepsProp
      : trip?.timeline && trip.timeline.length === 4
      ? trip.timeline
      : buildDefaultTimeline(trip);

  const handleMouseEnter = (e: React.MouseEvent<HTMLDivElement>, step: TripTimelineStep) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clampedX = Math.max(160, Math.min(rect.left + rect.width / 2, window.innerWidth - 160));
    const placeBelow = rect.top < 245;
    setTooltip({
      step,
      x: clampedX,
      y: placeBelow ? rect.bottom + 10 : rect.top - 10,
      placeBelow,
    });
  };

  const handleMouseLeave = () => {
    setTooltip(null);
  };

  const handleNodeClick = (e: React.MouseEvent, step: TripTimelineStep) => {
    if (isWarehouseStep(step.stepCode) && onOpenWarehouseLogs) {
      e.stopPropagation();
      setTooltip(null);
      onOpenWarehouseLogs(step.stepCode);
      return;
    }
    if (onClickStep) {
      onClickStep(e);
    }
  };

  const tooltipStep = tooltip?.step;
  const tooltipIsWh = tooltipStep ? isWarehouseStep(tooltipStep.stepCode) : false;
  const tooltipIsWrongWh = tooltipIsWh && tooltipStep?.status === 'COMPLETED' && tooltipStep.isWarehouseValid === false;
  const tooltipIsValidWh = tooltipIsWh && tooltipStep?.status === 'COMPLETED' && tooltipStep.isWarehouseValid !== false;
  const tooltipScanCount = tooltipStep?.scanCount ?? resolvedScanLogs.length;

  const tooltipNode =
    tooltip && tooltipStep && typeof document !== 'undefined'
      ? createPortal(
          <div
            style={{
              left: `${tooltip.x}px`,
              top: `${tooltip.y}px`,
              transform: tooltip.placeBelow ? 'translate(-50%, 0)' : 'translate(-50%, -100%)',
            }}
            className="fixed z-[90] w-80 pointer-events-none rounded-xl bg-slate-900/95 dark:bg-industrial-900/98 text-white border border-slate-700 dark:border-industrial-600 shadow-2xl p-3 text-left text-[11px] space-y-1.5 backdrop-blur-sm"
          >
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-700/80">
              <span className="font-bold text-xs text-white">
                Bước {tooltipStep.stepNumber}/4: {tooltipStep.label}
              </span>
              {tooltipIsWrongWh ? (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 bg-rose-500/25 text-rose-300 border border-rose-500/60">
                  <AlertTriangle className="w-3 h-3" />
                  CẢNH BÁO: NHẦM KHO
                </span>
              ) : tooltipIsValidWh ? (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  Đúng kho
                </span>
              ) : (
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                    tooltipStep.status === 'COMPLETED'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : tooltipStep.status === 'CURRENT'
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      : 'bg-slate-700 text-slate-300'
                  }`}
                >
                  {tooltipStep.status === 'COMPLETED'
                    ? 'Đã hoàn thành'
                    : tooltipStep.status === 'CURRENT'
                    ? 'Đang thực hiện'
                    : 'Chờ xử lý'}
                </span>
              )}
            </div>

            {tooltipStep.status !== 'COMPLETED' && (
              <div className="flex items-center gap-1.5 text-amber-300 italic">
                <Hourglass className="w-3.5 h-3.5 shrink-0" />
                <span>{getWaitingMessage(tooltipStep.stepCode)}</span>
              </div>
            )}

            {tooltipIsValidWh && tooltipStep.hasWrongWarehouseScan && (
              <div className="flex items-center gap-1.5 text-rose-300 font-semibold">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Có lịch sử quét nhầm kho trước khi quét lại đúng</span>
              </div>
            )}

            {tooltipStep.ticketNo && (
              <div className="flex items-center gap-1.5 text-slate-300">
                <FileText className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Phiếu cân:</span>
                <b className="font-mono text-amber-300">{tooltipStep.ticketNo}</b>
              </div>
            )}

            {tooltipStep.locationOrReaderName && (
              <div className="flex items-center gap-1.5 text-slate-300">
                <MapPin className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span className="truncate">
                  {tooltipIsWh ? 'Kho thực tế quét: ' : 'Vị trí: '}
                  <b className={tooltipIsWrongWh ? 'text-rose-300' : 'text-white'}>
                    {tooltipStep.locationOrReaderName}
                  </b>
                </span>
              </div>
            )}

            {tooltipIsWh && resolvedDepot && (
              <div className="flex items-center gap-1.5 text-slate-300">
                <Warehouse className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="truncate">
                  Kho theo lệnh: <b className="text-white">{resolvedDepot}</b>
                </span>
              </div>
            )}

            <div className="flex items-center gap-1.5 text-slate-300">
              <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Thời gian:</span>
              <b className="font-mono text-white">
                {tooltipStep.timestamp ? formatDateTime(tooltipStep.timestamp) : 'Chưa ghi nhận'}
              </b>
            </div>

            {tooltipStep.valueText && !tooltipIsWh && (
              <div className="flex items-center gap-1.5 text-slate-300">
                <Scale className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Khối lượng:</span>
                <b className="font-mono text-emerald-300">{tooltipStep.valueText}</b>
              </div>
            )}

            {tooltipIsWh && (
              <div className="flex items-center gap-1.5 text-slate-300">
                <QrCode className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>Tổng số lần quét QR kho:</span>
                <b className="font-mono text-white">{tooltipScanCount}</b>
              </div>
            )}

            {tooltipStep.note && (
              <div className="flex items-start gap-1.5 text-slate-300">
                <StickyNote className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                <span className="break-words">Ghi chú: {tooltipStep.note}</span>
              </div>
            )}

            {tooltipStep.images && tooltipStep.images.length > 0 && (
              <div className="flex items-center gap-1.5 text-indigo-300 pt-0.5">
                <Camera className="w-3.5 h-3.5 shrink-0" />
                <span>Có {tooltipStep.images.length} ảnh chụp (Bấm biểu tượng 👁 để xem ảnh)</span>
              </div>
            )}

            {tooltipIsWh && (
              <div className="pt-1 border-t border-slate-700/80 text-[10px] text-amber-300 font-medium">
                Click vào icon để xem danh sách các lần quét QR kho
              </div>
            )}
          </div>,
          document.body
        )
      : null;

  return (
    <div className="flex items-center justify-center w-full">
      <div className="flex items-center justify-center w-full max-w-[176px]">
        {steps.map((step, idx) => {
          const isCompleted = step.status === 'COMPLETED';
          const isCurrent = step.status === 'CURRENT';
          const isWh = isWarehouseStep(step.stepCode);
          const isWrongWarehouse = isWh && isCompleted && step.isWarehouseValid === false;
          const showHistoryWarningDot =
            isWh && isCompleted && step.isWarehouseValid !== false && step.hasWrongWarehouseScan === true;

          const nextStep = steps[idx + 1];
          const nextIsWrongWh =
            nextStep && isWarehouseStep(nextStep.stepCode) && nextStep.status === 'COMPLETED' && nextStep.isWarehouseValid === false;
          const Icon = getStepIcon(step.stepCode);

          const nodeClass = isWrongWarehouse
            ? 'bg-rose-600 text-white border-rose-500 ring-4 ring-rose-500/30 shadow-sm shadow-rose-600/30'
            : isCompleted
            ? 'bg-emerald-500 text-white border-emerald-600 shadow-sm shadow-emerald-500/25'
            : isCurrent
            ? 'bg-amber-500 text-white border-amber-400 ring-4 ring-amber-500/25 animate-pulse shadow-sm shadow-amber-500/30'
            : 'bg-slate-200/80 text-slate-400 border-slate-300 dark:bg-slate-800/80 dark:text-slate-500 dark:border-slate-700';

          const connectorClass = isWrongWarehouse
            ? 'bg-rose-500'
            : isCompleted && nextIsWrongWh
            ? 'bg-gradient-to-r from-emerald-500 to-rose-500'
            : isCompleted && nextStep?.status === 'COMPLETED'
            ? 'bg-emerald-500'
            : isCompleted && nextStep?.status === 'CURRENT'
            ? 'bg-gradient-to-r from-emerald-500 to-amber-400'
            : isCompleted
            ? 'bg-emerald-500'
            : 'bg-slate-200 dark:bg-slate-700/80';

          return (
            <React.Fragment key={step.stepCode}>
              <div
                onClick={(e) => handleNodeClick(e, step)}
                onMouseEnter={(e) => handleMouseEnter(e, step)}
                onMouseLeave={handleMouseLeave}
                aria-label={`Bước ${step.stepNumber}/4: ${step.label}`}
                className={`relative w-8 h-8 rounded-full border flex items-center justify-center shrink-0 cursor-pointer hover:scale-110 transition-transform ${nodeClass}`}
              >
                <Icon className="w-4 h-4" />
                {showHistoryWarningDot && (
                  <span
                    className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-white dark:ring-industrial-900"
                    title="Có lịch sử quét nhầm kho trước đó"
                  />
                )}
              </div>

              {idx < steps.length - 1 && (
                <div className={`h-[2px] flex-1 min-w-[10px] rounded-full transition-colors ${connectorClass}`} />
              )}
            </React.Fragment>
          );
        })}
      </div>

      {tooltipNode}
    </div>
  );
};
