import React, { useState, useEffect } from 'react';
import { useStore } from '../../store/dispatchStore';
import { Modal } from '../common/Modal';
import { Zap, CheckCircle2, ArrowRight } from 'lucide-react';
import { soundFx } from '../../utils/audio';

interface QuickCheckinModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const QuickCheckinModal: React.FC<QuickCheckinModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { 
    commands, 
    findVehicleByCardOrPlate, 
    addVehicle, 
    createDispatchOrder, 
    setActiveTab 
  } = useStore();

  const [inputPlateOrCard, setInputPlateOrCard] = useState('');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [transportCompany, setTransportCompany] = useState('');
  const [tareWeight, setTareWeight] = useState<number>(13500);
  const [selectedCommandId, setSelectedCommandId] = useState<string>('');
  const [isExistingVehicle, setIsExistingVehicle] = useState(false);
  const [matchedVehicleId, setMatchedVehicleId] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [assignedTicketToken, setAssignedTicketToken] = useState('');

  useEffect(() => {
    if (isOpen) {
      setInputPlateOrCard('');
      setDriverName('');
      setDriverPhone('');
      setTransportCompany('');
      setTareWeight(13500);
      setSelectedCommandId(commands.length > 0 ? commands[0].id : '');
      setIsExistingVehicle(false);
      setMatchedVehicleId(null);
      setIsSuccess(false);
    }
  }, [isOpen, commands]);

  // Real-time lookup as user types plate
  const handleInputChange = (val: string) => {
    const clean = val.toUpperCase();
    setInputPlateOrCard(clean);

    const found = findVehicleByCardOrPlate(clean);
    if (found) {
      setIsExistingVehicle(true);
      setMatchedVehicleId(found.id);
      setDriverName(found.driverName);
      setDriverPhone(found.driverPhone || '');
      setTransportCompany(found.transportCompany);
      setTareWeight(found.defaultTareWeight);
    } else {
      setIsExistingVehicle(false);
      setMatchedVehicleId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputPlateOrCard.trim() || !selectedCommandId) {
      alert('Vui lòng nhập Biển số xe và chọn Lệnh vận chuyển.');
      return;
    }

    let vehicleIdToUse = matchedVehicleId;

    // If new vehicle, register immediately
    if (!vehicleIdToUse) {
      const newVeh = addVehicle({
        cardNo: `XE-${inputPlateOrCard.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')}`,
        plateNumber: inputPlateOrCard.trim().toUpperCase(),
        driverName: driverName.trim() || 'Tài xế vãng lai',
        driverPhone: driverPhone.trim(),
        transportCompany: transportCompany.trim() || 'Tự do',
        defaultTareWeight: Number(tareWeight),
        status: 'Rảnh (Idle)',
      });
      vehicleIdToUse = newVeh.id;
    }

    if (!vehicleIdToUse) return;

    // Create 1-1 dispatch order for this vehicle
    try {
      const result = await createDispatchOrder([selectedCommandId], [vehicleIdToUse], 'Khai báo nhanh');
      if (result) {
        soundFx.playBarrierOpenTone();
        setAssignedTicketToken(`GATE-${Math.floor(100 + Math.random() * 900)}`);
        setIsSuccess(true);
      }
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } }; message?: string };
      alert(apiErr?.response?.data?.message || apiErr?.message || 'Không thể ghép lệnh cho xe này.');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <>
          <span className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Zap className="w-6 h-6 fill-current" />
          </span>
          <span>Khai Báo Nhanh</span>
        </>
      }
      maxWidth="2xl"
    >
      {isSuccess ? (
        <div className="py-6 text-center space-y-4">
          <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto ring-8 ring-emerald-50 dark:ring-emerald-900/30 animate-bounce">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-lg font-black text-industrial-900 dark:text-white uppercase">
              CẤP LỐT VÀO CỔNG THÀNH CÔNG!
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Barrier đang mở. Mời xe di chuyển lên Bàn Cân Số 1.
            </p>
          </div>

          <div className="p-4 bg-slate-100 dark:bg-industrial-950 rounded-xl border border-slate-200 dark:border-industrial-800 font-mono text-center">
            <div className="text-xs text-slate-400">MÃ TOKEN VÀO CỔNG:</div>
            <div className="text-2xl font-black text-amber-600 dark:text-amber-400 tracking-widest mt-1">
              {assignedTicketToken}
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400 mt-1 font-sans">
              Biển số: <b>{inputPlateOrCard}</b>
            </div>
          </div>

          <div className="flex justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                setActiveTab('DISPATCH');
              }}
              className="flex items-center gap-2 px-5 py-2.5 bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold rounded-lg shadow transition"
            >
              <span>Xem Trên Bảng Điều Phối</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="max-h-[85vh] sm:max-h-[80vh] overflow-y-auto pr-1">
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Plate or Card No */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Biển Số Xe Vào Trạm
            </label>
            <div className="relative">
              <input
                type="text"
                autoFocus
                required
                value={inputPlateOrCard}
                onChange={(e) => handleInputChange(e.target.value)}
                placeholder="VD: 29H-123.45"
                className="w-full h-12 min-h-[48px] pl-4 pr-36 text-base font-mono font-bold rounded-xl border-2 border-amber-500 bg-white dark:bg-industrial-950 text-industrial-900 dark:text-white uppercase focus:ring-4 focus:ring-amber-500/20 focus:outline-none"
              />
              {isExistingVehicle && (
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950 px-2.5 py-1 rounded-lg border border-emerald-300 dark:border-emerald-800">
                  ✓ Đã có trong hệ thống
                </span>
              )}
            </div>
          </div>

          {/* Target Command Selection */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Chọn Lệnh
            </label>
            <select
              value={selectedCommandId}
              onChange={(e) => setSelectedCommandId(e.target.value)}
              required
              className="w-full h-12 min-h-[48px] px-4 text-base rounded-xl border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-950 text-industrial-900 dark:text-white font-medium focus:ring-2 focus:ring-amber-500 focus:outline-none"
            >
              {commands.map((cmd) => (
                <option key={cmd.id} value={cmd.id}>
                  [{cmd.code}] {cmd.type} - {cmd.material} ({cmd.customer})
                </option>
              ))}
            </select>
          </div>

          {/* Inline fields if registering a new vehicle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-industrial-800">
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Họ tên lái xe</label>
              <input
                type="text"
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                placeholder="VD: Nguyễn Văn Nam"
                className="w-full h-12 min-h-[48px] px-4 text-base rounded-xl border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-950 text-industrial-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Số điện thoại</label>
              <input
                type="tel"
                value={driverPhone}
                onChange={(e) => setDriverPhone(e.target.value)}
                placeholder="0912.xxx.xxx"
                className="w-full h-12 min-h-[48px] px-4 text-base rounded-xl border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-950 text-industrial-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Đơn vị vận tải</label>
              <input
                type="text"
                value={transportCompany}
                onChange={(e) => setTransportCompany(e.target.value)}
                placeholder="VD: LogiTrans"
                className="w-full h-12 min-h-[48px] px-4 text-base rounded-xl border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-950 text-industrial-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Khối lượng bì mặc định (kg)</label>
              <input
                type="number"
                step="any"
                min="0"
                value={tareWeight}
                onChange={(e) => setTareWeight(parseFloat(e.target.value) || 0)}
                className="w-full h-12 min-h-[48px] px-4 text-base font-mono font-bold rounded-xl border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-950 text-industrial-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Submit */}
          <div className="sticky bottom-0 bg-white dark:bg-industrial-900 pt-4 pb-1 border-t border-slate-200 dark:border-industrial-800 flex items-center justify-end gap-3 z-10">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-3 text-[15px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-industrial-800 rounded-xl transition"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="flex items-center gap-2 px-6 py-3 text-[15px] font-semibold text-white bg-amber-600 hover:bg-amber-500 active:scale-95 rounded-xl shadow transition"
            >
              <Zap className="w-5 h-5 fill-white" />
              <span>Xác Nhận</span>
            </button>
          </div>
        </form>
        </div>
      )}
    </Modal>
  );
};
