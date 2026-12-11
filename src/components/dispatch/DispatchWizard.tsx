import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useStore } from '../../store/dispatchStore';
import { Modal } from '../common/Modal';
import { LengthCounter, LengthLimitHint } from '../common/LengthCounter';
import { COMMAND_FIELD_LIMITS } from '../../constants/commandConstraints';
import { formatWeight } from '../../utils/formatters';
import { soundFx } from '../../utils/audio';
import { VehicleCard } from '../../types';
import {
  Share2,
  Check,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Search,
  AlertCircle,
} from 'lucide-react';

interface DispatchWizardProps {
  isOpen: boolean;
  onClose: () => void;
  preselectedCommandId?: string | null;
  preselectedVehicleId?: string | null;
}

export const DispatchWizard: React.FC<DispatchWizardProps> = ({
  isOpen,
  onClose,
  preselectedCommandId,
  preselectedVehicleId,
}) => {
  const { commands, vehicles, orders, trips, createDispatchOrder } = useStore();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedCommandIds, setSelectedCommandIds] = useState<string[]>([]);
  const [selectedVehicleIds, setSelectedVehicleIds] = useState<string[]>([]);
  const [dispatchNotes, setDispatchNotes] = useState('');
  const [cmdSearch, setCmdSearch] = useState('');
  const [vehSearch, setVehSearch] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Thống kê số xe đang vận hành theo từng lệnh
  const activeVehicleCountByCommandId = useMemo(() => {
    const countMap = new Map<string, number>();
    const activeOrderIdsByCmd = new Map<string, Set<string>>();

    orders.forEach((o) => {
      if (o.status !== 'ACTIVE') return;
      o.commandIds.forEach((cmdId) => {
        let set = activeOrderIdsByCmd.get(cmdId);
        if (!set) {
          set = new Set<string>();
          activeOrderIdsByCmd.set(cmdId, set);
        }
        set.add(o.id);
      });
    });

    activeOrderIdsByCmd.forEach((orderIds, cmdId) => {
      const uniqueVehs = new Set(
        trips
          .filter(
            (t) =>
              Boolean(t.orderId) &&
              orderIds.has(t.orderId) &&
              t.step !== 'COMPLETED' &&
              t.isHistoricalRound !== true
          )
          .map((t) => String(t.vehicleId ?? '').trim() || String(t.plateNumber ?? '').trim())
          .filter(Boolean)
      );
      countMap.set(cmdId, uniqueVehs.size);
    });

    return countMap;
  }, [orders, trips]);

  // Danh sách các lệnh đang chạy gắn với từng xe (để khóa chọn trùng / chạy chồng chéo)
  const activeCmdsByVehicleId = useMemo(() => {
    const map = new Map<string, Array<{ cmdId: string; cmdCode: string }>>();
    const activeOrderById = new Map(
      orders.filter((o) => o.status === 'ACTIVE').map((o) => [o.id, o])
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
        if (!list!.some((x) => x.cmdId === cId)) {
          const c = cmdById.get(cId);
          list!.push({ cmdId: cId, cmdCode: c?.code || `CMD-${cId}` });
        }
      });
    });

    return map;
  }, [orders, trips, commands]);

  const getVehicleAvailability = useCallback(
    (veh: VehicleCard, cmdIds: string[]) => {
      if (veh.status === 'Tạm khóa (Blocked)') {
        return {
          selectable: false,
          badges: [
            {
              label: 'Đã khóa',
              cls: 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
            },
          ],
          sortOrder: 3,
        };
      }

      const activeCmds = activeCmdsByVehicleId.get(veh.id) ?? [];
      const selectedSet = new Set(cmdIds);
      const alreadyInSelected = activeCmds.filter((c) => selectedSet.has(c.cmdId));
      const busyInOther = activeCmds.filter((c) => !selectedSet.has(c.cmdId));

      // Chỉ vô hiệu hóa nếu xe đã có mặt ở TẤT CẢ các lệnh đang chọn ở Bước 1
      if (cmdIds.length > 0 && alreadyInSelected.length >= cmdIds.length) {
        return {
          selectable: false,
          badges: [
            {
              label: `Đã có trên ${alreadyInSelected.map((c) => c.cmdCode).join(', ')}`,
              cls: 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
            },
          ],
          sortOrder: 2,
        };
      }

      // Cho phép chọn xe đang chạy ở lệnh khác hoặc mới trùng 1 phần (tự động bỏ qua lệnh đã có)
      if (alreadyInSelected.length > 0 || busyInOther.length > 0) {
        const badges: Array<{ label: string; cls: string }> = [];
        if (busyInOther.length > 0) {
          badges.push({
            label: `Đang chạy ${busyInOther.map((c) => c.cmdCode).join(', ')}`,
            cls: 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
          });
        }
        if (alreadyInSelected.length > 0) {
          badges.push({
            label: `Đã có trên ${alreadyInSelected.map((c) => c.cmdCode).join(', ')}`,
            cls: 'bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800',
          });
        }
        return {
          selectable: true,
          badges,
          sortOrder: 1,
        };
      }

      if (veh.status !== 'Rảnh (Idle)') {
        return {
          selectable: true,
          badges: [
            {
              label: 'Đang trong trạm',
              cls: 'bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800',
            },
          ],
          sortOrder: 1,
        };
      }

      return {
        selectable: true,
        badges: [
          {
            label: 'Rảnh (Sẵn sàng)',
            cls: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
          },
        ],
        sortOrder: 0,
      };
    },
    [activeCmdsByVehicleId]
  );

  // Auto pre-populate when triggered from Command or Vehicle tables
  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setSelectedCommandIds(preselectedCommandId ? [String(preselectedCommandId)] : []);
      setSelectedVehicleIds(preselectedVehicleId ? [String(preselectedVehicleId)] : []);
      setDispatchNotes('');
      setCmdSearch('');
      setVehSearch('');
      setIsSubmitting(false);
      setErrorMsg(null);
    }
  }, [isOpen, preselectedCommandId, preselectedVehicleId]);

  const toggleCommand = (id: string) => {
    setErrorMsg(null);
    const nextCommands = selectedCommandIds.includes(id)
      ? selectedCommandIds.filter((item) => item !== id)
      : [...selectedCommandIds, id];
    setSelectedCommandIds(nextCommands);

    // Loại bỏ những xe không còn hợp lệ theo tập lệnh vừa thay đổi
    setSelectedVehicleIds((prevVehs) =>
      prevVehs.filter((vId) => {
        const veh = vehicles.find((v) => v.id === vId);
        return veh ? getVehicleAvailability(veh, nextCommands).selectable : false;
      })
    );
  };

  const toggleVehicle = (veh: VehicleCard) => {
    if (!getVehicleAvailability(veh, selectedCommandIds).selectable) return;
    setErrorMsg(null);
    setSelectedVehicleIds((prev) =>
      prev.includes(veh.id) ? prev.filter((item) => item !== veh.id) : [...prev, veh.id]
    );
  };

  const filteredCommands = commands.filter((c) => {
    if (!cmdSearch.trim()) return true;
    const q = cmdSearch.toLowerCase();
    return (
      c.code.toLowerCase().includes(q) ||
      c.customer.toLowerCase().includes(q) ||
      (c.seller || '').toLowerCase().includes(q) ||
      c.material.toLowerCase().includes(q)
    );
  });

  const filteredVehicles = vehicles
    .filter((v) => {
      if (!vehSearch.trim()) return true;
      const q = vehSearch.toLowerCase();
      return (
        v.plateNumber.toLowerCase().includes(q) ||
        v.cardNo.toLowerCase().includes(q) ||
        v.driverName.toLowerCase().includes(q)
      );
    })
    .map((v) => ({
      veh: v,
      availability: getVehicleAvailability(v, selectedCommandIds),
    }))
    .sort((a, b) => a.availability.sortOrder - b.availability.sortOrder);

  const handleFinish = async () => {
    if (isSubmitting) return;
    if (selectedCommandIds.length === 0 || selectedVehicleIds.length === 0) {
      setErrorMsg('Vui lòng chọn ít nhất 1 Lệnh và 1 Xe.');
      return;
    }

    if (dispatchNotes.trim().length > COMMAND_FIELD_LIMITS.notes) {
      setErrorMsg(
        `Ghi chú điều phối vượt quá giới hạn cho phép (tối đa ${COMMAND_FIELD_LIMITS.notes} ký tự).`
      );
      return;
    }

    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      const res = await createDispatchOrder(selectedCommandIds, selectedVehicleIds, dispatchNotes);
      if (res) {
        soundFx.playScaleCaptureTone();
        onClose();
      }
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } }; message?: string };
      setErrorMsg(
        apiErr?.response?.data?.message ||
          apiErr?.message ||
          'Không thể tạo phiếu điều phối. Vui lòng kiểm tra lại lệnh và phương tiện.'
      );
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
          <Share2 className="w-5 h-5 text-amber-500" />
          <span>Tạo Phiếu Điều Phối Ghép Lệnh & Xe</span>
        </div>
      }
      maxWidth="2xl"
    >
      <div className="space-y-4">
        {/* Wizard Step Progress Bar */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-industrial-800 pb-3">
          <div className="flex items-center gap-2">
            <span
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                step >= 1
                  ? 'bg-amber-500 text-white shadow-sm'
                  : 'bg-slate-200 dark:bg-industrial-800 text-slate-500'
              }`}
            >
              1
            </span>
            <span className={`text-xs font-bold ${step === 1 ? 'text-amber-500' : 'text-slate-500'}`}>
              Chọn Lệnh ({selectedCommandIds.length})
            </span>
          </div>

          <div className="h-0.5 flex-1 mx-3 bg-slate-200 dark:bg-industrial-800" />

          <div className="flex items-center gap-2">
            <span
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                step >= 2
                  ? 'bg-amber-500 text-white shadow-sm'
                  : 'bg-slate-200 dark:bg-industrial-800 text-slate-500'
              }`}
            >
              2
            </span>
            <span className={`text-xs font-bold ${step === 2 ? 'text-amber-500' : 'text-slate-500'}`}>
              Chọn Xe ({selectedVehicleIds.length})
            </span>
          </div>

          <div className="h-0.5 flex-1 mx-3 bg-slate-200 dark:bg-industrial-800" />

          <div className="flex items-center gap-2">
            <span
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                step >= 3
                  ? 'bg-amber-500 text-white shadow-sm'
                  : 'bg-slate-200 dark:bg-industrial-800 text-slate-500'
              }`}
            >
              3
            </span>
            <span className={`text-xs font-bold ${step === 3 ? 'text-amber-500' : 'text-slate-500'}`}>
              Xác Nhận & Cấp Lốt
            </span>
          </div>
        </div>

        {/* Selection Summary Banner */}
        <div className="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-slate-100 dark:bg-industrial-950 border border-slate-200 dark:border-industrial-800">
          <span className="text-xs text-slate-600 dark:text-slate-400 font-semibold">
            Thông tin ghép lệnh:
          </span>
          <div className="text-xs font-mono font-bold text-industrial-900 dark:text-white">
            Đã chọn: {selectedCommandIds.length} Lệnh ⇄ {selectedVehicleIds.length} Phương Tiện
          </div>
        </div>

        {/* =========================================================================
            STEP 1: SELECT COMMANDS
            ========================================================================= */}
        {step === 1 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={cmdSearch}
                  onChange={(e) => setCmdSearch(e.target.value)}
                  placeholder="Lọc mã lệnh, bên mua, bên bán, mặt hàng..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-950 text-industrial-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <span className="text-xs text-slate-500 font-semibold">
                (Có thể chọn 1 hoặc nhiều lệnh)
              </span>
            </div>

            <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
              {filteredCommands.map((cmd) => {
                const isChecked = selectedCommandIds.includes(cmd.id);
                const activeVehCount = activeVehicleCountByCommandId.get(cmd.id) ?? 0;
                const statusBadge =
                  cmd.status === 'Đang chạy'
                    ? {
                        label: `Đang chạy • ${activeVehCount} xe`,
                        cls: 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
                      }
                    : cmd.status === 'Hoàn thành'
                      ? {
                          label: `Hoàn thành • ${activeVehCount} xe`,
                          cls: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
                        }
                      : {
                          label: `Chưa kích hoạt • ${activeVehCount} xe`,
                          cls: 'bg-slate-100 dark:bg-industrial-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-industrial-700',
                        };
                return (
                  <div
                    key={cmd.id}
                    onClick={() => toggleCommand(cmd.id)}
                    className={`p-3 rounded-xl border cursor-pointer transition-all space-y-2 ${
                      isChecked
                        ? 'border-amber-500 bg-amber-50/60 dark:bg-amber-950/40 ring-1 ring-amber-500'
                        : 'border-slate-200 dark:border-industrial-800 bg-white dark:bg-industrial-900 hover:border-slate-300'
                    }`}
                  >
                    {/* Hàng tiêu đề: Checkbox + Mã lệnh + Nghiệp vụ + Trạng thái xe | Sản lượng */}
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0 flex-wrap">
                        <div
                          className={`w-5 h-5 shrink-0 rounded flex items-center justify-center border transition ${
                            isChecked
                              ? 'bg-amber-500 border-amber-500 text-white'
                              : 'border-slate-300 dark:border-industrial-700'
                          }`}
                        >
                          {isChecked && <Check className="w-3.5 h-3.5" />}
                        </div>
                        <span className="font-mono font-bold text-xs text-amber-600 dark:text-amber-400">
                          {cmd.code}
                        </span>
                        <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-slate-100 dark:bg-industrial-800 rounded whitespace-nowrap">
                          {cmd.type}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border whitespace-nowrap ${statusBadge.cls}`}
                        >
                          {statusBadge.label}
                        </span>
                      </div>

                      <div className="text-right font-mono text-xs shrink-0 whitespace-nowrap">
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          {formatWeight(cmd.completedWeight)}
                        </span>
                        <span className="text-slate-400"> / {formatWeight(cmd.targetWeight)}</span>
                      </div>
                    </div>

                    {/* Thông tin Bên mua / Bên bán / Hàng hóa */}
                    <div className="pl-7 space-y-1 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
                        <div className="truncate" title={cmd.customer}>
                          <span className="text-slate-500 dark:text-slate-400">Bên mua: </span>
                          <span className="font-semibold text-industrial-900 dark:text-white">
                            {cmd.customer}
                          </span>
                        </div>
                        <div className="truncate" title={cmd.seller || 'Chưa cập nhật'}>
                          <span className="text-slate-500 dark:text-slate-400">Bên bán: </span>
                          <span
                            className={
                              cmd.seller
                                ? 'font-semibold text-sky-700 dark:text-sky-300'
                                : 'italic text-slate-400 dark:text-slate-500'
                            }
                          >
                            {cmd.seller || 'Chưa cập nhật'}
                          </span>
                        </div>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate" title={cmd.material}>
                        Hàng: <span className="font-medium text-slate-700 dark:text-slate-300">{cmd.material}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* =========================================================================
            STEP 2: SELECT VEHICLES
            ========================================================================= */}
        {step === 2 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={vehSearch}
                  onChange={(e) => setVehSearch(e.target.value)}
                  placeholder="Lọc biển số xe, tên tài xế..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-950 text-industrial-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <span className="text-xs text-slate-500 font-semibold">
                (Có thể chọn 1 hoặc nhiều xe)
              </span>
            </div>

            <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
              {filteredVehicles.length === 0 ? (
                <div className="p-6 text-center text-slate-400 text-xs">
                  Không tìm thấy phương tiện phù hợp. Hãy kiểm tra lại từ khóa tìm kiếm hoặc đăng ký xe mới.
                </div>
              ) : (
                filteredVehicles.map(({ veh, availability }) => {
                  const isChecked = selectedVehicleIds.includes(veh.id);
                  const isDisabled = !availability.selectable;
                  return (
                    <div
                      key={veh.id}
                      onClick={() => !isDisabled && toggleVehicle(veh)}
                      className={`p-3 rounded-xl border transition-all flex items-center gap-3 ${
                        isDisabled
                          ? 'cursor-not-allowed opacity-60 border-slate-200 dark:border-industrial-800 bg-slate-50 dark:bg-industrial-950/60'
                          : isChecked
                            ? 'cursor-pointer border-amber-500 bg-amber-50/60 dark:bg-amber-950/40 ring-1 ring-amber-500'
                            : 'cursor-pointer border-slate-200 dark:border-industrial-800 bg-white dark:bg-industrial-900 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div
                          className={`w-5 h-5 shrink-0 rounded flex items-center justify-center border transition ${
                            isDisabled
                              ? 'border-slate-300 dark:border-industrial-700 bg-slate-200/70 dark:bg-industrial-800'
                              : isChecked
                                ? 'bg-amber-500 border-amber-500 text-white'
                                : 'border-slate-300 dark:border-industrial-700'
                          }`}
                        >
                          {isChecked && !isDisabled && <Check className="w-3.5 h-3.5" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-black text-sm text-industrial-900 dark:text-white bg-slate-100 dark:bg-industrial-800 px-2 py-0.5 rounded">
                              {veh.plateNumber}
                            </span>
                            {availability.badges.map((b) => (
                              <span
                                key={b.label}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${b.cls}`}
                              >
                                {b.label}
                              </span>
                            ))}
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-400 mt-1 truncate">
                            Lái xe: <span className="font-medium text-slate-800 dark:text-slate-200">{veh.driverName}</span> ({veh.driverPhone || '---'})
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* =========================================================================
            STEP 3: REVIEW & CONFIRM
            ========================================================================= */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-industrial-800 bg-slate-50 dark:bg-industrial-950 space-y-3">
              <h4 className="font-bold text-xs uppercase tracking-wider text-slate-500">
                TÓM TẮT ĐIỀU PHỐI VẬN CHUYỂN
              </h4>

              {/* Commands Summary */}
              <div className="space-y-1">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Lệnh vận chuyển ({selectedCommandIds.length}):
                </span>
                <div className="flex flex-wrap gap-2">
                  {selectedCommandIds.map((cId) => {
                    const c = commands.find((item) => item.id === cId);
                    return c ? (
                      <span
                        key={c.id}
                        className="px-2.5 py-1 rounded bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-800 text-xs font-medium"
                      >
                        <b className="font-mono text-amber-600 dark:text-amber-400">{c.code}</b>{' '}
                        <span className="text-slate-600 dark:text-slate-300">
                          ({c.material} • Bên mua: <b className="text-industrial-900 dark:text-white">{c.customer}</b> • Bên bán:{' '}
                          <b className={c.seller ? 'text-sky-700 dark:text-sky-300' : 'font-normal italic text-slate-400'}>
                            {c.seller || 'Chưa cập nhật'}
                          </b>)
                        </span>
                      </span>
                    ) : null;
                  })}
                </div>
              </div>

              {/* Vehicles Summary */}
              <div className="space-y-1 pt-2 border-t border-slate-200 dark:border-industrial-800">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Đội xe nhận lệnh ({selectedVehicleIds.length}):
                </span>
                <div className="flex flex-wrap gap-2">
                  {selectedVehicleIds.map((vId) => {
                    const v = vehicles.find((item) => item.id === vId);
                    return v ? (
                      <span
                        key={v.id}
                        className="px-2.5 py-1 rounded bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-800 text-xs font-mono font-bold"
                      >
                        🚛 {v.plateNumber} ({v.driverName})
                      </span>
                    ) : null;
                  })}
                </div>
              </div>
            </div>

            {/* Notes */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Ghi Chú Điều Phối / Cổng Làn Ưu Tiên
                </label>
                <LengthCounter currentLength={dispatchNotes.length} maxLength={COMMAND_FIELD_LIMITS.notes} />
              </div>
              <textarea
                rows={2}
                maxLength={COMMAND_FIELD_LIMITS.notes}
                value={dispatchNotes}
                onChange={(e) => {
                  setErrorMsg(null);
                  setDispatchNotes(e.target.value);
                }}
                placeholder="VD: Làn 1 - Cổng A"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-industrial-700 bg-white dark:bg-industrial-950 text-industrial-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-none"
              />
              <LengthLimitHint currentLength={dispatchNotes.length} maxLength={COMMAND_FIELD_LIMITS.notes} />
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Wizard Footer Navigation Buttons */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-industrial-800">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setStep((s) => (s - 1) as 1 | 2);
              }}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg border border-slate-300 dark:border-industrial-700 hover:bg-slate-100 dark:hover:bg-industrial-800 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Quay Lại</span>
            </button>
          ) : (
            <div />
          )}

          {step < 3 ? (
            <button
              type="button"
              disabled={
                (step === 1 && selectedCommandIds.length === 0) ||
                (step === 2 && selectedVehicleIds.length === 0)
              }
              onClick={() => {
                setErrorMsg(null);
                setStep((s) => (s + 1) as 2 | 3);
              }}
              className="flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-500 active:scale-95 rounded-lg shadow transition disabled:opacity-50"
            >
              <span>Tiếp Theo: {step === 1 ? 'Chọn Xe' : 'Xác Nhận'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleFinish}
              className="flex items-center gap-1.5 px-6 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 active:scale-95 rounded-lg shadow-md transition disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isSubmitting ? 'Đang xử lý ghép lệnh...' : 'Hoàn Tất Ghép & Cấp Lốt Ra Vào'}</span>
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
};
