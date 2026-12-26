import { Command, DispatchOrder, OrderTrip, PhysicalCard, TripTimelineStep, VehicleCard } from '../../types';
import { WeighingReportItem } from '../../services/reportApi';
import { formatWeightKg } from '../../utils/formatters';

export function toLocalIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDateVN(isoDate?: string | null): string {
  if (!isoDate) return '---';
  const match = isoDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  const dt = new Date(isoDate);
  if (!Number.isNaN(dt.getTime())) {
    return dt.toLocaleDateString('vi-VN');
  }
  return isoDate;
}

export function formatDateTimeVN(value?: string | null): string {
  if (!value) return '';
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return value;
  const d = String(dt.getDate()).padStart(2, '0');
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const y = dt.getFullYear();
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  return `${d}/${m}/${y} ${hh}:${mm}`;
}

export function formatTimeVN(value?: string | null): string {
  if (!value) return '';
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return value;
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  return `${d}/${m} ${hh}:${mm}`;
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
  const hasTareWeigh = item.khoiLuongGross > 0;
  const hasGrossWeigh = item.khoiLuongTare > 0 || item.khoiLuongNet > 0;
  const labels = ['Cân bì', 'Kho', 'Cân tổng', 'Cổng (Bảo vệ)', 'Cảng'];

  const logs = item.warehouseScanLogs ?? [];
  const isKhoLog = (l: { checkpointCode?: string; direction?: string }) =>
    (l.checkpointCode || l.direction || 'KHO').toUpperCase() === 'KHO' ||
    l.direction === 'WAREHOUSE_IN' ||
    l.direction === 'WAREHOUSE_OUT' ||
    l.direction === 'WAREHOUSE';
  const khoLogs = logs.filter(isKhoLog);
  const lastKho = khoLogs.length > 0 ? khoLogs[khoLogs.length - 1] : undefined;
  const khoHasWrong = khoLogs.some((l) => l.rawFlag?.trim() === '0' || l.isValid === false);
  const khoLastWrong = lastKho ? lastKho.rawFlag?.trim() === '0' || lastKho.isValid === false : false;

  let khoStatus: TripTimelineStep['status'] = 'PENDING';
  let khoMessage: string | undefined;
  if (lastKho) {
    if (khoLastWrong) {
      khoStatus = 'ERROR';
      khoMessage = 'Lỗi: Quẹt sai kho — Đang chờ quẹt lại đúng kho';
    } else if (khoHasWrong) {
      khoStatus = 'CORRECTED';
      khoMessage = 'Đã quẹt sai kho, sau đó đã quẹt lại đúng kho';
    } else {
      khoStatus = 'COMPLETED';
    }
  }

  const gateLogs = logs.filter((l) => (l.checkpointCode || l.direction || '').toUpperCase() === 'CONG_BAO_VE');
  const lastGate = gateLogs.length > 0 ? gateLogs[gateLogs.length - 1] : undefined;
  const portLogs = logs.filter((l) => (l.checkpointCode || l.direction || '').toUpperCase() === 'CANG');
  const lastPort = portLogs.length > 0 ? portLogs[portLogs.length - 1] : undefined;

  return [
    {
      stepCode: 'TARE_WEIGH',
      stepNumber: 1,
      label: labels[0],
      status: hasTareWeigh ? 'COMPLETED' : 'PENDING',
      timestamp: item.dateTime1 || item.ngayGioCan,
      locationOrReaderName: hasTareWeigh ? 'Bàn cân điện tử' : undefined,
      valueText: hasTareWeigh ? formatWeightKg(item.khoiLuongGross) : undefined,
      ticketNo: item.soPhieu,
      confirmedBy: item.nguoiCan || undefined,
    },
    {
      stepCode: 'KHO',
      stepNumber: 2,
      label: labels[1],
      status: khoStatus,
      errorMessage: khoMessage,
      timestamp: lastKho?.scanTime,
      locationOrReaderName: lastKho?.warehouseName,
      ticketNo: item.soPhieu,
      isWarehouseValid: lastKho ? !khoLastWrong : null,
      hasWrongWarehouseScan: khoHasWrong,
      scanCount: khoLogs.length,
    },
    {
      stepCode: 'GROSS_WEIGH',
      stepNumber: 3,
      label: labels[2],
      status: hasGrossWeigh ? 'COMPLETED' : 'PENDING',
      timestamp: hasGrossWeigh ? item.dateTime2 || item.ngayGioCan : undefined,
      locationOrReaderName: hasGrossWeigh ? 'Bàn cân điện tử' : undefined,
      valueText: hasGrossWeigh
        ? `${formatWeightKg(item.khoiLuongTare)} · Hàng ${formatWeightKg(item.khoiLuongNet)}`
        : undefined,
      ticketNo: item.soPhieu,
      confirmedBy: item.nguoiCan || undefined,
    },
    {
      stepCode: 'CONG_BAO_VE',
      stepNumber: 4,
      label: labels[3],
      status: lastGate ? 'COMPLETED' : 'PENDING',
      timestamp: lastGate?.scanTime,
      locationOrReaderName: lastGate?.warehouseName,
      ticketNo: item.soPhieu,
      scanCount: gateLogs.length,
    },
    {
      stepCode: 'CANG',
      stepNumber: 5,
      label: labels[4],
      status: lastPort ? 'COMPLETED' : 'PENDING',
      timestamp: lastPort?.scanTime,
      locationOrReaderName: lastPort?.warehouseName,
      ticketNo: item.soPhieu,
      scanCount: portLogs.length,
    },
  ];
}

