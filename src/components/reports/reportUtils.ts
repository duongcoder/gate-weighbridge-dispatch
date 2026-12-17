import { OrderTrip, TripTimelineStep } from '../../types';
import { WeighingReportItem } from '../../services/reportApi';
import { formatWeightKg } from '../../utils/formatters';

export function toLocalIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getDefaultReportDates(baseDate: Date = new Date()) {
  const y = baseDate.getFullYear();
  const m = baseDate.getMonth();
  const d = baseDate.getDate();

  return {
    todayStr: toLocalIsoDate(baseDate),
    firstDayOfMonth: toLocalIsoDate(new Date(y, m, 1)),
    sevenDaysAgoStr: toLocalIsoDate(new Date(y, m, d - 7)),
    thirtyDaysAgoStr: toLocalIsoDate(new Date(y, m, d - 29)),
  };
}

export function isInboundOp(op: string): boolean {
  const lower = (op || '').toLowerCase();
  return lower.includes('nhập') || lower.includes('nhap');
}

export function isOutboundOp(op: string): boolean {
  const lower = (op || '').toLowerCase();
  return lower.includes('xuất') || lower.includes('xuat');
}

export function normalizePlateKey(plate?: string | null): string {
  if (!plate) return '';
  return plate.trim().toUpperCase().replace(/[\s.-]+/g, '');
}

export function normalizeTextKey(text?: string | null): string {
  if (!text) return '';
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function buildReportFallbackSteps(item: WeighingReportItem): TripTimelineStep[] {
  const hasWeigh1 = item.khoiLuongGross > 0;
  const hasWeigh2 = item.khoiLuongTare > 0 || item.khoiLuongNet > 0;
  const completed = [hasWeigh1, false, false, hasWeigh2];
  let highestIdx = -1;
  for (let i = completed.length - 1; i >= 0; i--) {
    if (completed[i]) {
      highestIdx = i;
      break;
    }
  }
  const currentIdx = !hasWeigh2 && highestIdx < 3 ? highestIdx + 1 : -1;
  const statusOf = (idx: number): TripTimelineStep['status'] =>
    completed[idx] ? 'COMPLETED' : idx === currentIdx ? 'CURRENT' : 'PENDING';

  return [
    {
      stepCode: 'WEIGH_1',
      stepNumber: 1,
      label: 'Vào cổng & Cân lần 1',
      status: statusOf(0),
      timestamp: item.ngayGioCan,
      locationOrReaderName: hasWeigh1 ? 'Bàn cân điện tử' : undefined,
      valueText: hasWeigh1 ? formatWeightKg(item.khoiLuongGross) : undefined,
      ticketNo: item.soPhieu,
    },
    { stepCode: 'WAREHOUSE_IN', stepNumber: 2, label: 'Vào kho', status: statusOf(1), ticketNo: item.soPhieu },
    { stepCode: 'WAREHOUSE_OUT', stepNumber: 3, label: 'Ra kho', status: statusOf(2), ticketNo: item.soPhieu },
    {
      stepCode: 'WEIGH_2',
      stepNumber: 4,
      label: 'Cân lần 2 & Ra cổng',
      status: statusOf(3),
      timestamp: hasWeigh2 ? item.ngayGioCan : undefined,
      locationOrReaderName: hasWeigh2 ? 'Bàn cân điện tử' : undefined,
      valueText: hasWeigh2
        ? `${formatWeightKg(item.khoiLuongTare)} · Hàng ${formatWeightKg(item.khoiLuongNet)}`
        : undefined,
      ticketNo: item.soPhieu,
    },
  ];
}

export function mapReportItemToOrderTrip(item: WeighingReportItem, existingTrips: OrderTrip[]): OrderTrip {
  const matched = existingTrips.find(
    (t) => (t.weighTicketNo || '').trim().toUpperCase() === item.soPhieu.trim().toUpperCase()
  );
  if (matched) {
    return {
      ...matched,
      timeline: matched.timeline?.length === 4 ? matched.timeline : item.steps || buildReportFallbackSteps(item),
      warehouseScanLogs: matched.warehouseScanLogs ?? item.warehouseScanLogs,
      commandDepot: matched.commandDepot ?? item.commandDepot ?? undefined,
    };
  }

  return {
    id: `rpt-${item.soPhieu}`,
    orderId: '',
    vehicleId: '',
    weighTicketNo: item.soPhieu,
    weighDate: item.ngayGioCan,
    plateNumber: item.bienSoXe,
    driverName: item.driverName?.trim() || item.laiXe || 'Tài xế vãng lai',
    driverPhone: item.driverPhone || undefined,
    transportCompany: item.buyer || item.seller || item.khachHang || '---',
    step: 'COMPLETED',
    firstWeight: item.khoiLuongGross,
    secondWeight: item.khoiLuongTare,
    netWeight: item.khoiLuongNet,
    firstWeightTime: item.dateTime1 || item.ngayGioCan,
    secondWeightTime: item.dateTime2 || item.ngayGioCan,
    completedTime: item.dateTime2 || item.ngayGioCan,
    scaleOperator: item.nguoiCan,
    commandDepot: item.commandDepot ?? undefined,
    timeline: item.steps && item.steps.length === 4 ? item.steps : buildReportFallbackSteps(item),
    warehouseScanLogs: item.warehouseScanLogs,
  };
}

export interface ExcelExportOptions {
  headers: string[];
  rows: (string | number)[][];
  colWidths: number[];
  sheetName: string;
  filePrefix: string;
}

export async function exportRowsToExcel({
  headers,
  rows,
  colWidths,
  sheetName,
  filePrefix,
}: ExcelExportOptions): Promise<void> {
  const XLSX = await import('xlsx');
  const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  worksheet['!cols'] = colWidths.map((wch) => ({ wch }));
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  const dateTag = toLocalIsoDate(new Date()).replace(/-/g, '');
  XLSX.writeFile(workbook, `${filePrefix}_${dateTag}.xlsx`);
}
