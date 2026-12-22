import React, { useEffect, useState, useMemo } from 'react';
import {
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  ImageOff,
  Loader2,
  Maximize2,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  WeighingReportItem,
  WeighingImageItem,
  reportApi,
  buildImageViewUrl,
} from '../../services/reportApi';
import { formatWeightKg } from '../../utils/formatters';

interface ReportTicketDetailModalProps {
  ticket: WeighingReportItem | null;
  onClose: () => void;
}

function collectStepImages(ticket: WeighingReportItem | null): WeighingImageItem[] {
  if (!ticket?.steps?.length) return [];
  const items: WeighingImageItem[] = [];
  const seen = new Set<string>();

  for (const step of ticket.steps) {
    const inferredRound: 1 | 2 | undefined =
      step.stepCode === 'TARE_WEIGH' ? 1 : step.stepCode === 'GROSS_WEIGH' ? 2 : undefined;

    for (const img of step.imageItems ?? []) {
      const path = img.path?.trim();
      if (path && !seen.has(path)) {
        seen.add(path);
        items.push({
          key: `${step.stepCode}_${img.key}`,
          label: img.label || step.label,
          path,
          round: inferredRound,
          roundTime: step.timestamp || undefined,
        });
      }
    }
  }

  return items;
}

function getImageDisplayRank(img: WeighingImageItem): number {
  const lbl = (img.label || '').toLowerCase();
  if (lbl.startsWith('toàn cảnh')) return 99;
  const camMatch = lbl.match(/camera\s*(\d+)/i);
  if (camMatch) return Number(camMatch[1]);
  return 50;
}

function sortRoundImages(items: WeighingImageItem[]): WeighingImageItem[] {
  return [...items].sort((a, b) => getImageDisplayRank(a) - getImageDisplayRank(b));
}

function mergeImageLists(
  primary: WeighingImageItem[],
  secondary: WeighingImageItem[]
): WeighingImageItem[] {
  const merged: WeighingImageItem[] = [];
  const seen = new Set<string>();

  for (const img of [...primary, ...secondary]) {
    const path = img.path?.trim();
    if (path && !seen.has(path)) {
      seen.add(path);
      merged.push({ ...img, path });
    }
  }

  return merged;
}

interface ImageGroupSectionProps {
  title: string;
  timeText?: string | null;
  items: WeighingImageItem[];
  brokenPaths: Set<string>;
  onMarkBroken: (path: string) => void;
  onOpenZoom: (item: WeighingImageItem) => void;
}

const ImageGroupSection: React.FC<ImageGroupSectionProps> = ({
  title,
  timeText,
  items,
  brokenPaths,
  onMarkBroken,
  onOpenZoom,
}) => {
  if (items.length === 0) return null;

  const gridColsClass =
    items.length >= 3
      ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5'
      : 'grid grid-cols-1 sm:grid-cols-2 gap-3';

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="text-[11px] font-bold text-industrial-900 dark:text-slate-200 flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
          {title}
          <span className="text-slate-400 font-normal">({items.length} ảnh)</span>
        </span>
        {timeText && (
          <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-500 dark:text-slate-400">
            <Clock className="w-3 h-3 text-slate-400" />
            {timeText}
          </span>
        )}
      </div>

      <div className={gridColsClass}>
        {items.map((img) => {
          const isBroken = brokenPaths.has(img.path);
          const src = buildImageViewUrl(img.path, img.url);
          return (
            <figure
              key={`${img.key}-${img.path}`}
              className="group relative bg-slate-50 dark:bg-industrial-950 border border-slate-200 dark:border-industrial-800 rounded-xl overflow-hidden"
            >
              <figcaption className="px-2.5 py-1.5 flex items-center justify-between border-b border-slate-200 dark:border-industrial-800">
                <span className="text-[11px] font-bold text-industrial-900 dark:text-industrial-100 truncate">
                  {img.label}
                </span>
              </figcaption>

              {isBroken ? (
                <div
                  className="aspect-[4/3] w-full flex flex-col items-center justify-center gap-1.5 px-2 bg-slate-100/80 dark:bg-industrial-900/70 text-slate-400 dark:text-slate-500 text-center"
                  title={img.path}
                >
                  <ImageOff className="w-5 h-5 text-slate-300 dark:text-industrial-600" />
                  <span className="text-[11px] font-medium">Không tìm thấy tệp ảnh</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenZoom(img)}
                  className="relative block w-full aspect-[4/3] bg-slate-100 dark:bg-industrial-900 cursor-zoom-in overflow-hidden"
                  title={`Phóng to: ${img.label}`}
                >
                  <img
                    src={src}
                    alt={`${title} - ${img.label}`}
                    loading="lazy"
                    onError={() => onMarkBroken(img.path)}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                  />
                  <span className="absolute bottom-1.5 right-1.5 p-1 rounded-md bg-black/55 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                    <Maximize2 className="w-3.5 h-3.5" />
                  </span>
                </button>
              )}
            </figure>
          );
        })}
      </div>
    </div>
  );
};

