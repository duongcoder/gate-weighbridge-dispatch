import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardEdit,
  Plus,
  Search,
  Trash2,
  Truck,
  Save,
} from 'lucide-react';
import { Command, CommandType } from '../../types';
import { useStore } from '../../store/dispatchStore';
import { Modal } from '../common/Modal';
import { ComboboxInput } from '../common/ComboboxInput';
import { SelectDropdown } from '../common/SelectDropdown';
import { LengthCounter, LengthLimitHint } from '../common/LengthCounter';
import { COMMAND_FIELD_LIMITS, validateCommandFieldsLength } from '../../constants/commandConstraints';
import { formatWeightKg } from '../../utils/formatters';

interface EditDispatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  orderId: string | null;
  onSaved?: (message: string) => void;
}

const DISPATCH_TYPE_OPTIONS: { value: CommandType; label: string }[] = [
  { value: 'Nhập hàng', label: 'Cân nhập' },
  { value: 'Xuất hàng', label: 'Cân xuất' },
  { value: 'Vận chuyển nội bộ', label: 'Vận chuyển nội bộ' },
  { value: 'Cân dịch vụ', label: 'Cân dịch vụ' },
];

export const EditDispatchModal: React.FC<EditDispatchModalProps> = ({
  isOpen,
  onClose,
  orderId,
  onSaved,
}) => {
  const { orders, commands, trips, vehicles, updateDispatchOrder } = useStore();

  const order = useMemo(
    () => (orderId ? orders.find((o) => o.id === orderId) : undefined),
    [orders, orderId]
  );

  const primaryCmd: Command | undefined = useMemo(() => {
    if (!order || !order.commandIds.length) return undefined;
    const primaryId = String(order.commandIds[0]).trim();
    return commands.find((c) => String(c.id).trim() === primaryId);
  }, [order, commands]);

  const activeOrderTrips = useMemo(() => {
    if (!order) return [];
    const seen = new Set<string>();
    return trips.filter((t) => {
      if (t.orderId !== order.id || t.step === 'COMPLETED' || t.isHistoricalRound === true) {
        return false;
      }
      const key = String(t.vehicleId ?? '').trim();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [order, trips]);

  const initialAttachedIds = useMemo(
    () => activeOrderTrips.map((t) => String(t.vehicleId)),
    [activeOrderTrips]
  );

  const [code, setCode] = useState('');
  const [customer, setCustomer] = useState('');
  const [seller, setSeller] = useState('');
  const [depot, setDepot] = useState('Kho 1');
  const [material, setMaterial] = useState('');
  const [type, setType] = useState<CommandType>('Nhập hàng');
  const [targetWeight, setTargetWeight] = useState<number>(100000);
  const [notes, setNotes] = useState('');
  const [keptVehicleIds, setKeptVehicleIds] = useState<string[]>([]);
  const [addedVehicleIds, setAddedVehicleIds] = useState<string[]>([]);
  const [vehicleSearch, setVehicleSearch] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen || !order || !primaryCmd) return;
    setCode(primaryCmd.code || '');
    setCustomer(primaryCmd.customer || '');
    setSeller(primaryCmd.seller || '');
    setDepot(primaryCmd.depot || 'Kho 1');
    setMaterial(primaryCmd.material || '');
    setType(primaryCmd.type || 'Nhập hàng');
    setTargetWeight(primaryCmd.targetWeight > 0 ? primaryCmd.targetWeight : 100000);

    const cmdNotes = (primaryCmd.notes || '').trim();
    const orderNotes = (order.notes || '').trim();
    const resolvedNotes =
      cmdNotes && cmdNotes !== '0'
        ? cmdNotes
        : orderNotes && !orderNotes.startsWith('Ghép lệnh ')
        ? orderNotes
        : '';
    setNotes(resolvedNotes);

    setKeptVehicleIds(activeOrderTrips.map((t) => String(t.vehicleId)));
    setAddedVehicleIds([]);
    setVehicleSearch('');
    setErrorMsg(null);
    setIsSubmitting(false);
    // Chỉ nạp lại form khi mở modal hoặc đổi sang lệnh khác
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, orderId]);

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

  // Danh sách mã lệnh khác đang chạy theo từng xe để hiển thị rõ khi bổ sung
  const activeOtherCmdCodesByVeh = useMemo(() => {
    const map = new Map<string, string[]>();
    const activeOrderById = new Map(
      orders.filter((o) => o.status === 'ACTIVE' && o.id !== order?.id).map((o) => [o.id, o])
    );
    const cmdById = new Map(commands.map((c) => [c.id, c]));

    trips.forEach((t) => {
      if (t.step === 'COMPLETED' || t.isHistoricalRound === true) return;
      const ord = activeOrderById.get(t.orderId);
      if (!ord) return;
      const vKey = String(t.vehicleId ?? '').trim();
      if (!vKey) return;
      let list = map.get(vKey);
      if (!list) {
        list = [];
        map.set(vKey, list);
      }
      ord.commandIds.forEach((cId) => {
        const codeText = cmdById.get(cId)?.code || `CMD-${cId}`;
        if (!list!.includes(codeText)) list!.push(codeText);
      });
    });

    return map;
  }, [orders, trips, commands, order?.id]);

  if (!order || !primaryCmd) return null;

  const actualWeighedKg = Math.max(order.weighedTons ?? 0, primaryCmd.completedWeight ?? 0);
  const totalSelectedCount = keptVehicleIds.length + addedVehicleIds.length;
  const initialAttachedSet = new Set(initialAttachedIds);
  const keptSet = new Set(keptVehicleIds);

  // Danh sách xe chưa thuộc lệnh hiện tại để tích bổ sung
  const addableVehicles = vehicles
    .filter(
      (v) =>
        !initialAttachedSet.has(String(v.id)) &&
        (v.status === 'Rảnh (Idle)' || v.status === 'Đang trong trạm (In-Station)')
    )
    .filter((v) => {
      const q = vehicleSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        v.plateNumber.toLowerCase().includes(q) ||
        (v.driverName || '').toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const aIdle = a.status === 'Rảnh (Idle)' ? 0 : 1;
      const bIdle = b.status === 'Rảnh (Idle)' ? 0 : 1;
      return aIdle - bIdle;
    });

  const handleToggleRemoveInitialVehicle = (vehicleId: string, isMidWeighing: boolean) => {
    setErrorMsg(null);
    if (keptSet.has(vehicleId)) {
      if (isMidWeighing) {
        setErrorMsg('Xe đang cân dở Lần 1, không thể gỡ khỏi lệnh.');
        return;
      }
      if (totalSelectedCount <= 1) {
        setErrorMsg('Cần giữ lại ít nhất 1 phương tiện trong lệnh điều phối.');
        return;
      }
      setKeptVehicleIds((prev) => prev.filter((id) => id !== vehicleId));
    } else {
      setKeptVehicleIds((prev) => [...prev, vehicleId]);
    }
  };

  const handleToggleAddVehicle = (vehicleId: string) => {
    setErrorMsg(null);
    setAddedVehicleIds((prev) =>
      prev.includes(vehicleId) ? prev.filter((id) => id !== vehicleId) : [...prev, vehicleId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedCode = code.trim();
    const trimmedCustomer = customer.trim();
    const trimmedMaterial = material.trim();
    const targetNum = Number(targetWeight);

    if (!trimmedCode) {
      setErrorMsg('Vui lòng nhập Mã lệnh.');
      return;
    }

    const dupCmd = commands.find(
      (c) => c.id !== primaryCmd.id && (c.code || '').trim().toLowerCase() === trimmedCode.toLowerCase()
    );
    if (dupCmd) {
      setErrorMsg(`Mã lệnh '${trimmedCode}' đã tồn tại ở lệnh khác.`);
      return;
    }

    if (!trimmedCustomer || !trimmedMaterial) {
      setErrorMsg('Vui lòng nhập đầy đủ Khách hàng / Đối tác và Mặt hàng.');
      return;
    }

    if (!targetNum || isNaN(targetNum) || targetNum <= 0) {
      setErrorMsg('Chỉ tiêu sản lượng (kg) phải lớn hơn 0.');
      return;
    }

    const lengthErr = validateCommandFieldsLength({
      code: trimmedCode,
      customer: trimmedCustomer,
      seller,
      depot,
      material: trimmedMaterial,
      notes,
    });
    if (lengthErr) {
      setErrorMsg(lengthErr);
      return;
    }

    if (totalSelectedCount === 0) {
      setErrorMsg('Lệnh điều phối phải có ít nhất 1 phương tiện.');
      return;
    }

    const commandIdNum = Number(primaryCmd.id);
    if (!Number.isInteger(commandIdNum) || commandIdNum <= 0) {
      setErrorMsg('Mã định danh lệnh không hợp lệ.');
      return;
    }

    const addCardIds = addedVehicleIds
      .map(Number)
      .filter((n) => Number.isInteger(n) && n > 0);
    const removeCardIds = initialAttachedIds
      .filter((id) => !keptSet.has(id))
      .map(Number)
      .filter((n) => Number.isInteger(n) && n > 0);

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      await updateDispatchOrder({
        orderId: order.id,
        commandId: commandIdNum,
        code: trimmedCode,
        customer: trimmedCustomer,
        seller: seller.trim(),
        depot: depot.trim() || 'Kho 1',
        material: trimmedMaterial,
        type,
        targetWeight: targetNum,
        notes: notes.trim(),
        addCardIds,
        removeCardIds,
      });

      onSaved?.(`Đã cập nhật điều phối lệnh ${trimmedCode} thành công.`);
      onClose();
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } }; message?: string };
      const msg =
        apiErr?.response?.data?.message ||
        apiErr?.message ||
        'Không thể cập nhật điều phối lệnh. Vui lòng thử lại.';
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
        <div className="flex items-center gap-2">
          <ClipboardEdit className="w-5 h-5 text-amber-500" />
          <span>Sửa Thông Tin Điều Phối: {primaryCmd.code}</span>
        </div>
      }
      subtitle="Chỉnh sửa thông tin lệnh, ghi chú điều phối và danh sách phương tiện ghép theo lệnh"
      maxWidth="4xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {errorMsg && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* PHẦN 1: THÔNG TIN LỆNH & GHI CHÚ ĐIỀU PHỐI */}
        <div className="rounded-xl border border-slate-200 dark:border-industrial-800 bg-slate-50/70 dark:bg-industrial-950/50 p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-industrial-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              1. Thông Tin Lệnh & Ghi Chú Điều Phối
            </h3>
            <div className="text-xs font-mono bg-white dark:bg-industrial-900 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-industrial-800">
              <span className="text-slate-500 dark:text-slate-400">Đã cân thực tế: </span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                {formatWeightKg(actualWeighedKg, true)}
              </span>
              <span className="text-slate-400"> / </span>
              <span className="font-semibold text-industrial-900 dark:text-white">
                {formatWeightKg(Number(targetWeight) || 0, true)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                  Mã Lệnh <span className="text-red-500">*</span>
                </label>
                <LengthCounter currentLength={code.length} maxLength={COMMAND_FIELD_LIMITS.code} />
              </div>
              <input
                type="text"
                required
                maxLength={COMMAND_FIELD_LIMITS.code}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-900 text-industrial-900 dark:text-white font-mono font-bold focus:ring-2 focus:ring-amber-500 focus:outline-none"
                placeholder="VD: CMD-101"
              />
              <LengthLimitHint currentLength={code.length} maxLength={COMMAND_FIELD_LIMITS.code} />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                Nghiệp Vụ <span className="text-red-500">*</span>
              </label>
              <SelectDropdown
                value={type}
                onChange={(val) => setType(val as CommandType)}
                options={DISPATCH_TYPE_OPTIONS}
                placeholder="Chọn nghiệp vụ"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                Chỉ Tiêu Sản Lượng (kg) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                step="any"
                min="0"
                required
                value={targetWeight}
                onChange={(e) => setTargetWeight(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-900 text-industrial-900 dark:text-white font-mono font-bold focus:ring-2 focus:ring-amber-500 focus:outline-none"
                placeholder="VD: 100000"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                  Khách Hàng / Đối Tác (Bên Mua) <span className="text-red-500">*</span>
                </label>
                <LengthCounter currentLength={customer.length} maxLength={COMMAND_FIELD_LIMITS.customer} />
              </div>
              <ComboboxInput
                value={customer}
                onChange={setCustomer}
                options={customerSuggestions}
                maxLength={COMMAND_FIELD_LIMITS.customer}
                required
                placeholder="VD: Công ty Vinatea"
              />
              <LengthLimitHint currentLength={customer.length} maxLength={COMMAND_FIELD_LIMITS.customer} />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                  Đơn Vị Cung Cấp / Đội (Bên Bán)
                </label>
                <LengthCounter currentLength={seller.length} maxLength={COMMAND_FIELD_LIMITS.seller} />
              </div>
              <ComboboxInput
                value={seller}
                onChange={setSeller}
                options={sellerSuggestions}
                maxLength={COMMAND_FIELD_LIMITS.seller}
                placeholder="VD: Đội xe miền Bắc"
              />
              <LengthLimitHint currentLength={seller.length} maxLength={COMMAND_FIELD_LIMITS.seller} />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                  Kho Bãi
                </label>
                <LengthCounter currentLength={depot.length} maxLength={COMMAND_FIELD_LIMITS.depot} />
              </div>
              <ComboboxInput
                value={depot}
                onChange={setDepot}
                options={depotSuggestions}
                maxLength={COMMAND_FIELD_LIMITS.depot}
                placeholder="VD: Kho 1"
              />
              <LengthLimitHint currentLength={depot.length} maxLength={COMMAND_FIELD_LIMITS.depot} />
            </div>

            <div className="sm:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                  Mặt Hàng <span className="text-red-500">*</span>
                </label>
                <LengthCounter currentLength={material.length} maxLength={COMMAND_FIELD_LIMITS.material} />
              </div>
              <ComboboxInput
                value={material}
                onChange={setMaterial}
                options={materialSuggestions}
                maxLength={COMMAND_FIELD_LIMITS.material}
                required
                placeholder="VD: Chè tươi"
              />
              <LengthLimitHint currentLength={material.length} maxLength={COMMAND_FIELD_LIMITS.material} />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                  Ghi Chú Điều Phối / Cổng Làn
                </label>
                <LengthCounter currentLength={notes.length} maxLength={COMMAND_FIELD_LIMITS.notes} />
              </div>
              <input
                type="text"
                maxLength={COMMAND_FIELD_LIMITS.notes}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-900 text-industrial-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-none"
                placeholder="VD: Làn 1 - Cổng A"
              />
              <LengthLimitHint currentLength={notes.length} maxLength={COMMAND_FIELD_LIMITS.notes} />
            </div>
          </div>
        </div>

        {/* PHẦN 2: DANH SÁCH PHƯƠNG TIỆN GHÉP VÀO LỆNH */}
        <div className="rounded-xl border border-slate-200 dark:border-industrial-800 bg-white dark:bg-industrial-900 p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-industrial-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-amber-500" />
              <span>2. Danh Sách Phương Tiện Ghép Vào Lệnh ({totalSelectedCount} xe)</span>
            </h3>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Cần tối thiểu 1 xe cho mỗi lệnh đang chạy
            </span>
          </div>

          {/* Xe hiện đang gắn với lệnh */}
          <div className="space-y-2">
            <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              Phương tiện hiện đang gắn vào lệnh:
            </div>
            {activeOrderTrips.length === 0 ? (
              <div className="p-3 rounded-lg border border-dashed border-slate-200 dark:border-industrial-800 text-xs text-slate-400 text-center">
                Chưa có phương tiện nào đang gắn vào lệnh này. Hãy chọn thêm xe bên dưới.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activeOrderTrips.map((trip) => {
                  const vId = String(trip.vehicleId);
                  const isKept = keptSet.has(vId);
                  const isMidWeighing =
                    trip.firstWeight !== undefined &&
                    trip.firstWeight > 0 &&
                    trip.secondWeight === undefined &&
                    trip.netWeight === undefined;
                  const cannotRemoveLast = isKept && totalSelectedCount <= 1;

                  return (
                    <div
                      key={trip.id}
                      className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border transition ${
                        isKept
                          ? 'border-slate-200 dark:border-industrial-700 bg-slate-50 dark:bg-industrial-950/60'
                          : 'border-red-200 dark:border-red-900/60 bg-red-50/50 dark:bg-red-950/20 opacity-75'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono font-black text-xs sm:text-sm text-industrial-900 dark:text-white">
                            {trip.plateNumber}
                          </span>
                          {isMidWeighing && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                              Đang cân dở Lần 1
                            </span>
                          )}
                          {!isKept && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-100 dark:bg-red-950/70 text-red-700 dark:text-red-300">
                              Sẽ gỡ khi lưu
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          Lái xe: {trip.driverName || 'Tài xế vãng lai'}
                          {trip.driverPhone ? ` (${trip.driverPhone})` : ''}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={isKept && (isMidWeighing || cannotRemoveLast)}
                        onClick={() => handleToggleRemoveInitialVehicle(vId, isMidWeighing)}
                        title={
                          isMidWeighing
                            ? 'Xe đang cân dở Lần 1, không thể gỡ khỏi lệnh'
                            : cannotRemoveLast
                            ? 'Phải giữ lại ít nhất 1 phương tiện (hãy tích thêm xe bên dưới trước nếu muốn đổi xe)'
                            : isKept
                            ? 'Gỡ xe khỏi lệnh'
                            : 'Giữ lại xe này'
                        }
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold transition shrink-0 ${
                          isKept
                            ? 'bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-900/60 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800 disabled:opacity-40 disabled:cursor-not-allowed'
                            : 'bg-slate-200 hover:bg-slate-300 dark:bg-industrial-800 dark:hover:bg-industrial-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>{isKept ? 'Gỡ xe' : 'Hoàn tác'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Tích bổ sung thêm xe */}
          <div className="pt-2 border-t border-slate-100 dark:border-industrial-800 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                <Plus className="w-3.5 h-3.5 text-amber-500" />
                <span>Tích bổ sung thêm xe vào lệnh ({addedVehicleIds.length} xe đã chọn thêm):</span>
              </div>
              <div className="relative w-full sm:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={vehicleSearch}
                  onChange={(e) => setVehicleSearch(e.target.value)}
                  placeholder="Tìm biển số, lái xe..."
                  className="w-full pl-8 pr-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-industrial-700 bg-slate-50 dark:bg-industrial-950 text-industrial-900 dark:text-white focus:ring-1 focus:ring-amber-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="max-h-44 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 pr-1">
              {addableVehicles.length === 0 ? (
                <div className="col-span-full p-3 text-center text-xs text-slate-400">
                  Không còn phương tiện phù hợp để bổ sung thêm.
                </div>
              ) : (
                addableVehicles.map((veh) => {
                  const isAdded = addedVehicleIds.includes(veh.id);
                  return (
                    <label
                      key={veh.id}
                      className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition ${
                        isAdded
                          ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 ring-1 ring-amber-500'
                          : 'border-slate-200 dark:border-industrial-800 hover:border-slate-300 dark:hover:border-industrial-700'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isAdded}
                        onChange={() => handleToggleAddVehicle(veh.id)}
                        className="mt-1 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono font-black text-xs text-industrial-900 dark:text-white">
                            {veh.plateNumber}
                          </span>
                          {veh.status !== 'Rảnh (Idle)' && (() => {
                            const otherCodes = activeOtherCmdCodesByVeh.get(String(veh.id)) ?? [];
                            return (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                {otherCodes.length > 0 ? `Đang chạy ${otherCodes.join(', ')}` : 'Đang trong trạm'}
                              </span>
                            );
                          })()}
                          {isAdded && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 ml-auto shrink-0" />
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          Lái xe: {veh.driverName} ({veh.driverPhone || '---'})
                        </div>
                      </div>
                    </label>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Footer actions */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-industrial-800">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-industrial-800 rounded-lg transition"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={isSubmitting || totalSelectedCount === 0}
            className="flex items-center gap-1.5 px-5 py-2 text-xs sm:text-sm font-bold text-white bg-amber-600 hover:bg-amber-500 rounded-lg shadow transition disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{isSubmitting ? 'Đang Lưu...' : 'Lưu Thay Đổi'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
