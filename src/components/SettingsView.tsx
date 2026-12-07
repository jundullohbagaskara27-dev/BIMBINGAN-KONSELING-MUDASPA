import React, { useMemo, useRef, useState } from 'react';
import {
  Trash2,
  Download,
  Upload,
  User,
  Server,
  X,
  AlertTriangle,
  ShieldCheck,
  CheckCircle2,
  FileSpreadsheet,
  Printer,
  FileJson,
  FileText,
  Layers,
  Filter,
  RotateCcw,
  Users,
  KeyRound,
  Plus,
  Edit2,
  Power,
  Shield
} from 'lucide-react';
import {
  Settings,
  Siswa,
  Konseling,
  BimbinganKelompok,
  Konsultasi,
  KoordinasiOrtu,
  HomeVisit,
  Pelanggaran,
  Keterlambatan,
  CatatanPerkembangan,
  UserAccount,
  UserRole,
  DAFTAR_KELAS_MUDASPA
} from '../types.ts';
import {
  doc,
  setDoc,
  addDoc,
  updateDoc,
  collection,
  getDocs,
  deleteDoc,
  serverTimestamp
} from 'firebase/firestore';
import { db, OperationType, handleFirestoreError } from '../lib/firebase.ts';
import { hashPassword, ROLE_LABELS, ROLE_BADGE_CLASSES } from '../lib/auth.ts';
import { motion, AnimatePresence } from 'motion/react';
import {
  ALL_MENU_KEYS,
  AllMenuData,
  ImportCommitSummary,
  ImportPreviewResult,
  MENU_LABELS,
  MenuKey,
  buildClassRecap,
  commitImportToFirestore,
  downloadImportTemplateExcel,
  exportAllToCsv,
  exportAllToExcel,
  exportAllToJson,
  parseImportFile
} from '../lib/reportExchange.ts';
import AllMenusRecapPrintModal from './AllMenusRecapPrintModal.tsx';

interface SettingsViewProps {
  settings: Settings;
  siswa: Siswa[];
  konseling: Konseling[];
  bimbinganKelompok: BimbinganKelompok[];
  konsultasi: Konsultasi[];
  koordinasiOrtu: KoordinasiOrtu[];
  homeVisit: HomeVisit[];
  pelanggaran: Pelanggaran[];
  keterlambatan: Keterlambatan[];
  catatanPerkembangan: CatatanPerkembangan[];
  accounts: UserAccount[];
  allDataCount: number;
}

const ROLE_ORDER: Record<UserRole, number> = {
  guru_bk: 0,
  pimpinan: 1,
  wali_kelas: 2,
  guru_piket: 3
};

