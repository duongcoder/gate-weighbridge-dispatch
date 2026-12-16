import React, { useMemo } from 'react';
import { PhysicalCard, VehicleCard } from '../../types';
import { useStore } from '../../store/dispatchStore';
import { Modal } from '../common/Modal';
import { Authorize } from '../common/Authorize';
import {
  Truck,
  User,
  Phone,
  Building2,
  CreditCard,
  Pencil,
  RotateCcw,
  Share2,
} from 'lucide-react';

interface VehicleQuickInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  card: PhysicalCard | null;
  onEditVehicle?: (vehicle: VehicleCard) => void;
  onUnassignCard?: (card: PhysicalCard) => void;
  onDispatchWithVehicle?: (vehicleId: string) => void;
}

function normalizePlateKey(plate: string): string {
  return plate.trim().toUpperCase().replace(/[\s\-.]+/g, '');
}

export const VehicleQuickInfoModal: React.FC<VehicleQuickInfoModalProps> = ({
  isOpen,
  onClose,
  card,
  onEditVehicle,
  onUnassignCard,
  onDispatchWithVehicle,
}) => {
  const { vehicles } = useStore();

  const matchedVehicle = useMemo(() => {
    if (!card) return undefined;
    const plateKey = normalizePlateKey(card.plateNumber || '');
    return vehicles.find(
      (v) =>
        (plateKey.length > 0 && normalizePlateKey(v.plateNumber) === plateKey) ||
        v.idCard === card.idCard
    );
  }, [vehicles, card]);

  if (!card) return null;

  const plateDisplay = matchedVehicle?.plateNumber || card.plateNumber || '---';
  const driverDisplay =
    matchedVehicle?.driverName?.trim() || card.driverName?.trim() || 'Chưa cập nhật';
  const phoneDisplay = matchedVehicle?.driverPhone?.trim() || 'Chưa cập nhật';
  const transportDisplay =
    matchedVehicle?.transportCompany?.trim() || card.transportUnit?.trim() || 'Chưa cập nhật';

  const renderVehicleStatusPill = () => {
    const status = matchedVehicle?.status;
    if (status === 'Tạm khóa (Blocked)' || (!status && card.status === 'LOCKED')) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800 whitespace-nowrap">
          <span className="w-2 h-2 rounded-full bg-rose-500" />
          Tạm khóa
        </span>
      );
    }
    if (status === 'Đang trong trạm (In-Station)' || (!status && card.isInStation)) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800 whitespace-nowrap">
          <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
          Đang chạy chuyến
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800 whitespace-nowrap">
        <span className="w-2 h-2 rounded-full bg-emerald-500" />
        Rảnh (Sẵn sàng)
      </span>
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <>
          <span className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Truck className="w-6 h-6" />
          </span>
          <span>Thông Tin Phương Tiện</span>
        </>
      }
      maxWidth="2xl"
    >
      <div className="space-y-5">
        {/* Phần đầu: Biển số xe nổi bật, mã thẻ & trạng thái */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-industrial-950 border border-slate-200 dark:border-industrial-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="font-mono font-black text-xl sm:text-2xl text-industrial-900 dark:text-white bg-white dark:bg-industrial-900 px-4 py-1.5 rounded-xl border border-slate-300 dark:border-industrial-700 shadow-xs">
              {plateDisplay}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-mono font-bold text-sm bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30">
              <CreditCard className="w-4 h-4" />
              <span>Thẻ {card.cardNumber || card.cardNumberFormatted}</span>
              <span className="text-xs font-semibold text-amber-700/80 dark:text-amber-400/80">
                (ID thẻ: {card.idCard})
              </span>
            </span>
          </div>
          {renderVehicleStatusPill()}
        </div>

        {/* Lưới thông tin chi tiết 2 cột */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl border border-slate-200 dark:border-industrial-800 bg-white dark:bg-industrial-900/60 space-y-1.5">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <User className="w-4 h-4 text-amber-500" />
              <span>Lái Xe</span>
            </div>
            <div className="text-[15px] font-semibold text-industrial-900 dark:text-white break-words">
              {driverDisplay}
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-industrial-800 bg-white dark:bg-industrial-900/60 space-y-1.5">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Phone className="w-4 h-4 text-amber-500" />
              <span>Số Điện Thoại Liên Hệ</span>
            </div>
            <div className="text-[15px] font-mono font-semibold text-industrial-900 dark:text-white">
              {phoneDisplay}
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-industrial-800 bg-white dark:bg-industrial-900/60 space-y-1.5">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-amber-500" />
              <span>Đơn Vị Vận Tải</span>
            </div>
            <div className="text-[15px] font-semibold text-industrial-900 dark:text-white break-words">
              {transportDisplay}
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-industrial-800 bg-white dark:bg-industrial-900/60 space-y-1.5">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <CreditCard className="w-4 h-4 text-amber-500" />
              <span>Thẻ Định Danh Gắn Kèm</span>
            </div>
            <div className="text-[15px] font-mono font-bold text-amber-600 dark:text-amber-400">
              Thẻ {card.cardNumber || card.cardNumberFormatted}
            </div>
            <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
              ID thẻ: {card.idCard}
            </div>
          </div>
        </div>

        {/* Chân modal */}
        <div className="-mx-5 sm:-mx-7 -mb-5 sm:-mb-7 px-5 py-4 sm:px-7 sm:py-5 bg-slate-50/70 dark:bg-industrial-950/50 border-t border-slate-200 dark:border-industrial-800 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-3 text-[15px] font-semibold rounded-xl text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-industrial-800 transition"
          >
            Đóng
          </button>

          {card.plateNumber && onUnassignCard && (
            <Authorize form="Frm_CardRegistration" action="sua" fallback={null}>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onUnassignCard(card);
                }}
                className="flex items-center gap-2 px-5 py-3 text-[15px] font-semibold rounded-xl border border-sky-300 dark:border-sky-800 text-sky-700 dark:text-sky-300 bg-sky-50/80 hover:bg-sky-100 dark:bg-sky-950/40 dark:hover:bg-sky-900/50 transition active:scale-95"
              >
                <RotateCcw className="w-5 h-5" />
                <span>Thu hồi thẻ</span>
              </button>
            </Authorize>
          )}

          {matchedVehicle && onEditVehicle && (
            <Authorize form="Frm_CardVehicle" action="sua" fallback={null}>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditVehicle(matchedVehicle);
                }}
                className="flex items-center gap-2 px-5 py-3 text-[15px] font-semibold rounded-xl border border-slate-300 dark:border-industrial-700 text-industrial-900 dark:text-white bg-white dark:bg-industrial-900 hover:bg-slate-100 dark:hover:bg-industrial-800 transition active:scale-95"
              >
                <Pencil className="w-5 h-5 text-amber-500" />
                <span>Chỉnh sửa thông tin xe</span>
              </button>
            </Authorize>
          )}

          {matchedVehicle?.status === 'Rảnh (Idle)' && onDispatchWithVehicle && (
            <Authorize form="Frm_DispatchOrder" action="them" fallback={null}>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onDispatchWithVehicle(matchedVehicle.id);
                }}
                className="flex items-center gap-2 px-6 py-3 text-[15px] font-semibold text-white bg-amber-600 hover:bg-amber-500 rounded-xl shadow transition active:scale-95"
              >
                <Share2 className="w-5 h-5" />
                <span>Ghép lệnh ngay</span>
              </button>
            </Authorize>
          )}
        </div>
      </div>
    </Modal>
  );
};
