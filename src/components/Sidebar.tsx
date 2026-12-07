import React, { useState } from 'react';
import {
  LayoutDashboard,
  Users,
  UsersRound,
  AlertTriangle,
  MessageCircle,
  UserCheck,
  Handshake,
  Home,
  AlertCircle,
  Settings as SettingsIcon,
  BarChart3,
  LogOut,
  ClipboardCheck,
  FolderOpen,
  BookOpenCheck,
  Shield,
  Inbox
} from 'lucide-react';
import { cn } from '../lib/utils.ts';
import BkLogo from './BkLogo.tsx';
import { AppUser } from '../types.ts';
import {
  AppPage,
  getAllowedPagesForRole,
  ROLE_LABELS
} from '../lib/auth.ts';

interface SidebarProps {
  currentUser: AppUser;
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
  onLogout: () => void;
  laporanNotifCount?: number;
}

export default function Sidebar({
  currentUser,
  currentPage,
  onNavigate,
  onLogout,
  laporanNotifCount = 0
}: SidebarProps) {
  const [confirmLogout, setConfirmLogout] = useState(false);

  const allMenuItems: Array<{
    id: AppPage;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'siswa', label: 'Data Siswa', icon: Users },
    { id: 'pelanggaran', label: 'Pelanggaran', icon: AlertTriangle },
    { id: 'konseling', label: 'Konseling', icon: MessageCircle },
    { id: 'bimbingankelompok', label: 'Bimbingan Kelompok', icon: UsersRound },
    { id: 'konsultasi', label: 'Konsultasi', icon: UserCheck },
    { id: 'koordinasiortu', label: 'Koordinasi Ortu', icon: Handshake },
    { id: 'homevisit', label: 'Home Visit', icon: Home },
    { id: 'catatanperkembangan', label: 'Catatan Perkembangan', icon: BookOpenCheck },
    { id: 'laporanwalikelas', label: 'Laporan Wali Kelas', icon: Inbox },
    { id: 'tindaklanjut', label: 'Tindak Lanjut', icon: ClipboardCheck },
    { id: 'keterlambatan', label: 'Terlambat', icon: AlertCircle },
    { id: 'analisis', label: 'Analisis', icon: BarChart3 },
    { id: 'pengaturan', label: 'Pengaturan', icon: SettingsIcon }
  ];

  const allowedPages = getAllowedPagesForRole(currentUser.role);
  const menuItems = allMenuItems.filter((item) => allowedPages.includes(item.id));
  const showGDriveArchive =
    currentUser.role === 'guru_bk' || currentUser.role === 'wali_kelas';

  const handleGDriveClick = () => {
    window.open(
      'https://drive.google.com/drive/folders/1dAnF3HoNoWbBl2GJ3uM81MJfKI_RRG3c?usp=drive_link',
      '_blank'
    );
  };

  return (
    <aside className="w-20 lg:w-72 bg-indigo-900 h-screen flex flex-col shadow-2xl transition-all duration-300 print:hidden">
      <div className="p-3.5 lg:p-5 border-b border-indigo-800 flex items-center gap-3 justify-center lg:justify-start">
        <BkLogo className="w-10 h-10 shrink-0 drop-shadow-md" />
        <div className="hidden lg:block min-w-0">
          <h2 className="font-black text-xl text-white tracking-tight leading-tight">
            BK MUDASPA
          </h2>
          <p className="text-indigo-300 text-[10px] font-bold uppercase tracking-widest mt-0.5 truncate">
            {currentUser.role === 'wali_kelas' && currentUser.kelas
              ? `Wali Kelas ${currentUser.kelas}`
              : ROLE_LABELS[currentUser.role]}
          </p>
        </div>
      </div>

      {/* User Info Pill */}
      <div className="hidden lg:block px-4 pt-3">
        <div className="bg-indigo-950/60 border border-indigo-800 rounded-xl p-3">
          <div className="flex items-center gap-2">
            <Shield className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-300 truncate">
              {ROLE_LABELS[currentUser.role]}
              {currentUser.kelas ? ` · ${currentUser.kelas}` : ''}
            </span>
          </div>
          <p className="text-xs font-bold text-white mt-1 truncate" title={currentUser.nama}>
            {currentUser.nama}
          </p>
        </div>
      </div>

      <nav className="flex-1 p-3 lg:p-4 space-y-1.5 overflow-y-auto">
        <div className="hidden lg:block px-4 py-1.5 text-[10px] font-bold text-indigo-400 uppercase tracking-widest">
          Menu Utama
        </div>
        {menuItems.map((item) => {
          const badgeCount =
            item.id === 'laporanwalikelas' ? laporanNotifCount : 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={cn(
                'w-full flex items-center gap-3 p-3 lg:px-4 lg:py-2.5 rounded-xl transition-all duration-200 group relative',
                currentPage === item.id
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/50'
                  : 'text-indigo-300 hover:bg-indigo-800 hover:text-white'
              )}
              title={item.label}
            >
              <div className="relative shrink-0">
                <item.icon
                  className={cn(
                    'w-5 h-5 transition-transform group-hover:scale-110',
                    currentPage === item.id ? 'text-white' : 'text-indigo-400'
                  )}
                />
                {badgeCount > 0 && (
                  <span className="lg:hidden absolute -top-1.5 -right-1.5 w-4 h-4 rounded-md bg-rose-500 text-white text-[9px] font-black flex items-center justify-center">
                    {badgeCount > 9 ? '9+' : badgeCount}
                  </span>
                )}
              </div>
              <span className="hidden lg:inline font-medium text-sm truncate">
                {item.label}
              </span>
              {badgeCount > 0 ? (
                <span className="ml-auto hidden lg:inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-md bg-rose-500 text-white text-[10px] font-black tabular-nums">
                  {badgeCount}
                </span>
              ) : (
                currentPage === item.id && (
                  <div className="ml-auto w-1.5 h-1.5 rounded-full bg-white hidden lg:block" />
                )
              )}
            </button>
          );
        })}

        {showGDriveArchive && (
          <>
            <div className="h-px bg-indigo-800 my-4 hidden lg:block" />
            <div className="hidden lg:block px-4 py-2 text-[10px] font-bold text-indigo-400 uppercase tracking-widest">
              Arsip &amp; Dokumen
            </div>

            <button
              type="button"
              onClick={handleGDriveClick}
              className="w-full flex items-center gap-3 p-3 lg:px-4 lg:py-2.5 rounded-xl text-emerald-400 hover:bg-emerald-600 hover:text-white transition-all duration-200 group"
              title="Upload Dokumen (GDrive)"
            >
              <FolderOpen className="w-5 h-5 shrink-0 transition-transform group-hover:scale-110" />
              <span className="hidden lg:inline font-medium text-sm">
                Upload Dokumen
              </span>
            </button>
          </>
        )}
      </nav>

      <div className="p-3 lg:p-4 border-t border-indigo-800">
        {!confirmLogout ? (
          <button
            type="button"
            onClick={() => setConfirmLogout(true)}
            className="w-full flex items-center gap-3 p-3 lg:px-4 lg:py-3 rounded-xl text-indigo-300 hover:bg-red-600 hover:text-white transition-all duration-200"
            title="Logout"
          >
            <LogOut className="w-5 h-5 shrink-0" />
            <span className="hidden lg:inline font-medium text-sm">Keluar Akun</span>
          </button>
        ) : (
          <div className="space-y-2">
            <p className="hidden lg:block text-[11px] font-semibold text-indigo-200 text-center">
              Keluar dari sesi ini?
            </p>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setConfirmLogout(false)}
                className="flex-1 py-2 px-2 rounded-lg text-xs font-bold bg-indigo-800 text-indigo-200 hover:bg-indigo-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="flex-1 py-2 px-2 rounded-lg text-xs font-bold bg-rose-600 text-white hover:bg-rose-700"
              >
                Ya
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