export interface TicketProgressClassification {
  hasErrorHistory: boolean;
  hasPendingOnly: boolean;
  isAbnormal: boolean;
}

export function classifyTicketProgress(item: WeighingReportItem): TicketProgressClassification {
  const steps = item.steps && item.steps.length === 5 ? item.steps : buildReportFallbackSteps(item);
  const hasErrorHistory = steps.some((s) => s.status === 'ERROR' || s.status === 'CORRECTED');
  const hasPendingOnly = !hasErrorHistory && steps.some((s) => s.status === 'PENDING');
  return {
    hasErrorHistory,
    hasPendingOnly,
    isAbnormal: hasErrorHistory || hasPendingOnly,
  };
}

export function mapReportItemToOrderTrip(item: WeighingReportItem, existingTrips: OrderTrip[]): OrderTrip {
  const matched = existingTrips.find(
    (t) => (t.weighTicketNo || '').trim().toUpperCase() === item.soPhieu.trim().toUpperCase()
  );
  const resolvedSteps = item.steps && item.steps.length === 5 ? item.steps : buildReportFallbackSteps(item);
  const completedCount = resolvedSteps.filter(
    (s) => s.status === 'COMPLETED' || s.status === 'CORRECTED'
  ).length;
  const fallbackStep: OrderTrip['step'] =
    completedCount === 5
      ? 'COMPLETED'
      : item.khoiLuongTare > 0 || item.khoiLuongNet > 0
      ? 'SCALE_2'
      : item.khoiLuongGross > 0
      ? 'SCALE_1'
      : 'GATE_IN';

  if (matched) {
    return {
      ...matched,
      material: matched.material || item.hangHoa || undefined,
      buyer: matched.buyer || item.buyer || item.khachHang || undefined,
      seller: matched.seller || item.seller || undefined,
      operationType: matched.operationType || item.nghiepVu || undefined,
      timeline: matched.timeline?.length === 5 ? matched.timeline : resolvedSteps,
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
    material: item.hangHoa || undefined,
    buyer: item.buyer || item.khachHang || undefined,
    seller: item.seller || undefined,
    operationType: item.nghiepVu || undefined,
    step: fallbackStep,
    firstWeight: item.khoiLuongGross,
    secondWeight: item.khoiLuongTare,
    netWeight: item.khoiLuongNet,
    firstWeightTime: item.dateTime1 || item.ngayGioCan,
    secondWeightTime: item.dateTime2 || item.ngayGioCan,
    completedTime: completedCount === 5 ? item.dateTime2 || item.ngayGioCan : undefined,
    scaleOperator: item.nguoiCan,
    commandDepot: item.commandDepot ?? undefined,
    timeline: resolvedSteps,
    warehouseScanLogs: item.warehouseScanLogs,
  };
}

// =========================================================================
// EXCEL EXPORT ENGINE (SheetJS / xlsx)
// =========================================================================

export type ExcelCellValue = string | number | null | undefined;

export interface ExcelSummaryOverride {
  value?: string | number;
  formula?: string;
  format?: string;
}

export interface ExcelSheetSpec {
  sheetName: string;
  title: string;
  tuNgay?: string;
  denNgay?: string;
  filterNote?: string;
  headers: string[];
  rows: ExcelCellValue[][];
  /** Map 0-based column index -> Excel number format (mặc định '#,##0' cho ô số). */
  numericCols?: Record<number, string>;
  /** Các chỉ số cột (0-based) sẽ dùng công thức =SUM(...) ở dòng TỔNG CỘNG. */
  sumCols?: number[];
  summaryLabel?: string;
  summaryCells?: Record<number, ExcelSummaryOverride>;
  /** Tắt dòng TỔNG CỘNG nếu sheet là bảng chỉ số KPI tổng quan. */
  hideSummaryRow?: boolean;
  /** Cố định số cột / ghi đè độ rộng min-max cho auto-fit. */
  minColWidth?: number;
  maxColWidth?: number;
}

/**
 * Chuyển chỉ số cột 0-based (0 -> A, 25 -> Z, 26 -> AA) để tạo công thức Excel.
 */
export function colIndexToLetter(colIdx: number): string {
  let letter = '';
  let n = colIdx + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    letter = String.fromCharCode(65 + rem) + letter;
    n = Math.floor((n - 1) / 26);
  }
  return letter;
}

