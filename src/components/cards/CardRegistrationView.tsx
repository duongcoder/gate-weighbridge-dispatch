import React, { useMemo, useState } from 'react';
import { ChevronDown, Filter, Plus, Search } from 'lucide-react';
import { PhysicalCard, PhysicalCardStatus, VehicleCard } from '../../types';
import { useStore } from '../../store/dispatchStore';
import { Authorize } from '../common/Authorize';
import { CardTable } from './CardTable';
import { CardModal, CardModalMode } from './CardModal';
import { VehicleQuickInfoModal } from './VehicleQuickInfoModal';

interface CardRegistrationViewProps {
  onShowToast?: (message: string) => void;
  onEditVehicle?: (vehicle: VehicleCard) => void;
  onDispatchWithVehicle?: (vehicleId: string) => void;
}

type CardFilterOption = 'ALL' | PhysicalCardStatus;

interface CardSectionConfig {
  status: PhysicalCardStatus;
  title: string;
  dotClass: string;
  badgeClass: string;
  emptyText: string;
}

const CARD_SECTIONS: CardSectionConfig[] = [
  {
    status: 'ASSIGNED',
    title: 'Đang gắn xe',
    dotClass: 'bg-emerald-500',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    emptyText: 'Chưa có thẻ nào ở trạng thái Đang gắn xe',
  },
  {
    status: 'AVAILABLE',
    title: 'Thẻ trống',
    dotClass: 'bg-sky-500',
    badgeClass:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
    emptyText: 'Chưa có thẻ nào ở trạng thái Thẻ trống',
  },
  {
    status: 'LOCKED',
    title: 'Đã khóa',
    dotClass: 'bg-rose-500',
    badgeClass:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
    emptyText: 'Chưa có thẻ nào ở trạng thái Đã khóa',
  },
];

