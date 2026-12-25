import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckpointCode, TripStepCode, TripTimelineStep, OrderTrip, WarehouseScanLog } from '../../types';
import { buildDefaultTimeline } from '../../store/dispatchStore';
import { formatDateTime } from '../../utils/formatters';
import {
  Scale,
  Warehouse,
  Clock,
  MapPin,
  FileText,
  Camera,
  StickyNote,
  Hourglass,
  AlertTriangle,
  QrCode,
  UserCheck,
} from 'lucide-react';
import {
  Step1TareWeighIcon,
  Step2WarehouseIcon,
  Step3GrossWeighIcon,
  Step4SecurityGateIcon,
  Step5PortIcon,
} from '../common/TripStepIcons';

interface TripTimelineStepperProps {
  trip?: OrderTrip;
  steps?: TripTimelineStep[];
  warehouseScanLogs?: WarehouseScanLog[];
  commandDepot?: string | null;
  onClickStep?: (e: React.MouseEvent) => void;
  onOpenWarehouseLogs?: (focusStepCode: TripStepCode) => void;
}

interface HoveredTooltipState {
  step: TripTimelineStep;
  x: number;
  y: number;
  placeBelow: boolean;
}

function getWaitingMessage(stepCode: TripTimelineStep['stepCode']): string {
  switch (stepCode) {
    case 'TARE_WEIGH':
      return 'Đang chờ cân bì...';
    case 'KHO':
      return 'Đang chờ xác nhận tại kho...';
    case 'GROSS_WEIGH':
      return 'Đang chờ cân tổng...';
    case 'CONG_BAO_VE':
      return 'Đang chờ qua cổng bảo vệ...';
    case 'CANG':
      return 'Đang chờ xác nhận tại cảng...';
    default:
      return 'Đang chờ xử lý...';
  }
}