/**
 * Làm sạch tên Sheet theo chuẩn Excel: bỏ ký tự cấm (\ / ? * [ ] :),
 * giới hạn tối đa 31 ký tự và tự thêm hậu tố _2, _3 nếu trùng tên.
 */
export function sanitizeSheetName(raw: string, usedNames: Set<string>): string {
  const cleaned = (raw || 'Sheet')
    .replace(/[\\/?*[\]:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 31)
    .trim();

  const base = cleaned || 'Sheet';
  let candidate = base;
  let counter = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    const suffix = `_${counter}`;
    const trimmedBase = base.slice(0, 31 - suffix.length).trimEnd();
    candidate = `${trimmedBase}${suffix}`;
    counter += 1;
  }

  usedNames.add(candidate.toLowerCase());
  return candidate;
}

export async function exportWorkbookToExcel(
  sheets: ExcelSheetSpec[],
  filePrefix: string
): Promise<void> {
  if (!sheets.length) return;
  const XLSX = await import('xlsx');
  const workbook = XLSX.utils.book_new();
  const usedNames = new Set<string>();
  const exportedAt = formatDateTimeVN(new Date().toISOString());

  for (const spec of sheets) {
    const colCount = Math.max(1, spec.headers.length);
    const titleText = spec.title.toUpperCase();
    const metaParts: string[] = [];
    if (spec.tuNgay || spec.denNgay) {
      metaParts.push(`Kỳ báo cáo: Từ ngày ${formatDateVN(spec.tuNgay)} đến ngày ${formatDateVN(spec.denNgay)}`);
    }
    if (spec.filterNote) {
      metaParts.push(spec.filterNote);
    }
    metaParts.push(`Xuất lúc: ${exportedAt}`);
    metaParts.push('Đơn vị tính: kg');

    // Dòng 1: Tiêu đề, Dòng 2: Kỳ báo cáo & bộ lọc, Dòng 3: Trống, Dòng 4: Header bảng
    const aoa: ExcelCellValue[][] = [
      [titleText],
      [metaParts.join(' | ')],
      [],
      spec.headers,
      ...spec.rows,
    ];

    const dataStartExcelRow = 5; // 1-based Excel row (sau 3 dòng header + 1 dòng tiêu đề cột)
    const dataEndExcelRow = 4 + spec.rows.length;
    const hasDataRows = spec.rows.length > 0;
    const shouldRenderSummary =
      !spec.hideSummaryRow &&
      (Boolean(spec.sumCols?.length) || Boolean(spec.summaryCells && Object.keys(spec.summaryCells).length > 0));

    if (shouldRenderSummary) {
      const summaryRow: ExcelCellValue[] = new Array(colCount).fill('');
      summaryRow[0] = spec.summaryLabel ?? 'TỔNG CỘNG';
      aoa.push(summaryRow);
    }

    const ws = XLSX.utils.aoa_to_sheet(aoa);

    // Merge dòng tiêu đề (Row 1) & dòng thông tin kỳ báo cáo (Row 2)
    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: colCount - 1 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: colCount - 1 } },
    ];

    const numericCols = spec.numericCols ?? {};
    const maxLengths = new Array<number>(colCount).fill(0);

    // Khởi tạo độ dài theo header
    for (let c = 0; c < colCount; c += 1) {
      maxLengths[c] = Math.max(maxLengths[c], String(spec.headers[c] ?? '').length);
    }

    // Định dạng các ô dữ liệu dạng số thật (number + z format)
    for (let rIdx = 0; rIdx < spec.rows.length; rIdx += 1) {
      const row = spec.rows[rIdx];
      const excelRowZero = 4 + rIdx; // 0-based (Row 5 = index 4)
      for (let c = 0; c < colCount; c += 1) {
        const val = row[c];
        const cellAddr = XLSX.utils.encode_cell({ r: excelRowZero, c });
        const fmt = numericCols[c];

        if (typeof val === 'number' && Number.isFinite(val)) {
          const cellFmt = fmt ?? '#,##0';
          ws[cellAddr] = { t: 'n', v: val, z: cellFmt };
          const formattedLen = cellFmt.includes('.')
            ? val.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).length
            : Math.round(val).toLocaleString('en-US').length;
          maxLengths[c] = Math.max(maxLengths[c], formattedLen);
        } else {
          const textLen = String(val ?? '').length;
          maxLengths[c] = Math.max(maxLengths[c], textLen);
        }
      }
    }

    // Gắn công thức =SUM(...) và ô tổng hợp cho dòng TỔNG CỘNG
    if (shouldRenderSummary) {
      const summaryRowZero = 4 + spec.rows.length;
      const sumLabel = spec.summaryLabel ?? 'TỔNG CỘNG';
      maxLengths[0] = Math.max(maxLengths[0], sumLabel.length);

      for (const c of spec.sumCols ?? []) {
        const colLetter = colIndexToLetter(c);
        const cellAddr = XLSX.utils.encode_cell({ r: summaryRowZero, c });
        const fmt = numericCols[c] ?? '#,##0';
        const computedSum = spec.rows.reduce<number>(
          (acc, row) => acc + (typeof row[c] === 'number' && Number.isFinite(row[c] as number) ? (row[c] as number) : 0),
          0
        );

        if (hasDataRows) {
          ws[cellAddr] = {
            t: 'n',
            f: `SUM(${colLetter}${dataStartExcelRow}:${colLetter}${dataEndExcelRow})`,
            v: Math.round(computedSum * 100) / 100,
            z: fmt,
          };
        } else {
          ws[cellAddr] = { t: 'n', v: 0, z: fmt };
        }
        maxLengths[c] = Math.max(
          maxLengths[c],
          Math.round(computedSum).toLocaleString('en-US').length + 1
        );
      }

      if (spec.summaryCells) {
        for (const [colStr, override] of Object.entries(spec.summaryCells)) {
          const c = Number(colStr);
          if (!Number.isInteger(c) || c < 0 || c >= colCount) continue;
          const cellAddr = XLSX.utils.encode_cell({ r: summaryRowZero, c });
          const fmt = override.format ?? numericCols[c] ?? '#,##0';
          if (override.formula) {
            ws[cellAddr] = {
              t: 'n',
              f: override.formula,
              v: typeof override.value === 'number' ? override.value : 0,
              z: fmt,
            };
          } else if (typeof override.value === 'number') {
            ws[cellAddr] = { t: 'n', v: override.value, z: fmt };
          } else {
            ws[cellAddr] = { t: 's', v: String(override.value ?? '') };
          }
          maxLengths[c] = Math.max(maxLengths[c], String(override.value ?? '').length);
        }
      }
    }

    // Tự động căn độ rộng cột (auto-fit + đệm 4 ký tự, trần tối đa 42 ký tự)
    const minW = spec.minColWidth ?? 7;
    const maxW = spec.maxColWidth ?? 42;
    ws['!cols'] = maxLengths.map((len, idx) => ({
      wch: Math.max(idx === 0 ? Math.max(minW, 12) : minW, Math.min(maxW, Math.ceil(len) + 4)),
    }));

    const safeName = sanitizeSheetName(spec.sheetName, usedNames);
    XLSX.utils.book_append_sheet(workbook, ws, safeName);
  }

  const dateTag = toLocalIsoDate(new Date()).replace(/-/g, '');
  XLSX.writeFile(workbook, `${filePrefix}_${dateTag}.xlsx`);
}

