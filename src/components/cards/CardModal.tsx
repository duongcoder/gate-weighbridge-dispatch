import React, { useState, useMemo, useRef, useEffect } from 'react';
import { PhysicalCard, VehicleCard } from '../../types';
import { useStore } from '../../store/dispatchStore';
import { Modal } from '../common/Modal';
import {
  CreditCard,
  Save,
  AlertCircle,
  Truck,
  ChevronDown,
  X,
  Loader2,
  PlusCircle,
  CheckCircle2,
  Hash,
} from 'lucide-react';
import { soundFx } from '../../utils/audio';

export type CardModalMode = 'CREATE' | 'EDIT' | 'ASSIGN';

interface CardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (message: string) => void;
  initialData?: PhysicalCard | null;
  mode?: CardModalMode;
}

function suggestNextIdCard(cards: PhysicalCard[]): string {
  const used = new Set(cards.map((c) => c.idCard));
  for (let i = 1; i <= 9999; i++) {
    if (!used.has(i)) {
      return String(i);
    }
  }
  return '';
}

function suggestNextCardNumber(cards: PhysicalCard[]): string {
  const used = new Set(cards.map((c) => (c.cardNumber || c.cardNumberFormatted || '').trim().toUpperCase()));
  for (let i = 1; i <= 9999; i++) {
    const candidate = String(i).padStart(3, '0');
    if (!used.has(candidate) && !used.has(String(i))) {
      return candidate;
    }
  }
  return '';
}

function normalizePlateKey(plate: string): string {
  return plate.trim().toUpperCase().replace(/[\s\-.]+/g, '');
}

