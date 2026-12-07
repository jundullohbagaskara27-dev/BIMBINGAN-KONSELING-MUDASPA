import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  CheckCheck,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileWarning,
  Filter,
  MessageSquareReply,
  Plus,
  Printer,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  User,
  X
} from 'lucide-react';
import {
  AppUser,
  DAFTAR_KELAS_MUDASPA,
  LaporanWaliKelas,
  LaporanWaliKelasKategori,
  LaporanWaliKelasPrioritas,
  LaporanWaliKelasStatus,
  RolePermissions,
  Settings,
  Siswa
} from '../types.ts';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
  writeBatch
} from 'firebase/firestore';
import { db, OperationType, handleFirestoreError } from '../lib/firebase.ts';
import { format } from 'date-fns';
import { id as idID } from 'date-fns/locale';
import PrintReportModal from './PrintReportModal.tsx';

interface LaporanWaliKelasViewProps {
  laporan: LaporanWaliKelas[];
  siswa: Siswa[];
  settings: Settings;
  currentUser: AppUser;
  permissions?: RolePermissions;
}

const KATEGORI_OPTIONS: LaporanWaliKelasKategori[] = [
  'Konseling',
  'Akademik & Belajar',
  'Kedisiplinan & Perilaku',
  'Sosial & Emosional',
  'Keluarga & Ekonomi',
  'Kehadiran / Absensi',
  'Lainnya'
];

const PRIORITAS_OPTIONS: LaporanWaliKelasPrioritas[] = [
  'Normal',
  'Perlu Perhatian',
  'Mendesak'
];

const TINDAKAN_BK_OPTIONS = [
  'Konseling Individu',
  'Konsultasi',
  'Koordinasi Orang Tua',
  'Home Visit',
  'Bimbingan Kelompok',
  'Pemantauan Berkala',
  'Lainnya'
];

const PRIORITAS_BADGE: Record<LaporanWaliKelasPrioritas, string> = {
  Normal: 'bg-slate-100 text-slate-700 border-slate-200',
  'Perlu Perhatian': 'bg-amber-50 text-amber-800 border-amber-200',
  Mendesak: 'bg-rose-50 text-rose-700 border-rose-200'
};

const STATUS_BADGE: Record<LaporanWaliKelasStatus, string> = {
  'Menunggu Guru BK': 'bg-amber-50 text-amber-800 border-amber-200',
  'Sedang Ditindaklanjuti': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Selesai Ditindaklanjuti': 'bg-emerald-50 text-emerald-700 border-emerald-200'
};

