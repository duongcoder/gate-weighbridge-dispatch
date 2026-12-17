import React, { useEffect, useRef, useState } from 'react';
import {
  useStore,
  getActiveDispatchSummary,
  AppTab,
  isReportTab,
} from '../../store/dispatchStore';
import { useAuthStore } from '../../store/authStore';
import {
  FileText,
  CreditCard,
  Truck,
  Share2,
  BarChart3,
  ChevronDown,
  Package,
  Building2,
  ClipboardList,
  Users,
  ShieldCheck,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  LogIn,
  User,
} from 'lucide-react';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenUserManagement: () => void;
  onOpenPermissionMatrix: () => void;
  onOpenLogin: () => void;
}

const REPORT_SUB_ITEMS: {
  tab: Extract<AppTab, 'reports-goods' | 'reports-partners' | 'reports-commands'>;
  label: string;
  shortLabel: string;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}[] = [
  {
    tab: 'reports-goods',
    label: 'Báo cáo theo Hàng hóa',
    shortLabel: 'Theo Hàng hóa',
    Icon: Package,
  },
  {
    tab: 'reports-partners',
    label: 'Báo cáo theo Đối tác',
    shortLabel: 'Theo Đối tác',
    Icon: Building2,
  },
  {
    tab: 'reports-commands',
    label: 'Báo cáo theo Lệnh',
    shortLabel: 'Theo Lệnh',
    Icon: ClipboardList,
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onOpenUserManagement,
  onOpenPermissionMatrix,
  onOpenLogin,
}) => {
  const { activeTab, setActiveTab, commands, cards, vehicles, orders, trips } = useStore();
  const { currentUser, currentRole, liveUserSession, hasPermission, isAuthenticated } =
    useAuthStore();

  const [reportsMenuOpen, setReportsMenuOpen] = useState<boolean>(() => isReportTab(activeTab));
  const [flyoutPos, setFlyoutPos] = useState<{ top: number; left: number } | null>(null);
  const collapsedReportTriggerRef = useRef<HTMLButtonElement>(null);
  const flyoutMenuRef = useRef<HTMLDivElement>(null);
  const flyoutCloseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!mobileOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [mobileOpen, onCloseMobile]);

  useEffect(() => {
    if (!flyoutPos) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        collapsedReportTriggerRef.current?.contains(target) ||
        flyoutMenuRef.current?.contains(target)
      ) {
        return;
      }
      setFlyoutPos(null);
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFlyoutPos(null);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [flyoutPos]);

  useEffect(() => {
    return () => {
      if (flyoutCloseTimerRef.current !== null) {
        window.clearTimeout(flyoutCloseTimerRef.current);
      }
    };
  }, []);

  const { activeTripsCount } = getActiveDispatchSummary(orders, trips);

  const isAdmin =
    currentUser.VaiTroId === 'ROLE_ADMIN' ||
    liveUserSession?.vaiTroId === 1 ||
    liveUserSession?.vaiTroId === 2 ||
    currentUser.TenDangNhap?.toLowerCase() === 'admin';

  const canViewCommands = isAdmin || hasPermission('Frm_Command', 'xem');
  const canViewCards =
    isAdmin ||
    hasPermission('Frm_CardRegistration', 'xem') ||
    hasPermission('Frm_CardVehicle', 'xem');
  const canViewVehicles = isAdmin || hasPermission('Frm_CardVehicle', 'xem');
  const canViewDispatch = isAdmin || hasPermission('Frm_DispatchOrder', 'xem');
  const canViewReports =
    isAdmin ||
    hasPermission('Frm_Reports', 'baoCao') ||
    hasPermission('Frm_Reports', 'xem') ||
    hasPermission('Frm_WeighingTicket', 'baoCao');

  const handleSelectTab = (tab: AppTab) => {
    setActiveTab(tab);
    if (isReportTab(tab)) {
      setReportsMenuOpen(true);
    }
    setFlyoutPos(null);
    onCloseMobile();
  };

  const openCollapsedReportFlyout = () => {
    if (flyoutCloseTimerRef.current !== null) {
      window.clearTimeout(flyoutCloseTimerRef.current);
      flyoutCloseTimerRef.current = null;
    }
    const rect = collapsedReportTriggerRef.current?.getBoundingClientRect();
    if (rect) {
      const clampedTop = Math.min(rect.top, window.innerHeight - 230);
      setFlyoutPos({
        top: Math.max(68, clampedTop),
        left: rect.right + 8,
      });
    }
  };

  const scheduleCloseFlyout = () => {
    if (flyoutCloseTimerRef.current !== null) {
      window.clearTimeout(flyoutCloseTimerRef.current);
    }
    flyoutCloseTimerRef.current = window.setTimeout(() => {
      setFlyoutPos(null);
    }, 150);
  };

  const navItemClass = (isActive: boolean, isCollapsedMode: boolean, extra = '') =>
    `relative group w-full flex items-center ${
      isCollapsedMode
        ? 'justify-center px-0 py-3'
        : 'justify-between px-3.5 py-3 gap-3'
    } min-h-[46px] rounded-xl border text-[14px] font-medium transition-all duration-150 ${
      isActive
        ? 'bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/30 shadow-xs font-semibold'
        : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-industrial-900 hover:text-industrial-900 dark:hover:text-white'
    } ${extra}`;

  const renderSidebarBody = (isCollapsedMode: boolean, isMobileDrawer: boolean) => {
    const iconClass = isCollapsedMode ? 'w-[22px] h-[22px] shrink-0' : 'w-5 h-5 shrink-0';
    const isParentMainActive = activeTab === 'reports';
    const isAnyReportActive = isReportTab(activeTab);

    return (
      <div className="flex flex-col h-full">
        {/* Top Collapse / Drawer Control */}
        <div
          className={`border-b border-slate-200 dark:border-industrial-800 flex items-center shrink-0 ${
            isCollapsedMode ? 'justify-center py-2.5' : 'justify-end px-3 py-2.5'
          }`}
        >
          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              className="p-1.5 rounded-lg text-slate-500 hover:text-industrial-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-industrial-800 transition"
              title="Đóng menu"
              aria-label="Đóng menu"
            >
              <X className="w-5 h-5" strokeWidth={2} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setFlyoutPos(null);
                onToggleCollapse();
              }}
              className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 dark:text-slate-400 dark:hover:text-amber-400 hover:bg-slate-100 dark:hover:bg-industrial-800 transition"
              title={isCollapsedMode ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
              aria-label={isCollapsedMode ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
            >
              {isCollapsedMode ? (
                <PanelLeftOpen className="w-5 h-5" strokeWidth={2} />
              ) : (
                <PanelLeftClose className="w-5 h-5" strokeWidth={2} />
              )}
            </button>
          )}
        </div>

        {/* Main Scrollable Area with 3 Balanced Sections */}
        <div className="flex-1 flex flex-col overflow-y-auto px-3">
          {/* ===============================================================
              PHẦN 1: ĐIỀU HÀNH & NGHIỆP VỤ
              =============================================================== */}
          <div className="flex-1 flex flex-col pt-3 pb-5">
            {!isCollapsedMode && (
              <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Điều hành &amp; Nghiệp vụ
              </div>
            )}

            <div className="space-y-2.5">
              {canViewCommands && (
                <button
                  type="button"
                  onClick={() => handleSelectTab('COMMANDS')}
                  className={navItemClass(activeTab === 'COMMANDS', isCollapsedMode)}
                  title={`Quản lý lệnh (${commands.length})`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <FileText className={iconClass} strokeWidth={2} />
                    {!isCollapsedMode && <span className="truncate">Quản lý lệnh</span>}
                  </div>
                  {isCollapsedMode ? (
                    commands.length > 0 && (
                      <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-slate-200 dark:bg-industrial-800 text-[9px] font-mono font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center">
                        {commands.length > 99 ? '99+' : commands.length}
                      </span>
                    )
                  ) : (
                    <span className="ml-1 text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-industrial-800 text-slate-600 dark:text-slate-300 font-mono font-bold shrink-0">
                      {commands.length}
                    </span>
                  )}
                </button>
              )}

              {canViewCards && (
                <button
                  type="button"
                  onClick={() => handleSelectTab('CARDS')}
                  className={navItemClass(activeTab === 'CARDS', isCollapsedMode)}
                  title={`Đăng ký thẻ (${cards.length})`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <CreditCard className={iconClass} strokeWidth={2} />
                    {!isCollapsedMode && <span className="truncate">Đăng ký thẻ</span>}
                  </div>
                  {isCollapsedMode ? (
                    cards.length > 0 && (
                      <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-slate-200 dark:bg-industrial-800 text-[9px] font-mono font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center">
                        {cards.length > 99 ? '99+' : cards.length}
                      </span>
                    )
                  ) : (
                    <span className="ml-1 text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-industrial-800 text-slate-600 dark:text-slate-300 font-mono font-bold shrink-0">
                      {cards.length}
                    </span>
                  )}
                </button>
              )}

              {canViewVehicles && (
                <button
                  type="button"
                  onClick={() => handleSelectTab('VEHICLES')}
                  className={navItemClass(activeTab === 'VEHICLES', isCollapsedMode)}
                  title={`Phương tiện (${vehicles.length})`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Truck className={iconClass} strokeWidth={2} />
                    {!isCollapsedMode && <span className="truncate">Phương tiện</span>}
                  </div>
                  {isCollapsedMode ? (
                    vehicles.length > 0 && (
                      <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-slate-200 dark:bg-industrial-800 text-[9px] font-mono font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center">
                        {vehicles.length > 99 ? '99+' : vehicles.length}
                      </span>
                    )
                  ) : (
                    <span className="ml-1 text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-industrial-800 text-slate-600 dark:text-slate-300 font-mono font-bold shrink-0">
                      {vehicles.length}
                    </span>
                  )}
                </button>
              )}

              {canViewDispatch && (
                <button
                  type="button"
                  onClick={() => handleSelectTab('DISPATCH')}
                  className={navItemClass(activeTab === 'DISPATCH', isCollapsedMode)}
                  title={
                    activeTripsCount > 0
                      ? `Điều phối ghép lệnh (${activeTripsCount} Xe đang chạy)`
                      : 'Điều phối ghép lệnh'
                  }
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Share2 className={iconClass} strokeWidth={2} />
                    {!isCollapsedMode && <span className="truncate">Điều phối ghép lệnh</span>}
                  </div>
                  {activeTripsCount > 0 &&
                    (isCollapsedMode ? (
                      <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-white text-[9px] font-mono font-bold flex items-center justify-center shadow-xs">
                        {activeTripsCount}
                      </span>
                    ) : (
                      <span className="ml-1 text-[11px] px-2 py-0.5 rounded-full bg-amber-500 text-white font-mono font-bold shrink-0 animate-pulse">
                        {activeTripsCount} Xe
                      </span>
                    ))}
                </button>
              )}
            </div>
          </div>

          {/* ===============================================================
              PHẦN 2: THỐNG KÊ & BÁO CÁO (Menu cha – con 3 mục chi tiết)
              =============================================================== */}
          {canViewReports && (
            <div className="py-4 border-t border-slate-200 dark:border-industrial-800 space-y-1.5">
              {!isCollapsedMode && (
                <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Thống kê &amp; Báo cáo
                </div>
              )}

              {isCollapsedMode ? (
                <button
                  ref={collapsedReportTriggerRef}
                  type="button"
                  onMouseEnter={openCollapsedReportFlyout}
                  onMouseLeave={scheduleCloseFlyout}
                  onClick={() => {
                    if (flyoutPos) {
                      setFlyoutPos(null);
                    } else {
                      openCollapsedReportFlyout();
                    }
                  }}
                  className={navItemClass(isAnyReportActive, true)}
                  title="Báo cáo & Thống kê chi tiết"
                  aria-expanded={Boolean(flyoutPos)}
                >
                  <BarChart3 className={iconClass} strokeWidth={2} />
                </button>
              ) : (
                <div>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('reports');
                        setReportsMenuOpen(true);
                        onCloseMobile();
                      }}
                      className={navItemClass(
                        isParentMainActive,
                        false,
                        `pr-10 ${
                          !isParentMainActive && isAnyReportActive
                            ? '!bg-amber-50/50 !text-amber-700 !border-amber-200/70 dark:!bg-amber-500/5 dark:!text-amber-300 dark:!border-amber-500/20'
                            : ''
                        }`
                      )}
                      title="Nhật ký cân tổng hợp"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <BarChart3 className={iconClass} strokeWidth={2} />
                        <span className="truncate">Báo cáo</span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setReportsMenuOpen((prev) => !prev);
                      }}
                      aria-label={reportsMenuOpen ? 'Thu gọn mục con Báo cáo' : 'Mở rộng mục con Báo cáo'}
                      aria-expanded={reportsMenuOpen}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-500 hover:text-amber-600 dark:text-slate-400 dark:hover:text-amber-400 hover:bg-slate-200/60 dark:hover:bg-industrial-800 transition-colors"
                    >
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-200 ${
                          reportsMenuOpen ? 'rotate-0' : '-rotate-90'
                        }`}
                      />
                    </button>
                  </div>

                  {reportsMenuOpen && (
                    <div className="ml-5 pl-3 border-l-2 border-slate-200 dark:border-industrial-800 space-y-1 mt-1.5">
                      {REPORT_SUB_ITEMS.map(({ tab, label, Icon }) => {
                        const isSubActive = activeTab === tab;
                        return (
                          <button
                            key={tab}
                            type="button"
                            onClick={() => handleSelectTab(tab)}
                            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg border text-[13px] transition-all duration-150 ${
                              isSubActive
                                ? 'bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/30 font-semibold shadow-xs'
                                : 'border-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-industrial-900 hover:text-industrial-900 dark:hover:text-white font-medium'
                            }`}
                            title={label}
                          >
                            <Icon className="w-4 h-4 shrink-0" strokeWidth={2} />
                            <span className="truncate">{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ===============================================================
              PHẦN 3: QUẢN TRỊ HỆ THỐNG
              =============================================================== */}
          <div className="py-4 border-t border-slate-200 dark:border-industrial-800 space-y-2">
            {!isAuthenticated ? (
              <button
                type="button"
                onClick={() => {
                  onCloseMobile();
                  onOpenLogin();
                }}
                className={navItemClass(false, isCollapsedMode)}
                title="Đăng nhập hệ thống"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <LogIn
                    className={`${iconClass} text-emerald-600 dark:text-emerald-400`}
                    strokeWidth={2}
                  />
                  {!isCollapsedMode && <span className="truncate">Đăng nhập</span>}
                </div>
              </button>
            ) : isAdmin ? (
              <>
                {!isCollapsedMode && (
                  <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Quản trị hệ thống
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onCloseMobile();
                    onOpenUserManagement();
                  }}
                  className={navItemClass(false, isCollapsedMode)}
                  title="Quản lý tài khoản"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Users
                      className={`${iconClass} text-amber-600 dark:text-amber-400`}
                      strokeWidth={2}
                    />
                    {!isCollapsedMode && <span className="truncate">Quản lý tài khoản</span>}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onCloseMobile();
                    onOpenPermissionMatrix();
                  }}
                  className={navItemClass(false, isCollapsedMode)}
                  title="Phân quyền"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ShieldCheck
                      className={`${iconClass} text-emerald-600 dark:text-emerald-400`}
                      strokeWidth={2}
                    />
                    {!isCollapsedMode && <span className="truncate">Phân quyền</span>}
                  </div>
                </button>
              </>
            ) : (
              <>
                {!isCollapsedMode && (
                  <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Tài khoản cá nhân
                  </div>
                )}
                {isCollapsedMode ? (
                  <div
                    className="mx-auto w-11 h-11 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center border border-amber-500/30"
                    title={`${currentUser.HoTen} (@${currentUser.TenDangNhap}) · ${currentRole?.TenVaiTro || 'Nhân viên'}`}
                  >
                    <User className={iconClass} strokeWidth={2} />
                  </div>
                ) : (
                  <div className="px-3.5 py-3 min-h-[46px] rounded-xl bg-slate-50 dark:bg-industrial-900 border border-slate-200 dark:border-industrial-800 flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <User className={iconClass} strokeWidth={2} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-bold text-industrial-900 dark:text-white truncate">
                        {currentUser.HoTen}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        @{currentUser.TenDangNhap} · {currentRole?.TenVaiTro || 'Nhân viên'}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sticky Left Taskbar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 sticky top-16 h-[calc(100vh-4rem)] bg-white dark:bg-industrial-950 border-r border-slate-200 dark:border-industrial-800 transition-all duration-200 z-30 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
        aria-label="Thanh điều hướng chính"
      >
        {renderSidebarBody(collapsed, false)}
      </aside>

      {/* Menu nổi cho Sidebar đang thu gọn (không bị cắt bởi overflow-y-auto) */}
      {collapsed && flyoutPos && canViewReports && (
        <div
          ref={flyoutMenuRef}
          onMouseEnter={() => {
            if (flyoutCloseTimerRef.current !== null) {
              window.clearTimeout(flyoutCloseTimerRef.current);
              flyoutCloseTimerRef.current = null;
            }
          }}
          onMouseLeave={scheduleCloseFlyout}
          style={{ top: flyoutPos.top, left: flyoutPos.left }}
          className="hidden lg:block fixed z-50 w-60 rounded-xl bg-white dark:bg-industrial-900 border border-slate-200 dark:border-industrial-700 shadow-2xl p-2 space-y-1 animate-in fade-in zoom-in-95 duration-150"
        >
          <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Thống kê &amp; Báo cáo
          </div>
          <button
            type="button"
            onClick={() => handleSelectTab('reports')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] transition ${
              activeTab === 'reports'
                ? 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400 font-semibold'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-industrial-800 font-medium'
            }`}
          >
            <BarChart3 className="w-4 h-4 shrink-0" />
            <span className="truncate">Nhật ký cân tổng hợp</span>
          </button>

          <div className="border-t border-slate-100 dark:border-industrial-800 my-1" />

          {REPORT_SUB_ITEMS.map(({ tab, label, Icon }) => (
            <button
              key={tab}
              type="button"
              onClick={() => handleSelectTab(tab)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] transition ${
                activeTab === tab
                  ? 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400 font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-industrial-800 font-medium'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Mobile / Tablet Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            className="relative z-10 w-64 max-w-[80vw] h-full bg-white dark:bg-industrial-950 border-r border-slate-200 dark:border-industrial-800 shadow-2xl flex flex-col"
            aria-label="Menu điều hướng di động"
          >
            {renderSidebarBody(false, true)}
          </aside>
        </div>
      )}
    </>
  );
};