function getStepIcon(stepCode: TripTimelineStep['stepCode']) {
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

function isCheckpointStep(stepCode: TripTimelineStep['stepCode']): stepCode is CheckpointCode {
  return stepCode === 'KHO' || stepCode === 'CONG_BAO_VE' || stepCode === 'CANG';
}

function isWeighStep(stepCode: TripTimelineStep['stepCode']): boolean {
  return stepCode === 'TARE_WEIGH' || stepCode === 'GROSS_WEIGH';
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
    stepsProp && stepsProp.length === 5
      ? stepsProp
      : trip?.timeline && trip.timeline.length === 5
      ? trip.timeline
      : buildDefaultTimeline(trip);

  const handleMouseEnter = (e: React.MouseEvent<HTMLDivElement>, step: TripTimelineStep) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clampedX = Math.max(165, Math.min(rect.left + rect.width / 2, window.innerWidth - 165));
    const placeBelow = rect.top < 260;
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
    e.stopPropagation();
    setTooltip(null);
    if (onOpenWarehouseLogs) {
      onOpenWarehouseLogs(step.stepCode);
      return;
    }
    if (onClickStep) {
      onClickStep(e);
    }
  };

  const tooltipStep = tooltip?.step;
  const tooltipIsCp = tooltipStep ? isCheckpointStep(tooltipStep.stepCode) : false;
  const tooltipIsKho = tooltipStep?.stepCode === 'KHO';
  const tooltipIsWeigh = tooltipStep ? isWeighStep(tooltipStep.stepCode) : false;
  const tooltipIsError = tooltipIsKho && tooltipStep?.status === 'ERROR';
  const tooltipIsCorrected = tooltipIsKho && tooltipStep?.status === 'CORRECTED';
  const tooltipIsCompleted = tooltipStep?.status === 'COMPLETED' && !tooltipIsError && !tooltipIsCorrected;
  const tooltipScanCount =
    tooltipStep?.scanCount ??
    (tooltipIsCp && tooltipStep
      ? resolvedScanLogs.filter((l) => (l.checkpointCode || 'KHO') === tooltipStep.stepCode).length
      : resolvedScanLogs.length);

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
                {tooltipStep.stepNumber}. {tooltipStep.label}
              </span>
              {tooltipIsKho ? (
                tooltipIsError ? (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 bg-rose-500/25 text-rose-300 border border-rose-500/60">
                    <AlertTriangle className="w-3 h-3" />
                    Sai kho
                  </span>
                ) : tooltipIsCorrected ? (
                  <span
                    style={{ background: 'linear-gradient(135deg, rgba(244,63,94,0.85) 50%, rgba(16,185,129,0.85) 50%)' }}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 text-white shadow-sm"
                  >
                    Sai kho → Đã quẹt lại đúng kho
                  </span>
                ) : tooltipIsCompleted ? (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                    Đúng kho
                  </span>
                ) : (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 bg-slate-700 text-slate-300">
                    Chưa quẹt
                  </span>
                )
              ) : tooltipIsCompleted ? (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  Đã hoàn thành
                </span>
              ) : (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 bg-slate-700 text-slate-300">
                  Chưa quẹt
                </span>
              )}
            </div>

            {tooltipIsError ? (
              <div className="flex items-start gap-1.5 p-2 rounded-lg bg-rose-500/20 border border-rose-500/40 text-rose-200 font-medium leading-snug">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-300" />
                <span>
                  {tooltipStep.errorMessage || 'Lỗi: Quẹt sai kho — Đang chờ quẹt lại đúng kho'}
                </span>
              </div>
            ) : tooltipIsCorrected ? (
              <div className="flex items-start gap-1.5 p-2 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-100 font-medium leading-snug">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-300" />
                <span>
                  Đã từng quẹt sai kho trước đó, sau đó đã quẹt lại đúng kho
                  {tooltipStep.timestamp ? ` lúc ${formatDateTime(tooltipStep.timestamp)}` : ''}.
                </span>
              </div>
            ) : !tooltipIsCompleted ? (
              <div className="flex items-center gap-1.5 text-slate-300 italic">
                <Hourglass className="w-3.5 h-3.5 shrink-0" />
                <span>{getWaitingMessage(tooltipStep.stepCode)}</span>
              </div>
            ) : null}

            {tooltipStep.ticketNo && (
              <div className="flex items-center gap-1.5 text-slate-300">
                <FileText className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Phiếu cân:</span>
                <b className="font-mono text-amber-300">{tooltipStep.ticketNo}</b>
              </div>
            )}

            <div className="flex items-center gap-1.5 text-slate-300">
              <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Thời gian:</span>
              <b className="font-mono text-white">
                {tooltipStep.timestamp ? formatDateTime(tooltipStep.timestamp) : 'Chưa ghi nhận'}
              </b>
            </div>

            {tooltipIsWeigh && tooltipStep.valueText && (
              <div className="flex items-center gap-1.5 text-slate-300">
                <Scale className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Khối lượng:</span>
                <b className="font-mono text-emerald-300">{tooltipStep.valueText}</b>
              </div>
            )}

            {tooltipStep.locationOrReaderName && (
              <div className="flex items-center gap-1.5 text-slate-300">
                <MapPin className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span className="truncate">
                  {tooltipIsCp ? 'Điểm xác nhận: ' : 'Vị trí: '}
                  <b className={tooltipIsError ? 'text-rose-300' : 'text-white'}>
                    {tooltipStep.locationOrReaderName}
                  </b>
                </span>
              </div>
            )}

            {tooltipStep.stepCode === 'KHO' && resolvedDepot && (
              <div className="flex items-center gap-1.5 text-slate-300">
                <Warehouse className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="truncate">
                  Kho theo lệnh: <b className="text-white">{resolvedDepot}</b>
                </span>
              </div>
            )}

            {tooltipStep.confirmedBy && (
              <div className="flex items-center gap-1.5 text-slate-300">
                <UserCheck className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span className="truncate">
                  Xác nhận: <b className="text-white">{tooltipStep.confirmedBy}</b>
                </span>
              </div>
            )}

            {tooltipIsCp && (
              <div className="flex items-center gap-1.5 text-slate-300">
                <QrCode className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>Lượt quét ghi nhận:</span>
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
                <span>Có {tooltipStep.images.length} ảnh chụp (Bấm vào dòng để xem ảnh)</span>
              </div>
            )}

            <div className="pt-1 border-t border-slate-700/80 text-[10px] text-amber-300 font-medium">
              Bấm vào biểu tượng để xem &amp; ghi nhận lịch sử điểm kiểm soát
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div className="flex items-center justify-center w-full">
      <div className="inline-flex items-center gap-0.5">
        {steps.map((step, idx) => {
          const isKho = step.stepCode === 'KHO';
          const isError = isKho && step.status === 'ERROR';
          const isCorrected = isKho && step.status === 'CORRECTED';
          const isStepDone = step.status === 'COMPLETED' && !isError && !isCorrected;

          const Icon = getStepIcon(step.stepCode);

          const nodeClass = isError
            ? 'bg-rose-500 text-white ring-2 ring-rose-300 dark:ring-rose-500/50 shadow-sm shadow-rose-500/30'
            : isCorrected
            ? 'text-white shadow-sm'
            : isStepDone
            ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/25'
            : 'bg-slate-100 text-slate-400 dark:bg-industrial-800 border border-slate-200/90 dark:border-industrial-700 dark:text-slate-500';

          const nodeStyle = isCorrected
            ? { background: 'linear-gradient(135deg, #f43f5e 50%, #10b981 50%)' }
            : undefined;

          const connectorClass = isError
            ? 'bg-rose-400'
            : isCorrected
            ? ''
            : isStepDone
            ? 'bg-emerald-500'
            : 'bg-slate-200 dark:bg-industrial-700';

          const connectorStyle = isCorrected
            ? { background: 'linear-gradient(90deg, #f43f5e 50%, #10b981 50%)' }
            : undefined;

          const ariaSuffix = isError ? ' (Sai kho)' : isCorrected ? ' (Đã quẹt lại đúng kho)' : '';

          return (
            <React.Fragment key={step.stepCode}>
              <div
                onClick={(e) => handleNodeClick(e, step)}
                onMouseEnter={(e) => handleMouseEnter(e, step)}
                onMouseLeave={handleMouseLeave}
                style={nodeStyle}
                aria-label={`${step.stepNumber}. ${step.label}${ariaSuffix}`}
                className={`relative w-[34px] h-[34px] rounded-[10px] flex items-center justify-center shrink-0 cursor-pointer transition-transform duration-150 hover:scale-110 ${nodeClass}`}
              >
                <Icon className="w-[22px] h-[22px]" />
              </div>

              {idx < steps.length - 1 && (
                <div
                  style={connectorStyle}
                  className={`w-1 h-[2.5px] rounded-full transition-colors shrink-0 ${connectorClass}`}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>

      {tooltipNode}
    </div>
  );
};
