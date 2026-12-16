import React, { useEffect } from 'react';
import { useStore, getActiveDispatchSummary } from '../../store/dispatchStore';
import { useAuthStore } from '../../store/authStore';
import {
  FileText,
  CreditCard,
  Truck,
  Share2,
  BarChart3,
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

  useEffect(() => {
    if (!mobileOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [mobileOpen, onCloseMobile]);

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

  const handleSelectTab = (tab: 'COMMANDS' | 'CARDS' | 'VEHICLES' | 'DISPATCH' | 'REPORT') => {
    setActiveTab(tab);
    onCloseMobile();
  };

  const navItemClass = (isActive: boolean, isCollapsedMode: boolean) =>
    `relative group w-full flex items-center ${
      isCollapsedMode
        ? 'justify-center px-0 py-3'
        : 'justify-between px-3.5 py-3 gap-3'
    } min-h-[46px] rounded-xl border text-[14px] font-medium transition-all duration-150 ${
      isActive
        ? 'bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/30 shadow-xs font-semibold'
        : 'border-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-industrial-900 hover:text-industrial-900 dark:hover:text-white'
    }`;

  const renderSidebarBody = (isCollapsedMode: boolean, isMobileDrawer: boolean) => {
    const iconClass = isCollapsedMode ? 'w-[22px] h-[22px] shrink-0' : 'w-5 h-5 shrink-0';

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
              onClick={onToggleCollapse}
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
              PHẦN 1: ĐIỀU HÀNH & NGHIỆP VỤ (Không gian mở rộng chủ đạo)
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
              PHẦN 2: THỐNG KÊ & BÁO CÁO (Gọn gàng, liền kề Phần 3)
              =============================================================== */}
          {canViewReports && (
            <div className="py-4 border-t border-slate-200 dark:border-industrial-800 space-y-2">
              {!isCollapsedMode && (
                <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Thống kê &amp; Báo cáo
                </div>
              )}

              <button
                type="button"
                onClick={() => handleSelectTab('REPORT')}
                className={navItemClass(activeTab === 'REPORT', isCollapsedMode)}
                title="Báo cáo"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <BarChart3 className={iconClass} strokeWidth={2} />
                  {!isCollapsedMode && <span className="truncate">Báo cáo</span>}
                </div>
              </button>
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
              /* Tài khoản cá nhân (hiển thị gọn cho nhân viên thường) */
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