export const CardRegistrationView: React.FC<CardRegistrationViewProps> = ({
  onShowToast,
  onEditVehicle,
  onDispatchWithVehicle,
}) => {
  const { cards, searchQuery, unassignCard, updateCardStatus, deleteCard } = useStore();
  const [statusFilter, setStatusFilter] = useState<CardFilterOption>('ALL');
  const [localSearch, setLocalSearch] = useState('');
  const [expandedOverrides, setExpandedOverrides] = useState<Partial<Record<PhysicalCardStatus, boolean>>>({});
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<CardModalMode>('CREATE');
  const [selectedCard, setSelectedCard] = useState<PhysicalCard | null>(null);
  const [modalInstanceKey, setModalInstanceKey] = useState(0);
  const [viewingVehicleCard, setViewingVehicleCard] = useState<PhysicalCard | null>(null);

  const combinedSearch = (localSearch || searchQuery || '').trim().toLowerCase();

  const cardsByStatus = useMemo(() => {
    const grouped: Record<PhysicalCardStatus, PhysicalCard[]> = {
      ASSIGNED: [],
      AVAILABLE: [],
      LOCKED: [],
    };

    cards.forEach((c) => {
      if (combinedSearch) {
        const idMatch = String(c.idCard).toLowerCase().includes(combinedSearch);
        const numMatch = (c.cardNumber || '').toLowerCase().includes(combinedSearch);
        const formattedMatch = (c.cardNumberFormatted || '').toLowerCase().includes(combinedSearch);
        const plateMatch = (c.plateNumber || '').toLowerCase().includes(combinedSearch);
        if (!idMatch && !numMatch && !formattedMatch && !plateMatch) {
          return;
        }
      }
      grouped[c.status].push(c);
    });

    return grouped;
  }, [cards, combinedSearch]);

  const visibleSections = useMemo(
    () => (statusFilter === 'ALL' ? CARD_SECTIONS : CARD_SECTIONS.filter((s) => s.status === statusFilter)),
    [statusFilter]
  );

  const toggleSection = (status: PhysicalCardStatus, currentlyExpanded: boolean) => {
    setExpandedOverrides((prev) => ({
      ...prev,
      [status]: !currentlyExpanded,
    }));
  };

  const openModal = (mode: CardModalMode, card: PhysicalCard | null) => {
    setModalMode(mode);
    setSelectedCard(card);
    setModalInstanceKey((k) => k + 1);
    setModalOpen(true);
  };

  const handleUnassign = async (card: PhysicalCard) => {
    if (!card.plateNumber) return;
    const cardLabel = card.cardNumber || card.cardNumberFormatted;
    const confirmed = window.confirm(
      `Thu hồi thẻ ${cardLabel} (ID: ${card.idCard}) khỏi xe ${card.plateNumber}?\nThẻ sẽ chuyển về kho "Thẻ trống" và hồ sơ xe vẫn được giữ nguyên trong tab Phương tiện.`
    );
    if (!confirmed) return;

    try {
      await unassignCard(card.idCard);
      onShowToast?.(`Đã thu hồi thẻ ${cardLabel} khỏi xe ${card.plateNumber}.`);
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } }; message?: string };
      alert(apiErr?.response?.data?.message || apiErr?.message || 'Không thể thu hồi thẻ.');
    }
  };

  const handleToggleLock = async (card: PhysicalCard) => {
    const nextActive = card.status === 'LOCKED';
    const cardLabel = card.cardNumber || card.cardNumberFormatted;
    try {
      await updateCardStatus(card.idCard, nextActive);
      onShowToast?.(
        nextActive
          ? `Đã mở khóa thẻ ${cardLabel}.`
          : `Đã khóa thẻ ${cardLabel}.`
      );
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } }; message?: string };
      alert(apiErr?.response?.data?.message || apiErr?.message || 'Không thể đổi trạng thái thẻ.');
    }
  };

  const handleDelete = async (card: PhysicalCard) => {
    const cardLabel = card.cardNumber || card.cardNumberFormatted;
    const message = card.plateNumber
      ? `Xóa thẻ ${cardLabel} (ID: ${card.idCard}) đang gắn với xe ${card.plateNumber}?\nHồ sơ xe ${card.plateNumber} vẫn sẽ được giữ lại dưới dạng "Chưa gắn thẻ" ở tab Phương tiện.`
      : `Xác nhận xóa thẻ ${cardLabel} (ID: ${card.idCard}) khỏi hệ thống?`;

    if (!window.confirm(message)) return;

    try {
      await deleteCard(card.idCard, true);
      onShowToast?.(`Đã xóa thẻ ${cardLabel}.`);
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } }; message?: string };
      alert(apiErr?.response?.data?.message || apiErr?.message || 'Không thể xóa thẻ.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Thanh công cụ gọn 1 hàng đồng bộ với Quản lý lệnh */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-industrial-900 p-4 rounded-xl border border-slate-200 dark:border-industrial-800 shadow-sm">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Filter className="w-3.5 h-3.5" />
            <span>Trạng thái:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as CardFilterOption)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-industrial-700 bg-slate-50 dark:bg-industrial-950 text-xs text-industrial-900 dark:text-white font-medium focus:ring-1 focus:ring-amber-500 focus:outline-none"
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="ASSIGNED">Đang gắn xe</option>
              <option value="AVAILABLE">Thẻ trống</option>
              <option value="LOCKED">Đã khóa</option>
            </select>
          </div>

          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Tìm ID thẻ, số thẻ (VD: 001) hoặc biển số xe..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-industrial-700 bg-slate-50 dark:bg-industrial-950 text-xs sm:text-sm text-industrial-900 dark:text-white focus:ring-1 focus:ring-amber-500 focus:outline-none"
            />
          </div>
        </div>

        <Authorize form="Frm_CardRegistration" action="them" mode="disable">
          <button
            type="button"
            onClick={() => openModal('CREATE', null)}
            className="flex items-center justify-center gap-2 px-4 py-2 text-sm font-bold text-white bg-amber-600 hover:bg-amber-500 active:scale-95 rounded-lg shadow-sm transition whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Đăng Ký Thẻ Mới</span>
          </button>
        </Authorize>
      </div>

      {/* 3 Khu Vực Thu/Thả Theo Trạng Thái */}
      <div className="space-y-3">
        {visibleSections.map((section) => {
          const sectionCards = cardsByStatus[section.status];
          const defaultExpanded =
            statusFilter !== 'ALL'
              ? true
              : section.status === 'LOCKED'
                ? sectionCards.length > 0
                : true;
          const isExpanded = expandedOverrides[section.status] ?? defaultExpanded;

          return (
            <section
              key={section.status}
              className="bg-white dark:bg-slate-900 rounded-xl border border-slate-300/90 dark:border-industrial-800 shadow-sm overflow-hidden"
            >
              {/* Thanh tiêu đề thu/thả */}
              <button
                type="button"
                aria-expanded={isExpanded}
                onClick={() => toggleSection(section.status, isExpanded)}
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
                    {sectionCards.length}
                  </span>
                </div>

                <ChevronDown
                  className={`w-4 h-4 text-slate-600 dark:text-slate-400 transition-transform duration-200 shrink-0 ${
                    isExpanded ? 'rotate-0' : '-rotate-90'
                  }`}
                />
              </button>

              {/* Nội dung khu vực */}
              {isExpanded && (
                <div className="border-t border-slate-300/90 dark:border-industrial-800">
                  {sectionCards.length === 0 ? (
                    <div className="py-8 px-4 text-center text-sm text-slate-400 dark:text-slate-500">
                      {section.emptyText}
                    </div>
                  ) : (
                    <CardTable
                      cards={sectionCards}
                      emptyText={section.emptyText}
                      onEditCard={(card) => openModal('EDIT', card)}
                      onAssignCard={(card) => openModal('ASSIGN', card)}
                      onToggleLockCard={handleToggleLock}
                      onDeleteCard={handleDelete}
                      onViewVehicle={(card) => setViewingVehicleCard(card)}
                    />
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {modalOpen && (
        <CardModal
          key={`${modalMode}-${selectedCard?.idCard ?? 'new'}-${modalInstanceKey}`}
          isOpen={modalOpen}
          onClose={() => {
            setModalOpen(false);
            setSelectedCard(null);
          }}
          onSuccess={onShowToast}
          initialData={selectedCard}
          mode={modalMode}
        />
      )}

      <VehicleQuickInfoModal
        isOpen={Boolean(viewingVehicleCard)}
        onClose={() => setViewingVehicleCard(null)}
        card={viewingVehicleCard}
        onEditVehicle={onEditVehicle}
        onUnassignCard={handleUnassign}
        onDispatchWithVehicle={onDispatchWithVehicle}
      />
    </div>
  );
};
