/**
 * Vietnamese Industrial Logistics formatting utilities
 */

/**
 * Định dạng số lượng theo chuẩn Việt Nam (phân tách hàng nghìn bằng dấu chấm, tối đa 2 chữ số thập phân, bỏ .00 thừa).
 * Ví dụ: 6610 -> "6.610", 704770 -> "704.770", 2780.5 -> "2.780,5"
 */
export function formatKgNumber(kg?: number | null): string {
  if (kg === undefined || kg === null || isNaN(kg)) return '---';
  const rounded = Math.round(kg * 100) / 100;
  return rounded.toLocaleString('vi-VN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

/**
 * Hàm định dạng khối lượng chuẩn toàn hệ thống theo đơn vị kg.
 * Ví dụ: formatWeightKg(6610) -> "6.610 kg"; formatWeightKg(6610, false) -> "6.610"
 */
export function formatWeightKg(kg?: number | null, includeUnit = true): string {
  if (kg === undefined || kg === null || isNaN(kg)) return '---';
  const formatted = formatKgNumber(kg);
  return includeUnit ? `${formatted} kg` : formatted;
}

/**
 * Alias tương thích — toàn bộ hệ thống sử dụng đơn vị gốc kg.
 */
export function formatWeight(kg?: number | null): string {
  return formatWeightKg(kg, true);
}

export function formatPlate(plate: string): string {
  if (!plate) return '';
  return plate.trim().toUpperCase();
}

export function formatDateTime(isoString?: string): string {
  if (!isoString) return '---';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    const hours = String(d.getHours()).padStart(2, '0');
    const mins = String(d.getMinutes()).padStart(2, '0');
    const secs = String(d.getSeconds()).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${hours}:${mins}:${secs} ${day}/${month}/${year}`;
  } catch {
    return isoString;
  }
}

export function formatDateOnly(isoString?: string): string {
  if (!isoString) return '---';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  } catch {
    return isoString;
  }
}

export function formatTimeOnly(isoString?: string): string {
  if (!isoString) return '---';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    const hours = String(d.getHours()).padStart(2, '0');
    const mins = String(d.getMinutes()).padStart(2, '0');
    const secs = String(d.getSeconds()).padStart(2, '0');
    return `${hours}:${mins}:${secs}`;
  } catch {
    return isoString;
  }
}

export function getGateStepMeta(step: string) {
  switch (step) {
    case 'GATE_IN':
      return {
        label: 'Chờ vào cổng',
        shortLabel: 'Vào cổng',
        badgeColor: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300 border-sky-300 dark:border-sky-800',
        dotColor: 'bg-sky-500',
        stepIndex: 1,
      };
    case 'SCALE_1':
      return {
        label: 'Cân lần 1',
        shortLabel: 'Cân #1',
        badgeColor: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-300 dark:border-amber-800',
        dotColor: 'bg-amber-500',
        stepIndex: 2,
      };
    case 'LOADING_UNLOADING':
      return {
        label: 'Đang bốc dỡ hàng',
        shortLabel: 'Bốc dỡ',
        badgeColor: 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 border-purple-300 dark:border-purple-800',
        dotColor: 'bg-purple-500',
        stepIndex: 3,
      };
    case 'SCALE_2':
      return {
        label: 'Cân lần 2',
        shortLabel: 'Cân #2',
        badgeColor: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 border-indigo-300 dark:border-indigo-800',
        dotColor: 'bg-indigo-500',
        stepIndex: 4,
      };
    case 'GATE_OUT':
      return {
        label: 'Chờ kiểm tra cổng ra',
        shortLabel: 'Cổng ra',
        badgeColor: 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300 border-teal-300 dark:border-teal-800',
        dotColor: 'bg-teal-500',
        stepIndex: 5,
      };
    case 'COMPLETED':
      return {
        label: 'Hoàn tất chuyến',
        shortLabel: 'Hoàn tất',
        badgeColor: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800',
        dotColor: 'bg-emerald-500',
        stepIndex: 6,
      };
    default:
      return {
        label: step,
        shortLabel: step,
        badgeColor: 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300 border-slate-300',
        dotColor: 'bg-slate-400',
        stepIndex: 0,
      };
  }
}