// =========================================================================
// SHARED TICKET ROW BUILDERS (dùng chung cho ReportsView & 3 Báo cáo con)
// =========================================================================

export const STANDARD_TICKET_HEADERS = [
  'STT',
  'Số Phiếu',
  'Ngày Giờ Cân',
  'Biển Số Xe',
  'Lái Xe',
  'Bên Mua',
  'Bên Bán',
  'Hàng Hóa',
  'Loại Nghiệp Vụ',
  'Tổng (kg)',
  'Bì (kg)',
  'Hàng (kg)',
  'Người Cân',
];

export const STANDARD_TICKET_NUMERIC_COLS: Record<number, string> = {
  0: '#,##0',
  9: '#,##0',
  10: '#,##0',
  11: '#,##0',
};

export const STANDARD_TICKET_SUM_COLS = [9, 10, 11];

export function mapTicketToStandardRow(it: WeighingReportItem, idx: number): ExcelCellValue[] {
  return [
    idx + 1,
    it.soPhieu,
    formatDateTimeVN(it.ngayGioCan),
    it.bienSoXe,
    it.driverName?.trim() || it.laiXe || 'Tài xế vãng lai',
    it.buyer || it.khachHang || '',
    it.seller || '',
    it.hangHoa || '',
    it.nghiepVu || '',
    Math.round(it.khoiLuongGross || 0),
    Math.round(it.khoiLuongTare || 0),
    Math.round(it.khoiLuongNet || 0),
    it.nguoiCan || '',
  ];
}

