import React, { useState, useMemo } from 'react';
import { Command, CommandStatus } from '../../types';
import { useStore } from '../../store/dispatchStore';
import { Authorize } from '../common/Authorize';
import { formatWeight } from '../../utils/formatters';
import {
  Plus,
  Trash2,
  Share2,
  Filter,
  CheckSquare,
  Square,
  CheckCircle2,
  PlayCircle,
} from 'lucide-react';

interface CommandTableProps {
  onOpenCreateModal: () => void;
  onEditCommand: (cmd: Command) => void;
  onDispatchWithCommand: (cmdId: string) => void;
}

interface CommandSectionConfig {
  status: CommandStatus;
  title: string;
  dotClass: string;
  badgeClass: string;
  emptyText: string;
}

const COMMAND_SECTIONS: CommandSectionConfig[] = [
  {
    status: 'Đang chạy',
    title: 'Đang chạy',
    dotClass: 'bg-amber-500',
    badgeClass:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    emptyText: 'Chưa có lệnh nào ở trạng thái Đang chạy',
  },
  {
    status: 'Hoàn thành',
    title: 'Hoàn thành',
    dotClass: 'bg-emerald-500',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    emptyText: 'Chưa có lệnh nào ở trạng thái Hoàn thành',
  },
  {
    status: 'Không kích hoạt',
    title: 'Không kích hoạt',
    dotClass: 'bg-sky-500',
    badgeClass:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
    emptyText: 'Chưa có lệnh nào ở trạng thái Không kích hoạt',
  },
];