export const ReportTicketDetailModal: React.FC<ReportTicketDetailModalProps> = ({
  ticket,
  onClose,
}) => {
  const [fetchedPayload, setFetchedPayload] = useState<{
    soPhieu: string;
    images: WeighingImageItem[];
    dateTime1?: string | null;
    dateTime2?: string | null;
  } | null>(null);
  const [fetchedError, setFetchedError] = useState<{
    soPhieu: string;
    message: string;
  } | null>(null);
  const [brokenPaths, setBrokenPaths] = useState<Set<string>>(new Set());
  const [zoomIndex, setZoomIndex] = useState<number | null>(null);

  const preloadedImages = useMemo(
    () => mergeImageLists(ticket?.images ?? [], collectStepImages(ticket)),
    [ticket]
  );

  const needsFetch = Boolean(
    ticket && (ticket.hasImages || ticket.hasImage) && (!ticket.images || ticket.images.length === 0)
  );

  useEffect(() => {
    if (!ticket || !needsFetch) return;
    if (fetchedPayload?.soPhieu === ticket.soPhieu) return;

    let cancelled = false;
    reportApi
      .getWeighingImages(ticket.soPhieu)
      .then((res) => {
        if (cancelled) return;
        setFetchedPayload({
          soPhieu: ticket.soPhieu,
          images: res.images ?? [],
          dateTime1: res.dateTime1,
          dateTime2: res.dateTime2,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        console.error('Lỗi khi tải ảnh phiếu cân:', err);
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Không thể tải ảnh từ máy chủ.';
        setFetchedError({ soPhieu: ticket.soPhieu, message: msg });
      });

    return () => {
      cancelled = true;
    };
  }, [ticket, needsFetch, fetchedPayload?.soPhieu]);

  const activeFetched = ticket && fetchedPayload?.soPhieu === ticket.soPhieu ? fetchedPayload : null;
  const images = useMemo(
    () => mergeImageLists(activeFetched?.images ?? [], preloadedImages),
    [activeFetched, preloadedImages]
  );

  const loading = Boolean(
    ticket &&
      needsFetch &&
      activeFetched === null &&
      fetchedError?.soPhieu !== ticket.soPhieu
  );
  const errorMsg =
    ticket && fetchedError?.soPhieu === ticket.soPhieu && images.length === 0
      ? fetchedError.message
      : null;
  const dateTime1 = activeFetched?.dateTime1 ?? ticket?.dateTime1;
  const dateTime2 = activeFetched?.dateTime2 ?? ticket?.dateTime2;

  const round1Images = useMemo(
    () => sortRoundImages(images.filter((img) => img.round === 1)),
    [images]
  );
  const round2Images = useMemo(
    () => sortRoundImages(images.filter((img) => img.round === 2)),
    [images]
  );
  const otherImages = useMemo(
    () => sortRoundImages(images.filter((img) => img.round !== 1 && img.round !== 2)),
    [images]
  );

  // Thứ tự điều hướng Lightbox (khớp đúng trình tự Lần 1 -> Lần 2 -> Khác, bỏ ảnh lỗi)
  const navigableImages = useMemo(
    () =>
      [...round1Images, ...round2Images, ...otherImages].filter(
        (img) => !brokenPaths.has(img.path)
      ),
    [round1Images, round2Images, otherImages, brokenPaths]
  );

  const activeZoomItem =
    zoomIndex !== null && zoomIndex >= 0 && zoomIndex < navigableImages.length
      ? navigableImages[zoomIndex]
      : null;

  useEffect(() => {
    if (zoomIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setZoomIndex(null);
      } else if (e.key === 'ArrowLeft' && navigableImages.length > 1) {
        setZoomIndex((prev) =>
          prev === null ? null : (prev - 1 + navigableImages.length) % navigableImages.length
        );
      } else if (e.key === 'ArrowRight' && navigableImages.length > 1) {
        setZoomIndex((prev) =>
          prev === null ? null : (prev + 1) % navigableImages.length
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [zoomIndex, navigableImages.length]);

  if (!ticket) return null;

  const markBroken = (path: string) => {
    setBrokenPaths((prev) => {
      if (prev.has(path)) return prev;
      const next = new Set(prev);
      next.add(path);
      return next;
    });
  };

  const handleOpenZoom = (item: WeighingImageItem) => {
    const idx = navigableImages.findIndex((x) => x.path === item.path && x.key === item.key);
    if (idx >= 0) {
      setZoomIndex(idx);
    }
  };

  const round1Time = dateTime1 || round1Images.find((x) => x.roundTime)?.roundTime;
  const round2Time = dateTime2 || round2Images.find((x) => x.roundTime)?.roundTime;

  const getZoomCaption = (item: WeighingImageItem): string => {
    const prefix =
      item.round === 1
        ? 'Ảnh Cân Lần 1 (Vào)'
        : item.round === 2
        ? 'Ảnh Cân Lần 2 (Ra)'
        : 'Hình ảnh';
    return `${prefix} · ${item.label}`;
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
        <div className="bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-700 rounded-xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-industrial-800 bg-slate-50 dark:bg-industrial-950 shrink-0">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-amber-500" />
              <span className="font-bold text-base text-industrial-900 dark:text-white">
                Chi Tiết Phiếu Cân #{ticket.soPhieu}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white transition"
              title="Đóng"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body (Scrollable) */}
          <div className="p-5 space-y-4 overflow-y-auto">
            {/* Phần 1: Thông tin chi tiết phiếu cân */}
            <div className="p-3 bg-slate-50 dark:bg-industrial-950 rounded-lg border border-slate-200 dark:border-industrial-800 grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-400">Thời gian cân:</span>
                <p className="font-mono font-bold text-industrial-900 dark:text-white mt-0.5">
                  {new Date(ticket.ngayGioCan).toLocaleString('vi-VN')}
                </p>
              </div>
              <div>
                <span className="text-slate-400">Biển số xe:</span>
                <p className="font-mono font-black text-amber-600 dark:text-amber-400 text-sm mt-0.5">
                  {ticket.bienSoXe}
                </p>
              </div>
              <div>
                <span className="text-slate-400">Lái xe:</span>
                <p className="font-medium text-industrial-900 dark:text-white mt-0.5">
                  {ticket.driverName?.trim()
                    ? ticket.driverPhone?.trim()
                      ? `${ticket.driverName.trim()} (${ticket.driverPhone.trim()})`
                      : ticket.driverName.trim()
                    : ticket.laiXe?.trim() || 'Tài xế vãng lai'}
                </p>
              </div>
              <div>
                <span className="text-slate-400">Loại nghiệp vụ:</span>
                <p className="font-bold text-blue-600 dark:text-blue-400 mt-0.5">
                  {ticket.nghiepVu}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1 text-xs">
                <span className="text-slate-400">Bên mua:</span>
                <p className="font-bold text-industrial-900 dark:text-white text-sm">
                  {ticket.buyer || ticket.khachHang || '---'}
                </p>
              </div>

              <div className="space-y-1 text-xs">
                <span className="text-slate-400">Bên bán:</span>
                <p className="font-medium text-slate-700 dark:text-slate-300 text-sm">
                  {ticket.seller || '---'}
                </p>
              </div>
            </div>

            <div className="space-y-1 text-xs">
              <span className="text-slate-400">Hàng hóa vận chuyển:</span>
              <p className="font-bold text-industrial-900 dark:text-white text-sm">
                {ticket.hangHoa}
              </p>
            </div>

            {/* Weight Details */}
            <div className="grid grid-cols-3 gap-2 p-3 bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/60 rounded-xl text-center">
              <div>
                <span className="text-[10px] text-slate-500 font-bold uppercase">Tổng</span>
                <p className="font-mono font-bold text-base text-industrial-900 dark:text-white mt-1">
                  {formatWeightKg(ticket.khoiLuongGross)}
                </p>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 font-bold uppercase">Bì</span>
                <p className="font-mono font-bold text-base text-slate-600 dark:text-slate-300 mt-1">
                  {formatWeightKg(ticket.khoiLuongTare)}
                </p>
              </div>
              <div>
                <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold uppercase">Hàng</span>
                <p className="font-mono font-black text-lg text-emerald-600 dark:text-emerald-400 mt-0.5">
                  {formatWeightKg(ticket.khoiLuongNet)}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-100 dark:border-industrial-800">
              <span>Cân viên thực hiện: <b className="text-slate-600 dark:text-slate-200">{ticket.nguoiCan}</b></span>
              <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{ticket.trangThai}</span>
              </span>
            </div>

            {/* Phần 2: Hình Ảnh Lượt Cân (Lần 1 / Lần 2) */}
            <div className="pt-3 border-t border-slate-200 dark:border-industrial-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Camera className="w-4 h-4 text-amber-500" />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-industrial-900 dark:text-white">
                    Hình Ảnh Lượt Cân
                  </h4>
                  {!loading && images.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                      {images.length} ảnh
                    </span>
                  )}
                </div>
                {!loading && navigableImages.length > 0 && (
                  <span className="text-[11px] text-slate-400 italic">
                    Bấm vào ảnh để phóng to
                  </span>
                )}
              </div>

              {loading && (
                <div className="flex items-center justify-center gap-2 py-6 rounded-xl border border-slate-200 dark:border-industrial-800 bg-slate-50/60 dark:bg-industrial-950/40 text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin text-amber-500" />
                  <span className="text-xs font-medium">Đang tải hình ảnh lượt cân...</span>
                </div>
              )}

              {!loading && images.length > 0 && (
                <div className="space-y-4">
                  <ImageGroupSection
                    title="Ảnh Cân Lần 1 (Vào)"
                    timeText={round1Time}
                    items={round1Images}
                    brokenPaths={brokenPaths}
                    onMarkBroken={markBroken}
                    onOpenZoom={handleOpenZoom}
                  />

                  <ImageGroupSection
                    title="Ảnh Cân Lần 2 (Ra)"
                    timeText={round2Time}
                    items={round2Images}
                    brokenPaths={brokenPaths}
                    onMarkBroken={markBroken}
                    onOpenZoom={handleOpenZoom}
                  />

                  <ImageGroupSection
                    title="Hình Ảnh Ghi Nhận Khác"
                    items={otherImages}
                    brokenPaths={brokenPaths}
                    onMarkBroken={markBroken}
                    onOpenZoom={handleOpenZoom}
                  />
                </div>
              )}

              {!loading && images.length === 0 && (
                <div className="flex items-center justify-center gap-2.5 py-5 px-4 rounded-xl border border-dashed border-slate-200 dark:border-industrial-800 bg-slate-50/50 dark:bg-industrial-950/30 text-slate-400">
                  <ImageOff className="w-4 h-4 text-slate-300 dark:text-industrial-600 shrink-0" />
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {errorMsg || 'Phiếu cân này chưa có ảnh chụp.'}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="px-5 py-3 bg-slate-50 dark:bg-industrial-950 border-t border-slate-200 dark:border-industrial-800 flex justify-end shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-500 rounded-lg transition"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>

      {/* Lightbox phóng to ảnh toàn màn hình + điều hướng Trước/Sau */}
      {activeZoomItem && zoomIndex !== null && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-8 bg-black/90 backdrop-blur-sm animate-in fade-in"
          onClick={() => setZoomIndex(null)}
        >
          <button
            type="button"
            onClick={() => setZoomIndex(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white hover:bg-white/20 transition"
            title="Đóng (Esc)"
          >
            <X className="w-6 h-6" />
          </button>

          {navigableImages.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setZoomIndex((zoomIndex - 1 + navigableImages.length) % navigableImages.length);
                }}
                className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-white/10 text-white hover:bg-white/25 transition"
                title="Ảnh trước (←)"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setZoomIndex((zoomIndex + 1) % navigableImages.length);
                }}
                className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-white/10 text-white hover:bg-white/25 transition"
                title="Ảnh tiếp theo (→)"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </>
          )}

          <div className="flex flex-col items-center max-w-5xl w-full max-h-full">
            <div className="mb-3 flex flex-wrap items-center justify-center gap-2 text-sm font-bold text-white">
              <ZoomIn className="w-4 h-4 text-amber-400" />
              <span>{getZoomCaption(activeZoomItem)}</span>
              {activeZoomItem.roundTime && (
                <span className="text-xs font-mono font-normal text-slate-300">
                  ({activeZoomItem.roundTime})
                </span>
              )}
              <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-white/15 text-amber-300">
                {zoomIndex + 1} / {navigableImages.length}
              </span>
            </div>

            <img
              src={buildImageViewUrl(activeZoomItem.path, activeZoomItem.url)}
              alt={getZoomCaption(activeZoomItem)}
              className="max-w-full max-h-[80vh] object-contain rounded-lg shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}
    </>
  );
};

export default ReportTicketDetailModal;