export default function SettingsView({
  settings,
  siswa,
  konseling,
  bimbinganKelompok,
  konsultasi,
  koordinasiOrtu,
  homeVisit,
  pelanggaran,
  keterlambatan,
  catatanPerkembangan,
  accounts
}: SettingsViewProps) {
  const [guruNama, setGuruNama] = useState(
    settings.guru_nama || settings.guru1_nama || 'Jundi Jundulloh, S.Pd'
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  // Account Management State
  const [accountRoleFilter, setAccountRoleFilter] = useState<'Semua' | UserRole>('Semua');
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [editingAccount, setEditingAccount] = useState<UserAccount | null>(null);
  const [accNama, setAccNama] = useState('');
  const [accUsername, setAccUsername] = useState('');
  const [accRole, setAccRole] = useState<UserRole>('wali_kelas');
  const [accKelas, setAccKelas] = useState(DAFTAR_KELAS_MUDASPA[0]);
  const [accPassword, setAccPassword] = useState('');
  const [accIsActive, setAccIsActive] = useState(true);
  const [accError, setAccError] = useState<string | null>(null);
  const [isSavingAccount, setIsSavingAccount] = useState(false);

  // Recap filter state
  const [filterKelas, setFilterKelas] = useState('Semua');
  const [filterDari, setFilterDari] = useState('');
  const [filterSampai, setFilterSampai] = useState('');
  const [includeSiswaPrint, setIncludeSiswaPrint] = useState(false);
  const [showPrintRecap, setShowPrintRecap] = useState(false);
  const [showClassTable, setShowClassTable] = useState(true);

  // Import state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importTargetMode, setImportTargetMode] = useState<'auto' | MenuKey>('auto');
  const [isParsingImport, setIsParsingImport] = useState(false);
  const [isCommittingImport, setIsCommittingImport] = useState(false);
  const [importPreview, setImportPreview] = useState<ImportPreviewResult | null>(null);
  const [importSuccess, setImportSuccess] = useState<ImportCommitSummary | null>(null);
  const [statusNotice, setStatusNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const totalCatatan =
    konseling.length +
    bimbinganKelompok.length +
    konsultasi.length +
    koordinasiOrtu.length +
    homeVisit.length +
    pelanggaran.length +
    keterlambatan.length +
    catatanPerkembangan.length;

  const availableClasses = useMemo(
    () =>
      Array.from(
        new Set([...DAFTAR_KELAS_MUDASPA, ...siswa.map(s => s.kelas)])
      )
        .filter(Boolean)
        .sort(),
    [siswa]
  );

  const allDataRaw: AllMenuData = useMemo(
    () => ({
      siswa,
      pelanggaran,
      keterlambatan,
      konseling,
      bimbinganKelompok,
      konsultasi,
      koordinasiOrtu,
      homeVisit,
      catatanPerkembangan
    }),
    [
      siswa,
      pelanggaran,
      keterlambatan,
      konseling,
      bimbinganKelompok,
      konsultasi,
      koordinasiOrtu,
      homeVisit,
      catatanPerkembangan
    ]
  );

  const filteredData: AllMenuData = useMemo(() => {
    const siswaById = new Map(siswa.map(s => [s.id, s]));

    const matchDate = (tgl: string) => {
      if (!tgl) return !filterDari && !filterSampai;
      if (filterDari && tgl < filterDari) return false;
      if (filterSampai && tgl > filterSampai) return false;
      return true;
    };

    const matchStudentKelas = (siswaId: string) => {
      if (filterKelas === 'Semua') return true;
      return siswaById.get(siswaId)?.kelas === filterKelas;
    };

    const matchAnyStudentKelas = (ids: string[]) => {
      if (filterKelas === 'Semua') return true;
      return ids.some(id => siswaById.get(id)?.kelas === filterKelas);
    };

    return {
      siswa:
        filterKelas === 'Semua'
          ? siswa
          : siswa.filter(s => s.kelas === filterKelas),
      pelanggaran: pelanggaran.filter(
        p => matchDate(p.tanggal) && matchStudentKelas(p.siswaId)
      ),
      keterlambatan: keterlambatan.filter(
        k => matchDate(k.tanggal) && matchStudentKelas(k.siswaId)
      ),
      konseling: konseling.filter(k => {
        const ids =
          k.siswaIds && k.siswaIds.length > 0
            ? k.siswaIds
            : k.siswaId
              ? [k.siswaId]
              : [];
        return matchDate(k.tanggal) && matchAnyStudentKelas(ids);
      }),
      bimbinganKelompok: bimbinganKelompok.filter(bk => {
        if (!matchDate(bk.tanggal)) return false;
        if (filterKelas === 'Semua') return true;
        return (
          bk.kelas === filterKelas ||
          matchAnyStudentKelas(bk.siswaIds || [])
        );
      }),
      konsultasi: konsultasi.filter(
        ks => matchDate(ks.tanggal) && matchStudentKelas(ks.siswaId)
      ),
      koordinasiOrtu: koordinasiOrtu.filter(
        ko => matchDate(ko.tanggal) && matchStudentKelas(ko.siswaId)
      ),
      homeVisit: homeVisit.filter(
        hv => matchDate(hv.tanggal) && matchStudentKelas(hv.siswaId)
      ),
      catatanPerkembangan: catatanPerkembangan.filter(
        cp => matchDate(cp.tanggal) && matchStudentKelas(cp.siswaId)
      )
    };
  }, [
    siswa,
    pelanggaran,
    keterlambatan,
    konseling,
    bimbinganKelompok,
    konsultasi,
    koordinasiOrtu,
    homeVisit,
    catatanPerkembangan,
    filterKelas,
    filterDari,
    filterSampai
  ]);

  const classRecap = useMemo(() => buildClassRecap(filteredData), [filteredData]);

  const periodeLabel = useMemo(() => {
    const parts: string[] = [];
    parts.push(filterKelas === 'Semua' ? 'Semua Kelas' : `Kelas ${filterKelas}`);
    if (filterDari && filterSampai) {
      parts.push(`${filterDari} s.d. ${filterSampai}`);
    } else if (filterDari) {
      parts.push(`Mulai ${filterDari}`);
    } else if (filterSampai) {
      parts.push(`Sampai ${filterSampai}`);
    } else {
      parts.push('Semua Periode');
    }
    return parts.join(' • ');
  }, [filterKelas, filterDari, filterSampai]);

  const menuSummaryCards: Array<{
    key: MenuKey;
    label: string;
    count: number;
    badgeClass: string;
  }> = [
    {
      key: 'siswa',
      label: 'Data Siswa',
      count: filteredData.siswa.length,
      badgeClass: 'bg-slate-100 text-slate-700 border-slate-200'
    },
    {
      key: 'pelanggaran',
      label: 'Pelanggaran',
      count: filteredData.pelanggaran.length,
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200'
    },
    {
      key: 'keterlambatan',
      label: 'Keterlambatan',
      count: filteredData.keterlambatan.length,
      badgeClass: 'bg-amber-50 text-amber-700 border-amber-200'
    },
    {
      key: 'konseling',
      label: 'Konseling',
      count: filteredData.konseling.length,
      badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200'
    },
    {
      key: 'bimbingankelompok',
      label: 'Bimbingan Kelompok',
      count: filteredData.bimbinganKelompok.length,
      badgeClass: 'bg-violet-50 text-violet-700 border-violet-200'
    },
    {
      key: 'konsultasi',
      label: 'Konsultasi',
      count: filteredData.konsultasi.length,
      badgeClass: 'bg-cyan-50 text-cyan-700 border-cyan-200'
    },
    {
      key: 'koordinasiortu',
      label: 'Koordinasi Ortu',
      count: filteredData.koordinasiOrtu.length,
      badgeClass: 'bg-teal-50 text-teal-700 border-teal-200'
    },
    {
      key: 'homevisit',
      label: 'Home Visit',
      count: filteredData.homeVisit.length,
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200'
    },
    {
      key: 'catatanperkembangan',
      label: 'Catatan Perkembangan',
      count: filteredData.catatanPerkembangan.length,
      badgeClass: 'bg-blue-50 text-blue-700 border-blue-200'
    }
  ];

  const handleSaveSettings = async () => {
    setIsSaving(true);
    setStatusNotice(null);
    try {
      await setDoc(
        doc(db, 'settings', 'config'),
        {
          guru_nama: guruNama.trim()
        },
        { merge: true }
      );
      setStatusNotice({
        type: 'success',
        message: 'Pengaturan identitas Guru BK berhasil disimpan.'
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/config');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSelectImportFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsParsingImport(true);
    setImportPreview(null);
    setImportSuccess(null);
    setStatusNotice(null);

    try {
      const parsed = await parseImportFile(
        file,
        importTargetMode,
        allDataRaw,
        guruNama
      );
      setImportPreview(parsed);
    } catch (error) {
      setStatusNotice({
        type: 'error',
        message:
          'Gagal membaca file impor: ' +
          (error instanceof Error ? error.message : String(error))
      });
    } finally {
      setIsParsingImport(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleConfirmImport = async () => {
    if (!importPreview) return;
    setIsCommittingImport(true);
    setStatusNotice(null);
    try {
      const summary = await commitImportToFirestore(importPreview, siswa);
      setImportSuccess(summary);
      setImportPreview(null);
      setStatusNotice({
        type: 'success',
        message: `Impor berhasil! Total ${summary.totalInserted} data baru berhasil ditambahkan ke database.`
      });
    } catch (error) {
      setStatusNotice({
        type: 'error',
        message:
          'Gagal mengimpor data ke Firestore: ' +
          (error instanceof Error ? error.message : String(error))
      });
    } finally {
      setIsCommittingImport(false);
    }
  };

  const clearActivityRecords = async () => {
    if (confirmText !== 'HAPUS') return;

    setIsDeleting(true);
    setStatusNotice(null);
    try {
      const collections = [
        'konseling',
        'bimbingankelompok',
        'konsultasi',
        'koordinasiortu',
        'homevisit',
        'pelanggaran',
        'keterlambatan',
        'catatanperkembangan'
      ];
      let totalDeleted = 0;
      for (const colName of collections) {
        const querySnapshot = await getDocs(collection(db, colName));
        for (const docSnapshot of querySnapshot.docs) {
          await deleteDoc(doc(db, colName, docSnapshot.id));
          totalDeleted++;
        }
      }
      setStatusNotice({
        type: 'success',
        message: `Berhasil mereset seluruh catatan aktivitas (${totalDeleted} data). Data master siswa (${siswa.length} siswa) tetap aman.`
      });
      setIsDeleteDialogOpen(false);
      setConfirmText('');
    } catch (error) {
      console.error('Error clearing activity records:', error);
      setStatusNotice({
        type: 'error',
        message:
          'Gagal mereset catatan: ' +
          (error instanceof Error ? error.message : String(error))
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const sortedAccounts = useMemo(() => {
    return [...accounts]
      .filter(a => accountRoleFilter === 'Semua' || a.role === accountRoleFilter)
      .sort((a, b) => {
        const orderDiff = (ROLE_ORDER[a.role] ?? 99) - (ROLE_ORDER[b.role] ?? 99);
        if (orderDiff !== 0) return orderDiff;
        const kelasA = a.kelas || '';
        const kelasB = b.kelas || '';
        if (kelasA !== kelasB) return kelasA.localeCompare(kelasB);
        return (a.nama || '').localeCompare(b.nama || '');
      });
  }, [accounts, accountRoleFilter]);

  const activeGuruBkCount = useMemo(
    () => accounts.filter(a => a.role === 'guru_bk' && a.isActive).length,
    [accounts]
  );

  const openAddAccount = () => {
    setEditingAccount(null);
    setAccNama('');
    setAccUsername('');
    setAccRole('wali_kelas');
    setAccKelas(DAFTAR_KELAS_MUDASPA[0]);
    setAccPassword('');
    setAccIsActive(true);
    setAccError(null);
    setShowAccountModal(true);
  };

  const openEditAccount = (acc: UserAccount) => {
    setEditingAccount(acc);
    setAccNama(acc.nama || '');
    setAccUsername(acc.username || '');
    setAccRole(acc.role);
    setAccKelas(acc.kelas || DAFTAR_KELAS_MUDASPA[0]);
    setAccPassword('');
    setAccIsActive(acc.isActive);
    setAccError(null);
    setShowAccountModal(true);
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccError(null);

    const cleanNama = accNama.trim();
    const cleanUsername = accUsername.trim().toLowerCase();
    const cleanPassword = accPassword.trim();

    if (!cleanNama || !cleanUsername) {
      setAccError('Nama lengkap dan username wajib diisi.');
      return;
    }
    if (/\s/.test(cleanUsername)) {
      setAccError('Username tidak boleh mengandung spasi.');
      return;
    }

    const duplicate = accounts.find(
      a => a.username.toLowerCase() === cleanUsername && a.id !== editingAccount?.id
    );
    if (duplicate) {
      setAccError(`Username "${cleanUsername}" sudah digunakan oleh akun lain.`);
      return;
    }

    if (accRole === 'wali_kelas' && !accKelas) {
      setAccError('Pilih kelas binaan untuk akun Wali Kelas.');
      return;
    }

    if (!editingAccount && cleanPassword.length < 4) {
      setAccError('Password wajib diisi minimal 4 karakter untuk akun baru.');
      return;
    }
    if (editingAccount && cleanPassword.length > 0 && cleanPassword.length < 4) {
      setAccError('Password baru minimal 4 karakter.');
      return;
    }

    if (
      editingAccount &&
      !accIsActive &&
      (editingAccount.username.toLowerCase() === 'gurubk' ||
        (editingAccount.role === 'guru_bk' && editingAccount.isActive && activeGuruBkCount <= 1))
    ) {
      setAccError('Akun Admin Guru BK utama tidak dapat dinonaktifkan.');
      return;
    }

    setIsSavingAccount(true);
    try {
      const nowIso = new Date().toISOString();
      const baseData: {
        nama: string;
        username: string;
        role: UserRole;
        isActive: boolean;
        kelas?: string;
      } = {
        nama: cleanNama,
        username: cleanUsername,
        role: accRole,
        isActive: accIsActive
      };
      if (accRole === 'wali_kelas') {
        baseData.kelas = accKelas;
      }

      if (editingAccount) {
        const updatePayload: Record<string, unknown> = {
          ...baseData,
          updatedAt: nowIso
        };
        if (accRole !== 'wali_kelas') {
          updatePayload.kelas = '';
        }
        if (cleanPassword.length > 0) {
          updatePayload.passwordHash = await hashPassword(cleanPassword);
        }
        await updateDoc(doc(db, 'accounts', editingAccount.id), updatePayload);
        setStatusNotice({
          type: 'success',
          message: `Akun "${cleanNama}" (${ROLE_LABELS[accRole]}) berhasil diperbarui.`
        });
      } else {
        const passwordHash = await hashPassword(cleanPassword);
        await addDoc(collection(db, 'accounts'), {
          ...baseData,
          passwordHash,
          createdAt: nowIso,
          updatedAt: nowIso,
          serverCreatedAt: serverTimestamp()
        });
        setStatusNotice({
          type: 'success',
          message: `Akun baru "${cleanNama}" (${ROLE_LABELS[accRole]}) berhasil ditambahkan.`
        });
      }
      setShowAccountModal(false);
    } catch (error) {
      setAccError(
        'Gagal menyimpan akun: ' + (error instanceof Error ? error.message : String(error))
      );
      handleFirestoreError(error, OperationType.WRITE, 'accounts');
    } finally {
      setIsSavingAccount(false);
    }
  };

  const handleToggleAccountActive = async (acc: UserAccount) => {
    setStatusNotice(null);
    if (
      acc.isActive &&
      (acc.username.toLowerCase() === 'gurubk' ||
        (acc.role === 'guru_bk' && activeGuruBkCount <= 1))
    ) {
      setStatusNotice({
        type: 'error',
        message: 'Akun Admin Guru BK utama tidak dapat dinonaktifkan.'
      });
      return;
    }

    try {
      const nextState = !acc.isActive;
      await updateDoc(doc(db, 'accounts', acc.id), {
        isActive: nextState,
        updatedAt: new Date().toISOString()
      });
      setStatusNotice({
        type: 'success',
        message: `Akun "${acc.nama}" berhasil ${nextState ? 'diaktifkan' : 'dinonaktifkan'}.`
      });
    } catch (error) {
      setStatusNotice({
        type: 'error',
        message:
          'Gagal mengubah status akun: ' +
          (error instanceof Error ? error.message : String(error))
      });
    }
  };

  const totalPendingImportCount = importPreview
    ? ALL_MENU_KEYS.reduce((acc, k) => acc + importPreview.items[k].length, 0)
    : 0;

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
            Pengaturan Sistem
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Pusat rekapitulasi semua laporan menu, ekspor/impor data, identitas Guru BK, dan pemeliharaan database.
          </p>
        </div>
      </div>

      {/* Inline Status Notice */}
      {statusNotice && (
        <div
          className={`p-4 rounded-2xl border flex items-center justify-between gap-3 text-sm font-medium ${
            statusNotice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {statusNotice.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
            )}
            <span>{statusNotice.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="p-1 rounded-lg hover:bg-black/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ================================================================= */}
      {/* PUSAT REKAP & IMPOR SEMUA LAPORAN DARI SETIAP MENU                */}
      {/* ================================================================= */}
      <div className="bg-white p-6 md:p-8 rounded-2xl shadow-xs border border-slate-200 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
              <Layers className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-bold text-xl text-slate-900">
                Rekap &amp; Impor Semua Laporan (Setiap Menu)
              </h2>
              <p className="text-xs text-slate-500">
                Gabungkan, cetak, ekspor ke Excel multi-sheet, atau impor laporan dari seluruh 8 menu BK sekaligus.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPrintRecap(true)}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center gap-2 shadow-sm"
            >
              <Printer className="w-4 h-4" /> Cetak / PDF Rekap Semua Menu
            </button>
            <button
              type="button"
              onClick={() => exportAllToExcel(filteredData, guruNama, periodeLabel)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center gap-2 shadow-sm"
            >
              <FileSpreadsheet className="w-4 h-4" /> Ekspor Rekap Excel (.xlsx)
            </button>
            <button
              type="button"
              onClick={() => exportAllToCsv(filteredData, guruNama)}
              className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-3.5 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" /> .CSV
            </button>
            <button
              type="button"
              onClick={() => exportAllToJson(filteredData, guruNama)}
              className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-3.5 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5"
            >
              <FileJson className="w-4 h-4" /> Backup .JSON
            </button>
          </div>
        </div>

        {/* Filter Periode & Kelas untuk Rekap */}
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 uppercase tracking-wider">
              <Filter className="w-4 h-4 text-indigo-600" />
              Filter Rekapitulasi Laporan
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={includeSiswaPrint}
                onChange={e => setIncludeSiswaPrint(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Sertakan daftar lengkap Data Siswa saat Cetak / PDF
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                Kelas
              </label>
              <select
                value={filterKelas}
                onChange={e => setFilterKelas(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="Semua">Semua Kelas</option>
                {availableClasses.map(k => (
                  <option key={k} value={k}>
                    Kelas {k}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                Dari Tanggal
              </label>
              <input
                type="date"
                value={filterDari}
                onChange={e => setFilterDari(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                Sampai Tanggal
              </label>
              <input
                type="date"
                value={filterSampai}
                onChange={e => setFilterSampai(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={() => {
                  setFilterKelas('Semua');
                  setFilterDari('');
                  setFilterSampai('');
                }}
                className="w-full px-3 py-2 bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset Filter
              </button>
            </div>
          </div>
        </div>

        {/* Kartu Ringkasan 9 Menu */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-9 gap-3">
          {menuSummaryCards.map(card => (
            <div
              key={card.key}
              className={`p-3.5 rounded-xl border ${card.badgeClass} flex flex-col justify-between`}
            >
              <span className="text-[11px] font-bold leading-tight">
                {card.label}
              </span>
              <span className="text-2xl font-black tabular-nums mt-2">
                {card.count}
              </span>
            </div>
          ))}
        </div>

        {/* Tabel Rekapitulasi Per Kelas */}
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <button
            type="button"
            onClick={() => setShowClassTable(prev => !prev)}
            className="w-full px-4 py-3 bg-slate-50 hover:bg-slate-100 flex items-center justify-between text-xs font-bold text-slate-700 transition-colors"
          >
            <span>
              Tabel Rekapitulasi Seluruh Menu per Kelas ({periodeLabel})
            </span>
            <span className="text-indigo-600">
              {showClassTable ? 'Sembunyikan' : 'Tampilkan'}
            </span>
          </button>

          {showClassTable && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100 text-slate-600 font-bold border-y border-slate-200">
                  <tr>
                    <th className="px-3 py-2.5">Kelas</th>
                    <th className="px-2 py-2.5 text-center">Siswa</th>
                    <th className="px-2 py-2.5 text-center">Pelanggaran</th>
                    <th className="px-2 py-2.5 text-center">Terlambat</th>
                    <th className="px-2 py-2.5 text-center">Konseling</th>
                    <th className="px-2 py-2.5 text-center">Bimb. Kel</th>
                    <th className="px-2 py-2.5 text-center">Konsultasi</th>
                    <th className="px-2 py-2.5 text-center">Koord. Ortu</th>
                    <th className="px-2 py-2.5 text-center">Home Visit</th>
                    <th className="px-2 py-2.5 text-center">Perkembangan</th>
                    <th className="px-3 py-2.5 text-center">Total Layanan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {classRecap.map(r => (
                    <tr key={r.kelas} className="hover:bg-slate-50">
                      <td className="px-3 py-2 font-bold text-slate-800">
                        {r.kelas}
                      </td>
                      <td className="px-2 py-2 text-center tabular-nums">
                        {r.siswa}
                      </td>
                      <td className="px-2 py-2 text-center tabular-nums">
                        {r.pelanggaran}
                      </td>
                      <td className="px-2 py-2 text-center tabular-nums">
                        {r.keterlambatan}
                      </td>
                      <td className="px-2 py-2 text-center tabular-nums">
                        {r.konseling}
                      </td>
                      <td className="px-2 py-2 text-center tabular-nums">
                        {r.bimbinganKelompok}
                      </td>
                      <td className="px-2 py-2 text-center tabular-nums">
                        {r.konsultasi}
                      </td>
                      <td className="px-2 py-2 text-center tabular-nums">
                        {r.koordinasiOrtu}
                      </td>
                      <td className="px-2 py-2 text-center tabular-nums">
                        {r.homeVisit}
                      </td>
                      <td className="px-2 py-2 text-center tabular-nums">
                        {r.catatanPerkembangan}
                      </td>
                      <td className="px-3 py-2 text-center font-black text-indigo-700 tabular-nums">
                        {r.totalLayanan}
                      </td>
                    </tr>
                  ))}
                  {classRecap.length === 0 && (
                    <tr>
                      <td
                        colSpan={11}
                        className="px-4 py-6 text-center text-slate-400"
                      >
                        Tidak ada data pada filter yang dipilih.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Bagian Impor Laporan ke Semua Menu */}
        <div className="bg-indigo-50/60 border border-indigo-200/80 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2.5 bg-white text-indigo-600 rounded-xl border border-indigo-100 shrink-0">
                <Upload className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-base text-slate-900">
                  Impor Laporan dari File (.xlsx / .csv / .json)
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Impor laporan massal ke seluruh 8 menu sekaligus dari file Excel Multi-Sheet atau Backup JSON, maupun per-menu dari file CSV/Excel. Data duplikat dilewati otomatis.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => downloadImportTemplateExcel(guruNama)}
              className="bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 px-3.5 py-2 rounded-xl font-bold text-xs flex items-center gap-2 shrink-0 transition-all"
            >
              <FileText className="w-4 h-4" /> Unduh Template Excel (.xlsx)
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            <div className="md:col-span-2">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Target Menu Impor
              </label>
              <select
                value={importTargetMode}
                onChange={e =>
                  setImportTargetMode(e.target.value as 'auto' | MenuKey)
                }
                className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="auto">
                  Otomatis Semua Menu (.xlsx Multi-Sheet / .json Backup)
                </option>
                {ALL_MENU_KEYS.map(key => (
                  <option key={key} value={key}>
                    Khusus Menu: {MENU_LABELS[key]} (.xlsx / .csv)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv,.json"
                onChange={handleSelectImportFile}
                className="hidden"
                id="bk-import-file-input"
              />
              <label
                htmlFor="bk-import-file-input"
                className={`w-full cursor-pointer px-4 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all ${
                  isParsingImport
                    ? 'bg-indigo-300 text-white'
                    : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm'
                }`}
              >
                <Upload className="w-4 h-4" />
                {isParsingImport ? 'Membaca File...' : 'Pilih & Baca File Laporan'}
              </label>
            </div>
          </div>

          {/* Pratinjau Hasil Parsing Impor */}
          {importPreview && (
            <div className="bg-white border border-indigo-200 rounded-xl p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h4 className="font-bold text-sm text-slate-900">
                    Pratinjau Impor: {importPreview.fileName}
                  </h4>
                  <p className="text-xs text-slate-500">
                    {totalPendingImportCount} data baru siap diimpor
                    {importPreview.newStudentsFromHint.length > 0 &&
                      ` (+${importPreview.newStudentsFromHint.length} siswa baru akan didaftarkan otomatis)`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setImportPreview(null)}
                  className="text-xs font-bold text-slate-400 hover:text-slate-600 px-2 py-1"
                >
                  Tutup
                </button>
              </div>

              {importPreview.warnings.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-lg p-3 text-xs space-y-1">
                  {importPreview.warnings.map((w, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                {ALL_MENU_KEYS.map(k => {
                  const readyCount = importPreview.items[k].length;
                  const skipCount = importPreview.duplicatesSkipped[k];
                  return (
                    <div
                      key={k}
                      className={`p-2.5 rounded-lg border ${
                        readyCount > 0
                          ? 'bg-emerald-50/70 border-emerald-200'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="font-bold text-slate-700">
                        {MENU_LABELS[k]}
                      </div>
                      <div className="text-slate-600 mt-1 tabular-nums">
                        Masuk: <strong>{readyCount}</strong>
                        {skipCount > 0 && (
                          <span className="text-slate-400"> • Lewat: {skipCount}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setImportPreview(null)}
                  disabled={isCommittingImport}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmImport}
                  disabled={isCommittingImport || totalPendingImportCount === 0}
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {isCommittingImport
                    ? 'Menyimpan ke Database...'
                    : `Konfirmasi & Impor (${totalPendingImportCount} Data)`}
                </button>
              </div>
            </div>
          )}

          {/* Ringkasan Impor Sukses Terakhir */}
          {importSuccess && !importPreview && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 text-xs text-emerald-900">
              <div className="font-bold mb-1">
                Ringkasan Impor Terakhir ({importSuccess.totalInserted} data tersimpan):
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {ALL_MENU_KEYS.filter(k => importSuccess.inserted[k] > 0).map(k => (
                  <span key={k}>
                    {MENU_LABELS[k]}: <strong>{importSuccess.inserted[k]}</strong>
                  </span>
                ))}
                {importSuccess.autoCreatedSiswa > 0 && (
                  <span>
                    Siswa Otomatis Terdaftar:{' '}
                    <strong>{importSuccess.autoCreatedSiswa}</strong>
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ================================================================= */}
      {/* MANAJEMEN AKUN PENGGUNA (WALI KELAS, PIMPINAN, GURU PIKET, BK)    */}
      {/* ================================================================= */}
      <div className="bg-white p-6 md:p-8 rounded-2xl shadow-xs border border-slate-200 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-bold text-xl text-slate-900">
                Manajemen Akun Pengguna
              </h2>
              <p className="text-xs text-slate-500">
                Kelola akun login &amp; hak akses untuk Guru BK, Seluruh Wali Kelas, Pimpinan Sekolah, dan Guru Piket.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={accountRoleFilter}
              onChange={e => setAccountRoleFilter(e.target.value as 'Semua' | UserRole)}
              className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="Semua">Semua Peran ({accounts.length})</option>
              <option value="guru_bk">Guru BK</option>
              <option value="wali_kelas">Wali Kelas</option>
              <option value="pimpinan">Pimpinan Sekolah</option>
              <option value="guru_piket">Guru Piket</option>
            </select>

            <button
              type="button"
              onClick={openAddAccount}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center gap-2 shadow-sm"
            >
              <Plus className="w-4 h-4" /> Tambah Akun
            </button>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="px-4 py-3">Nama Pengguna</th>
                <th className="px-4 py-3">Username</th>
                <th className="px-4 py-3">Peran &amp; Hak Akses</th>
                <th className="px-4 py-3">Cakupan Kelas</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedAccounts.map(acc => (
                <tr
                  key={acc.id}
                  className={`hover:bg-slate-50/80 transition-colors ${!acc.isActive ? 'opacity-60' : ''}`}
                >
                  <td className="px-4 py-3 font-bold text-slate-900">{acc.nama}</td>
                  <td className="px-4 py-3">
                    <code className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                      {acc.username}
                    </code>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${ROLE_BADGE_CLASSES[acc.role]}`}
                    >
                      <Shield className="w-3 h-3" />
                      {ROLE_LABELS[acc.role]}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-700">
                    {acc.role === 'wali_kelas' && acc.kelas
                      ? `Kelas ${acc.kelas}`
                      : acc.role === 'guru_piket'
                        ? 'Terlambat & Pelanggaran'
                        : 'Seluruh Sekolah'}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`inline-flex px-2.5 py-0.5 rounded-lg text-[11px] font-bold ${
                        acc.isActive
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-100 text-slate-500 border border-slate-200'
                      }`}
                    >
                      {acc.isActive ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditAccount(acc)}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 font-bold text-[11px] inline-flex items-center gap-1 transition-colors"
                        title="Edit Akun atau Reset Password"
                      >
                        <Edit2 className="w-3.5 h-3.5" /> Edit / Reset PW
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleAccountActive(acc)}
                        className={`p-1.5 rounded-lg transition-colors ${
                          acc.isActive
                            ? 'bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600'
                            : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                        }`}
                        title={acc.isActive ? 'Nonaktifkan Akun' : 'Aktifkan Akun'}
                      >
                        <Power className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {sortedAccounts.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    Belum ada akun pada filter ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ================================================================= */}
      {/* IDENTITAS GURU BK & PEMELIHARAAN CATATAN                           */}
      {/* ================================================================= */}
      <div className="grid md:grid-cols-2 gap-8">
        {/* Identitas Guru BK */}
        <div className="bg-white p-8 rounded-2xl shadow-xs border border-slate-200 space-y-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-xl text-slate-800">
                Identitas Guru BK
              </h2>
              <p className="text-xs text-slate-400">
                Guru Bimbingan Konseling utama sekolah
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">
                Nama Guru BK / Konselor
              </label>
              <input
                value={guruNama}
                onChange={e => setGuruNama(e.target.value)}
                placeholder="Jundi Jundulloh, S.Pd"
                className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all font-bold text-slate-800"
              />
              <p className="text-xs text-slate-400 mt-1 ml-1">
                Nama ini otomatis digunakan pada seluruh formulir konseling, home visit, dan laporan resmi.
              </p>
            </div>

            <button
              type="button"
              onClick={handleSaveSettings}
              disabled={isSaving}
              className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white py-3.5 rounded-xl font-bold shadow-lg shadow-indigo-100 transition-all flex items-center justify-center gap-2"
            >
              {isSaving ? 'Menyimpan...' : 'Perbarui Identitas Guru'}
            </button>
          </div>
        </div>

        {/* Pemeliharaan Catatan & Proteksi Siswa */}
        <div className="bg-white p-8 rounded-2xl shadow-xs border border-slate-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2.5 bg-rose-50 text-rose-600 rounded-xl">
                <Server className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-bold text-xl text-slate-800">
                  Pemeliharaan Catatan
                </h2>
                <p className="text-xs text-slate-400">
                  Reset histori aktivitas bimbingan
                </p>
              </div>
            </div>

            <div className="space-y-3 mb-6">
              <div className="bg-emerald-50/70 p-4 rounded-xl border border-emerald-100 flex items-center gap-3">
                <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                <div className="text-xs text-emerald-800 leading-tight">
                  <span className="font-bold">Proteksi Data Siswa:</span> Data{' '}
                  {siswa.length} siswa akan tetap aman dan tidak akan dihapus saat melakukan reset.
                </div>
              </div>

              <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Seluruh Catatan Layanan BK
                  </p>
                  <p className="text-2xl font-black text-slate-800 tabular-nums">
                    {totalCatatan}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">
                    Data Siswa Terdaftar
                  </p>
                  <p className="text-2xl font-black text-emerald-700 tabular-nums">
                    {siswa.length}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div>
            <button
              type="button"
              onClick={() => setIsDeleteDialogOpen(true)}
              disabled={totalCatatan === 0}
              className="w-full bg-rose-50 hover:bg-rose-100 text-rose-600 py-3.5 rounded-xl font-bold border border-rose-100 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Trash2 className="w-5 h-5" /> Hapus Seluruh Catatan (Tanpa Hapus Siswa)
            </button>
          </div>
        </div>
      </div>

      {/* Modal Cetak Rekap Semua Menu */}
      {showPrintRecap && (
        <AllMenusRecapPrintModal
          data={filteredData}
          guruNama={guruNama}
          periodeLabel={periodeLabel}
          includeSiswaTable={includeSiswaPrint}
          onClose={() => setShowPrintRecap(false)}
        />
      )}

      {/* Modal Dialog Konfirmasi Reset */}
      <AnimatePresence>
        {isDeleteDialogOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !isDeleting && setIsDeleteDialogOpen(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border border-slate-200"
            >
              <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-rose-50">
                <div className="flex items-center gap-3 text-rose-600">
                  <AlertTriangle className="w-6 h-6" />
                  <h3 className="font-black text-lg uppercase tracking-tight">
                    Konfirmasi Reset Catatan
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDeleteDialogOpen(false)}
                  disabled={isDeleting}
                  className="p-2 hover:bg-rose-100 rounded-full transition-colors text-rose-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-8 space-y-6">
                <div className="space-y-3">
                  <div className="bg-emerald-50 border border-emerald-200 p-3.5 rounded-2xl flex items-center gap-2.5 text-emerald-800 text-xs font-bold">
                    <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                    <span>
                      Data {siswa.length} Siswa TIDAK AKAN DIHAPUS. Hanya riwayat catatan yang dibersihkan.
                    </span>
                  </div>

                  <p className="text-slate-600 text-sm leading-relaxed">
                    Tindakan ini akan menghapus permanen sebanyak{' '}
                    <span className="font-bold text-rose-600">
                      {totalCatatan} catatan
                    </span>{' '}
                    (Konseling, Bimbingan Kelompok, Konsultasi, Koordinasi Ortu, Home Visit, Pelanggaran, dan Keterlambatan).
                  </p>
                </div>

                <div className="space-y-3">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block ml-1">
                    Ketik &quot;HAPUS&quot; untuk konfirmasi
                  </label>
                  <input
                    value={confirmText}
                    onChange={e => setConfirmText(e.target.value)}
                    placeholder="Ketik HAPUS di sini..."
                    className="w-full p-4 bg-slate-50 border-2 border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500 transition-all font-black text-center text-rose-600 tracking-widest"
                    autoFocus
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsDeleteDialogOpen(false)}
                    disabled={isDeleting}
                    className="flex-1 px-4 py-3.5 rounded-xl font-bold text-slate-500 bg-slate-100 hover:bg-slate-200 transition-all"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={clearActivityRecords}
                    disabled={confirmText !== 'HAPUS' || isDeleting}
                    className="flex-1 px-4 py-3.5 rounded-xl font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-lg shadow-rose-200 disabled:opacity-50 disabled:shadow-none transition-all flex items-center justify-center gap-2"
                  >
                    {isDeleting ? 'Mereset...' : 'Ya, Hapus Catatan'}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal Tambah / Edit Akun Pengguna */}
      {showAccountModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2.5">
                <KeyRound className="w-5 h-5 text-indigo-600" />
                <h3 className="font-bold text-lg text-slate-900">
                  {editingAccount ? 'Edit Akun & Reset Password' : 'Tambah Akun Pengguna Baru'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => !isSavingAccount && setShowAccountModal(false)}
                className="p-2 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-200 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAccount} className="p-6 space-y-4">
              {accError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold">
                  {accError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Nama Lengkap &amp; Gelar *
                </label>
                <input
                  value={accNama}
                  onChange={e => setAccNama(e.target.value)}
                  placeholder="Contoh: Wali Kelas X-1 / Kepala Sekolah"
                  required
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Username Login *
                  </label>
                  <input
                    value={accUsername}
                    onChange={e => setAccUsername(e.target.value)}
                    placeholder="Contoh: walas.x1"
                    required
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Peran / Role *
                  </label>
                  <select
                    value={accRole}
                    onChange={e => setAccRole(e.target.value as UserRole)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="wali_kelas">Wali Kelas</option>
                    <option value="pimpinan">Pimpinan Sekolah</option>
                    <option value="guru_piket">Guru Piket</option>
                    <option value="guru_bk">Guru BK (Admin)</option>
                  </select>
                </div>
              </div>

              {accRole === 'wali_kelas' && (
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Kelas Binaan (Terkunci untuk Wali Kelas) *
                  </label>
                  <select
                    value={accKelas}
                    onChange={e => setAccKelas(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {availableClasses.map(k => (
                      <option key={k} value={k}>
                        Kelas {k}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {editingAccount ? 'Password Baru (Opsional)' : 'Password *'}
                </label>
                <input
                  type="password"
                  value={accPassword}
                  onChange={e => setAccPassword(e.target.value)}
                  placeholder={
                    editingAccount
                      ? 'Kosongkan jika tidak mengubah password'
                      : 'Minimal 4 karakter'
                  }
                  minLength={editingAccount ? undefined : 4}
                  required={!editingAccount}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={accIsActive}
                  onChange={e => setAccIsActive(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                Akun aktif dan diizinkan masuk ke aplikasi
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAccountModal(false)}
                  disabled={isSavingAccount}
                  className="px-4 py-2.5 rounded-xl font-bold text-xs text-slate-600 bg-slate-100 hover:bg-slate-200"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingAccount}
                  className="px-5 py-2.5 rounded-xl font-bold text-xs text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {isSavingAccount ? 'Menyimpan...' : 'Simpan Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
