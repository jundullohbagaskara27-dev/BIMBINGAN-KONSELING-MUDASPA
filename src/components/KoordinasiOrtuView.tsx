import React, { useState } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  X,
  Phone,
  User,
  CheckCircle2,
  Clock,
  CalendarClock,
  Copy,
  Check,
  Printer,
  Handshake
} from 'lucide-react';
import { Siswa, KoordinasiOrtu, Settings, RolePermissions } from '../types.ts';
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp
} from 'firebase/firestore';
import { db, OperationType, handleFirestoreError } from '../lib/firebase.ts';
import { cn } from '../lib/utils.ts';
import { format } from 'date-fns';
import { id as idID } from 'date-fns/locale';
import PrintReportModal from './PrintReportModal.tsx';

interface KoordinasiOrtuViewProps {
  koordinasiOrtu: KoordinasiOrtu[];
  siswa: Siswa[];
  settings: Settings;
  permissions?: RolePermissions;
}

const HUBUNGAN_OPTIONS: KoordinasiOrtu['hubungan'][] = ['Ayah', 'Ibu', 'Wali'];

const MEDIA_OPTIONS: KoordinasiOrtu['mediaKoordinasi'][] = [
  'Tatap Muka di Sekolah',
  'WhatsApp / Pesan',
  'Telepon',
  'Surat Panggilan',
  'Video Call'
];

const STATUS_OPTIONS: KoordinasiOrtu['status'][] = [
  'Direncanakan',
  'Menunggu Respon',
  'Terlaksana'
];

const PERIHAL_PRESETS = [
  'Kehadiran & Keterlambatan',
  'Kedisiplinan & Tata Tertib',
  'Perkembangan Akademik / Belajar',
  'Pemanggilan Orang Tua / Wali',
  'Pendampingan Psikologis & Emosi',
  'Perencanaan Karir & Studi Lanjut'
];

