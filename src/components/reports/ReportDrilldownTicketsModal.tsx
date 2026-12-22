import React, { useMemo, useState } from 'react';
import { FileText, Package, Scale } from 'lucide-react';
import { Modal } from '../common/Modal';
import { WeighingReportItem } from '../../services/reportApi';
import { formatWeightKg } from '../../utils/formatters';
import { TripTimelineStepper } from '../dispatch/TripTimelineStepper';
import { TripDetailModal } from '../dispatch/TripDetailModal';
import { WeighingTicketModal } from '../dispatch/WeighingTicketModal';
import {
  WarehouseScanHistoryContext,
  WarehouseScanHistoryModal,
} from '../dispatch/WarehouseScanHistoryModal';
import { useStore } from '../../store/dispatchStore';
import { OrderTrip, TripStepCode } from '../../types';
import { buildReportFallbackSteps, mapReportItemToOrderTrip } from './reportUtils';

interface ReportDrilldownTicketsModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  tickets: WeighingReportItem[];
  highlightPartnerName?: string;
}

function normalizePartner(s?: string | null): string {
  return (s || '').trim().toLowerCase();
}

export const ReportDrilldownTicketsModal: React.FC<ReportDrilldownTicketsModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  tickets,
  highlightPartnerName,
}) => {
  const { trips } = useStore();
  const [selectedTrip, setSelectedTrip] = useState<OrderTrip | null>(null);
  const [ticketPrintTrip, setTicketPrintTrip] = useState<OrderTrip | null>(null);
  const [warehouseLogsState, setWarehouseLogsState] = useState<{
    item: WeighingReportItem;
    focusStepCode: TripStepCode;
  } | null>(null);

  const totalNetKg = useMemo(
    () => tickets.reduce((sum, t) => sum + (t.khoiLuongNet || 0), 0),
    [tickets]
  );

  const warehouseModalContext = useMemo<WarehouseScanHistoryContext | null>(() => {
    if (!warehouseLogsState) return null;
    const item = warehouseLogsState.item;
    const partnerLabel = [item.buyer || item.khachHang, item.seller]
      .filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx)
      .join(' — ');
    return {
      plateNumber: item.bienSoXe,
      driverName: item.driverName?.trim() || item.laiXe,
      material: item.hangHoa,
      weighTicketNo: item.soPhieu,
      commandDepot: item.commandDepot,
      partnerLabel: partnerLabel || undefined,
      steps: item.steps && item.steps.length === 5 ? item.steps : buildReportFallbackSteps(item),
      warehouseScanLogs: item.warehouseScanLogs,
    };
  }, [warehouseLogsState]);

  const handleOpenTripDetail = (item: WeighingReportItem) => {
    setSelectedTrip(mapReportItemToOrderTrip(item, trips));
  };

  const partnerNorm = highlightPartnerName ? normalizePartner(highlightPartnerName) : '';

  const resolvePartnerRoleBadge = (it: WeighingReportItem) => {
    if (!partnerNorm) return null;
    const isBuyer = normalizePartner(it.buyer) === partnerNorm;
    const isSeller = normalizePartner(it.seller) === partnerNorm;
    if (isBuyer && isSeller) {
      return (
        <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800 whitespace-nowrap">
          Mua &amp; Bán
        </span>
      );
    }
    if (isSeller) {
      return (
        <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800 whitespace-nowrap">
          Bên bán
        </span>
      );
    }
    return (
      <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800 whitespace-nowrap">
        Bên mua
      </span>
    );
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        maxWidth="wide"
        backdropClassName="p-3 sm:p-5"
        bodyClassName="p-4 sm:p-6 flex flex-col flex-1 min-h-0 overflow-hidden text-industrial-800 dark:text-industrial-200"
        title={
          <div className="flex items-center gap-2">
            <span className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </span>
            <span className="truncate">{title}</span>
          </div>
        }
        subtitle={subtitle}
      >
        <div className="flex flex-col flex-1 min-h-0 gap-4">
          {/* Summary Strip */}
          <div className="shrink-0 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="px-4 py-3 rounded-xl bg-slate-50 dark:bg-industrial-950 border border-slate-200 dark:border-industrial-800 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Package className="w-4 h-4 text-amber-500" />
                Số phiếu cân trong kỳ
              </span>
              <span className="text-base font-mono font-black text-industrial-900 dark:text-white">
                {tickets.length} phiếu
              </span>
            </div>
            <div className="px-4 py-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                <Scale className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                Tổng khối lượng hàng
              </span>
              <span className="text-base font-mono font-black text-emerald-700 dark:text-emerald-300">
                {formatWeightKg(totalNetKg)}
              </span>
            </div>
          </div>

          {/* Drilldown Tickets Table */}
          <div className="flex-1 min-h-0 flex flex-col rounded-xl border border-slate-200 dark:border-industrial-800 overflow-hidden bg-white dark:bg-industrial-900">
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-industrial-950 border-b border-slate-200 dark:border-industrial-800 text-[11px] font-bold uppercase text-slate-600 dark:text-slate-400">
                  <tr className="divide-x divide-slate-200 dark:divide-industrial-800">
                    <th className="py-2.5 px-2.5 text-center w-12 whitespace-nowrap">STT</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Số Phiếu</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Ngày Giờ</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Biển Số Xe</th>
                    {highlightPartnerName ? (
                      <th className="py-2.5 px-3 text-center whitespace-nowrap">Vai Trò</th>
                    ) : (
                      <th className="py-2.5 px-3 min-w-[150px] whitespace-nowrap">Bên Mua / Bán</th>
                    )}
                    <th className="py-2.5 px-3 min-w-[120px] whitespace-nowrap">Hàng Hóa</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Tổng (kg)</th>
                    <th className="py-2.5 px-3 text-right whitespace-nowrap">Bì (kg)</th>
                    <th className="py-2.5 px-3 text-right text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      Hàng (kg)
                    </th>
                    <th className="py-2.5 px-2.5 text-center w-[224px] min-w-[224px] whitespace-nowrap">Tiến Trình</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-industrial-800">
                  {tickets.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-10 text-center text-slate-400 dark:text-slate-500">
                        Chưa có phiếu cân nào phát sinh trong kỳ đã chọn.
                      </td>
                    </tr>
                  ) : (
                    tickets.map((it, idx) => (
                      <tr
                        key={it.soPhieu}
                        onClick={() => handleOpenTripDetail(it)}
                        title="Bấm để xem Chi tiết chuyến xe (5 bước)"
                        className="cursor-pointer divide-x divide-slate-200/80 dark:divide-industrial-800/75 hover:bg-amber-50/50 dark:hover:bg-industrial-800/60 transition-colors"
                      >
                        <td className="py-2.5 px-2.5 text-center font-mono text-slate-500 whitespace-nowrap">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap">
                          {it.soPhieu}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {new Date(it.ngayGioCan).toLocaleDateString('vi-VN')}{' '}
                          {new Date(it.ngayGioCan).toLocaleTimeString('vi-VN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className="inline-block font-mono font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-industrial-800 border border-slate-200 dark:border-industrial-700 text-industrial-900 dark:text-white">
                            {it.bienSoXe}
                          </span>
                        </td>
                        {highlightPartnerName ? (
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            {resolvePartnerRoleBadge(it)}
                          </td>
                        ) : (
                          <td
                            className="py-2.5 px-3 min-w-[150px] max-w-[260px]"
                            title={`Mua: ${it.buyer || it.khachHang || '---'} | Bán: ${it.seller || '---'}`}
                          >
                            <span className="block truncate font-medium text-industrial-900 dark:text-white">
                              {it.buyer || it.khachHang || '---'}
                            </span>
                            {it.seller && (
                              <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                                Bán: {it.seller}
                              </span>
                            )}
                          </td>
                        )}
                        <td className="py-2.5 px-3 min-w-[120px] max-w-[210px]" title={it.hangHoa}>
                          <span className="block truncate text-slate-700 dark:text-slate-300">
                            {it.hangHoa}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {formatWeightKg(it.khoiLuongGross, false)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {formatWeightKg(it.khoiLuongTare, false)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-black text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                          {formatWeightKg(it.khoiLuongNet, false)}
                        </td>
                        <td
                          className="py-2 px-2.5 text-center w-[224px] min-w-[224px] whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <TripTimelineStepper
                            steps={
                              it.steps && it.steps.length === 5 ? it.steps : buildReportFallbackSteps(it)
                            }
                            warehouseScanLogs={it.warehouseScanLogs}
                            commandDepot={it.commandDepot}
                            onOpenWarehouseLogs={(focusStepCode) =>
                              setWarehouseLogsState({ item: it, focusStepCode })
                            }
                          />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="shrink-0 flex justify-end pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-industrial-800 hover:bg-slate-200 dark:hover:bg-industrial-700 text-slate-700 dark:text-slate-200 transition"
            >
              Đóng
            </button>
          </div>
        </div>
      </Modal>

      <TripDetailModal
        isOpen={Boolean(selectedTrip)}
        onClose={() => setSelectedTrip(null)}
        trip={selectedTrip}
        onOpenWeighing={() => {}}
        onOpenTicket={(trip) => setTicketPrintTrip(trip)}
      />

      <WeighingTicketModal
        isOpen={Boolean(ticketPrintTrip)}
        onClose={() => setTicketPrintTrip(null)}
        trip={ticketPrintTrip}
      />

      <WarehouseScanHistoryModal
        isOpen={Boolean(warehouseLogsState)}
        onClose={() => setWarehouseLogsState(null)}
        context={warehouseModalContext}
        focusStepCode={warehouseLogsState?.focusStepCode}
      />
    </>
  );
};
