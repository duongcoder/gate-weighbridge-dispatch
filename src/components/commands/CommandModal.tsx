import React, { useState, useEffect, useMemo } from 'react';
import { Command, CommandType, CommandStatus } from '../../types';
import { useStore } from '../../store/dispatchStore';
import { Modal } from '../common/Modal';
import { ComboboxInput } from '../common/ComboboxInput';
import { SelectDropdown } from '../common/SelectDropdown';
import { LengthCounter, LengthLimitHint } from '../common/LengthCounter';
import { COMMAND_FIELD_LIMITS, validateCommandFieldsLength } from '../../constants/commandConstraints';
import { FilePlus2, Save, FileEdit, AlertTriangle } from 'lucide-react';

// Danh sách option cố định (giá trị value giữ nguyên khớp CommandType / CommandStatus)
const TYPE_OPTIONS = [
  { value: 'Nhập hàng', label: 'Nhập hàng' },
  { value: 'Xuất hàng', label: 'Xuất hàng' },
  { value: 'Vận chuyển nội bộ', label: 'Vận chuyển nội bộ' },
  { value: 'Cân dịch vụ', label: 'Cân dịch vụ' },
];

const STATUS_OPTIONS = [
  { value: 'Không kích hoạt', label: 'Không kích hoạt' },
  { value: 'Đang chạy', label: 'Đang chạy' },
  { value: 'Hoàn thành', label: 'Hoàn thành' },
];

interface CommandModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Omit<Command, 'id' | 'createdAt' | 'completedWeight'>) => Promise<unknown> | void;
  onUpdate?: (id: string, data: Partial<Command>) => Promise<unknown> | void;
  initialData?: Command | null;
  existingCount: number;
}

