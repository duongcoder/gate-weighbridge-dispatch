import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { useStore, dispatchStore, AppTab, isReportTab } from './store/dispatchStore';
import { useAuthStore } from './store/authStore';
import { usePolling, DEFAULT_POLL_INTERVAL_MS } from './hooks/usePolling';
import { Command, VehicleCard, OrderTrip } from './types';

// Layout & Navigation
import { Topbar } from './components/layout/Topbar';
import { Sidebar } from './components/layout/Sidebar';
import { MobileBottomNav } from './components/layout/MobileBottomNav';

// Tab 1: Commands
import { CommandTable } from './components/commands/CommandTable';
import { CommandModal } from './components/commands/CommandModal';

// Tab 2: Card Registration
import { CardRegistrationView } from './components/cards/CardRegistrationView';

// Tab 3: Vehicles
import { VehicleTable } from './components/vehicles/VehicleTable';
import { VehicleModal } from './components/vehicles/VehicleModal';

// Tab 3: Dispatch & Weighing Mapping
import { DispatchKanban } from './components/dispatch/DispatchKanban';
import { ReportsView } from './components/reports/ReportsView';
import { GoodsReportView } from './components/reports/GoodsReportView';
import { PartnerReportView } from './components/reports/PartnerReportView';
import { CommandReportView } from './components/reports/CommandReportView';
import { ReportSubNav } from './components/reports/ReportSubNav';
import { DispatchWizard } from './components/dispatch/DispatchWizard';
import { WeighingModal } from './components/dispatch/WeighingModal';
import { WeighingTicketModal } from './components/dispatch/WeighingTicketModal';
import { AttachVehicleModal } from './components/dispatch/AttachVehicleModal';

// Quick Check-in
import { QuickCheckinModal } from './components/quickCheckin/QuickCheckinModal';

// RBAC Permission Matrix Modal
import { PermissionMatrixModal } from './components/admin/PermissionMatrixModal';

// User Management Modal (Admin only)
import { UserManagementModal } from './components/admin/UserManagementModal';

// Real Database Auth Modals
import { LoginModal } from './components/auth/LoginModal';