export default function LaporanWaliKelasView({
  laporan,
  siswa,
  settings,
  currentUser,
  permissions
}: LaporanWaliKelasViewProps) {
  const isGuruBk = currentUser.role === 'guru_bk';
  const isWaliKelas = currentUser.role === 'wali_kelas';
  const assignedKelas = permissions?.assignedKelas;

  const canCreate = permissions ? permissions.canCreate : true;
  const canDelete = permissions ? permissions.canDelete : true;
  const canPrint = permissions ? permissions.canPrint : true;

  const activeGuruBk =
    settings.guru_nama || settings.guru1_nama || 'Jundi Jundulloh, S.Pd';

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [filterKelas, setFilterKelas] = useState('Semua');
  const [filterStatus, setFilterStatus] = useState<'Semua' | LaporanWaliKelasStatus>('Semua');
  const [filterPrioritas, setFilterPrioritas] = useState<'Semua' | LaporanWaliKelasPrioritas>('Semua');
  const [onlyUnreadNotif, setOnlyUnreadNotif] = useState(false);

  // Banner Notice
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Create Modal (Wali Kelas / Guru BK)
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formKelasFilter, setFormKelasFilter] = useState(assignedKelas || 'Semua');
  const [siswaId, setSiswaId] = useState('');
  const [tanggal, setTanggal] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [kategori, setKategori] = useState<LaporanWaliKelasKategori>('Konseling');
  const [prioritas, setPrioritas] = useState<LaporanWaliKelasPrioritas>('Perlu Perhatian');
  const [judul, setJudul] = useState('');
  const [uraianLaporan, setUraianLaporan] = useState('');
  const [rekomendasiWaliKelas, setRekomendasiWaliKelas] = useState('');
  const [pelaporNama, setPelaporNama] = useState(
    isWaliKelas && assignedKelas
      ? `${currentUser.nama} (Wali Kelas ${assignedKelas})`
      : currentUser.nama
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Guru BK Action / Response Modal
  const [actionItem, setActionItem] = useState<LaporanWaliKelas | null>(null);
  const [actionStatus, setActionStatus] =
    useState<LaporanWaliKelasStatus>('Sedang Ditindaklanjuti');
  const [actionJenis, setActionJenis] = useState(TINDAKAN_BK_OPTIONS[0]);
  const [actionTanggal, setActionTanggal] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [actionCatatan, setActionCatatan] = useState('');
  const [actionPelaksana, setActionPelaksana] = useState(activeGuruBk);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSavingAction, setIsSavingAction] = useState(false);

  // Delete & Print Modals
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [printItem, setPrintItem] = useState<LaporanWaliKelas | null>(null);
  const [showRecapPrint, setShowRecapPrint] = useState(false);

  const classes = useMemo(
    () =>
      Array.from(new Set([...DAFTAR_KELAS_MUDASPA, ...siswa.map((s) => s.kelas)]))
        .filter(Boolean)
        .sort(),
    [siswa]
  );

  const siswaMap = useMemo(() => new Map(siswa.map((s) => [s.id, s])), [siswa]);

  // Notification counts
  const unreadForGuruBk = useMemo(
    () => laporan.filter((l) => !l.dibacaGuruBk),
    [laporan]
  );

  const unreadForWaliKelas = useMemo(
    () => laporan.filter((l) => l.notifikasiWaliKelas),
    [laporan]
  );

  const activeUnreadCount = isGuruBk
    ? unreadForGuruBk.length
    : isWaliKelas
      ? unreadForWaliKelas.length
      : 0;

  // Stats
  const stats = useMemo(() => {
    const menunggu = laporan.filter((l) => l.status === 'Menunggu Guru BK').length;
    const proses = laporan.filter((l) => l.status === 'Sedang Ditindaklanjuti').length;
    const selesai = laporan.filter((l) => l.status === 'Selesai Ditindaklanjuti').length;
    return { total: laporan.length, menunggu, proses, selesai };
  }, [laporan]);

  const filteredLaporan = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return [...laporan]
      .filter((item) => {
        if (!assignedKelas && filterKelas !== 'Semua' && item.kelas !== filterKelas) {
          return false;
        }
        if (filterStatus !== 'Semua' && item.status !== filterStatus) {
          return false;
        }
        if (filterPrioritas !== 'Semua' && item.prioritas !== filterPrioritas) {
          return false;
        }
        if (onlyUnreadNotif) {
          if (isGuruBk && item.dibacaGuruBk) return false;
          if (isWaliKelas && !item.notifikasiWaliKelas) return false;
        }
        if (q) {
          const sName = (siswaMap.get(item.siswaId)?.nama || item.siswaNama || '').toLowerCase();
          const match =
            sName.includes(q) ||
            item.kelas.toLowerCase().includes(q) ||
            item.judul.toLowerCase().includes(q) ||
            item.uraianLaporan.toLowerCase().includes(q) ||
            item.pelaporNama.toLowerCase().includes(q) ||
            (item.tindakanGuruBk || '').toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Put unread notifications on top first, then sort by date descending
        if (isGuruBk && a.dibacaGuruBk !== b.dibacaGuruBk) {
          return a.dibacaGuruBk ? 1 : -1;
        }
        if (isWaliKelas && a.notifikasiWaliKelas !== b.notifikasiWaliKelas) {
          return a.notifikasiWaliKelas ? -1 : 1;
        }
        return (b.tanggal || '').localeCompare(a.tanggal || '') ||
          (b.createdAt || '').localeCompare(a.createdAt || '');
      });
  }, [
    laporan,
    assignedKelas,
    filterKelas,
    filterStatus,
    filterPrioritas,
    onlyUnreadNotif,
    searchTerm,
    siswaMap,
    isGuruBk,
    isWaliKelas
  ]);

  const formSiswaList = useMemo(() => {
    return [...siswa]
      .filter((s) => formKelasFilter === 'Semua' || s.kelas === formKelasFilter)
      .sort((a, b) => a.kelas.localeCompare(b.kelas) || a.nama.localeCompare(b.nama));
  }, [siswa, formKelasFilter]);

  const formatTgl = (tgl?: string) => {
    if (!tgl) return '-';
    try {
      return format(new Date(tgl), 'dd MMM yyyy', { locale: idID });
    } catch {
      return tgl;
    }
  };

  const resetCreateForm = () => {
    setFormKelasFilter(assignedKelas || 'Semua');
    setSiswaId('');
    setTanggal(format(new Date(), 'yyyy-MM-dd'));
    setKategori('Konseling');
    setPrioritas('Perlu Perhatian');
    setJudul('');
    setUraianLaporan('');
    setRekomendasiWaliKelas('');
    setPelaporNama(
      isWaliKelas && assignedKelas
        ? `${currentUser.nama} (Wali Kelas ${assignedKelas})`
        : currentUser.nama
    );
    setFormError(null);
    setShowCreateModal(false);
  };

  const handleCreateLaporan = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!siswaId || !tanggal || !judul.trim() || !uraianLaporan.trim()) {
      setFormError('Siswa, tanggal, judul laporan, dan uraian permasalahan wajib diisi.');
      return;
    }

    const selectedSiswa = siswaMap.get(siswaId);
    if (!selectedSiswa) {
      setFormError('Data siswa tidak ditemukan.');
      return;
    }

    setIsSubmitting(true);
    try {
      const nowIso = new Date().toISOString();
      await addDoc(collection(db, 'laporanwalikelas'), {
        siswaId: selectedSiswa.id,
        siswaNama: selectedSiswa.nama,
        kelas: selectedSiswa.kelas,
        tanggal,
        kategori,
        prioritas,
        judul: judul.trim(),
        uraianLaporan: uraianLaporan.trim(),
        rekomendasiWaliKelas: rekomendasiWaliKelas.trim(),
        pelaporNama: pelaporNama.trim() || currentUser.nama,
        pelaporUsername: currentUser.username,
        status: 'Menunggu Guru BK' as LaporanWaliKelasStatus,
        dibacaGuruBk: isGuruBk,
        notifikasiWaliKelas: false,
        createdAt: nowIso,
        updatedAt: nowIso,
        serverCreatedAt: serverTimestamp()
      });

      resetCreateForm();
      setNotice({
        type: 'success',
        text: isWaliKelas
          ? 'Laporan berhasil dikirim ke Guru BK dan notifikasi telah diteruskan.'
          : 'Laporan berhasil ditambahkan.'
      });
    } catch (error) {
      setFormError(
        'Gagal mengirim laporan: ' + (error instanceof Error ? error.message : String(error))
      );
      handleFirestoreError(error, OperationType.WRITE, 'laporanwalikelas');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openActionModal = (item: LaporanWaliKelas) => {
    setActionItem(item);
    setActionStatus(
      item.status === 'Menunggu Guru BK' ? 'Sedang Ditindaklanjuti' : item.status
    );
    setActionJenis(item.jenisTindakan || TINDAKAN_BK_OPTIONS[0]);
    setActionTanggal(item.tanggalTindakan || format(new Date(), 'yyyy-MM-dd'));
    setActionCatatan(item.tindakanGuruBk || '');
    setActionPelaksana(item.ditindakOleh || activeGuruBk);
    setActionError(null);
  };

  const handleSaveAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionItem) return;
    setActionError(null);

    if (!actionCatatan.trim()) {
      setActionError('Uraian tindakan atau balasan Guru BK wajib diisi.');
      return;
    }

    setIsSavingAction(true);
    try {
      await updateDoc(doc(db, 'laporanwalikelas', actionItem.id), {
        status: actionStatus,
        jenisTindakan: actionJenis,
        tanggalTindakan: actionTanggal || format(new Date(), 'yyyy-MM-dd'),
        tindakanGuruBk: actionCatatan.trim(),
        ditindakOleh: actionPelaksana.trim() || activeGuruBk,
        dibacaGuruBk: true,
        notifikasiWaliKelas: true,
        updatedAt: new Date().toISOString()
      });

      const targetKelas = actionItem.kelas;
      setActionItem(null);
      setNotice({
        type: 'success',
        text: `Tindakan Guru BK disimpan. Notifikasi balasan telah dikirim ke Wali Kelas ${targetKelas}.`
      });
    } catch (error) {
      setActionError(
        'Gagal menyimpan tindakan: ' + (error instanceof Error ? error.message : String(error))
      );
      handleFirestoreError(error, OperationType.UPDATE, `laporanwalikelas/${actionItem.id}`);
    } finally {
      setIsSavingAction(false);
    }
  };

  const handleMarkGuruBkRead = async (item: LaporanWaliKelas) => {
    try {
      await updateDoc(doc(db, 'laporanwalikelas', item.id), {
        dibacaGuruBk: true,
        updatedAt: new Date().toISOString()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `laporanwalikelas/${item.id}`);
    }
  };

  const handleAcknowledgeWaliKelas = async (item: LaporanWaliKelas) => {
    try {
      await updateDoc(doc(db, 'laporanwalikelas', item.id), {
        notifikasiWaliKelas: false,
        updatedAt: new Date().toISOString()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `laporanwalikelas/${item.id}`);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      const targets = isGuruBk ? unreadForGuruBk : isWaliKelas ? unreadForWaliKelas : [];
      if (targets.length === 0) return;

      const batch = writeBatch(db);
      const nowIso = new Date().toISOString();
      targets.forEach((item) => {
        const ref = doc(db, 'laporanwalikelas', item.id);
        if (isGuruBk) {
          batch.update(ref, { dibacaGuruBk: true, updatedAt: nowIso });
        } else if (isWaliKelas) {
          batch.update(ref, { notifikasiWaliKelas: false, updatedAt: nowIso });
        }
      });
      await batch.commit();
      setOnlyUnreadNotif(false);
      setNotice({
        type: 'success',
        text: isGuruBk
          ? 'Semua laporan masuk ditandai sudah dibaca.'
          : 'Semua notifikasi balasan dari Guru BK ditandai sudah dibaca.'
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'laporanwalikelas');
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setIsDeleting(true);
    try {
      await deleteDoc(doc(db, 'laporanwalikelas', deleteId));
      setDeleteId(null);
      setNotice({
        type: 'success',
        text: 'Laporan wali kelas berhasil dihapus.'
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `laporanwalikelas/${deleteId}`);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
              Laporan Wali Kelas ke Guru BK
            </h1>
            {assignedKelas && (
              <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-bold">
                Kelas {assignedKelas}
              </span>
            )}
          </div>
          <p className="text-slate-500 text-sm mt-1">
            {isGuruBk
              ? 'Pantau laporan atau rujukan siswa dari seluruh Wali Kelas dan kirimkan balasan tindakan BK.'
              : isWaliKelas
                ? `Laporkan siswa Kelas ${assignedKelas || ''} yang membutuhkan pendampingan BK dan pantau balasan tindakan dari Guru BK.`
                : 'Rekapitulasi laporan rujukan Wali Kelas serta progres tindakan oleh Guru BK.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canPrint && (
            <button
              type="button"
              onClick={() => setShowRecapPrint(true)}
              className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 px-4 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 shadow-xs"
            >
              <Printer className="w-4 h-4 text-indigo-600" /> Cetak Rekap
            </button>
          )}
          {canCreate && (
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 shadow-lg shadow-indigo-100"
            >
              <Plus className="w-5 h-5" />
              {isWaliKelas ? 'Kirim Laporan ke Guru BK' : 'Tambah Laporan'}
            </button>
          )}
        </div>
      </div>

      {/* Inline Feedback Banner */}
      {notice && (
        <div
          className={`px-4 py-3 rounded-2xl border flex items-center justify-between gap-3 text-xs font-semibold ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="p-1 rounded-lg hover:bg-black/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Two-way Notification Callout Banner */}
      {isGuruBk && unreadForGuruBk.length > 0 && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="p-2.5 bg-amber-500 text-white rounded-xl shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-sm text-amber-950">
                Notifikasi Masuk: {unreadForGuruBk.length} Laporan Baru dari Wali Kelas
              </h2>
              <p className="text-xs text-amber-800 mt-0.5">
                Klik &quot;Beri Tindakan&quot; pada laporan di bawah untuk membalas dan otomatis mengirim notifikasi balik ke Wali Kelas terkait.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setOnlyUnreadNotif((prev) => !prev)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                onlyUnreadNotif
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-white text-amber-900 border-amber-300 hover:bg-amber-100'
              }`}
            >
              {onlyUnreadNotif ? 'Tampilkan Semua' : 'Filter Belum Dibaca'}
            </button>
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-900 hover:bg-amber-950 text-white flex items-center gap-1.5 transition-all"
            >
              <CheckCheck className="w-4 h-4" /> Tandai Semua Dibaca
            </button>
          </div>
        </div>
      )}

      {isWaliKelas && unreadForWaliKelas.length > 0 && (
        <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="p-2.5 bg-emerald-600 text-white rounded-xl shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-sm text-emerald-950">
                Notifikasi Balasan Guru BK: {unreadForWaliKelas.length} Laporan Sudah Ditindaklanjuti
              </h2>
              <p className="text-xs text-emerald-800 mt-0.5">
                Guru BK telah memberikan respon/tindakan untuk siswa Kelas {assignedKelas}. Periksa detail tindakan pada kartu bertanda hijau di bawah.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setOnlyUnreadNotif((prev) => !prev)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                onlyUnreadNotif
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white text-emerald-900 border-emerald-300 hover:bg-emerald-100'
              }`}
            >
              {onlyUnreadNotif ? 'Tampilkan Semua' : 'Lihat Balasan Baru'}
            </button>
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-800 hover:bg-emerald-900 text-white flex items-center gap-1.5 transition-all"
            >
              <CheckCheck className="w-4 h-4" /> Tandai Semua Sudah Dibaca
            </button>
          </div>
        </div>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Total Laporan
            </span>
            <FileWarning className="w-5 h-5 text-indigo-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2 tabular-nums">
            {stats.total}
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Menunggu Guru BK
            </span>
            <Clock className="w-5 h-5 text-amber-600" />
          </div>
          <p className="text-2xl font-black text-amber-700 mt-2 tabular-nums">
            {stats.menunggu}
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Ditindaklanjuti
            </span>
            <ClipboardCheck className="w-5 h-5 text-indigo-600" />
          </div>
          <p className="text-2xl font-black text-indigo-700 mt-2 tabular-nums">
            {stats.proses}
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Selesai Ditangani
            </span>
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-emerald-700 mt-2 tabular-nums">
            {stats.selesai}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-600 uppercase tracking-wider">
            <Filter className="w-4 h-4 text-indigo-600" />
            Filter Laporan ({filteredLaporan.length})
          </div>
          {(isGuruBk || isWaliKelas) && (
            <button
              type="button"
              onClick={() => setOnlyUnreadNotif((prev) => !prev)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 transition-all ${
                onlyUnreadNotif
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
              {isGuruBk
                ? `Belum Dibaca (${unreadForGuruBk.length})`
                : `Notifikasi Baru (${unreadForWaliKelas.length})`}
            </button>
          )}
        </div>

        <div
          className={`grid grid-cols-1 sm:grid-cols-2 ${
            assignedKelas ? 'lg:grid-cols-3' : 'lg:grid-cols-4'
          } gap-3`}
        >
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari siswa, judul, atau isi laporan..."
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {!assignedKelas && (
            <select
              value={filterKelas}
              onChange={(e) => setFilterKelas(e.target.value)}
              className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="Semua">Semua Kelas</option>
              {classes.map((k) => (
                <option key={k} value={k}>
                  Kelas {k}
                </option>
              ))}
            </select>
          )}

          <select
            value={filterStatus}
            onChange={(e) =>
              setFilterStatus(e.target.value as 'Semua' | LaporanWaliKelasStatus)
            }
            className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="Semua">Semua Status Penanganan</option>
            <option value="Menunggu Guru BK">Menunggu Guru BK</option>
            <option value="Sedang Ditindaklanjuti">Sedang Ditindaklanjuti</option>
            <option value="Selesai Ditindaklanjuti">Selesai Ditindaklanjuti</option>
          </select>

          <select
            value={filterPrioritas}
            onChange={(e) =>
              setFilterPrioritas(e.target.value as 'Semua' | LaporanWaliKelasPrioritas)
            }
            className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="Semua">Semua Tingkat Prioritas</option>
            {PRIORITAS_OPTIONS.map((p) => (
              <option key={p} value={p}>
                Prioritas: {p}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* List Laporan */}
      <div className="space-y-4">
        {filteredLaporan.map((item) => {
          const s = siswaMap.get(item.siswaId);
          const displayNama = s?.nama || item.siswaNama;
          const isNewForBk = isGuruBk && !item.dibacaGuruBk;
          const isNewForWalas = isWaliKelas && item.notifikasiWaliKelas;

          return (
            <div
              key={item.id}
              className={`bg-white p-5 md:p-6 rounded-2xl shadow-xs transition-all space-y-4 border-2 ${
                isNewForBk
                  ? 'border-amber-400 ring-2 ring-amber-100'
                  : isNewForWalas
                    ? 'border-emerald-400 ring-2 ring-emerald-100'
                    : 'border-slate-200'
              }`}
            >
              {/* Card Header */}
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {isNewForBk && (
                      <span className="px-2.5 py-0.5 rounded-lg bg-amber-500 text-white text-[11px] font-bold inline-flex items-center gap-1">
                        <BellRing className="w-3 h-3" /> Laporan Baru Masuk
                      </span>
                    )}
                    {isNewForWalas && (
                      <span className="px-2.5 py-0.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold inline-flex items-center gap-1">
                        <BellRing className="w-3 h-3" /> Tindakan Baru dari Guru BK
                      </span>
                    )}
                    <span className="font-bold text-base text-slate-900">
                      {displayNama}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold">
                      Kelas {item.kelas}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-lg border text-xs font-bold ${
                        PRIORITAS_BADGE[item.prioritas]
                      }`}
                    >
                      {item.prioritas === 'Mendesak' && (
                        <ShieldAlert className="w-3 h-3 inline mr-1 -mt-0.5" />
                      )}
                      {item.prioritas}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-lg border text-xs font-bold ${
                        STATUS_BADGE[item.status]
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span className="font-semibold text-indigo-700">
                      Kategori: {item.kategori}
                    </span>
                    <span>Tanggal: {formatTgl(item.tanggal)}</span>
                    <span className="inline-flex items-center gap-1">
                      <User className="w-3.5 h-3.5" /> Pelapor: {item.pelaporNama}
                    </span>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {isGuruBk && (
                    <button
                      type="button"
                      onClick={() => openActionModal(item)}
                      className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all"
                    >
                      <MessageSquareReply className="w-4 h-4" />
                      {item.tindakanGuruBk ? 'Update Tindakan' : 'Beri Tindakan'}
                    </button>
                  )}

                  {isNewForBk && (
                    <button
                      type="button"
                      onClick={() => handleMarkGuruBkRead(item)}
                      className="px-3 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold flex items-center gap-1 transition-all"
                    >
                      <CheckCheck className="w-3.5 h-3.5" /> Tandai Dibaca
                    </button>
                  )}

                  {isNewForWalas && (
                    <button
                      type="button"
                      onClick={() => handleAcknowledgeWaliKelas(item)}
                      className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-all"
                    >
                      <CheckCheck className="w-3.5 h-3.5" /> Tandai Sudah Dibaca
                    </button>
                  )}

                  {canPrint && (
                    <button
                      type="button"
                      onClick={() => setPrintItem(item)}
                      className="p-2 rounded-xl bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 transition-all"
                      title="Cetak Surat Laporan & Tindakan"
                    >
                      <Printer className="w-4 h-4" />
                    </button>
                  )}

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => setDeleteId(item.id)}
                      className="p-2 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 transition-all"
                      title="Hapus Laporan"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Isi Laporan Wali Kelas */}
              <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-2">
                <div className="text-sm font-bold text-slate-900">{item.judul}</div>
                <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {item.uraianLaporan}
                </p>
                {item.rekomendasiWaliKelas && (
                  <div className="pt-2 border-t border-slate-200/70 text-xs text-slate-600">
                    <strong className="text-slate-800">Usulan / Harapan Wali Kelas:</strong>{' '}
                    {item.rekomendasiWaliKelas}
                  </div>
                )}
              </div>

              {/* Tindakan / Balasan Guru BK */}
              {item.tindakanGuruBk ? (
                <div
                  className={`rounded-xl p-4 border space-y-1.5 ${
                    isNewForWalas
                      ? 'bg-emerald-50 border-emerald-300'
                      : 'bg-indigo-50/60 border-indigo-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                      <ClipboardCheck className="w-4 h-4 text-emerald-600" />
                      Tindakan Guru BK ({item.jenisTindakan || 'Penanganan BK'})
                    </span>
                    <span className="text-[11px] font-semibold text-slate-600">
                      {formatTgl(item.tanggalTindakan)} • Oleh: {item.ditindakOleh || activeGuruBk}
                    </span>
                  </div>
                  <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-wrap">
                    {item.tindakanGuruBk}
                  </p>
                </div>
              ) : (
                <div className="text-xs text-slate-400 italic flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  Menunggu respon dan tindakan dari Guru BK.
                </div>
              )}
            </div>
          );
        })}

        {filteredLaporan.length === 0 && (
          <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-2">
            <Bell className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-500">
              {activeUnreadCount > 0 && onlyUnreadNotif
                ? 'Tidak ada notifikasi belum dibaca pada filter ini.'
                : 'Belum ada laporan Wali Kelas kepada Guru BK.'}
            </p>
            {canCreate && (
              <p className="text-xs text-slate-400">
                Klik tombol &quot;{isWaliKelas ? 'Kirim Laporan ke Guru BK' : 'Tambah Laporan'}&quot; untuk membuat laporan baru.
              </p>
            )}
          </div>
        )}
      </div>

      {/* MODAL KIRIM LAPORAN KE GURU BK */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2.5">
                <Send className="w-5 h-5 text-indigo-600" />
                <h2 className="font-bold text-lg text-slate-900">
                  Kirim Laporan Wali Kelas ke Guru BK
                </h2>
              </div>
              <button
                type="button"
                onClick={resetCreateForm}
                className="p-2 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-200 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateLaporan} className="p-6 overflow-y-auto space-y-4">
              {formError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold">
                  {formError}
                </div>
              )}

              <div
                className={`grid grid-cols-1 ${assignedKelas ? '' : 'md:grid-cols-3'} gap-3`}
              >
                {!assignedKelas && (
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      Filter Kelas
                    </label>
                    <select
                      value={formKelasFilter}
                      onChange={(e) => setFormKelasFilter(e.target.value)}
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="Semua">Semua Kelas</option>
                      {classes.map((k) => (
                        <option key={k} value={k}>
                          Kelas {k}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className={assignedKelas ? '' : 'md:col-span-2'}>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Nama Siswa *
                  </label>
                  <select
                    value={siswaId}
                    onChange={(e) => setSiswaId(e.target.value)}
                    required
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">-- Pilih Siswa --</option>
                    {formSiswaList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nama} ({s.kelas})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Tanggal Laporan *
                  </label>
                  <input
                    type="date"
                    value={tanggal}
                    onChange={(e) => setTanggal(e.target.value)}
                    required
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Kategori Masalah *
                  </label>
                  <select
                    value={kategori}
                    onChange={(e) =>
                      setKategori(e.target.value as LaporanWaliKelasKategori)
                    }
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {KATEGORI_OPTIONS.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Tingkat Prioritas *
                  </label>
                  <select
                    value={prioritas}
                    onChange={(e) =>
                      setPrioritas(e.target.value as LaporanWaliKelasPrioritas)
                    }
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {PRIORITAS_OPTIONS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Judul / Pokok Permasalahan *
                </label>
                <input
                  value={judul}
                  onChange={(e) => setJudul(e.target.value)}
                  required
                  placeholder="Contoh: Siswa sering tidak masuk tanpa keterangan 3 hari berturut-turut"
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Uraian Lengkap Laporan untuk Guru BK *
                </label>
                <textarea
                  value={uraianLaporan}
                  onChange={(e) => setUraianLaporan(e.target.value)}
                  rows={4}
                  required
                  placeholder="Jelaskan kronologi, gejala yang diamati di kelas, serta upaya awal yang sudah dilakukan wali kelas..."
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Usulan Tindakan BK (Opsional)
                  </label>
                  <input
                    value={rekomendasiWaliKelas}
                    onChange={(e) => setRekomendasiWaliKelas(e.target.value)}
                    placeholder="Contoh: Mohon konseling individu / home visit"
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Nama Pelapor
                  </label>
                  <input
                    value={pelaporNama}
                    onChange={(e) => setPelaporNama(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={resetCreateForm}
                  className="px-5 py-2.5 rounded-xl font-bold text-xs text-slate-600 bg-slate-100 hover:bg-slate-200"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-xl font-bold text-xs text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 flex items-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  {isSubmitting ? 'Mengirim...' : 'Kirim Laporan ke Guru BK'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL TINDAKAN / BALASAN GURU BK */}
      {actionItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-indigo-50/70">
              <div className="flex items-center gap-2.5">
                <MessageSquareReply className="w-5 h-5 text-indigo-600" />
                <div>
                  <h2 className="font-bold text-base text-slate-900">
                    Tindak Lanjut &amp; Balasan Guru BK
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    {siswaMap.get(actionItem.siswaId)?.nama || actionItem.siswaNama} • Kelas{' '}
                    {actionItem.kelas}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !isSavingAction && setActionItem(null)}
                className="p-2 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-200 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAction} className="p-6 overflow-y-auto space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs space-y-1">
                <div className="font-bold text-slate-800">{actionItem.judul}</div>
                <p className="text-slate-600 whitespace-pre-wrap">{actionItem.uraianLaporan}</p>
                <div className="text-[11px] text-slate-400 pt-1">
                  Pelapor: {actionItem.pelaporNama} ({formatTgl(actionItem.tanggal)})
                </div>
              </div>

              {actionError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold">
                  {actionError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Status Penanganan *
                  </label>
                  <select
                    value={actionStatus}
                    onChange={(e) =>
                      setActionStatus(e.target.value as LaporanWaliKelasStatus)
                    }
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="Sedang Ditindaklanjuti">Sedang Ditindaklanjuti</option>
                    <option value="Selesai Ditindaklanjuti">Selesai Ditindaklanjuti</option>
                    <option value="Menunggu Guru BK">Menunggu Guru BK</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Jenis Tindakan BK *
                  </label>
                  <select
                    value={actionJenis}
                    onChange={(e) => setActionJenis(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {TINDAKAN_BK_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Tanggal Tindakan *
                  </label>
                  <input
                    type="date"
                    value={actionTanggal}
                    onChange={(e) => setActionTanggal(e.target.value)}
                    required
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Guru BK Pelaksana
                  </label>
                  <input
                    value={actionPelaksana}
                    onChange={(e) => setActionPelaksana(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Uraian Tindakan &amp; Pesan Balasan untuk Wali Kelas *
                </label>
                <textarea
                  value={actionCatatan}
                  onChange={(e) => setActionCatatan(e.target.value)}
                  rows={4}
                  required
                  placeholder="Tuliskan tindakan yang telah/sedang dilakukan Guru BK serta arahan kolaborasi untuk Wali Kelas..."
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-[11px] text-emerald-800 font-medium">
                Menyimpan tindakan ini akan otomatis mengirim notifikasi kembali ke akun Wali Kelas{' '}
                <strong>{actionItem.kelas}</strong>.
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setActionItem(null)}
                  disabled={isSavingAction}
                  className="px-5 py-2.5 rounded-xl font-bold text-xs text-slate-600 bg-slate-100 hover:bg-slate-200"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingAction}
                  className="px-6 py-2.5 rounded-xl font-bold text-xs text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {isSavingAction ? 'Menyimpan...' : 'Simpan & Notifikasi Wali Kelas'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS */}
      {deleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl p-6 space-y-4 border border-slate-200">
            <h3 className="font-bold text-lg text-slate-900">Hapus Laporan?</h3>
            <p className="text-xs text-slate-600">
              Laporan wali kelas ini akan dihapus secara permanen dari database.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteId(null)}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700"
              >
                {isDeleting ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PRINT: 1 LAPORAN WALI KELAS */}
      {printItem && (
        <PrintReportModal
          title={`Cetak Laporan Wali Kelas - ${
            siswaMap.get(printItem.siswaId)?.nama || printItem.siswaNama
          }`}
          reportHeading="LAPORAN RUJUKAN WALI KELAS & TINDAK LANJUT BK"
          defaultNomor=".../BK-SMAM/LWK/2026"
          defaultTanggal={printItem.tanggal}
          guruNama={printItem.ditindakOleh || activeGuruBk}
          leftSignature={{
            label: `Wali Kelas ${printItem.kelas}`,
            name: printItem.pelaporNama
          }}
          onClose={() => setPrintItem(null)}
        >
          <table className="w-full border-collapse border border-slate-400 text-xs">
            <tbody>
              <tr>
                <td className="border border-slate-400 px-3 py-1.5 font-bold bg-slate-50 w-44">
                  Nama Siswa
                </td>
                <td className="border border-slate-400 px-3 py-1.5">
                  {siswaMap.get(printItem.siswaId)?.nama || printItem.siswaNama}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-400 px-3 py-1.5 font-bold bg-slate-50">
                  Kelas
                </td>
                <td className="border border-slate-400 px-3 py-1.5">{printItem.kelas}</td>
              </tr>
              <tr>
                <td className="border border-slate-400 px-3 py-1.5 font-bold bg-slate-50">
                  Tanggal Laporan
                </td>
                <td className="border border-slate-400 px-3 py-1.5">
                  {formatTgl(printItem.tanggal)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-400 px-3 py-1.5 font-bold bg-slate-50">
                  Kategori &amp; Prioritas
                </td>
                <td className="border border-slate-400 px-3 py-1.5">
                  {printItem.kategori} • Prioritas {printItem.prioritas}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-400 px-3 py-1.5 font-bold bg-slate-50">
                  Pokok Permasalahan
                </td>
                <td className="border border-slate-400 px-3 py-1.5 font-semibold">
                  {printItem.judul}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-400 px-3 py-2 font-bold bg-slate-50 align-top">
                  Uraian Wali Kelas
                </td>
                <td className="border border-slate-400 px-3 py-2 whitespace-pre-wrap">
                  {printItem.uraianLaporan}
                </td>
              </tr>
              {printItem.rekomendasiWaliKelas && (
                <tr>
                  <td className="border border-slate-400 px-3 py-1.5 font-bold bg-slate-50">
                    Usulan Wali Kelas
                  </td>
                  <td className="border border-slate-400 px-3 py-1.5">
                    {printItem.rekomendasiWaliKelas}
                  </td>
                </tr>
              )}
              <tr>
                <td className="border border-slate-400 px-3 py-1.5 font-bold bg-slate-50">
                  Status Penanganan BK
                </td>
                <td className="border border-slate-400 px-3 py-1.5 font-bold">
                  {printItem.status}
                  {printItem.jenisTindakan ? ` (${printItem.jenisTindakan})` : ''}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-400 px-3 py-2 font-bold bg-slate-50 align-top">
                  Tindakan Guru BK
                </td>
                <td className="border border-slate-400 px-3 py-2 whitespace-pre-wrap">
                  {printItem.tindakanGuruBk || 'Belum ada catatan tindakan.'}
                </td>
              </tr>
            </tbody>
          </table>
        </PrintReportModal>
      )}

      {/* PRINT: REKAP LAPORAN WALI KELAS */}
      {showRecapPrint && (
        <PrintReportModal
          title="Cetak Rekap Laporan Wali Kelas ke Guru BK"
          reportHeading="REKAPITULASI LAPORAN WALI KELAS & TINDAK LANJUT BK"
          defaultNomor=".../BK-SMAM/REKAP-LWK/2026"
          guruNama={activeGuruBk}
          leftSignature={{
            label: 'Mengetahui, Kepala Sekolah',
            placeholderLine: true
          }}
          onClose={() => setShowRecapPrint(false)}
        >
          <p className="text-xs text-slate-700">
            Cakupan:{' '}
            <strong>
              {assignedKelas
                ? `Kelas ${assignedKelas}`
                : filterKelas === 'Semua'
                  ? 'Semua Kelas'
                  : `Kelas ${filterKelas}`}
            </strong>{' '}
            • Total Laporan: <strong>{filteredLaporan.length}</strong>
          </p>
          <table className="w-full border-collapse border border-slate-400 text-[10px]">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-400 px-1.5 py-1 w-8 text-center">No</th>
                <th className="border border-slate-400 px-2 py-1 w-20 text-left">Tanggal</th>
                <th className="border border-slate-400 px-2 py-1 text-left">Siswa &amp; Kelas</th>
                <th className="border border-slate-400 px-2 py-1 text-left">
                  Laporan Wali Kelas
                </th>
                <th className="border border-slate-400 px-2 py-1 w-28 text-left">Status</th>
                <th className="border border-slate-400 px-2 py-1 text-left">
                  Tindakan Guru BK
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredLaporan.map((item, idx) => (
                <tr key={item.id}>
                  <td className="border border-slate-400 px-1.5 py-1 text-center">{idx + 1}</td>
                  <td className="border border-slate-400 px-2 py-1 tabular-nums">
                    {item.tanggal}
                  </td>
                  <td className="border border-slate-400 px-2 py-1">
                    <div className="font-semibold">
                      {siswaMap.get(item.siswaId)?.nama || item.siswaNama}
                    </div>
                    <div className="text-slate-500">Kelas {item.kelas}</div>
                  </td>
                  <td className="border border-slate-400 px-2 py-1 whitespace-pre-wrap">
                    <div className="font-semibold">{item.judul}</div>
                    <div>{item.uraianLaporan}</div>
                    <div className="text-slate-500 mt-0.5">Pelapor: {item.pelaporNama}</div>
                  </td>
                  <td className="border border-slate-400 px-2 py-1 font-semibold">
                    {item.status}
                  </td>
                  <td className="border border-slate-400 px-2 py-1 whitespace-pre-wrap">
                    {item.tindakanGuruBk || '-'}
                  </td>
                </tr>
              ))}
              {filteredLaporan.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="border border-slate-400 px-3 py-4 text-center text-slate-500"
                  >
                    Tidak ada laporan pada filter yang dipilih.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </PrintReportModal>
      )}
    </div>
  );
}
