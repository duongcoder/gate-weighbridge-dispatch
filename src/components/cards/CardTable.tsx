import React from 'react';
import { PhysicalCard } from '../../types';
import { Authorize } from '../common/Authorize';
import {
  CreditCard,
  Trash2,
  Eye,
  Lock,
  Unlock,
} from 'lucide-react';

interface CardTableProps {
  cards: PhysicalCard[];
  emptyText?: string;
  onEditCard: (card: PhysicalCard) => void;
  onAssignCard: (card: PhysicalCard) => void;
  onToggleLockCard: (card: PhysicalCard) => void;
  onDeleteCard: (card: PhysicalCard) => void;
  onViewVehicle: (card: PhysicalCard) => void;
}

export const CardTable: React.FC<CardTableProps> = ({
  cards,
  emptyText = 'Chưa có thẻ vật lý nào trong nhóm này.',
  onEditCard,
  onAssignCard,
  onToggleLockCard,
  onDeleteCard,
  onViewVehicle,
}) => {
  return (
    <>
      {/* Desktop 5-Column Table */}
      <div className="hidden md:block overflow-x-auto w-full">
        <table className="w-full table-fixed text-left border-collapse text-[15px] min-w-[680px]">
          <colgroup>
            <col className="w-[8%] min-w-[64px]" />
            <col className="w-[18%] min-w-[130px]" />
            <col className="w-[20%] min-w-[140px]" />
            <col className="w-[42%] min-w-[230px]" />
            <col className="w-[12%] min-w-[110px]" />
          </colgroup>
          <thead>
            <tr className="border-b border-slate-300 dark:border-industrial-800 divide-x divide-slate-300 dark:divide-industrial-800 bg-slate-100/90 dark:bg-industrial-950 text-slate-600 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
              <th className="py-3.5 px-4 text-center whitespace-nowrap">STT</th>
              <th className="py-3.5 px-4 text-center whitespace-nowrap">ID Thẻ</th>
              <th className="py-3.5 px-4 text-center whitespace-nowrap">Số Thẻ</th>
              <th className="py-3.5 px-4 text-center whitespace-nowrap">Biển Số Xe</th>
              <th className="py-3.5 px-4 text-center whitespace-nowrap">Thao Tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-300/75 dark:divide-industrial-800">
            {cards.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-sm text-slate-400 dark:text-slate-500">
                  <CreditCard className="w-7 h-7 mx-auto mb-2 text-slate-300 dark:text-industrial-700" />
                  {emptyText}
                </td>
              </tr>
            ) : (
              cards.map((card, idx) => {
                const isLocked = card.status === 'LOCKED';
                const displayCardNumber = card.cardNumber || card.cardNumberFormatted;
                return (
                  <tr
                    key={card.idCard}
                    onClick={() => onEditCard(card)}
                    title="Bấm vào dòng để chỉnh sửa thẻ hoặc cấp phát xe"
                    className="cursor-pointer divide-x divide-slate-300/90 dark:divide-industrial-800/75 hover:bg-slate-50/80 dark:hover:bg-industrial-800/50 transition-colors"
                  >
                    <td className="py-4 px-4 text-[15px] text-center font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {idx + 1}
                    </td>
                    <td className="py-4 px-4 text-[15px] text-center whitespace-nowrap">
                      <span className="font-mono font-bold text-industrial-900 dark:text-white">
                        {card.idCard}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-[15px] text-center whitespace-nowrap">
                      <span className="inline-flex items-center justify-center px-3 py-1 rounded-lg font-mono font-bold text-sm bg-amber-50 text-amber-700 border border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30">
                        {displayCardNumber}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-[15px] text-center whitespace-nowrap overflow-hidden">
                      <div className="flex items-center justify-center">
                        {card.plateNumber ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onViewVehicle(card);
                            }}
                            title="Bấm để xem thông tin phương tiện"
                            className="inline-flex items-center gap-1.5 font-mono font-bold text-sm text-industrial-900 dark:text-white bg-slate-100 dark:bg-industrial-800 px-3 py-1 rounded-lg border border-slate-300 dark:border-industrial-700 hover:border-amber-400 hover:bg-amber-50/70 dark:hover:border-amber-500/50 dark:hover:bg-amber-500/10 cursor-pointer transition-colors whitespace-nowrap"
                          >
                            <span>{card.plateNumber}</span>
                            <Eye className="w-3.5 h-3.5 text-slate-400" />
                          </button>
                        ) : isLocked ? (
                          <span className="text-xs italic text-slate-400 dark:text-slate-500">
                            Chưa gắn xe
                          </span>
                        ) : (
                          <Authorize form="Frm_CardRegistration" action="sua" mode="disable">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onAssignCard(card);
                              }}
                              title="Gắn xe cho thẻ này"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400 bg-amber-50/80 dark:bg-amber-500/10 border border-dashed border-amber-300 dark:border-amber-500/40 px-3 py-1 rounded-lg hover:bg-amber-100 dark:hover:bg-amber-500/20 cursor-pointer transition-colors whitespace-nowrap"
                            >
                              + Gắn xe ngay
                            </button>
                          </Authorize>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-4 text-[15px] text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-2">
                        {/* 1. Khóa / Mở khóa thẻ */}
                        <Authorize form="Frm_CardRegistration" action="sua" mode="disable">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleLockCard(card);
                            }}
                            className={`inline-flex items-center justify-center w-9 h-9 p-2 rounded-lg transition-colors ${
                              isLocked
                                ? 'text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/60'
                                : 'text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/60'
                            }`}
                            title={isLocked ? 'Mở khóa thẻ' : 'Khóa thẻ'}
                          >
                            {isLocked ? (
                              <Unlock className="w-[18px] h-[18px]" />
                            ) : (
                              <Lock className="w-[18px] h-[18px]" />
                            )}
                          </button>
                        </Authorize>

                        {/* 2. Xóa thẻ */}
                        <Authorize form="Frm_CardRegistration" action="xoa" mode="disable">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteCard(card);
                            }}
                            className="inline-flex items-center justify-center w-9 h-9 p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors"
                            title="Xóa thẻ"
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

      {/* Mobile Cards */}
      <div className="md:hidden p-3 space-y-3">
        {cards.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-400 dark:text-slate-500">
            {emptyText}
          </div>
        ) : (
          cards.map((card, idx) => {
            const isLocked = card.status === 'LOCKED';
            const displayCardNumber = card.cardNumber || card.cardNumberFormatted;
            return (
              <div
                key={card.idCard}
                onClick={() => onEditCard(card)}
                className="cursor-pointer p-4 rounded-xl border border-slate-200 dark:border-industrial-800 bg-white dark:bg-industrial-900 shadow-sm space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-3 py-1 rounded-lg font-mono font-bold text-sm bg-amber-50 text-amber-700 border border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30">
                      Số thẻ {displayCardNumber}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg font-mono font-bold text-xs bg-slate-100 text-slate-700 border border-slate-200 dark:bg-industrial-800 dark:text-slate-200 dark:border-industrial-700">
                      ID: {card.idCard}
                    </span>
                  </div>
                  <span className="text-xs font-mono text-slate-400">#{idx + 1}</span>
                </div>

                <div className="text-xs flex justify-between items-center">
                  <span className="text-slate-500">Biển số xe:</span>
                  {card.plateNumber ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onViewVehicle(card);
                      }}
                      className="inline-flex items-center gap-1.5 font-mono font-bold text-industrial-900 dark:text-white bg-slate-100 dark:bg-industrial-800 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-industrial-700 hover:border-amber-400 hover:bg-amber-50/70 transition-colors"
                    >
                      <span>{card.plateNumber}</span>
                      <Eye className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                  ) : isLocked ? (
                    <span className="italic text-slate-400 dark:text-slate-500">Chưa gắn xe</span>
                  ) : (
                    <Authorize form="Frm_CardRegistration" action="sua" mode="disable">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onAssignCard(card);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400 bg-amber-50/80 dark:bg-amber-500/10 border border-dashed border-amber-300 dark:border-amber-500/40 px-2.5 py-1 rounded-lg"
                      >
                        + Gắn xe ngay
                      </button>
                    </Authorize>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-industrial-800">
                  <Authorize form="Frm_CardRegistration" action="sua" mode="disable">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleLockCard(card);
                      }}
                      className={`inline-flex items-center justify-center w-9 h-9 p-2 rounded-lg transition-colors ${
                        isLocked
                          ? 'text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/60'
                          : 'text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/60'
                      }`}
                      title={isLocked ? 'Mở khóa thẻ' : 'Khóa thẻ'}
                    >
                      {isLocked ? (
                        <Unlock className="w-[18px] h-[18px]" />
                      ) : (
                        <Lock className="w-[18px] h-[18px]" />
                      )}
                    </button>
                  </Authorize>
                  <Authorize form="Frm_CardRegistration" action="xoa" mode="disable">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteCard(card);
                      }}
                      className="inline-flex items-center justify-center w-9 h-9 p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors"
                      title="Xóa thẻ"
                    >
                      <Trash2 className="w-[18px] h-[18px]" />
                    </button>
                  </Authorize>
                </div>
              </div>
            );
          })
        )}
      </div>
    </>
  );
};
