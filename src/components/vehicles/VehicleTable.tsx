import React, { useState, useMemo } from 'react';
import { VehicleCard } from '../../types';
import { useStore } from '../../store/dispatchStore';
import { VehicleStatusBadge } from '../common/Badge';
import { Authorize } from '../common/Authorize';
import {
  Plus,
  Trash2,
  Share2,
  Filter,
  Phone,
  Lock,
  Unlock,
  CreditCard,
} from 'lucide-react';

interface VehicleTableProps {
  onOpenCreateModal: () => void;
  onEditVehicle: (veh: VehicleCard) => void;
  onDispatchWithVehicle: (vehicleId: string) => void;
}

export const VehicleTable: React.FC<VehicleTableProps> = ({
  onOpenCreateModal,
  onEditVehicle,
  onDispatchWithVehicle,
}) => {
  const { vehicles, trips, searchQuery, deleteVehicle, updateVehicleStatus } = useStore();
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const filteredVehicles = useMemo(() => {
    return vehicles.filter((veh) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesPlate = (veh.plateNumber || '').toLowerCase().includes(q);
        const matchesCard = (veh.cardNo || '').toLowerCase().includes(q);
        const matchesCardFormatted = veh.cardNumberFormatted
          ? veh.cardNumberFormatted.toLowerCase().includes(q) || `thẻ ${veh.cardNumberFormatted}`.toLowerCase().includes(q)
          : false;
        const matchesIdCard = veh.hasPhysicalCard && veh.idCard ? String(veh.idCard).includes(q) : false;
        const matchesDriver = (veh.driverName || '').toLowerCase().includes(q);
        const matchesCompany = (veh.transportCompany || '').toLowerCase().includes(q);
        if (!matchesPlate && !matchesCard && !matchesCardFormatted && !matchesIdCard && !matchesDriver && !matchesCompany) {
          return false;
        }
      }

      if (statusFilter !== 'ALL' && veh.status !== statusFilter) {
        return false;
      }

      return true;
    });
  }, [vehicles, searchQuery, statusFilter]);

  const toggleStatus = (veh: VehicleCard) => {
    if (veh.status === 'Tạm khóa (Blocked)') {
      updateVehicleStatus(veh.id, 'Rảnh (Idle)');
    } else if (veh.status === 'Rảnh (Idle)') {
      updateVehicleStatus(veh.id, 'Tạm khóa (Blocked)');
    }
  };

  return (
    <div className="space-y-4">
      {/* Top action and filter bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-industrial-900 p-4 rounded-xl border border-slate-200 dark:border-industrial-800 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Filter className="w-3.5 h-3.5" />
            <span>Lọc trạng thái:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-industrial-700 bg-slate-50 dark:bg-industrial-950 text-xs text-industrial-900 dark:text-white font-medium focus:ring-1 focus:ring-amber-500 focus:outline-none"
            >
              <option value="ALL">Tất cả phương tiện ({vehicles.length})</option>
              <option value="Rảnh (Idle)">Rảnh (Sẵn sàng)</option>
              <option value="Đang trong trạm (In-Station)">Đang trong trạm</option>
              <option value="Tạm khóa (Blocked)">Tạm khóa</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">

          <Authorize form="Frm_CardVehicle" action="them" mode="disable">
            <button
              type="button"
              onClick={onOpenCreateModal}
              className="flex items-center justify-center gap-2 px-4 py-2 text-sm font-bold text-white bg-amber-600 hover:bg-amber-500 active:scale-95 rounded-lg shadow-sm transition"
            >
              <Plus className="w-4 h-4" />
              <span>Đăng Ký Xe Mới</span>
            </button>
          </Authorize>
        </div>
      </div>

      {/* Desktop High-Density Table */}
      <div className="hidden md:block bg-white dark:bg-industrial-900 rounded-xl border border-slate-300/90 dark:border-industrial-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto w-full">
        <table className="w-full table-fixed text-left border-collapse text-[15px] min-w-[880px]">
          <colgroup>
            <col className="w-[19%] min-w-[185px]" />
            <col className="w-[23%] min-w-[195px]" />
            <col className="w-[24%] min-w-[195px]" />
            <col className="w-[18%] min-w-[175px]" />
            <col className="w-[16%] min-w-[140px]" />
          </colgroup>
          <thead>
            <tr className="border-b border-slate-300 dark:border-industrial-800 divide-x divide-slate-300 dark:divide-industrial-800 bg-slate-100/90 dark:bg-industrial-950 text-slate-600 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
              <th className="py-3.5 px-4 w-[19%] min-w-[185px] whitespace-nowrap">Biển Số Xe</th>
              <th className="py-3.5 px-4 w-[23%] min-w-[195px] whitespace-nowrap">Lái Xe &amp; Liên Hệ</th>
              <th className="py-3.5 px-4 w-[24%] min-w-[195px] whitespace-nowrap">Đơn Vị Vận Tải</th>
              <th className="py-3.5 px-4 w-[18%] min-w-[175px] text-center whitespace-nowrap">Trạng Thái</th>
              <th className="py-3.5 px-4 w-[16%] min-w-[140px] text-center whitespace-nowrap">Thao Tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-300/75 dark:divide-industrial-800">
            {filteredVehicles.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-slate-400 dark:text-slate-500">
                  Không tìm thấy xe nào phù hợp với bộ lọc.
                </td>
              </tr>
            ) : (
              filteredVehicles.map((veh) => {
                const linkedTrip = veh.activeTripId
                  ? trips.find((t) => t.id === veh.activeTripId)
                  : undefined;

                return (
                  <tr
                    key={veh.id}
                    onClick={() => onEditVehicle(veh)}
                    title="Bấm để chỉnh sửa phương tiện"
                    className="cursor-pointer divide-x divide-slate-300/90 dark:divide-industrial-800/75 hover:bg-slate-50/80 dark:hover:bg-industrial-800/50 transition-colors"
                  >
                    <td className="py-4 px-4 text-[15px] whitespace-nowrap overflow-hidden">
                      <div className="flex flex-col items-start gap-1.5">
                        <div className="font-mono font-bold text-sm text-industrial-900 dark:text-white bg-slate-100 dark:bg-industrial-800 px-3 py-1 rounded-lg border border-slate-300 dark:border-industrial-700 inline-block whitespace-nowrap">
                          {veh.plateNumber || '---'}
                        </div>
                        {veh.hasPhysicalCard && veh.cardNumberFormatted ? (
                          <span
                            className="inline-flex flex-wrap items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/80 whitespace-normal"
                            title={`ID thẻ: ${veh.idCard} · Số thẻ: ${veh.cardNumberFormatted}`}
                          >
                            <CreditCard className="w-3.5 h-3.5 shrink-0" />
                            <span>Thẻ {veh.cardNumberFormatted}</span>
                            {veh.idCard ? (
                              <span className="font-mono font-semibold text-amber-600/85 dark:text-amber-400/85">
                                (ID thẻ: {veh.idCard})
                              </span>
                            ) : null}
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-500 border border-slate-200 dark:bg-industrial-800 dark:text-slate-400 dark:border-industrial-700">
                            Chưa gắn thẻ
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-4 text-[15px] overflow-hidden">
                      <div className="font-medium text-industrial-900 dark:text-white truncate" title={veh.driverName || ''}>
                        {veh.driverName || '---'}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 truncate mt-0.5">
                        <Phone className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{veh.driverPhone || '---'}</span>
                      </div>
                    </td>
                    <td className="py-4 px-4 text-[15px] text-slate-700 dark:text-slate-300 font-medium overflow-hidden">
                      <div className="line-clamp-2 break-words" title={veh.transportCompany || ''}>
                        {veh.transportCompany || '---'}
                      </div>
                    </td>
                    <td className="py-4 px-4 text-[15px] text-center whitespace-nowrap overflow-hidden">
                      <div className="flex flex-col items-center gap-1">
                        <VehicleStatusBadge status={veh.status} />
                        {linkedTrip && (
                          <span className="text-[11px] text-amber-600 dark:text-amber-400 font-mono font-semibold">
                            Chuyến #{linkedTrip.id.slice(-4)}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-4 text-[15px] text-center whitespace-nowrap overflow-hidden">
                      <div className="grid grid-cols-3 w-[124px] mx-auto place-items-center">
                        {/* Vị trí 1: Ghép lệnh nhanh (hoặc ô giữ chỗ trống để giữ trục dọc cho 2 nút sau) */}
                        {veh.status === 'Rảnh (Idle)' ? (
                          <Authorize form="Frm_DispatchOrder" action="them" mode="disable">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDispatchWithVehicle(veh.id);
                              }}
                              className="inline-flex items-center justify-center w-9 h-9 p-2 rounded-lg text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/60 transition-colors"
                              title="Ghép lệnh cho xe này"
                            >
                              <Share2 className="w-[18px] h-[18px]" />
                            </button>
                          </Authorize>
                        ) : (
                          <span className="inline-block w-9 h-9" aria-hidden="true" />
                        )}

                        {/* Vị trí 2: Khóa / Mở khóa xe */}
                        <Authorize form="Frm_CardVehicle" action="sua" mode="disable">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleStatus(veh);
                            }}
                            className="inline-flex items-center justify-center w-9 h-9 p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-industrial-800 transition-colors"
                            title={veh.status === 'Tạm khóa (Blocked)' ? 'Mở khóa xe' : 'Tạm khóa xe'}
                          >
                            {veh.status === 'Tạm khóa (Blocked)' ? (
                              <Unlock className="w-[18px] h-[18px] text-emerald-500" />
                            ) : (
                              <Lock className="w-[18px] h-[18px]" />
                            )}
                          </button>
                        </Authorize>

                        {/* Vị trí 3: Xóa phương tiện */}
                        <Authorize form="Frm_CardVehicle" action="xoa" mode="disable">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (window.confirm(`Xác nhận xóa xe ${veh.plateNumber}?`)) {
                                deleteVehicle(veh.id);
                              }
                            }}
                            className="inline-flex items-center justify-center w-9 h-9 p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors"
                            title="Xóa phương tiện"
                          >
                            <Trash2 className="w-[18px] h-[18px]" />
                          </button>
                        </Authorize>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      </div>

      {/* Mobile Responsive Cards */}
      <div className="md:hidden space-y-3">
        {filteredVehicles.length === 0 ? (
          <div className="p-6 text-center text-slate-400 bg-white dark:bg-industrial-900 rounded-xl border border-slate-200 dark:border-industrial-800">
            Không tìm thấy xe nào.
          </div>
        ) : (
          filteredVehicles.map((veh) => (
            <div
              key={veh.id}
              onClick={() => onEditVehicle(veh)}
              title="Bấm để chỉnh sửa phương tiện"
              className="cursor-pointer p-4 rounded-xl border border-slate-200 dark:border-industrial-800 bg-white dark:bg-industrial-900 shadow-sm space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="font-mono font-black text-base text-industrial-900 dark:text-white bg-slate-100 dark:bg-industrial-800 px-2.5 py-0.5 rounded border border-slate-300 dark:border-industrial-700 inline-block">
                    {veh.plateNumber || '---'}
                  </div>
                  <div>
                    {veh.hasPhysicalCard && veh.cardNumberFormatted ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/80">
                        <CreditCard className="w-2.5 h-2.5" />
                        <span>Thẻ {veh.cardNumberFormatted}</span>
                        {veh.idCard ? <span className="opacity-80">· ID thẻ: {veh.idCard}</span> : null}
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-500 border border-slate-200 dark:bg-industrial-800 dark:text-slate-400 dark:border-industrial-700">
                        Chưa gắn thẻ
                      </span>
                    )}
                  </div>
                </div>
                <VehicleStatusBadge status={veh.status} />
              </div>

              <div className="text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">Lái xe:</span>
                  <span className="font-medium text-industrial-900 dark:text-white">
                    {veh.driverName || '---'} ({veh.driverPhone || 'Chưa có SĐT'})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Vận tải:</span>
                  <span className="font-medium">{veh.transportCompany || '---'}</span>
                </div>
              </div>

              {/* Mobile Actions */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-industrial-800">
                {veh.status === 'Rảnh (Idle)' && (
                  <Authorize form="Frm_DispatchOrder" action="them" mode="disable">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDispatchWithVehicle(veh.id);
                      }}
                      className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded bg-amber-500 text-white"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Ghép Lệnh</span>
                    </button>
                  </Authorize>
                )}
                <Authorize form="Frm_CardVehicle" action="sua" mode="disable">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleStatus(veh);
                    }}
                    className="p-2 rounded text-slate-500 hover:bg-slate-100 dark:hover:bg-industrial-800"
                  >
                    {veh.status === 'Tạm khóa (Blocked)' ? (
                      <Unlock className="w-4 h-4 text-emerald-500" />
                    ) : (
                      <Lock className="w-4 h-4" />
                    )}
                  </button>
                </Authorize>
                <Authorize form="Frm_CardVehicle" action="xoa" mode="disable">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (window.confirm(`Xác nhận xóa xe ${veh.plateNumber}?`)) {
                        deleteVehicle(veh.id);
                      }
                    }}
                    className="p-2 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </Authorize>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