export const CommandTable: React.FC<CommandTableProps> = ({
  onOpenCreateModal,
  onEditCommand,
  onDispatchWithCommand,
}) => {
  const {
    commands,
    searchQuery,
    deleteCommand,
    bulkDeleteCommands,
    bulkUpdateCommandStatus,
  } = useStore();

  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [expandedSections, setExpandedSections] = useState<Record<CommandStatus, boolean>>({
    'Đang chạy': true,
    'Hoàn thành': true,
    'Không kích hoạt': true,
  });

  // Lọc theo tìm kiếm toàn cục (kèm Bên bán) và loại nghiệp vụ
  const baseFilteredCommands = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return commands.filter((cmd) => {
      if (q) {
        const matchesCode = (cmd.code || '').toLowerCase().includes(q);
        const matchesCustomer = (cmd.customer || '').toLowerCase().includes(q);
        const matchesSeller = (cmd.seller || '').toLowerCase().includes(q);
        const matchesMaterial = (cmd.material || '').toLowerCase().includes(q);
        const matchesType = (cmd.type || '').toLowerCase().includes(q);
        if (
          !matchesCode &&
          !matchesCustomer &&
          !matchesSeller &&
          !matchesMaterial &&
          !matchesType
        ) {
          return false;
        }
      }

      if (typeFilter !== 'ALL' && cmd.type !== typeFilter) {
        return false;
      }

      return true;
    });
  }, [commands, searchQuery, typeFilter]);

  // Nhóm lệnh theo 3 khu vực trạng thái chuẩn
  const commandsByStatus = useMemo(() => {
    const grouped: Record<CommandStatus, Command[]> = {
      'Đang chạy': [],
      'Hoàn thành': [],
      'Không kích hoạt': [],
    };
    for (const cmd of baseFilteredCommands) {
      if (cmd.status === 'Đang chạy' || cmd.status === 'Hoàn thành') {
        grouped[cmd.status].push(cmd);
      } else {
        grouped['Không kích hoạt'].push(cmd);
      }
    }
    return grouped;
  }, [baseFilteredCommands]);

  const toggleSection = (status: CommandStatus) => {
    setExpandedSections((prev) => ({
      ...prev,
      [status]: !prev[status],
    }));
  };

  const toggleSelectSection = (sectionCommands: Command[]) => {
    const sectionIds = sectionCommands.map((c) => c.id);
    if (sectionIds.length === 0) return;

    const allSelected = sectionIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      const sectionSet = new Set(sectionIds);
      setSelectedIds((prev) => prev.filter((id) => !sectionSet.has(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...sectionIds])));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkDelete = () => {
    if (window.confirm(`Bạn có chắc muốn xóa ${selectedIds.length} lệnh vận chuyển đã chọn?`)) {
      bulkDeleteCommands(selectedIds);
      setSelectedIds([]);
    }
  };

  const handleBulkStatusChange = (status: CommandStatus) => {
    bulkUpdateCommandStatus(selectedIds, status);
    setSelectedIds([]);
  };

  return (
    <div className="space-y-4">
      {/* Top action & filter row */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-industrial-900 p-4 rounded-xl border border-slate-200 dark:border-industrial-800 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          {/* Type Filter */}
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Filter className="w-3.5 h-3.5" />
            <span>Loại:</span>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-industrial-700 bg-slate-50 dark:bg-industrial-950 text-xs text-industrial-900 dark:text-white font-medium focus:ring-1 focus:ring-amber-500 focus:outline-none"
            >
              <option value="ALL">Tất cả loại nghiệp vụ</option>
              <option value="Nhập hàng">Nhập hàng</option>
              <option value="Xuất hàng">Xuất hàng</option>
              <option value="Vận chuyển nội bộ">Vận chuyển nội bộ</option>
              <option value="Cân dịch vụ">Cân dịch vụ</option>
            </select>
          </div>
        </div>

        {/* Create new command action */}
        <Authorize form="Frm_Command" action="them" mode="disable">
          <button
            type="button"
            onClick={onOpenCreateModal}
            className="flex items-center justify-center gap-2 px-4 py-2 text-sm font-bold text-white bg-amber-600 hover:bg-amber-500 active:scale-95 rounded-lg shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            <span>Tạo Lệnh Mới</span>
          </button>
        </Authorize>
      </div>

      {/* Batch Action Toolbar when items are selected */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 rounded-xl animate-in fade-in duration-150">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-amber-900 dark:text-amber-200">
            <CheckSquare className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>Đã chọn {selectedIds.length} lệnh</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleBulkStatusChange('Đang chạy')}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-white dark:bg-industrial-900 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-industrial-800 transition"
            >
              <PlayCircle className="w-3.5 h-3.5" />
              <span>Chạy lệnh</span>
            </button>
            <button
              type="button"
              onClick={() => handleBulkStatusChange('Hoàn thành')}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-white dark:bg-industrial-900 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 hover:bg-emerald-100 dark:hover:bg-industrial-800 transition"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Hoàn thành</span>
            </button>
            <button
              type="button"
              onClick={handleBulkDelete}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-500 text-white transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Xóa ({selectedIds.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-xs text-slate-500 dark:text-slate-400 underline hover:text-slate-700"
            >
              Bỏ chọn
            </button>
          </div>
        </div>
      )}

      {/* 3 Khu Vực Thu/Thả Theo Trạng Thái */}
      <div className="space-y-3">
        {COMMAND_SECTIONS.map((section) => {
          const sectionCommands = commandsByStatus[section.status];
          const isExpanded = expandedSections[section.status];
          const allSectionSelected =
            sectionCommands.length > 0 &&
            sectionCommands.every((c) => selectedIds.includes(c.id));

          return (
            <section
              key={section.status}
              className="bg-white dark:bg-slate-900 rounded-xl border border-slate-300/90 dark:border-industrial-800 shadow-sm overflow-hidden"
            >
              {/* Thanh tiêu đề thu/thả */}
              <button
                type="button"
                aria-expanded={isExpanded}
                onClick={() => toggleSection(section.status)}
                className="w-full text-left cursor-pointer select-none px-5 py-3.5 flex items-center justify-between hover:bg-slate-50/80 dark:hover:bg-industrial-800/50 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${section.dotClass}`} />
                  <span className="text-sm font-bold text-industrial-900 dark:text-white">
                    {section.title}
                  </span>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-mono font-bold border ${section.badgeClass}`}
                  >
                    {sectionCommands.length}
                  </span>
                </div>

                {/* Tam giác đặc ▼ hướng xuống khi mở, xoay ngang khi thu gọn */}
                <svg
                  viewBox="0 0 12 12"
                  aria-hidden="true"
                  className={`w-3.5 h-3.5 text-slate-600 dark:text-slate-400 transition-transform duration-200 shrink-0 ${
                    isExpanded ? 'rotate-0' : '-rotate-90'
                  }`}
                >
                  <path d="M2 3.5L6 8.5L10 3.5Z" fill="currentColor" />
                </svg>
              </button>

              {/* Nội dung khu vực */}
              {isExpanded && (
                <div className="border-t border-slate-300/90 dark:border-industrial-800">
                  {sectionCommands.length === 0 ? (
                    <div className="py-8 px-4 text-center text-sm text-slate-400 dark:text-slate-500">
                      {section.emptyText}
                    </div>
                  ) : (
                    <>
                      {/* Desktop: table-fixed 8 cột tỷ lệ cân đối, có vạch chia dọc đồng bộ giữa 3 khu vực */}
                      <div className="hidden md:block overflow-x-auto w-full">
                        <table className="w-full table-fixed text-left border-collapse text-xs min-w-[1060px]">
                          <colgroup>
                            <col className="w-12 min-w-[48px]" />
                            <col className="w-[11%] min-w-[115px]" />
                            <col className="w-[11%] min-w-[120px]" />
                            <col className="w-[22%] min-w-[210px]" />
                            <col className="w-[15%] min-w-[155px]" />
                            <col className="w-[15%] min-w-[155px]" />
                            <col className="w-[17%] min-w-[195px]" />
                            <col className="w-[9%] min-w-[100px]" />
                          </colgroup>
                          <thead>
                            <tr className="border-b border-slate-300 dark:border-industrial-800 divide-x divide-slate-300 dark:divide-industrial-800 bg-slate-100/90 dark:bg-industrial-950 text-slate-600 dark:text-slate-400 font-semibold uppercase tracking-wider">
                              <th className="px-4 py-3 text-center w-12 min-w-[48px]">
                                <button
                                  type="button"
                                  onClick={() => toggleSelectSection(sectionCommands)}
                                  className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                                  title={`Chọn tất cả lệnh trong nhóm ${section.title}`}
                                >
                                  {allSectionSelected ? (
                                    <CheckSquare className="w-4 h-4 text-amber-600" />
                                  ) : (
                                    <Square className="w-4 h-4" />
                                  )}
                                </button>
                              </th>
                              <th className="px-4 py-3 w-[11%] min-w-[115px] whitespace-nowrap">Mã Lệnh</th>
                              <th className="px-4 py-3 w-[11%] min-w-[120px] text-center whitespace-nowrap">Loại Lệnh</th>
                              <th className="px-4 py-3 w-[22%] min-w-[210px] whitespace-nowrap">Bên Mua</th>
                              <th className="px-4 py-3 w-[15%] min-w-[155px] whitespace-nowrap">Bên Bán</th>
                              <th className="px-4 py-3 w-[15%] min-w-[155px] whitespace-nowrap">Hàng Hóa / Vật Tư</th>
                              <th className="px-4 py-3 w-[17%] min-w-[195px] whitespace-nowrap">Tiến Độ Khối Lượng</th>
                              <th className="px-4 py-3 w-[9%] min-w-[100px] text-center whitespace-nowrap">Thao Tác</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-300/75 dark:divide-industrial-800">
                            {sectionCommands.map((cmd) => {
                              const isSelected = selectedIds.includes(cmd.id);
                              const percent = Math.min(
                                100,
                                Math.round(((cmd.completedWeight || 0) / (cmd.targetWeight || 1)) * 100)
                              );

                              return (
                                <tr
                                  key={cmd.id}
                                  onClick={() => onEditCommand(cmd)}
                                  title="Bấm để chỉnh sửa lệnh"
                                  className={`cursor-pointer divide-x divide-slate-300/90 dark:divide-industrial-800/75 hover:bg-slate-50/80 dark:hover:bg-industrial-800/50 transition-colors ${
                                    isSelected ? 'bg-amber-50/50 dark:bg-amber-950/30' : ''
                                  }`}
                                >
                                  <td className="px-4 py-3 text-center overflow-hidden">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleSelectOne(cmd.id);
                                      }}
                                      className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                                    >
                                      {isSelected ? (
                                        <CheckSquare className="w-4 h-4 text-amber-600" />
                                      ) : (
                                        <Square className="w-4 h-4" />
                                      )}
                                    </button>
                                  </td>
                                  <td
                                    className="px-4 py-3 font-mono font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap truncate overflow-hidden"
                                    title={cmd.code}
                                  >
                                    {cmd.code}
                                  </td>
                                  <td className="px-4 py-3 text-center whitespace-nowrap overflow-hidden">
                                    <span className="inline-block max-w-full truncate whitespace-nowrap px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 dark:bg-industrial-800 text-slate-700 dark:text-slate-300">
                                      {cmd.type}
                                    </span>
                                  </td>
                                  <td className="px-4 py-3 font-medium text-industrial-900 dark:text-white overflow-hidden">
                                    <div
                                      className="line-clamp-2 break-words"
                                      title={cmd.customer || ''}
                                    >
                                      {cmd.customer || '---'}
                                    </div>
                                  </td>
                                  <td className="px-4 py-3 text-slate-600 dark:text-slate-400 overflow-hidden">
                                    <div
                                      className="line-clamp-2 break-words"
                                      title={cmd.seller || ''}
                                    >
                                      {cmd.seller || '---'}
                                    </div>
                                  </td>
                                  <td className="px-4 py-3 text-slate-700 dark:text-slate-300 overflow-hidden">
                                    <div
                                      className="line-clamp-2 break-words"
                                      title={cmd.material || ''}
                                    >
                                      {cmd.material || '---'}
                                    </div>
                                  </td>
                                  <td className="px-4 py-3 whitespace-nowrap overflow-hidden">
                                    <div className="space-y-1">
                                      <div className="flex items-center justify-between gap-1 text-[11px] font-mono">
                                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                          {formatWeight(cmd.completedWeight)}
                                        </span>
                                        <span className="text-slate-400 truncate">
                                          / {formatWeight(cmd.targetWeight)}
                                        </span>
                                        <span className="font-bold shrink-0">{percent}%</span>
                                      </div>
                                      <div className="w-full bg-slate-200 dark:bg-industrial-800 rounded-full h-1.5 overflow-hidden">
                                        <div
                                          className={`h-1.5 rounded-full transition-all duration-300 ${
                                            percent >= 100
                                              ? 'bg-emerald-500'
                                              : percent > 50
                                              ? 'bg-amber-500'
                                              : 'bg-sky-500'
                                          }`}
                                          style={{ width: `${percent}%` }}
                                        />
                                      </div>
                                    </div>
                                  </td>
                                  <td className="px-4 py-3 text-center whitespace-nowrap overflow-hidden">
                                    <div className="flex items-center justify-center gap-1.5">
                                      <Authorize form="Frm_DispatchOrder" action="them" mode="disable">
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            onDispatchWithCommand(cmd.id);
                                          }}
                                          className="p-1.5 rounded text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/60"
                                          title="Ghép xe ngay với lệnh này (F3)"
                                        >
                                          <Share2 className="w-4 h-4" />
                                        </button>
                                      </Authorize>
                                      <Authorize form="Frm_Command" action="xoa" mode="disable">
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            if (window.confirm(`Xác nhận xóa lệnh ${cmd.code}?`)) {
                                              deleteCommand(cmd.id);
                                            }
                                          }}
                                          className="p-1.5 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                                          title="Xóa lệnh"
                                        >
                                          <Trash2 className="w-4 h-4" />
                                        </button>
                                      </Authorize>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      {/* Mobile Responsive Cards List */}
                      <div className="md:hidden divide-y divide-slate-200 dark:divide-industrial-800">
                        {sectionCommands.map((cmd) => {
                          const percent = Math.min(
                            100,
                            Math.round(((cmd.completedWeight || 0) / (cmd.targetWeight || 1)) * 100)
                          );
                          const isSelected = selectedIds.includes(cmd.id);

                          return (
                            <div
                              key={cmd.id}
                              onClick={() => onEditCommand(cmd)}
                              className={`cursor-pointer p-4 space-y-3 transition ${
                                isSelected ? 'bg-amber-50/40 dark:bg-amber-950/20' : ''
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleSelectOne(cmd.id);
                                    }}
                                    className="text-slate-400"
                                  >
                                    {isSelected ? (
                                      <CheckSquare className="w-5 h-5 text-amber-600" />
                                    ) : (
                                      <Square className="w-5 h-5" />
                                    )}
                                  </button>
                                  <div>
                                    <span className="font-mono font-bold text-sm text-amber-600 dark:text-amber-400">
                                      {cmd.code}
                                    </span>
                                    <span className="ml-2 text-xs text-slate-500 px-1.5 py-0.5 bg-slate-100 dark:bg-industrial-800 rounded">
                                      {cmd.type}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div>
                                <h4 className="font-bold text-sm text-industrial-900 dark:text-white">
                                  {cmd.customer || '---'}
                                </h4>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                  Bên bán: <span className="font-medium">{cmd.seller || '---'}</span>
                                </p>
                                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                                  Hàng: <span className="font-medium">{cmd.material || '---'}</span>
                                </p>
                              </div>

                              {/* Progress bar */}
                              <div className="space-y-1 bg-slate-50 dark:bg-industrial-950 p-2 rounded-lg">
                                <div className="flex justify-between text-xs font-mono">
                                  <span className="text-slate-500">Đã cân:</span>
                                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                    {formatWeight(cmd.completedWeight)} / {formatWeight(cmd.targetWeight)} ({percent}%)
                                  </span>
                                </div>
                                <div className="w-full bg-slate-200 dark:bg-industrial-800 rounded-full h-2 overflow-hidden">
                                  <div
                                    className="h-2 bg-amber-500 rounded-full transition-all"
                                    style={{ width: `${percent}%` }}
                                  />
                                </div>
                              </div>

                              {/* Card Actions */}
                              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-industrial-800">
                                <div className="flex items-center gap-2">
                                  <Authorize form="Frm_DispatchOrder" action="them" mode="disable">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onDispatchWithCommand(cmd.id);
                                      }}
                                      className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded bg-amber-500 text-white"
                                    >
                                      <Share2 className="w-3.5 h-3.5" />
                                      <span>Ghép xe</span>
                                    </button>
                                  </Authorize>
                                  <Authorize form="Frm_Command" action="xoa" mode="disable">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (window.confirm(`Xóa lệnh ${cmd.code}?`)) {
                                          deleteCommand(cmd.id);
                                        }
                                      }}
                                      className="p-1.5 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/60"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </Authorize>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
};