export const CardModal: React.FC<CardModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialData,
  mode = 'CREATE',
}) => {
  const { cards, vehicles, createCard, updateCard } = useStore();
  const isEditing = Boolean(initialData);

  const [idCardInput, setIdCardInput] = useState<string>(() =>
    initialData ? String(initialData.idCard) : suggestNextIdCard(cards)
  );
  const [cardNumberInput, setCardNumberInput] = useState<string>(() =>
    initialData ? initialData.cardNumber || initialData.cardNumberFormatted : suggestNextCardNumber(cards)
  );
  const [plateNumber, setPlateNumber] = useState<string>(() => initialData?.plateNumber || '');
  const [isActive, setIsActive] = useState<boolean>(() => initialData?.isActive ?? true);

  const [plateDropdownOpen, setPlateDropdownOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittingMode, setSubmittingMode] = useState<'CLOSE' | 'CONTINUE' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [inlineSuccessMsg, setInlineSuccessMsg] = useState<string | null>(null);

  const idCardInputRef = useRef<HTMLInputElement>(null);
  const cardNumberInputRef = useRef<HTMLInputElement>(null);
  const plateInputRef = useRef<HTMLInputElement>(null);
  const plateDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (plateDropdownRef.current && !plateDropdownRef.current.contains(e.target as Node)) {
        setPlateDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Danh sách xe sắp xếp: ưu tiên xe chưa gắn thẻ lên đầu
  const sortedVehicles = useMemo(() => {
    const q = plateNumber.trim().toLowerCase();
    const list = [...vehicles].sort((a, b) => {
      const aHas = a.hasPhysicalCard ? 1 : 0;
      const bHas = b.hasPhysicalCard ? 1 : 0;
      if (aHas !== bHas) return aHas - bHas;
      return a.plateNumber.localeCompare(b.plateNumber);
    });
    if (!q) return list;
    return list.filter(
      (v) =>
        v.plateNumber.toLowerCase().includes(q) ||
        (v.driverName || '').toLowerCase().includes(q) ||
        (v.transportCompany || '').toLowerCase().includes(q)
    );
  }, [vehicles, plateNumber]);

  const handleSelectVehicleOption = (veh: VehicleCard) => {
    setPlateNumber(veh.plateNumber);
    setPlateDropdownOpen(false);
    setErrorMsg(null);
  };

  const handlePlateInputChange = (rawVal: string) => {
    setPlateNumber(rawVal.toUpperCase());
    setPlateDropdownOpen(true);
    setErrorMsg(null);
  };

  const handleClearPlate = () => {
    setPlateNumber('');
    setPlateDropdownOpen(false);
    setErrorMsg(null);
  };

  const saveCard = async (keepOpenAfterSave: boolean) => {
    if (submitting) return;
    setErrorMsg(null);
    setInlineSuccessMsg(null);

    const parsedId = Number.parseInt(idCardInput, 10);
    if (Number.isNaN(parsedId) || parsedId < 1) {
      setErrorMsg('ID thẻ không hợp lệ. Vui lòng nhập số nguyên dương >= 1 (VD: 1, 2, 12345678).');
      idCardInputRef.current?.focus();
      return;
    }

    const cleanCardNumber = cardNumberInput.trim();
    if (!cleanCardNumber) {
      setErrorMsg('Số thẻ không được để trống. Vui lòng nhập số in trên thẻ (VD: 001, 015).');
      cardNumberInputRef.current?.focus();
      return;
    }

    if (cleanCardNumber.toUpperCase().startsWith('XE-')) {
      setErrorMsg("Số thẻ không được bắt đầu bằng tiền tố 'XE-'.");
      cardNumberInputRef.current?.focus();
      return;
    }

    if (cleanCardNumber.length > 15) {
      setErrorMsg('Số thẻ tối đa 15 ký tự.');
      cardNumberInputRef.current?.focus();
      return;
    }

    const cleanPlate = plateNumber.trim().toUpperCase();
    if (cleanPlate.length > 20) {
      setErrorMsg('Biển số xe tối đa 20 ký tự.');
      return;
    }

    setSubmitting(true);
    setSubmittingMode(keepOpenAfterSave ? 'CONTINUE' : 'CLOSE');
    try {
      if (isEditing && initialData) {
        const updated = await updateCard(initialData.idCard, {
          idCard: parsedId,
          cardNumber: cleanCardNumber,
          plateNumber: cleanPlate,
          isActive,
        });
        soundFx.playScaleCaptureTone();
        onSuccess?.(
          updated.plateNumber
            ? `Đã cập nhật thẻ ${updated.cardNumber} (ID: ${updated.idCard}, xe ${updated.plateNumber}).`
            : `Đã cập nhật thẻ ${updated.cardNumber} (ID: ${updated.idCard} · Thẻ trống).`
        );
        onClose();
      } else {
        const created = await createCard({
          idCard: parsedId,
          cardNumber: cleanCardNumber,
          plateNumber: cleanPlate,
          isActive,
        });
        soundFx.playScaleCaptureTone();
        const savedText = created.plateNumber
          ? `Đã đăng ký thẻ ${created.cardNumber} (ID: ${created.idCard}) cho xe ${created.plateNumber}.`
          : `Đã đăng ký thẻ ${created.cardNumber} (ID: ${created.idCard}) vào kho thẻ trống.`;
        onSuccess?.(savedText);

        if (keepOpenAfterSave) {
          const nextPool = [...cards, created];
          setIdCardInput(suggestNextIdCard(nextPool));
          setCardNumberInput(suggestNextCardNumber(nextPool));
          setPlateNumber('');
          setPlateDropdownOpen(false);
          setIsActive(true);
          setInlineSuccessMsg(`${savedText} Sẵn sàng nhập thẻ tiếp theo.`);
          window.setTimeout(() => {
            idCardInputRef.current?.focus();
            idCardInputRef.current?.select();
          }, 0);
        } else {
          onClose();
        }
      }
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } }; message?: string };
      setErrorMsg(
        apiErr?.response?.data?.message ||
          apiErr?.message ||
          'Không thể lưu thông tin thẻ. Vui lòng kiểm tra lại.'
      );
    } finally {
      setSubmitting(false);
      setSubmittingMode(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveCard(false);
  };

  const initialLabel = initialData?.cardNumber || initialData?.cardNumberFormatted || '';
  const titleText = !isEditing
    ? 'Đăng Ký & Cấp Phát Thẻ Mới'
    : mode === 'ASSIGN'
      ? `Gắn / Đổi Xe Cho Thẻ ${initialLabel}`
      : `Cập Nhật Thẻ ${initialLabel}`;

  const matchedVehicleForPreview = useMemo(() => {
    const key = normalizePlateKey(plateNumber);
    if (!key) return undefined;
    return vehicles.find((v) => normalizePlateKey(v.plateNumber) === key);
  }, [vehicles, plateNumber]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <>
          <span className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <CreditCard className="w-6 h-6" />
          </span>
          <span>{titleText}</span>
        </>
      }
      maxWidth="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {inlineSuccessMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-sm text-emerald-700 dark:text-emerald-300 flex items-start gap-2.5">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            <span className="font-medium leading-relaxed">{inlineSuccessMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-300 flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span className="font-medium leading-relaxed">{errorMsg}</span>
          </div>
        )}

        {/* Hàng 1: ID Thẻ (IdCard) & Số Thẻ (Number) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Ô trái: ID Thẻ */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                ID Thẻ <span className="text-rose-500">*</span>
              </label>
              <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 dark:bg-industrial-800 dark:text-slate-300">
                ID: {idCardInput.trim() || '---'}
              </span>
            </div>
            <div className="relative">
              <Hash className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={idCardInputRef}
                type="text"
                inputMode="numeric"
                required
                autoFocus={mode !== 'ASSIGN'}
                value={idCardInput}
                onChange={(e) => {
                  setIdCardInput(e.target.value.replace(/\D/g, ''));
                  setErrorMsg(null);
                  setInlineSuccessMsg(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    cardNumberInputRef.current?.focus();
                    cardNumberInputRef.current?.select();
                  }
                }}
                placeholder="VD: 1, 2, 12345678"
                maxLength={10}
                className="w-full h-12 min-h-[48px] pl-9 pr-4 text-base font-mono font-bold rounded-xl border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-950 text-industrial-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-none"
              />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
              Mã ID số nguyên của thẻ (quẹt đầu đọc hoặc nhập tay).
            </p>
          </div>

          {/* Ô phải: Số Thẻ (In Trên Thẻ) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Số Thẻ (In Trên Thẻ) <span className="text-rose-500">*</span>
              </label>
              <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-md bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                Mã: {cardNumberInput.trim() || '---'}
              </span>
            </div>
            <input
              ref={cardNumberInputRef}
              type="text"
              required
              value={cardNumberInput}
              onChange={(e) => {
                setCardNumberInput(e.target.value.toUpperCase());
                setErrorMsg(null);
                setInlineSuccessMsg(null);
              }}
              placeholder="VD: 001, 002, 015"
              maxLength={15}
              className="w-full h-12 min-h-[48px] px-4 text-base font-mono font-bold rounded-xl border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-950 text-industrial-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-none"
            />
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
              Nhập số in trên vỏ thẻ nhựa (tối đa 15 ký tự).
            </p>
          </div>
        </div>

        {/* Hàng 2: Biển số xe cấp phát (Tùy chọn) */}
        <div ref={plateDropdownRef} className="relative">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
              Biển Số Xe Cấp Phát{' '}
              <span className="font-normal text-slate-400">(Tùy chọn)</span>
            </label>
            {matchedVehicleForPreview?.hasPhysicalCard &&
              matchedVehicleForPreview.idCard !== initialData?.idCard && (
                <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                  Xe đang gắn thẻ {matchedVehicleForPreview.cardNumberFormatted} (sẽ tự tháo thẻ cũ)
                </span>
              )}
          </div>

          <div className="relative">
            <Truck className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={plateInputRef}
              type="text"
              autoFocus={mode === 'ASSIGN'}
              value={plateNumber}
              onChange={(e) => handlePlateInputChange(e.target.value)}
              onFocus={() => setPlateDropdownOpen(true)}
              placeholder="Chọn xe từ danh sách hoặc nhập BSX mới (để trống = thẻ trống)"
              maxLength={20}
              autoComplete="off"
              className="w-full h-12 min-h-[48px] pl-11 pr-16 text-base font-mono font-bold rounded-xl border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-950 text-industrial-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-none uppercase"
            />
            <div className="absolute inset-y-0 right-0 flex items-center gap-0.5 pr-1.5">
              {plateNumber && (
                <button
                  type="button"
                  onClick={handleClearPlate}
                  title="Bỏ trống (Lưu vào kho Thẻ trống)"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setPlateDropdownOpen((prev) => !prev)}
                aria-label="Mở danh sách phương tiện"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
              >
                <ChevronDown
                  className={`w-5 h-5 transition-transform ${plateDropdownOpen ? 'rotate-180' : ''}`}
                />
              </button>
            </div>
          </div>

          {plateDropdownOpen && sortedVehicles.length > 0 && (
            <ul className="absolute z-50 mt-1.5 w-full max-h-64 overflow-y-auto rounded-xl border border-slate-200 dark:border-industrial-700 bg-white dark:bg-industrial-900 shadow-xl divide-y divide-slate-100 dark:divide-industrial-800 text-[15px]">
              {sortedVehicles.map((veh) => (
                <li
                  key={veh.id}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSelectVehicleOption(veh)}
                  className="px-4 py-3 cursor-pointer hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono font-bold text-base text-industrial-900 dark:text-white">
                        {veh.plateNumber}
                      </span>
                      {veh.hasPhysicalCard && veh.cardNumberFormatted ? (
                        <span className="px-2 py-0.5 rounded text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                          Thẻ {veh.cardNumberFormatted} (ID: {veh.idCard})
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-xs font-semibold bg-slate-100 text-slate-500 dark:bg-industrial-800 dark:text-slate-400">
                          Chưa gắn thẻ
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {veh.driverName || '---'} · {veh.transportCompany || '---'}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Hàng 3: Trạng thái thẻ */}
        <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50 dark:bg-industrial-950 border border-slate-200 dark:border-industrial-800">
          <div>
            <div className="text-[15px] font-semibold text-industrial-900 dark:text-white">
              Trạng thái thẻ
            </div>
            <div className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              {isActive
                ? plateNumber.trim()
                  ? 'Thẻ đang hoạt động & gắn cho xe đã chọn'
                  : 'Thẻ sẵn sàng trong kho (Thẻ trống)'
                : 'Thẻ bị tạm khóa, không dùng để điều phối qua cổng'}
            </div>
          </div>
          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-5 h-5 accent-amber-600 rounded"
            />
            <span
              className={`text-sm font-bold ${
                isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {isActive ? 'Hoạt động' : 'Đã khóa'}
            </span>
          </label>
        </div>

        {/* Chân modal */}
        <div className="-mx-5 sm:-mx-7 -mb-5 sm:-mb-7 px-5 py-4 sm:px-7 sm:py-5 bg-slate-50/70 dark:bg-industrial-950/50 border-t border-slate-200 dark:border-industrial-800 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-6 py-3 text-[15px] font-semibold rounded-xl text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-industrial-800 transition disabled:opacity-50"
          >
            Hủy bỏ
          </button>
          {!isEditing && (
            <button
              type="button"
              onClick={() => void saveCard(true)}
              disabled={submitting}
              className="flex items-center gap-2 px-5 py-3 text-[15px] font-semibold rounded-xl border border-amber-500 text-amber-700 dark:text-amber-300 bg-amber-50/80 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/50 transition active:scale-95 disabled:opacity-60"
            >
              {submitting && submittingMode === 'CONTINUE' ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <PlusCircle className="w-5 h-5" />
              )}
              <span>Lưu &amp; Nhập thẻ tiếp</span>
            </button>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="flex items-center gap-2 px-6 py-3 text-[15px] font-semibold text-white bg-amber-600 hover:bg-amber-500 rounded-xl shadow transition active:scale-95 disabled:opacity-60"
          >
            {submitting && submittingMode !== 'CONTINUE' ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Save className="w-5 h-5" />
            )}
            <span>{isEditing ? 'Lưu Thay Đổi' : 'Đăng Ký & Cấp Phát Thẻ'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
