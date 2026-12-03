import React, { useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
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
    for (const img of step.imageItems ?? []) {
      const path = img.path?.trim();
      if (path && !seen.has(path)) {
        seen.add(path);
        items.push({
          key: `${step.stepCode}_${img.key}`,
          label: `${step.label} — ${img.label}`,
          path,
        });
      }
    }
  }

  return items;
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

export const ReportTicketDetailModal: React.FC<ReportTicketDetailModalProps> = ({
  ticket,
  onClose,
}) => {
  const initialStepImages = collectStepImages(ticket);
  const [images, setImages] = useState<WeighingImageItem[]>(initialStepImages);
  const [loading, setLoading] = useState<boolean>(Boolean(ticket?.hasImage));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [brokenPaths, setBrokenPaths] = useState<Set<string>>(new Set());
  const [zoomImage, setZoomImage] = useState<{ label: string; src: string } | null>(null);

  useEffect(() => {
    if (!ticket || !ticket.hasImage) return;

    let cancelled = false;
    const fallbackStepImages = collectStepImages(ticket);

    reportApi
      .getWeighingImages(ticket.soPhieu)
      .then((res) => {
        if (cancelled) return;
        const apiImages = res.images ?? [];
        setImages(mergeImageLists(apiImages, fallbackStepImages));
        setErrorMsg(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        console.error('Lỗi khi tải ảnh phiếu cân:', err);
        setImages(fallbackStepImages);
        if (fallbackStepImages.length === 0) {
          const msg =
            (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
            'Không thể tải ảnh từ máy chủ.';
          setErrorMsg(msg);
        }
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [ticket]);

  useEffect(() => {
    if (!zoomImage) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setZoomImage(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [zoomImage]);

  if (!ticket) return null;

  const visibleImages = images.filter((img) => !brokenPaths.has(img.path));

  const markBroken = (path: string) => {
    setBrokenPaths((prev) => {
      const next = new Set(prev);
      next.add(path);
      return next;
    });
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
        <div className="bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-700 rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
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
                  {ticket.laiXe}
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

            {/* Phần 2: Hình Ảnh Lượt Cân tích hợp */}
            <div className="pt-3 border-t border-slate-200 dark:border-industrial-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Camera className="w-4 h-4 text-amber-500" />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-industrial-900 dark:text-white">
                    Hình Ảnh Lượt Cân
                  </h4>
                  {!loading && visibleImages.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                      {visibleImages.length} ảnh
                    </span>
                  )}
                </div>
                {!loading && visibleImages.length > 0 && (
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

              {!loading && visibleImages.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {visibleImages.map((img) => {
                    const src = buildImageViewUrl(img.path);
                    return (
                      <figure
                        key={img.key + img.path}
                        className="group relative bg-slate-50 dark:bg-industrial-950 border border-slate-200 dark:border-industrial-800 rounded-xl overflow-hidden"
                      >
                        <figcaption className="px-3 py-1.5 flex items-center justify-between border-b border-slate-200 dark:border-industrial-800">
                          <span className="text-[11px] font-bold text-industrial-900 dark:text-industrial-100 truncate">
                            {img.label}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono truncate ml-2" title={img.path}>
                            {img.key}
                          </span>
                        </figcaption>
                        <button
                          type="button"
                          onClick={() => setZoomImage({ label: img.label, src })}
                          className="relative block w-full aspect-[16/10] bg-slate-100 dark:bg-industrial-900 cursor-zoom-in"
                          title="Phóng to ảnh"
                        >
                          <img
                            src={src}
                            alt={img.label}
                            loading="lazy"
                            onError={() => markBroken(img.path)}
                            className="absolute inset-0 w-full h-full object-contain transition-transform duration-200 group-hover:scale-105"
                          />
                          <span className="absolute bottom-2 right-2 p-1.5 rounded-lg bg-black/55 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                            <Maximize2 className="w-3.5 h-3.5" />
                          </span>
                        </button>
                      </figure>
                    );
                  })}
                </div>
              )}

              {!loading && visibleImages.length === 0 && (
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

      {/* Lightbox phóng to ảnh */}
      {zoomImage && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-8 bg-black/90 backdrop-blur-sm animate-in fade-in"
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

export default ReportTicketDetailModal;