export const DETAILED_TICKET_HEADERS = [
  ...STANDARD_TICKET_HEADERS,
  'Mã Lệnh',
  'Số Thẻ',
  'Cân Bì (Giờ)',
  'Kho (Giờ)',
  'Cân Tổng (Giờ)',
  'Cổng Bảo Vệ (Giờ)',
  'Cảng (Giờ)',
  'Trạng Thái Tiến Trình',
  'Ghi Chú',
];

export const DETAILED_TICKET_NUMERIC_COLS: Record<number, string> = STANDARD_TICKET_NUMERIC_COLS;
export const DETAILED_TICKET_SUM_COLS = STANDARD_TICKET_SUM_COLS;

export interface TicketEnrichmentIndex {
  cmdCodeByTicket: Map<string, string>;
  cmdCodeByPlate: Map<string, string>;
  cardNoByPlate: Map<string, string>;
  noteByTicket: Map<string, string>;
}

export function buildTicketEnrichmentIndex(
  commands: Command[],
  orders: DispatchOrder[],
  trips: OrderTrip[],
  vehicles: VehicleCard[],
  cards: PhysicalCard[]
): TicketEnrichmentIndex {
  const cmdById = new Map<string, Command>(commands.map((c) => [c.id, c]));
  const orderById = new Map<string, DispatchOrder>(orders.map((o) => [o.id, o]));
  const cmdCodeByTicket = new Map<string, string>();
  const cmdCodeByPlate = new Map<string, string>();
  const cardNoByPlate = new Map<string, string>();
  const noteByTicket = new Map<string, string>();

  for (const trip of trips) {
    const order = orderById.get(trip.orderId);
    const cmdCode = order?.commandIds.length
      ? cmdById.get(order.commandIds[0])?.code || order.code
      : order?.code || '';
    const tKey = (trip.weighTicketNo || '').trim().toUpperCase();
    const pKey = normalizePlateKey(trip.plateNumber);
    if (tKey && cmdCode) cmdCodeByTicket.set(tKey, cmdCode);
    if (tKey && trip.notes?.trim()) noteByTicket.set(tKey, trip.notes.trim());
    if (pKey && cmdCode && !cmdCodeByPlate.has(pKey)) cmdCodeByPlate.set(pKey, cmdCode);
  }

  for (const card of cards) {
    const pKey = normalizePlateKey(card.plateNumber);
    const cardLabel = (card.cardNumber || card.cardNumberFormatted || '').trim();
    if (pKey && cardLabel) {
      cardNoByPlate.set(pKey, cardLabel);
    }
  }

  for (const veh of vehicles) {
    const pKey = normalizePlateKey(veh.plateNumber);
    if (pKey && !cardNoByPlate.has(pKey) && veh.hasPhysicalCard && veh.cardNumberFormatted) {
      cardNoByPlate.set(pKey, veh.cardNumberFormatted);
    }
  }

  return { cmdCodeByTicket, cmdCodeByPlate, cardNoByPlate, noteByTicket };
}