export const CommandModal: React.FC<CommandModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onUpdate,
  initialData,
  existingCount,
}) => {
  const [code, setCode] = useState('');
  const [type, setType] = useState<CommandType>('Nhập hàng');
  const [customer, setCustomer] = useState('');
  const [seller, setSeller] = useState('');
  const [depot, setDepot] = useState('Kho 1');
  const [material, setMaterial] = useState('');
  const [targetWeight, setTargetWeight] = useState<number>(100000);
  const [status, setStatus] = useState<CommandStatus>('Không kích hoạt');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { commands } = useStore();

  // Gợi ý lịch sử: lấy giá trị unique từ các lệnh đã có để autocomplete (datalist)
  const codeSuggestions = useMemo(
    () => Array.from(new Set(commands.map((c) => (c.code || '').trim()).filter(Boolean))).sort(),
    [commands]
  );
  const customerSuggestions = useMemo(
    () => Array.from(new Set(commands.map((c) => (c.customer || '').trim()).filter(Boolean))).sort(),
    [commands]
  );
  const sellerSuggestions = useMemo(
    () => Array.from(new Set(commands.map((c) => (c.seller || '').trim()).filter(Boolean))).sort(),
    [commands]
  );
  const depotSuggestions = useMemo(
    () =>
      Array.from(
        new Set(['Kho 1', 'Kho 2', ...commands.map((c) => (c.depot || '').trim()).filter(Boolean)])
      ).sort(),
    [commands]
  );
  const materialSuggestions = useMemo(
    () => Array.from(new Set(commands.map((c) => (c.material || '').trim()).filter(Boolean))).sort(),
    [commands]
  );

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setIsSubmitting(false);

    if (initialData) {
      setCode(initialData.code || '');
      setType(initialData.type || 'Nhập hàng');
      setCustomer(initialData.customer || '');
      setSeller(initialData.seller || '');
      setDepot(initialData.depot || 'Kho 1');
      setMaterial(initialData.material || '');
      setTargetWeight(initialData.targetWeight);
      setStatus(initialData.status);
      setNotes(initialData.notes && initialData.notes !== '0' ? initialData.notes : '');
    } else {
      const nextNum = 100 + existingCount + 1;
      setCode(`CMD-${nextNum}`);
      setType('Nhập hàng');
      setCustomer('');
      setSeller('');
      setDepot('Kho 1');
      setMaterial('');
      setTargetWeight(100000);
      setStatus('Không kích hoạt');
      setNotes('');
    }
  }, [initialData, existingCount, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setErrorMsg(null);

    if (!customer.trim() || !material.trim() || !targetWeight || targetWeight <= 0) {
      setErrorMsg('Vui lòng nhập đầy đủ thông tin Bên mua, Hàng hóa và Khối lượng kế hoạch lớn hơn 0.');
      return;
    }

    const lengthErr = validateCommandFieldsLength({
      code,
      customer,
      seller,
      depot,
      material,
      notes,
    });
    if (lengthErr) {
      setErrorMsg(lengthErr);
      return;
    }

    setIsSubmitting(true);
    try {
      if (initialData && onUpdate) {
        await onUpdate(initialData.id, {
          code: code.trim(),
          type,
          customer: customer.trim(),
          seller: seller.trim() || undefined,
          depot: depot.trim() || 'Kho 1',
          material: material.trim(),
          targetWeight: Number(targetWeight),
          status,
          notes: notes.trim(),
        });
      } else {
        await onSave({
          code: code.trim(),
          type,
          customer: customer.trim(),
          seller: seller.trim() || undefined,
          depot: depot.trim() || 'Kho 1',
          material: material.trim(),
          targetWeight: Number(targetWeight),
          status,
          notes: notes.trim(),
        });
      }
      onClose();
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } }; message?: string };
      const msg =
        apiErr?.response?.data?.message ||
        apiErr?.message ||
        'Không thể lưu lệnh vận chuyển. Vui lòng kiểm tra lại dữ liệu nhập.';
      setErrorMsg(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <>
          <span className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            {initialData ? <FileEdit className="w-6 h-6" /> : <FilePlus2 className="w-6 h-6" />}
          </span>
          <span>{initialData ? `Chỉnh Sửa Lệnh: ${initialData.code}` : 'Tạo Lệnh Vận Chuyển Mới'}</span>
        </>
      }
      subtitle="Thiết lập chỉ tiêu khối lượng và tuyến hàng cho trạm cân"
      maxWidth="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {errorMsg && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {/* Code */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Mã Lệnh Điều Động
              </label>
              <LengthCounter currentLength={code.length} maxLength={COMMAND_FIELD_LIMITS.code} />
            </div>
            <ComboboxInput
              required
              maxLength={COMMAND_FIELD_LIMITS.code}
              value={code}
              onChange={(v) => setCode(v.toUpperCase())}
              options={codeSuggestions}
              inputClassName="w-full h-12 min-h-[48px] px-4 text-base font-mono font-bold rounded-xl border border-slate-300 dark:border-industrial-700 bg-slate-50 dark:bg-industrial-950 text-industrial-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-none"
              placeholder="CMD-108"
            />
            <LengthLimitHint currentLength={code.length} maxLength={COMMAND_FIELD_LIMITS.code} />
          </div>

          {/* Type */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Loại Nghiệp Vụ
            </label>
            <SelectDropdown
              value={type}
              onChange={(v) => setType(v as CommandType)}
              options={TYPE_OPTIONS}
              triggerClassName="bg-slate-50 dark:bg-industrial-950"
            />
          </div>
        </div>

        {/* Customer */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
              Bên Mua
            </label>
            <LengthCounter currentLength={customer.length} maxLength={COMMAND_FIELD_LIMITS.customer} />
          </div>
          <ComboboxInput
            required
            maxLength={COMMAND_FIELD_LIMITS.customer}
            value={customer}
            onChange={setCustomer}
            options={customerSuggestions}
            inputClassName="w-full h-12 min-h-[48px] px-4 text-base rounded-xl border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-950 text-industrial-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-none"
            placeholder="VD: Công ty Xi Măng Vicem Hoàng Thạch"
          />
          <LengthLimitHint currentLength={customer.length} maxLength={COMMAND_FIELD_LIMITS.customer} />
        </div>

        {/* Seller & Depot */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Bên Bán
              </label>
              <LengthCounter currentLength={seller.length} maxLength={COMMAND_FIELD_LIMITS.seller} />
            </div>
            <ComboboxInput
              maxLength={COMMAND_FIELD_LIMITS.seller}
              value={seller}
              onChange={setSeller}
              options={sellerSuggestions}
              inputClassName="w-full h-12 min-h-[48px] px-4 text-base rounded-xl border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-950 text-industrial-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-none"
              placeholder="VD: Công ty Khoáng Sản ABC"
            />
            <LengthLimitHint currentLength={seller.length} maxLength={COMMAND_FIELD_LIMITS.seller} />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Kho Bãi
              </label>
              <LengthCounter currentLength={depot.length} maxLength={COMMAND_FIELD_LIMITS.depot} />
            </div>
            <ComboboxInput
              maxLength={COMMAND_FIELD_LIMITS.depot}
              value={depot}
              onChange={setDepot}
              options={depotSuggestions}
              inputClassName="w-full h-12 min-h-[48px] px-4 text-base rounded-xl border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-950 text-industrial-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-none"
              placeholder="VD: Kho 1"
            />
            <LengthLimitHint currentLength={depot.length} maxLength={COMMAND_FIELD_LIMITS.depot} />
          </div>
        </div>

        {/* Material & Target Weight */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Loại Hàng Hóa / Vật Tư
              </label>
              <LengthCounter currentLength={material.length} maxLength={COMMAND_FIELD_LIMITS.material} />
            </div>
            <ComboboxInput
              required
              maxLength={COMMAND_FIELD_LIMITS.material}
              value={material}
              onChange={setMaterial}
              options={materialSuggestions}
              inputClassName="w-full h-12 min-h-[48px] px-4 text-base rounded-xl border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-950 text-industrial-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-none"
              placeholder="VD: Thép cuộn D10, Cát san lấp..."
            />
            <LengthLimitHint currentLength={material.length} maxLength={COMMAND_FIELD_LIMITS.material} />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Khối Lượng Kế Hoạch (kg)
            </label>
            <input
              type="number"
              step="any"
              min="0"
              required
              value={targetWeight}
              onChange={(e) => setTargetWeight(parseFloat(e.target.value) || 0)}
              className="w-full h-12 min-h-[48px] px-4 text-base font-mono font-bold rounded-xl border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-950 text-industrial-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-none"
              placeholder="100000"
            />
          </div>
        </div>

        {/* Status */}
        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Trạng Thái Lệnh
          </label>
          <SelectDropdown
            value={status}
            onChange={(v) => setStatus(v as CommandStatus)}
            options={STATUS_OPTIONS}
          />
        </div>

        {/* Notes */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
              Ghi Chú
            </label>
            <LengthCounter currentLength={notes.length} maxLength={COMMAND_FIELD_LIMITS.notes} />
          </div>
          <textarea
            rows={2}
            maxLength={COMMAND_FIELD_LIMITS.notes}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-4 py-3 text-base rounded-xl border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-950 text-industrial-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-none"
            placeholder="VD: Ưu tiên bãi A"
          />
          <LengthLimitHint currentLength={notes.length} maxLength={COMMAND_FIELD_LIMITS.notes} />
        </div>

        {/* Action Buttons */}
        <div className="-mx-5 sm:-mx-7 -mb-5 sm:-mb-7 px-5 py-4 sm:px-7 sm:py-5 bg-slate-50/70 dark:bg-industrial-950/50 border-t border-slate-200 dark:border-industrial-800 flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="px-6 py-3 text-[15px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-industrial-800 rounded-xl transition disabled:opacity-50"
          >
            Hủy Bỏ
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex items-center gap-2 px-6 py-3 text-[15px] font-semibold text-white bg-amber-600 hover:bg-amber-500 active:scale-95 rounded-xl shadow transition disabled:opacity-50"
          >
            <Save className="w-5 h-5" />
            <span>{isSubmitting ? 'Đang Lưu...' : initialData ? 'Lưu Thay Đổi' : 'Tạo Lệnh Ngay'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
