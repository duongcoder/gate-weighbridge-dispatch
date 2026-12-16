import React, { useState, useEffect, useMemo } from 'react';
import { VehicleCard, VehicleStatus } from '../../types';
import { Modal } from '../common/Modal';
import { ComboboxInput } from '../common/ComboboxInput';
import { SelectDropdown } from '../common/SelectDropdown';
import { useStore } from '../../store/dispatchStore';
import { Truck, Save } from 'lucide-react';
import { soundFx } from '../../utils/audio';

// Danh sách option cố định cho Trạng Thái (giá trị value giữ nguyên khớp VehicleStatus)
const STATUS_OPTIONS = [
  { value: 'Rảnh (Idle)', label: 'Rảnh (Sẵn sàng nhận lệnh)' },
  { value: 'Đang trong trạm (In-Station)', label: 'Đang trong trạm' },
  { value: 'Tạm khóa (Blocked)', label: 'Tạm khóa' },
];

// Bì định mức đã ngừng dùng nghiệp vụ — gửi giá trị mặc định (backend không lưu trường này)
const DEFAULT_TARE_WEIGHT = 0;

interface VehicleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (vehicle: Omit<VehicleCard, 'id' | 'lastActiveAt' | 'activeTripId'>) => void;
  onUpdate?: (id: string, updates: Partial<VehicleCard>) => void;
  initialData?: VehicleCard | null;
}

export const VehicleModal: React.FC<VehicleModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onUpdate,
  initialData,
}) => {
  const [cardNo, setCardNo] = useState('');
  const [plateNumber, setPlateNumber] = useState('');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [transportCompany, setTransportCompany] = useState('');
  const [status, setStatus] = useState<VehicleStatus>('Rảnh (Idle)');

  const { vehicles } = useStore();

  // Gợi ý lịch sử: trích xuất giá trị unique từ các phương tiện đã có trong store
  const plateSuggestions = useMemo(
    () => Array.from(new Set(vehicles.map((v) => (v.plateNumber || '').trim()).filter(Boolean))).sort(),
    [vehicles]
  );
  const companySuggestions = useMemo(
    () => Array.from(new Set(vehicles.map((v) => (v.transportCompany || '').trim()).filter(Boolean))).sort(),
    [vehicles]
  );
  const driverSuggestions = useMemo(
    () => Array.from(new Set(vehicles.map((v) => (v.driverName || '').trim()).filter(Boolean))).sort(),
    [vehicles]
  );

  useEffect(() => {
    if (initialData) {
      setCardNo(initialData.cardNo || '');
      setPlateNumber(initialData.plateNumber);
      setDriverName(initialData.driverName);
      setDriverPhone(initialData.driverPhone || '');
      setTransportCompany(initialData.transportCompany);
      setStatus(initialData.status);
    } else {
      setCardNo('');
      setPlateNumber('');
      setDriverName('');
      setDriverPhone('');
      setTransportCompany('');
      setStatus('Rảnh (Idle)');
    }
  }, [initialData, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPlate = plateNumber.trim().toUpperCase();
    if (!cleanPlate || !driverName.trim()) {
      alert('Vui lòng điền đủ Biển số xe và Họ tên tài xế.');
      return;
    }

    // Auto-generate consistent internal identifier to guarantee 100% backend/database compatibility
    const autoCardNo = initialData?.cardNo || `XE-${cleanPlate.replace(/[^A-Z0-9]/g, '')}`;

    if (initialData && onUpdate) {
      onUpdate(initialData.id, {
        cardNo: autoCardNo,
        plateNumber: cleanPlate,
        trailerPlate: initialData.trailerPlate ?? '',
        driverName: driverName.trim(),
        driverPhone: driverPhone.trim(),
        transportCompany: transportCompany.trim(),
        defaultTareWeight: initialData.defaultTareWeight ?? DEFAULT_TARE_WEIGHT,
        status,
      });
    } else {
      onSave({
        cardNo: autoCardNo,
        plateNumber: cleanPlate,
        trailerPlate: '',
        driverName: driverName.trim(),
        driverPhone: driverPhone.trim(),
        transportCompany: transportCompany.trim(),
        defaultTareWeight: DEFAULT_TARE_WEIGHT,
        status,
      });
    }
    soundFx.playScaleCaptureTone();
    onClose();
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
          <span>{initialData ? `Cập Nhật Phương Tiện: ${initialData.plateNumber}` : 'Đăng Ký Phương Tiện Mới'}</span>
        </>
      }
      subtitle="Quản lý định danh phương tiện, tài xế và đơn vị vận chuyển"
      maxWidth="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Biển số xe & Đơn vị vận chuyển */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="sm:col-span-2">
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Biển Số Xe
            </label>
            <ComboboxInput
              required
              autoFocus
              value={plateNumber}
              onChange={(v) => setPlateNumber(v.toUpperCase())}
              options={plateSuggestions}
              placeholder="VD: 29H-123.45"
              inputClassName="w-full h-12 min-h-[48px] px-4 text-base font-mono font-bold rounded-xl border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-950 text-industrial-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-none uppercase"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Đơn Vị Vận Chuyển
            </label>
            <ComboboxInput
              required
              value={transportCompany}
              onChange={setTransportCompany}
              options={companySuggestions}
              placeholder="VD: LogiTrans Bắc Nam"
              inputClassName="w-full h-12 min-h-[48px] px-4 text-base rounded-xl border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-950 text-industrial-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Driver Name & Phone */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Họ Tên Lái Xe
            </label>
            <ComboboxInput
              required
              value={driverName}
              onChange={setDriverName}
              options={driverSuggestions}
              placeholder="VD: Nguyễn Văn Hùng"
              inputClassName="w-full h-12 min-h-[48px] px-4 text-base rounded-xl border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-950 text-industrial-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Số Điện Thoại Lái Xe
            </label>
            <input
              type="tel"
              value={driverPhone}
              onChange={(e) => setDriverPhone(e.target.value)}
              placeholder="0912.345.678"
              className="w-full h-12 min-h-[48px] px-4 text-base rounded-xl border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-950 text-industrial-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Status */}
        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Trạng Thái Phương Tiện
          </label>
          <SelectDropdown
            value={status}
            onChange={(v) => setStatus(v as VehicleStatus)}
            options={STATUS_OPTIONS}
          />
        </div>

        {/* Submit Actions */}
        <div className="-mx-5 sm:-mx-7 -mb-5 sm:-mb-7 px-5 py-4 sm:px-7 sm:py-5 bg-slate-50/70 dark:bg-industrial-950/50 border-t border-slate-200 dark:border-industrial-800 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-3 text-[15px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-industrial-800 rounded-xl transition"
          >
            Hủy
          </button>
          <button
            type="submit"
            className="flex items-center gap-2 px-6 py-3 text-[15px] font-semibold text-white bg-amber-600 hover:bg-amber-500 active:scale-95 rounded-xl shadow transition"
          >
            <Save className="w-5 h-5" />
            <span>{initialData ? 'Cập Nhật' : 'Lưu Phương Tiện'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