export function App() {
  const { 
    activeTab, 
    setActiveTab, 
    commands, 
    vehicles, 
    trips, 
    addCommand, 
    updateCommand, 
    addVehicle, 
    updateVehicle, 
    findVehicleByCardOrPlate 
  } = useStore();

  const { currentUser, liveUserSession, isAuthenticated, hasPermission, initAuthFromToken } = useAuthStore();

  // Modal visibility states
  const [commandModalOpen, setCommandModalOpen] = useState(false);
  const [editingCommand, setEditingCommand] = useState<Command | null>(null);

  const [vehicleModalOpen, setVehicleModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<VehicleCard | null>(null);

  const [quickCheckinOpen, setQuickCheckinOpen] = useState(false);
  const [permissionMatrixOpen, setPermissionMatrixOpen] = useState(false);
  const [userManagementOpen, setUserManagementOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('gw_sidebar_collapsed_v1') === 'true';
    } catch {
      return false;
    }
  });

  const handleToggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('gw_sidebar_collapsed_v1', String(next));
      } catch {
        /* ignore storage quota errors */
      }
      return next;
    });
  };

  // Real Database Authentication Modals
  const [loginModalOpen, setLoginModalOpen] = useState(false);

  const [dispatchWizardOpen, setDispatchWizardOpen] = useState(false);
  const [preselectedCmdId, setPreselectedCmdId] = useState<string | null>(null);
  const [preselectedVehId, setPreselectedVehId] = useState<string | null>(null);

  const [activeWeighingTrip, setActiveWeighingTrip] = useState<OrderTrip | null>(null);
  const [activeTicketTrip, setActiveTicketTrip] = useState<OrderTrip | null>(null);
  const [attachVehicleOrderId, setAttachVehicleOrderId] = useState<string | null>(null);

  // Global toast notification (Auto-dismiss 3s, Bottom-Right)
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (msg: string) => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    setToastMessage(msg);
    toastTimeoutRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  // -------------------------------------------------------------
  // POLLING GIÁM SÁT REALTIME: Tự động tải lại dữ liệu ngầm mỗi 5 giây
  // (commands, vehicles, orders/trips) — KHÔNG bật spinner, KHÔNG reset tiến trình chuyến
  // -------------------------------------------------------------
  const [lastSyncAt, setLastSyncAt] = useState<Date | null>(null);

  usePolling(
    () => {
      dispatchStore
        .fetchInitialData({ preserveProgress: true })
        .then(() => setLastSyncAt(new Date()))
        .catch(() => {
          /* im lặng: lỗi mạng tạm thời không làm gián đoạn UI */
        });
    },
    DEFAULT_POLL_INTERVAL_MS,
    isAuthenticated
  );

  // -------------------------------------------------------------
  // OPERATIONAL REQUIREMENT: INITIALIZE AUTH FROM TOKEN ON STARTUP
  // Chạy DUY NHẤT 1 LẦN khi ứng dụng khởi chạy (mount), không lặp lại
  // -------------------------------------------------------------
  const hasRestoredRef = useRef(false);

  useEffect(() => {
    if (hasRestoredRef.current) return;
    hasRestoredRef.current = true;

    initAuthFromToken().then((restored) => {
      if (!restored) {
        // If no token or invalid session, open login modal
        setLoginModalOpen(true);
      }
      // Không hiển thị popup khôi phục phiên vì Topbar đã hiển thị trạng thái SQL Server Live
    });
  }, []);

  // -------------------------------------------------------------
  // OPERATIONAL REQUIREMENT: ACTIVE TAB AUTO-FALLBACK ON USER SWITCH
  // -------------------------------------------------------------
  const isSuperAdmin = currentUser.VaiTroId === 'ROLE_ADMIN' || 
                       liveUserSession?.vaiTroId === 1 || 
                       liveUserSession?.vaiTroId === 2 || 
                       currentUser.TenDangNhap?.toLowerCase() === 'admin';

  useEffect(() => {
    const canViewReports = isSuperAdmin || hasPermission('Frm_Reports', 'baoCao') || hasPermission('Frm_Reports', 'xem') || hasPermission('Frm_WeighingTicket', 'baoCao');
    const validTabs: AppTab[] = [];
    if (isSuperAdmin || hasPermission('Frm_Command', 'xem')) validTabs.push('COMMANDS');
    if (isSuperAdmin || hasPermission('Frm_CardRegistration', 'xem') || hasPermission('Frm_CardVehicle', 'xem')) validTabs.push('CARDS');
    if (isSuperAdmin || hasPermission('Frm_CardVehicle', 'xem')) validTabs.push('VEHICLES');
    if (isSuperAdmin || hasPermission('Frm_DispatchOrder', 'xem')) validTabs.push('DISPATCH');
    if (canViewReports) {
      validTabs.push('reports', 'reports-goods', 'reports-partners', 'reports-commands');
    }

    if (validTabs.length > 0 && !validTabs.includes(activeTab)) {
      setActiveTab(validTabs[0]);
    }
  }, [currentUser, activeTab, hasPermission, setActiveTab, isSuperAdmin]);

  // -------------------------------------------------------------
  // KEYBOARD SHORTCUTS GUARD
  // -------------------------------------------------------------
  useEffect(() => {
    const handleShortcuts = (e: KeyboardEvent) => {
      if (e.key === 'F3') {
        e.preventDefault();
        const canDispatch = hasPermission('Frm_DispatchOrder', 'them');
        if (canDispatch) {
          setPreselectedCmdId(null);
          setPreselectedVehId(null);
          setDispatchWizardOpen(true);
        } else {
          showToast('⛔ Bạn không có quyền lập lệnh điều phối ghép xe.');
        }
      }
    };
    window.addEventListener('keydown', handleShortcuts);
    return () => window.removeEventListener('keydown', handleShortcuts);
  }, [hasPermission]);

  // Celebration animation when a trip completes
  const handleTripCompleted = (_tripId: string) => {
    confetti({
      particleCount: 65,
      spread: 70,
      origin: { y: 0.6 },
    });
    showToast('🎉 Chuyến xe hoàn tất! Hàng ròng đã được cập nhật vào lệnh.');
  };

  // Handlers for cross-module actions
  const handleDispatchWithCommand = (cmdId: string) => {
    setPreselectedCmdId(cmdId);
    setPreselectedVehId(null);
    setDispatchWizardOpen(true);
  };

  const handleDispatchWithVehicle = (vehId: string) => {
    setPreselectedVehId(vehId);
    setPreselectedCmdId(null);
    setDispatchWizardOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-industrial-50 dark:bg-industrial-950 text-industrial-900 dark:text-industrial-50 transition-colors">
      {/* 1. Streamlined Top Header with Global Search */}
      <Topbar
        onOpenQuickCheckin={() => setQuickCheckinOpen(true)}
        onOpenPermissionMatrix={() => setPermissionMatrixOpen(true)}
        onOpenUserManagement={() => setUserManagementOpen(true)}
        onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        onOpenLogin={() => setLoginModalOpen(true)}
      />

      {/* 3. Global Floating Toast Banner (Cố định ở Bottom-Right, auto-dismiss 3s, không che Topbar) */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900/95 dark:bg-industrial-800/95 text-white font-medium text-xs sm:text-sm px-4 py-3 rounded-2xl shadow-2xl border border-slate-700/80 dark:border-industrial-600 flex items-center gap-3 animate-in slide-in-from-bottom-5 duration-200 max-w-md">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
          <span className="flex-1 leading-snug">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-slate-400 hover:text-white transition p-1"
          >
            ✕
          </button>
        </div>
      )}

      {/* 4. Body Shell: Collapsible Left Taskbar + Fluid Full-Width Content Area */}
      <div className="flex flex-1 min-w-0">
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={handleToggleSidebar}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
          onOpenUserManagement={() => setUserManagementOpen(true)}
          onOpenPermissionMatrix={() => setPermissionMatrixOpen(true)}
          onOpenLogin={() => setLoginModalOpen(true)}
        />

        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-5 pb-20 sm:pb-8">
        {!isAuthenticated ? (
          <div className="py-20 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto text-2xl font-bold">
              🔒
            </div>
            <h2 className="text-xl font-black text-slate-800 dark:text-white">
              YÊU CẦU ĐĂNG NHẬP HỆ THỐNG
            </h2>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              Vui lòng đăng nhập bằng tài khoản SQL Server để truy cập các phân hệ nghiệp vụ trạm cân.
            </p>
            <button
              type="button"
              onClick={() => setLoginModalOpen(true)}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-amber-500 text-white font-bold text-sm shadow-md transition hover:scale-105 active:scale-95"
            >
              Đăng Nhập Ngay
            </button>
          </div>
        ) : (
          <>
            {activeTab === 'COMMANDS' && (
              (isSuperAdmin || hasPermission('Frm_Command', 'xem')) ? (
                <CommandTable
                  onOpenCreateModal={() => {
                    setEditingCommand(null);
                    setCommandModalOpen(true);
                  }}
                  onEditCommand={(cmd) => {
                    setEditingCommand(cmd);
                    setCommandModalOpen(true);
                  }}
                  onDispatchWithCommand={handleDispatchWithCommand}
                />
              ) : (
                <div className="py-12 text-center text-slate-500 bg-white dark:bg-industrial-900 rounded-xl border border-slate-200 dark:border-industrial-800">
                  <p className="font-semibold">Bạn không có quyền truy cập phân hệ Quản lý lệnh.</p>
                </div>
              )
            )}

            {activeTab === 'CARDS' && (
              (isSuperAdmin || hasPermission('Frm_CardRegistration', 'xem') || hasPermission('Frm_CardVehicle', 'xem')) ? (
                <CardRegistrationView
                  onShowToast={showToast}
                  onEditVehicle={(veh) => {
                    setEditingVehicle(veh);
                    setVehicleModalOpen(true);
                  }}
                  onDispatchWithVehicle={(vehId) => {
                    setActiveTab('DISPATCH');
                    handleDispatchWithVehicle(vehId);
                  }}
                />
              ) : (
                <div className="py-12 text-center text-slate-500 bg-white dark:bg-industrial-900 rounded-xl border border-slate-200 dark:border-industrial-800">
                  <p className="font-semibold">Bạn không có quyền truy cập phân hệ Đăng ký thẻ.</p>
                </div>
              )
            )}

            {activeTab === 'VEHICLES' && (
              (isSuperAdmin || hasPermission('Frm_CardVehicle', 'xem')) ? (
                <VehicleTable
                  onOpenCreateModal={() => {
                    setEditingVehicle(null);
                    setVehicleModalOpen(true);
                  }}
                  onEditVehicle={(veh) => {
                    setEditingVehicle(veh);
                    setVehicleModalOpen(true);
                  }}
                  onDispatchWithVehicle={handleDispatchWithVehicle}
                />
              ) : (
                <div className="py-12 text-center text-slate-500 bg-white dark:bg-industrial-900 rounded-xl border border-slate-200 dark:border-industrial-800">
                  <p className="font-semibold">Bạn không có quyền truy cập phân hệ Phương tiện.</p>
                </div>
              )
            )}

            {activeTab === 'DISPATCH' && (
              (isSuperAdmin || hasPermission('Frm_DispatchOrder', 'xem')) ? (
                <DispatchKanban
                  onOpenWizard={() => {
                    setPreselectedCmdId(null);
                    setPreselectedVehId(null);
                    setDispatchWizardOpen(true);
                  }}
                  onOpenWeighing={(trip) => setActiveWeighingTrip(trip)}
                  onOpenTicket={(trip) => setActiveTicketTrip(trip)}
                  onAttachVehicle={(orderId) => setAttachVehicleOrderId(orderId)}
                />
              ) : (
                <div className="py-12 text-center text-slate-500 bg-white dark:bg-industrial-900 rounded-xl border border-slate-200 dark:border-industrial-800">
                  <p className="font-semibold">Bạn không có quyền truy cập phân hệ Điều phối ghép lệnh.</p>
                </div>
              )
            )}

            {isReportTab(activeTab) && (
              (isSuperAdmin || hasPermission('Frm_Reports', 'baoCao') || hasPermission('Frm_Reports', 'xem') || hasPermission('Frm_WeighingTicket', 'baoCao')) ? (
                <div className="printable-report-area">
                  <ReportSubNav />
                  {activeTab === 'reports' && <ReportsView />}
                  {activeTab === 'reports-goods' && <GoodsReportView />}
                  {activeTab === 'reports-partners' && <PartnerReportView />}
                  {activeTab === 'reports-commands' && <CommandReportView />}
                </div>
              ) : (
                <div className="py-12 text-center text-slate-500 bg-white dark:bg-industrial-900 rounded-xl border border-slate-200 dark:border-industrial-800">
                  <p className="font-semibold">Bạn không có quyền truy cập phân hệ Báo cáo.</p>
                </div>
              )
            )}
          </>
        )}
        </main>
      </div>

      {/* 5. Mobile Bottom Navigation Dock */}
      <MobileBottomNav
        onOpenQuickCheckin={() => setQuickCheckinOpen(true)}
      />

      {/* =========================================================================
          APPLICATION MODALS
          ========================================================================= */}
      
      {/* Real Database Authentication Modal (Admin centrally issues accounts) */}
      <LoginModal
        isOpen={loginModalOpen}
        onClose={() => setLoginModalOpen(false)}
        onLoginSuccess={() => showToast('🎉 Đăng nhập thành công với quyền hạn cơ sở dữ liệu!')}
      />

      {/* User Management Admin Modal */}
      <UserManagementModal
        isOpen={userManagementOpen}
        onClose={() => setUserManagementOpen(false)}
      />

      {/* Permission Matrix Admin Modal */}
      <PermissionMatrixModal
        isOpen={permissionMatrixOpen}
        onClose={() => setPermissionMatrixOpen(false)}
      />

      {/* Command Modal */}
      <CommandModal
        isOpen={commandModalOpen}
        onClose={() => {
          setCommandModalOpen(false);
          setEditingCommand(null);
        }}
        onSave={addCommand}
        onUpdate={updateCommand}
        initialData={editingCommand}
        existingCount={commands.length}
      />

      {/* Vehicle Modal */}
      <VehicleModal
        isOpen={vehicleModalOpen}
        onClose={() => {
          setVehicleModalOpen(false);
          setEditingVehicle(null);
        }}
        onSave={addVehicle}
        onUpdate={updateVehicle}
        initialData={editingVehicle}
      />

      {/* Quick Check-in Modal */}
      <QuickCheckinModal
        isOpen={quickCheckinOpen}
        onClose={() => setQuickCheckinOpen(false)}
      />

      {/* 3-Step Dispatch Wizard (1-1, 1-N, N-1, N-N) */}
      <DispatchWizard
        isOpen={dispatchWizardOpen}
        onClose={() => {
          setDispatchWizardOpen(false);
          setPreselectedCmdId(null);
          setPreselectedVehId(null);
        }}
        preselectedCommandId={preselectedCmdId}
        preselectedVehicleId={preselectedVehId}
      />

      {/* Directional Weighbridge Scale Modal */}
      <WeighingModal
        isOpen={!!activeWeighingTrip}
        onClose={() => setActiveWeighingTrip(null)}
        trip={activeWeighingTrip}
        onTripCompleted={handleTripCompleted}
      />

      {/* Official Weighbridge Ticket & Gate Pass Modal (A5 & 80mm) */}
      <WeighingTicketModal
        isOpen={!!activeTicketTrip}
        onClose={() => setActiveTicketTrip(null)}
        trip={activeTicketTrip}
      />

      {/* Attach Vehicle to Existing Order Modal */}
      <AttachVehicleModal
        isOpen={!!attachVehicleOrderId}
        onClose={() => setAttachVehicleOrderId(null)}
        orderId={attachVehicleOrderId}
      />
    </div>
  );
}

export default App;
