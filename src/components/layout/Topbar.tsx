import React, { useState, useEffect, useRef } from 'react';
import { useStore } from '../../store/dispatchStore';
import { useAuthStore } from '../../store/authStore';
import {
  Truck,
  Search,
  Sun,
  Moon,
  Clock,
  Zap,
  RotateCcw,
  ChevronDown,
  LogIn,
  LogOut,
  Users,
  Settings,
  Menu,
} from 'lucide-react';
import { Authorize } from '../common/Authorize';

interface TopbarProps {
  onOpenQuickCheckin: () => void;
  onOpenPermissionMatrix: () => void;
  onOpenUserManagement: () => void;
  onOpenMobileSidebar: () => void;
  onOpenLogin: () => void;
}

export const Topbar: React.FC<TopbarProps> = ({
  onOpenQuickCheckin,
  onOpenPermissionMatrix,
  onOpenUserManagement,
  onOpenMobileSidebar,
  onOpenLogin,
}) => {
  const {
    searchQuery,
    setSearchQuery,
    darkMode,
    toggleDarkMode,
    resetAllData,
  } = useStore();

  const {
    currentUser,
    currentRole,
    liveUserSession,
    isAuthenticated,
    logout,
  } = useAuthStore();

  const [currentTime, setCurrentTime] = useState(new Date());
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setUserDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const isAdmin =
    currentUser.VaiTroId === 'ROLE_ADMIN' ||
    liveUserSession?.vaiTroId === 1 ||
    liveUserSession?.vaiTroId === 2 ||
    currentUser.TenDangNhap?.toLowerCase() === 'admin';

  const roleBadgeColors: Record<string, string> = {
    ROLE_ADMIN:
      'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800',
    ROLE_MANAGER:
      'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 border-indigo-300 dark:border-indigo-800',
    ROLE_SALES:
      'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 border-purple-300 dark:border-purple-800',
    ROLE_STATION_HEAD:
      'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300 border-sky-300 dark:border-sky-800',
    ROLE_ACCOUNTANT:
      'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300 border-teal-300 dark:border-teal-800',
    ROLE_SCALE:
      'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-300 dark:border-amber-800',
  };

  const handleLogout = () => {
    setUserDropdownOpen(false);
    logout();
    onOpenLogin();
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-industrial-900/95 backdrop-blur border-b border-slate-200 dark:border-industrial-800 shadow-sm transition-colors">
      <div className="w-full max-w-none px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-3">
          {/* Left: Mobile Drawer Toggle + Station Title & SQL Status Dot */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 shrink-0">
            <button
              type="button"
              onClick={onOpenMobileSidebar}
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-industrial-800 transition"
              title="Mở menu điều hướng"
              aria-label="Mở menu điều hướng"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-amber-500 to-amber-700 flex items-center justify-center text-white shadow-md shadow-amber-500/20 ring-2 ring-amber-400/30 shrink-0">
              <Truck className="w-5 h-5" />
            </div>

            <div className="flex items-center gap-2 min-w-0">
              <h1 className="text-sm sm:text-base lg:text-lg font-black tracking-tight text-industrial-900 dark:text-white uppercase truncate">
                GIÁM SÁT &amp; KIỂM SOÁT TRẠM CÂN
              </h1>

              {isAuthenticated ? (
                <span
                  className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse ring-4 ring-emerald-500/20 shrink-0 cursor-default"
                  title="Đang kết nối SQL Server"
                />
              ) : (
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="w-2.5 h-2.5 rounded-full bg-rose-500 ring-4 ring-rose-500/20 shrink-0 cursor-pointer"
                  title="Mất kết nối SQL Server"
                />
              )}
            </div>
          </div>

          {/* Center: Compact Global Search Bar */}
          <div className="hidden md:flex flex-1 max-w-md lg:max-w-lg mx-2">
            <div className="relative w-full">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm biển số xe, số thẻ, lái xe, số lệnh..."
                className="w-full pl-9 pr-8 py-1.5 text-xs sm:text-sm rounded-lg bg-slate-50 dark:bg-industrial-950 border border-slate-200 dark:border-industrial-800 text-industrial-900 dark:text-industrial-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold"
                  aria-label="Xóa từ khóa tìm kiếm"
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          {/* Right Header Actions: Clock, Account, Quick Checkin, Dark Mode, Refresh */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <div className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-medium rounded-lg bg-slate-100 dark:bg-industrial-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-industrial-700">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span>
                {currentTime.toLocaleTimeString('vi-VN', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}
              </span>
            </div>

            {/* User Profile Dropdown */}
            <div className="relative" ref={dropdownRef}>
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-industrial-800 dark:hover:bg-industrial-700 border border-slate-200 dark:border-industrial-700 transition shadow-xs"
                  title="Tài khoản đang đăng nhập / Menu hệ thống"
                >
                  <div className="w-7 h-7 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold text-xs ring-1 ring-amber-500/30">
                    {currentUser.Avatar || currentUser.HoTen.charAt(0)}
                  </div>
                  <div className="hidden sm:block text-left">
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-100 leading-tight flex items-center gap-1.5">
                      <span>{currentUser.HoTen}</span>
                      <span
                        className="w-2 h-2 rounded-full bg-emerald-500"
                        title="Đã kết nối SQL Server Live"
                      />
                    </div>
                    <div className="flex items-center gap-1 mt-0.5">
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.2 rounded border ${
                          roleBadgeColors[currentUser.VaiTroId] ||
                          'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {currentRole?.TenVaiTro}
                      </span>
                    </div>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white shadow-sm transition"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Đăng Nhập</span>
                </button>
              )}

              {userDropdownOpen && isAuthenticated && (
                <div className="absolute right-0 mt-2 w-72 bg-white dark:bg-industrial-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-industrial-700 py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100">
                  <div className="px-4 py-3 border-b border-slate-100 dark:border-industrial-800">
                    <div className="text-sm font-black text-slate-800 dark:text-white">
                      {currentUser.HoTen}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Tên đăng nhập:{' '}
                      <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                        @{currentUser.TenDangNhap}
                      </span>
                    </div>
                  </div>

                  {isAdmin && (
                    <div className="px-2 py-2 space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          setUserDropdownOpen(false);
                          onOpenUserManagement();
                        }}
                        className="w-full text-left px-3 py-2 text-xs font-semibold rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/80 transition flex items-center gap-2.5"
                      >
                        <Users className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                        <span>Quản Lý Tài Khoản</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setUserDropdownOpen(false);
                          onOpenPermissionMatrix();
                        }}
                        className="w-full text-left px-3 py-2 text-xs font-semibold rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/80 transition flex items-center gap-2.5"
                      >
                        <Settings className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <span>Phân Quyền</span>
                      </button>
                    </div>
                  )}

                  <div className="px-2 pt-2 pb-1.5 border-t border-slate-100 dark:border-industrial-800">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full py-2 px-3 text-xs font-bold rounded-xl border border-rose-400 dark:border-rose-700 bg-rose-50/80 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 dark:text-rose-300 transition flex items-center justify-center gap-2 shadow-xs"
                    >
                      <LogOut className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                      <span>Đăng Xuất</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Quick Check-in */}
            <Authorize form="Frm_QuickCheckin" action="them" fallback={null}>
              <button
                type="button"
                onClick={onOpenQuickCheckin}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-bold rounded-lg bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-white shadow-md shadow-amber-600/20 active:scale-95 transition shrink-0"
              >
                <Zap className="w-4 h-4 fill-white" />
                <span className="hidden sm:inline">Khai Báo Nhanh</span>
              </button>
            </Authorize>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleDarkMode}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-industrial-800 transition"
              title={darkMode ? 'Chuyển giao diện Sáng' : 'Chuyển giao diện Tối'}
            >
              {darkMode ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>

            {/* Reset / Refresh Data */}
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    'Khôi phục toàn bộ dữ liệu mẫu ban đầu? Các thay đổi thử nghiệm sẽ được làm mới.'
                  )
                ) {
                  resetAllData();
                }
              }}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-industrial-800 transition hidden sm:block"
              title="Làm mới / Khôi phục dữ liệu"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile-only Search Bar (< md) */}
        <div className="md:hidden pb-2.5">
          <div className="relative w-full">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm biển số xe, số thẻ, lái xe, số lệnh..."
              className="w-full pl-9 pr-8 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-industrial-950 border border-slate-200 dark:border-industrial-800 text-industrial-900 dark:text-industrial-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold"
              >
                ✕
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