export default function KoordinasiOrtuView({
  koordinasiOrtu,
  siswa,
  settings,
  permissions
}: KoordinasiOrtuViewProps) {
  const canCreate = permissions ? permissions.canCreate : true;
  const canEdit = permissions ? permissions.canEdit : true;
  const canDelete = permissions ? permissions.canDelete : true;
  const canPrint = permissions ? permissions.canPrint : true;
  const isReadOnly = permissions ? permissions.isReadOnly : false;
  const assignedKelas = permissions?.assignedKelas;

  const [showForm, setShowForm] = useState(false);
  const [showRecapPrint, setShowRecapPrint] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<'Semua' | KoordinasiOrtu['status']>('Semua');
  const [selectedMedia, setSelectedMedia] = useState('Semua');
  const [selectedKelas, setSelectedKelas] = useState('Semua');
  const [editingItem, setEditingItem] = useState<KoordinasiOrtu | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [printItem, setPrintItem] = useState<KoordinasiOrtu | null>(null);

  // Form State
  const activeGuru = settings.guru_nama || settings.guru1_nama || 'Jundi Jundulloh, S.Pd';
  const defaultPelaksana =
    permissions?.role === 'wali_kelas'
      ? `${permissions.userName} (Wali Kelas ${permissions.assignedKelas || ''})`.trim()
      : activeGuru;
  const [formKelasFilter, setFormKelasFilter] = useState('Semua');
  const [siswaId, setSiswaId] = useState('');
  const [tanggal, setTanggal] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [namaOrtu, setNamaOrtu] = useState('');
  const [hubungan, setHubungan] = useState<KoordinasiOrtu['hubungan']>('Ibu');
  const [kontakOrtu, setKontakOrtu] = useState('');
  const [mediaKoordinasi, setMediaKoordinasi] = useState<KoordinasiOrtu['mediaKoordinasi']>('WhatsApp / Pesan');
  const [perihal, setPerihal] = useState('Kehadiran & Keterlambatan');
  const [isCustomPerihal, setIsCustomPerihal] = useState(false);
  const [status, setStatus] = useState<KoordinasiOrtu['status']>('Terlaksana');
  const [guru, setGuru] = useState(defaultPelaksana);
  const [keterangan, setKeterangan] = useState('');
  const [tindaklanjut, setTindaklanjut] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const classes = Array.from(new Set(siswa.map(s => s.kelas))).filter(Boolean).sort();

  const resetForm = () => {
    setFormKelasFilter('Semua');
    setSiswaId('');
    setTanggal(format(new Date(), 'yyyy-MM-dd'));
    setNamaOrtu('');
    setHubungan('Ibu');
    setKontakOrtu('');
    setMediaKoordinasi('WhatsApp / Pesan');
    setPerihal('Kehadiran & Keterlambatan');
    setIsCustomPerihal(false);
    setStatus('Terlaksana');
    setGuru(defaultPelaksana);
    setKeterangan('');
    setTindaklanjut('');
    setEditingItem(null);
    setShowForm(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!siswaId || !tanggal || !namaOrtu.trim() || !perihal.trim() || !keterangan.trim()) {
      alert('Siswa, tanggal, nama orang tua/wali, perihal, dan hasil komunikasi wajib diisi!');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        siswaId,
        tanggal,
        namaOrtu: namaOrtu.trim(),
        hubungan,
        kontakOrtu: kontakOrtu.trim(),
        mediaKoordinasi,
        perihal: perihal.trim(),
        status,
        guru,
        keterangan: keterangan.trim(),
        tindaklanjut: tindaklanjut.trim()
      };

      if (editingItem) {
        await updateDoc(doc(db, 'koordinasiortu', editingItem.id), {
          ...payload,
          updatedAt: serverTimestamp()
        });
      } else {
        await addDoc(collection(db, 'koordinasiortu'), {
          ...payload,
          createdAt: serverTimestamp()
        });
      }
      resetForm();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'koordinasiortu');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (item: KoordinasiOrtu) => {
    setEditingItem(item);
    setFormKelasFilter('Semua');
    setSiswaId(item.siswaId || '');
    setTanggal(item.tanggal || format(new Date(), 'yyyy-MM-dd'));
    setNamaOrtu(item.namaOrtu || '');
    setHubungan(item.hubungan || 'Ibu');
    setKontakOrtu(item.kontakOrtu || '');
    setMediaKoordinasi(item.mediaKoordinasi || 'WhatsApp / Pesan');
    const itemPerihal = item.perihal || '';
    const isPreset = PERIHAL_PRESETS.includes(itemPerihal);
    setIsCustomPerihal(!isPreset);
    setPerihal(itemPerihal);
    setStatus(item.status || 'Terlaksana');
    setGuru(item.guru || activeGuru);
    setKeterangan(item.keterangan || '');
    setTindaklanjut(item.tindaklanjut || '');
    setShowForm(true);
  };

  const handleQuickStatusUpdate = async (item: KoordinasiOrtu, nextStatus: KoordinasiOrtu['status']) => {
    try {
      await updateDoc(doc(db, 'koordinasiortu', item.id), {
        status: nextStatus,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `koordinasiortu/${item.id}`);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setIsSubmitting(true);
    try {
      await deleteDoc(doc(db, 'koordinasiortu', deleteId));
      setDeleteId(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `koordinasiortu/${deleteId}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyMessage = async (item: KoordinasiOrtu, student: Siswa) => {
    const tglLabel = format(new Date(item.tanggal), 'dd MMMM yyyy', { locale: idID });
    const message = `Assalamu'alaikum Wr. Wb.\nYth. Bapak/Ibu ${item.namaOrtu} (${item.hubungan} dari ananda ${student.nama}, Kelas ${student.kelas}),\n\nSaya ${item.guru}, Guru BK SMA Muhammadiyah Singaparna, bermaksud melakukan koordinasi terkait *${item.perihal}* (${tglLabel}).\n\n${item.tindaklanjut ? `Tindak lanjut yang diharapkan: ${item.tindaklanjut}\n\n` : ''}Terima kasih atas kerja sama Bapak/Ibu.\nWassalamu'alaikum Wr. Wb.`;
    try {
      await navigator.clipboard.writeText(message);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      alert('Gagal menyalin pesan ke clipboard.');
    }
  };

  const formSiswaOptions = siswa.filter(
    s => formKelasFilter === 'Semua' || s.kelas === formKelasFilter
  );

  const filteredRecords = koordinasiOrtu.filter(item => {
    const targetSiswa = siswa.find(s => s.id === item.siswaId);
    if (!targetSiswa) return false;

    const q = searchTerm.toLowerCase();
    const matchesSearch =
      targetSiswa.nama.toLowerCase().includes(q) ||
      item.namaOrtu.toLowerCase().includes(q) ||
      item.perihal.toLowerCase().includes(q) ||
      item.keterangan.toLowerCase().includes(q);

    const matchesStatus = selectedStatus === 'Semua' || item.status === selectedStatus;
    const matchesMedia = selectedMedia === 'Semua' || item.mediaKoordinasi === selectedMedia;
    const matchesKelas = selectedKelas === 'Semua' || targetSiswa.kelas === selectedKelas;

    return matchesSearch && matchesStatus && matchesMedia && matchesKelas;
  });

  const getStatusMeta = (s: KoordinasiOrtu['status']) => {
    switch (s) {
      case 'Terlaksana':
        return { textClass: 'text-emerald-700', Icon: CheckCircle2 };
      case 'Menunggu Respon':
        return { textClass: 'text-amber-700', Icon: Clock };
      default:
        return { textClass: 'text-indigo-700', Icon: CalendarClock };
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Koordinasi Orang Tua</h1>
            {assignedKelas && (
              <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold">
                Kelas {assignedKelas}
              </span>
            )}
          </div>
          <p className="text-slate-500 text-sm mt-1">
            Catatan komunikasi, pemanggilan, dan kolaborasi antara Guru BK dengan orang tua/wali siswa.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {canPrint && (
            <button
              type="button"
              onClick={() => setShowRecapPrint(true)}
              className="bg-white hover:bg-slate-100 text-slate-700 px-4 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 border border-slate-200 shadow-xs whitespace-nowrap"
            >
              <Printer className="w-4 h-4 text-amber-600" /> Cetak Laporan
            </button>
          )}
          {canCreate && (
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(true);
              }}
              className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 shadow-lg shadow-amber-100 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" /> Tambah Koordinasi
            </button>
          )}
        </div>
      </div>

      {/* Modal Tambah / Edit */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => !isSubmitting && resetForm()} />
          <div className="relative bg-white w-full max-w-3xl rounded-3xl shadow-2xl border border-amber-100 max-h-[90vh] flex flex-col overflow-hidden">
            <div className="h-1.5 w-full bg-amber-600 shrink-0" />
            <div className="p-6 pb-4 border-b border-slate-100 flex justify-between items-center shrink-0">
              <div>
                <h2 className="font-bold text-xl text-slate-800">
                  {editingItem ? 'Edit Catatan Koordinasi Orang Tua' : 'Catat Koordinasi Orang Tua Baru'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Lengkapi data siswa, kontak orang tua/wali, media koordinasi, dan kesepakatan bersama.
                </p>
              </div>
              <button type="button" onClick={resetForm} disabled={isSubmitting} className="text-slate-400 hover:text-slate-600 transition-colors p-1 rounded-lg hover:bg-slate-100">
                <X className="w-6 h-6" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {!assignedKelas && (
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Filter Kelas Siswa</label>
                  <select
                    value={formKelasFilter}
                    onChange={(e) => setFormKelasFilter(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all font-medium"
                  >
                    <option value="Semua">Semua Kelas</option>
                    {classes.map(c => <option key={c} value={c}>Kelas {c}</option>)}
                  </select>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Pilih Siswa *</label>
                <select
                  value={siswaId}
                  onChange={(e) => setSiswaId(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all font-medium"
                >
                  <option value="">-- Pilih Siswa --</option>
                  {siswaId && !formSiswaOptions.some(s => s.id === siswaId) && (
                    <option value={siswaId}>{siswa.find(s => s.id === siswaId)?.nama || 'Siswa Terpilih'}</option>
                  )}
                  {formSiswaOptions.map(s => (
                    <option key={s.id} value={s.id}>{s.nama} ({s.kelas})</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Tanggal Koordinasi *</label>
                <input
                  type="date"
                  value={tanggal}
                  onChange={(e) => setTanggal(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all font-medium"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Nama Orang Tua / Wali *</label>
                <input
                  type="text"
                  value={namaOrtu}
                  onChange={(e) => setNamaOrtu(e.target.value)}
                  placeholder="Nama lengkap ayah / ibu / wali..."
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all font-medium"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Hubungan dengan Siswa</label>
                <select
                  value={hubungan}
                  onChange={(e) => setHubungan(e.target.value as KoordinasiOrtu['hubungan'])}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all font-medium"
                >
                  {HUBUNGAN_OPTIONS.map(opt => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">No. HP / WhatsApp</label>
                <input
                  type="text"
                  value={kontakOrtu}
                  onChange={(e) => setKontakOrtu(e.target.value)}
                  placeholder="08xxxxxxxxxx"
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all font-medium"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Media Koordinasi</label>
                <select
                  value={mediaKoordinasi}
                  onChange={(e) => setMediaKoordinasi(e.target.value as KoordinasiOrtu['mediaKoordinasi'])}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all font-medium"
                >
                  {MEDIA_OPTIONS.map(opt => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Perihal / Agenda *</label>
                <select
                  value={isCustomPerihal ? 'Lainnya' : perihal}
                  onChange={(e) => {
                    if (e.target.value === 'Lainnya') {
                      setIsCustomPerihal(true);
                      setPerihal('');
                    } else {
                      setIsCustomPerihal(false);
                      setPerihal(e.target.value);
                    }
                  }}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all font-medium"
                >
                  {PERIHAL_PRESETS.map(opt => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                  <option value="Lainnya">Lainnya (Tulis Sendiri)</option>
                </select>
                {isCustomPerihal && (
                  <input
                    type="text"
                    value={perihal}
                    onChange={(e) => setPerihal(e.target.value)}
                    placeholder="Tulis perihal koordinasi..."
                    className="w-full mt-2 p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 text-sm"
                  />
                )}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Status Koordinasi</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as KoordinasiOrtu['status'])}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all font-medium"
                >
                  {STATUS_OPTIONS.map(opt => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2 lg:col-span-3 space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Guru BK Pelaksana</label>
                <input
                  type="text"
                  readOnly
                  value={guru}
                  className="w-full p-3 bg-slate-100 border border-slate-200 rounded-xl font-bold text-slate-700 cursor-not-allowed max-w-md"
                />
              </div>

              <div className="md:col-span-2 lg:col-span-3 space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">
                  Ringkasan Komunikasi &amp; Respon Orang Tua *
                </label>
                <textarea
                  value={keterangan}
                  onChange={(e) => setKeterangan(e.target.value)}
                  placeholder="Isi penyampaian dari pihak sekolah dan tanggapan/informasi dari orang tua siswa..."
                  className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all font-medium min-h-24"
                />
              </div>

              <div className="md:col-span-2 lg:col-span-3 space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">
                  Kesepakatan &amp; Tindak Lanjut Bersama
                </label>
                <textarea
                  value={tindaklanjut}
                  onChange={(e) => setTindaklanjut(e.target.value)}
                  placeholder="Kesepakatan pendampingan di rumah maupun di sekolah..."
                  className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all font-medium min-h-20"
                />
              </div>

              <div className="md:col-span-2 lg:col-span-3 pt-3 flex justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={resetForm}
                  disabled={isSubmitting}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-600 px-6 py-2.5 rounded-xl font-bold text-sm transition-all"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white px-7 py-2.5 rounded-xl font-bold shadow-lg shadow-amber-100 transition-all active:scale-95 text-sm"
                >
                  {isSubmitting ? 'Menyimpan...' : editingItem ? 'Simpan Perubahan' : 'Simpan Catatan Koordinasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* List & Filter */}
      <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden">
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col xl:flex-row justify-between items-stretch xl:items-center gap-4">
          <div className="flex flex-col sm:flex-row flex-wrap gap-3 flex-1">
            <div className="relative flex-1 min-w-60 sm:max-w-sm">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari siswa, nama orang tua, atau perihal..."
                className="w-full pl-11 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all text-sm font-medium"
              />
            </div>

            <select
              value={selectedMedia}
              onChange={(e) => setSelectedMedia(e.target.value)}
              className="px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all text-sm font-bold text-slate-600"
            >
              <option value="Semua">Semua Media</option>
              {MEDIA_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
            </select>

            {!assignedKelas && (
              <select
                value={selectedKelas}
                onChange={(e) => setSelectedKelas(e.target.value)}
                className="px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all text-sm font-bold text-slate-600"
              >
                <option value="Semua">Semua Kelas</option>
                {classes.map(c => <option key={c} value={c}>Kelas {c}</option>)}
              </select>
            )}

            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto">
              {(['Semua', ...STATUS_OPTIONS] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setSelectedStatus(tab)}
                  className={cn(
                    "px-3 py-1.5 text-xs font-bold rounded-lg transition-all whitespace-nowrap shrink-0",
                    selectedStatus === tab
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="text-xs font-bold text-slate-400 uppercase tracking-widest tabular-nums shrink-0">
            {filteredRecords.length} Koordinasi Tercatat
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 xl:grid-cols-2 gap-6">
          {filteredRecords.map((item) => {
            const targetSiswa = siswa.find(s => s.id === item.siswaId);
            if (!targetSiswa) return null;
            const sessionDate = new Date(item.tanggal);
            const statusMeta = getStatusMeta(item.status);
            const StatusIcon = statusMeta.Icon;

            return (
              <div
                key={item.id}
                className="bg-white border border-slate-200 rounded-2xl shadow-xs hover:shadow-md transition-all flex flex-col overflow-hidden"
              >
                <div className="p-5 flex-1 space-y-4">
                  <div className="flex justify-between items-start gap-4">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="bg-amber-50 text-amber-600 p-2.5 rounded-xl shrink-0">
                        <Handshake className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-slate-900 leading-snug">{item.perihal}</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Siswa: <span className="font-semibold text-slate-700">{targetSiswa.nama}</span> ({targetSiswa.kelas})
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs text-slate-400">{format(sessionDate, 'eeee', { locale: idID })}</p>
                      <p className="font-bold text-slate-700 text-sm tabular-nums">
                        {format(sessionDate, 'dd MMM yyyy', { locale: idID })}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 border-y border-slate-100 py-2.5">
                    <span className={cn("inline-flex items-center gap-1 font-bold", statusMeta.textClass)}>
                      <StatusIcon className="w-3.5 h-3.5" /> {item.status}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="font-semibold text-slate-800">
                      {item.namaOrtu} ({item.hubungan})
                    </span>
                    {item.kontakOrtu && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="inline-flex items-center gap-1 text-slate-500 tabular-nums">
                          <Phone className="w-3 h-3" /> {item.kontakOrtu}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="text-slate-600 font-medium">{item.mediaKoordinasi}</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <User className="w-3.5 h-3.5" /> {item.guru}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Ringkasan Komunikasi</p>
                    <p className="text-slate-600 text-sm leading-relaxed whitespace-pre-line">{item.keterangan}</p>
                  </div>

                  {item.tindaklanjut ? (
                    <div className="p-4 bg-amber-50/60 rounded-xl border border-amber-100 space-y-1">
                      <p className="text-xs font-bold text-amber-800 uppercase tracking-wider">Kesepakatan &amp; Tindak Lanjut</p>
                      <p className="text-amber-950 text-sm font-semibold leading-relaxed">{item.tindaklanjut}</p>
                    </div>
                  ) : (
                    <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl text-center">
                      <p className="text-slate-400 text-xs italic">Belum ada tindak lanjut dicatat</p>
                    </div>
                  )}
                </div>

                {(!isReadOnly || canPrint || canEdit || canDelete) && (
                  <div className="bg-slate-50 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100">
                    <div className="flex items-center gap-2">
                      {canEdit && item.status !== 'Terlaksana' && (
                        <button
                          type="button"
                          onClick={() => handleQuickStatusUpdate(item, 'Terlaksana')}
                          className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Tandai Terlaksana
                        </button>
                      )}
                      {!isReadOnly && (
                        <button
                          type="button"
                          onClick={() => handleCopyMessage(item, targetSiswa)}
                          className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap"
                          title="Salin format pesan koordinasi untuk dikirim via WhatsApp"
                        >
                          {copiedId === item.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedId === item.id ? 'Tersalin' : 'Salin Pesan WA'}</span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      {canPrint && (
                        <button
                          type="button"
                          onClick={() => setPrintItem(item)}
                          className="p-2 text-slate-500 hover:text-slate-800 hover:bg-white rounded-lg transition-all"
                          title="Cetak Berita Acara Koordinasi"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                      )}
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => handleEdit(item)}
                          className="p-2 text-indigo-500 hover:text-indigo-700 hover:bg-white rounded-lg transition-all"
                          title="Edit"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => setDeleteId(item.id)}
                          className="p-2 text-rose-500 hover:text-rose-700 hover:bg-white rounded-lg transition-all"
                          title="Hapus"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {filteredRecords.length === 0 && (
            <div className="col-span-full py-20 text-center space-y-3">
              <p className="text-slate-400 italic text-sm">Belum ada catatan koordinasi orang tua yang sesuai</p>
              {canCreate && (
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    setShowForm(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-amber-50 text-amber-800 hover:bg-amber-100 rounded-xl text-xs font-bold transition-colors"
                >
                  <Plus className="w-4 h-4" /> Catat Koordinasi Pertama
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Printable Single Berita Acara Koordinasi Modal */}
      {printItem && (() => {
        const student = siswa.find(s => s.id === printItem.siswaId);
        return (
          <PrintReportModal
            title="Berita Acara Koordinasi Orang Tua"
            reportHeading="BERITA ACARA KOORDINASI DENGAN ORANG TUA / WALI"
            defaultNomor={`BK-KO/${format(new Date(printItem.tanggal), 'yyyy/MM')}/${printItem.id.substring(0, 5)}`}
            defaultTanggal={printItem.tanggal}
            guruNama={printItem.guru || activeGuru}
            leftSignature={{
              label: 'Orang Tua / Wali Siswa',
              name: printItem.namaOrtu
            }}
            onClose={() => setPrintItem(null)}
          >
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
              <div className="grid grid-cols-3 gap-2">
                <span className="font-bold text-slate-500">Nama Siswa:</span>
                <span className="col-span-2 font-bold text-slate-900">{student?.nama || '-'}</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <span className="font-bold text-slate-500">Kelas / Jenis Kelamin:</span>
                <span className="col-span-2 font-medium text-slate-900">{student?.kelas} / {student?.jk}</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <span className="font-bold text-slate-500">Orang Tua / Wali:</span>
                <span className="col-span-2 font-bold text-slate-900">
                  {printItem.namaOrtu} ({printItem.hubungan}){printItem.kontakOrtu ? ` · ${printItem.kontakOrtu}` : ''}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <span className="font-bold text-slate-500">Tanggal &amp; Media:</span>
                <span className="col-span-2 font-medium text-slate-900">
                  {format(new Date(printItem.tanggal), 'EEEE, dd MMMM yyyy', { locale: idID })} · {printItem.mediaKoordinasi}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <span className="font-bold text-slate-500">Perihal:</span>
                <span className="col-span-2 font-medium text-slate-900">{printItem.perihal}</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <span className="font-bold text-slate-500">Status:</span>
                <span className="col-span-2 font-bold text-slate-900">{printItem.status}</span>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <h4 className="font-bold text-slate-800 uppercase tracking-wide mb-1 border-b border-slate-200 pb-1">
                  A. Ringkasan Komunikasi &amp; Respon Orang Tua:
                </h4>
                <p className="text-slate-700 leading-relaxed whitespace-pre-line p-2.5 bg-slate-50/50 rounded-lg">
                  {printItem.keterangan}
                </p>
              </div>

              <div>
                <h4 className="font-bold text-slate-800 uppercase tracking-wide mb-1 border-b border-slate-200 pb-1">
                  B. Kesepakatan &amp; Tindak Lanjut:
                </h4>
                <p className="text-slate-700 leading-relaxed whitespace-pre-line p-2.5 bg-slate-50/50 rounded-lg italic">
                  {printItem.tindaklanjut || 'Belum ada tindak lanjut khusus yang dicatat.'}
                </p>
              </div>
            </div>
          </PrintReportModal>
        );
      })()}

      {/* Recap Print Modal */}
      {showRecapPrint && (
        <PrintReportModal
          title="Cetak Laporan Rekapitulasi Koordinasi Orang Tua"
          reportHeading="LAPORAN REKAPITULASI KOORDINASI ORANG TUA / WALI SISWA"
          defaultNomor={`BK-RKO/${new Date().getFullYear()}/${String(new Date().getMonth() + 1).padStart(2, '0')}`}
          guruNama={activeGuru}
          onClose={() => setShowRecapPrint(false)}
        >
          <div className="flex flex-wrap justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs">
            <span><strong>Status:</strong> {selectedStatus}</span>
            <span><strong>Media:</strong> {selectedMedia}</span>
            <span><strong>Kelas:</strong> {assignedKelas || selectedKelas}</span>
            <span><strong>Total Catatan:</strong> {filteredRecords.length}</span>
          </div>

          <table className="w-full border-collapse border border-slate-300 text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-800">
                <th className="border border-slate-300 px-2 py-2 text-center w-9">No</th>
                <th className="border border-slate-300 px-2 py-2 text-center w-24">Tanggal</th>
                <th className="border border-slate-300 px-2 py-2 text-left">Siswa</th>
                <th className="border border-slate-300 px-2 py-2 text-left">Orang Tua / Wali</th>
                <th className="border border-slate-300 px-2 py-2 text-left">Perihal &amp; Media</th>
                <th className="border border-slate-300 px-2 py-2 text-center w-24">Status</th>
                <th className="border border-slate-300 px-2 py-2 text-left">Hasil &amp; Tindak Lanjut</th>
              </tr>
            </thead>
            <tbody>
              {filteredRecords.map((item, idx) => {
                const student = siswa.find(s => s.id === item.siswaId);
                return (
                  <tr key={item.id}>
                    <td className="border border-slate-300 px-2 py-1.5 text-center tabular-nums">{idx + 1}</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center tabular-nums">{format(new Date(item.tanggal), 'dd/MM/yyyy')}</td>
                    <td className="border border-slate-300 px-2 py-1.5 font-medium">
                      {student ? `${student.nama} (${student.kelas})` : '-'}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5">
                      <div className="font-semibold">{item.namaOrtu}</div>
                      <div className="text-[10px] text-slate-500">{item.hubungan}{item.kontakOrtu ? ` · ${item.kontakOrtu}` : ''}</div>
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5">
                      <div className="font-medium">{item.perihal}</div>
                      <div className="text-[10px] text-slate-500">{item.mediaKoordinasi}</div>
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center font-semibold">{item.status}</td>
                    <td className="border border-slate-300 px-2 py-1.5">
                      <div>{item.keterangan}</div>
                      {item.tindaklanjut && <div className="text-[10px] text-slate-600 italic mt-0.5">TL: {item.tindaklanjut}</div>}
                    </td>
                  </tr>
                );
              })}
              {filteredRecords.length === 0 && (
                <tr>
                  <td colSpan={7} className="border border-slate-300 px-3 py-6 text-center text-slate-400 italic">
                    Tidak ada catatan koordinasi untuk dicetak.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </PrintReportModal>
      )}

      {/* Delete Modal */}
      {deleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => !isSubmitting && setDeleteId(null)}
          />
          <div className="relative bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
            <div className="p-6 bg-rose-50 border-b border-rose-100">
              <div className="flex items-center gap-3 text-rose-600">
                <Trash2 className="w-6 h-6" />
                <h3 className="font-black text-lg uppercase tracking-tight">Konfirmasi Hapus</h3>
              </div>
            </div>
            <div className="p-8 space-y-6">
              <p className="text-slate-600 leading-relaxed">
                Apakah Anda yakin ingin menghapus catatan koordinasi orang tua ini? Tindakan ini tidak dapat dibatalkan.
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setDeleteId(null)}
                  disabled={isSubmitting}
                  className="flex-1 px-4 py-3 rounded-xl font-bold text-slate-500 bg-slate-100 hover:bg-slate-200 transition-all"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={isSubmitting}
                  className="flex-1 px-4 py-3 rounded-xl font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-lg shadow-rose-200 transition-all flex items-center justify-center gap-2"
                >
                  {isSubmitting ? 'Menghapus...' : 'Ya, Hapus'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