export function mapTicketToDetailedRow(
  it: WeighingReportItem,
  idx: number,
  index: TicketEnrichmentIndex
): ExcelCellValue[] {
  const tKey = it.soPhieu.trim().toUpperCase();
  const pKey = normalizePlateKey(it.bienSoXe);
  const steps = it.steps && it.steps.length === 5 ? it.steps : buildReportFallbackSteps(it);
  const step1 = steps.find((s) => s.stepCode === 'TARE_WEIGH');
  const step2 = steps.find((s) => s.stepCode === 'KHO');
  const step3 = steps.find((s) => s.stepCode === 'GROSS_WEIGH');
  const step4 = steps.find((s) => s.stepCode === 'CONG_BAO_VE');
  const step5 = steps.find((s) => s.stepCode === 'CANG');

  const doneCount = steps.filter((s) => s.status === 'COMPLETED' || s.status === 'CORRECTED').length;

  let progressText = `Đang xử lý (${doneCount}/5 bước)`;
  if (step2?.status === 'ERROR') {
    progressText = `Sai kho (${doneCount}/5 bước)`;
  } else if (step2?.status === 'CORRECTED') {
    progressText = `Đã quẹt lại đúng kho (${doneCount}/5 bước)`;
  } else if (doneCount === 5) {
    progressText = 'Hoàn tất 5/5 bước';
  }

  const cmdCode = index.cmdCodeByTicket.get(tKey) || index.cmdCodeByPlate.get(pKey) || '';
  const cardNo = index.cardNoByPlate.get(pKey) || '';
  const noteParts = [
    index.noteByTicket.get(tKey),
    ...steps.map((s) => s.note).filter(Boolean),
  ].filter(Boolean);
  const uniqueNotes = Array.from(new Set(noteParts)).join('; ');

  return [
    ...mapTicketToStandardRow(it, idx),
    cmdCode,
    cardNo,
    (step1?.status === 'COMPLETED' || step1?.status === 'CORRECTED') ? formatTimeVN(step1.timestamp || it.dateTime1 || it.ngayGioCan) : '',
    (step2?.status === 'COMPLETED' || step2?.status === 'CORRECTED') ? formatTimeVN(step2.timestamp) : '',
    (step3?.status === 'COMPLETED' || step3?.status === 'CORRECTED') ? formatTimeVN(step3.timestamp || it.dateTime2 || it.ngayGioCan) : '',
    (step4?.status === 'COMPLETED' || step4?.status === 'CORRECTED') ? formatTimeVN(step4.timestamp) : '',
    (step5?.status === 'COMPLETED' || step5?.status === 'CORRECTED') ? formatTimeVN(step5.timestamp) : '',
    progressText,
    uniqueNotes,
  ];
}
