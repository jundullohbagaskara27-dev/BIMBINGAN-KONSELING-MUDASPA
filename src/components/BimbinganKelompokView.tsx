import React, { useState } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  X,
  Users,
  User,
  Check,
  BookOpen,
  Printer
} from 'lucide-react';
import { Siswa, BimbinganKelompok, Settings, RolePermissions } from '../types.ts';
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

interface BimbinganKelompokViewProps {
  bimbinganKelompok: BimbinganKelompok[];
  siswa: Siswa[];
  settings: Settings;
  permissions?: RolePermissions;
}

const BIDANG_OPTIONS = ['Pribadi', 'Sosial', 'Akademik', 'Karir'];
const TEKNIK_OPTIONS = [
  'Diskusi Kelompok',
  'Sosiodrama',
  'Psikodrama',
  'Simulasi / Games',
  'Brainstorming',
  'Homeroom'
];

export default function BimbinganKelompokView({
  bimbinganKelompok,
  siswa,
  settings,
  permissions
}: BimbinganKelompokViewProps) {
  const canCreate = permissions ? permissions.canCreate : true;
  const canEdit = permissions ? permissions.canEdit : true;
  const canDelete = permissions ? permissions.canDelete : true;
  const canPrint = permissions ? permissions.canPrint : true;
  const assignedKelas = permissions?.assignedKelas;

  const [showForm, setShowForm] = useState(false);
  const [showRecapPrint, setShowRecapPrint] = useState(false);
  const [printItem, setPrintItem] = useState<BimbinganKelompok | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBidang, setSelectedBidang] = useState('Semua');
  const [selectedKelasFilter, setSelectedKelasFilter] = useState('Semua');
  const [editingItem, setEditingItem] = useState<BimbinganKelompok | null>(null);

  // Form State
  const activeGuru = settings.guru_nama || settings.guru1_nama || 'Jundi Jundulloh, S.Pd';
  const defaultPelaksana =
    permissions?.role === 'wali_kelas'
      ? `${permissions.userName} (Wali Kelas ${permissions.assignedKelas || ''})`.trim()
      : activeGuru;
  const [tanggal, setTanggal] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [topik, setTopik] = useState('');
  const [bidang, setBidang] = useState('');
  const [teknik, setTeknik] = useState('Diskusi Kelompok');
  const [kelasKelompok, setKelasKelompok] = useState(assignedKelas || 'Lintas Kelas');
  const [siswaIds, setSiswaIds] = useState<string[]>([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [memberKelas, setMemberKelas] = useState('Semua');
  const [guru, setGuru] = useState(defaultPelaksana);
  const [keterangan, setKeterangan] = useState('');
  const [tindaklanjut, setTindaklanjut] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const classes = Array.from(new Set(siswa.map(s => s.kelas))).filter(Boolean).sort();
  const isCustomBidang = Boolean(bidang && !BIDANG_OPTIONS.includes(bidang));
  const isCustomTeknik = Boolean(teknik && !TEKNIK_OPTIONS.includes(teknik));
  const isCustomKelasKelompok = Boolean(kelasKelompok && kelasKelompok !== 'Lintas Kelas' && !classes.includes(kelasKelompok));

  const resetForm = () => {
    setTanggal(format(new Date(), 'yyyy-MM-dd'));
    setTopik('');
    setBidang('');
    setTeknik('Diskusi Kelompok');
    setKelasKelompok(assignedKelas || 'Lintas Kelas');
    setSiswaIds([]);
    setMemberSearch('');
    setMemberKelas('Semua');
    setGuru(defaultPelaksana);
    setKeterangan('');
    setTindaklanjut('');
    setEditingItem(null);
    setShowForm(false);
  };

  const toggleMember = (id: string) => {
    setSiswaIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const selectAllInMemberKelas = () => {
    const candidates = siswa
      .filter(s => memberKelas === 'Semua' || s.kelas === memberKelas)
      .map(s => s.id);
    setSiswaIds(prev => Array.from(new Set([...prev, ...candidates])));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tanggal || !topik.trim() || !bidang || !teknik || !keterangan.trim()) {
      alert('Tanggal, topik bimbingan, bidang, teknik, dan catatan pelaksanaan wajib diisi!');
      return;
    }
    if (siswaIds.length < 2) {
      alert('Pilih minimal 2 siswa peserta untuk layanan bimbingan kelompok!');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        tanggal,
        topik: topik.trim(),
        bidang,
        teknik,
        kelas: kelasKelompok,
        siswaIds,
        guru,
        keterangan: keterangan.trim(),
        tindaklanjut: tindaklanjut.trim()
      };

      if (editingItem) {
        await updateDoc(doc(db, 'bimbingankelompok', editingItem.id), {
          ...payload,
          updatedAt: serverTimestamp()
        });
      } else {
        await addDoc(collection(db, 'bimbingankelompok'), {
          ...payload,
          createdAt: serverTimestamp()
        });
      }
      resetForm();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'bimbingankelompok');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (item: BimbinganKelompok) => {
    setEditingItem(item);
    setTanggal(item.tanggal || format(new Date(), 'yyyy-MM-dd'));
    setTopik(item.topik || '');
    setBidang(item.bidang || '');
    setTeknik(item.teknik || 'Diskusi Kelompok');
    setKelasKelompok(item.kelas || 'Lintas Kelas');
    setSiswaIds(item.siswaIds || []);
    setMemberSearch('');
    setMemberKelas('Semua');
    setGuru(item.guru || activeGuru);
    setKeterangan(item.keterangan || '');
    setTindaklanjut(item.tindaklanjut || '');
    setShowForm(true);
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setIsSubmitting(true);
    try {
      await deleteDoc(doc(db, 'bimbingankelompok', deleteId));
      setDeleteId(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `bimbingankelompok/${deleteId}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredMemberCandidates = siswa.filter(s => {
    const matchesKelas = memberKelas === 'Semua' || s.kelas === memberKelas;
    const matchesSearch =
      s.nama.toLowerCase().includes(memberSearch.toLowerCase()) ||
      s.kelas.toLowerCase().includes(memberSearch.toLowerCase());
    return matchesKelas && matchesSearch;
  });

  const filteredRecords = bimbinganKelompok.filter(item => {
    const participants = (item.siswaIds || [])
      .map(id => siswa.find(s => s.id === id))
      .filter((s): s is Siswa => Boolean(s));

    const matchesSearch =
      item.topik.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.keterangan.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.teknik.toLowerCase().includes(searchTerm.toLowerCase()) ||
      participants.some(p => p.nama.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesBidang = selectedBidang === 'Semua' || item.bidang === selectedBidang;
    const matchesKelas =
      selectedKelasFilter === 'Semua' ||
      item.kelas === selectedKelasFilter ||
      participants.some(p => p.kelas === selectedKelasFilter);

    return matchesSearch && matchesBidang && matchesKelas;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Bimbingan Kelompok</h1>
            {assignedKelas && (
              <span className="px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold">
                Kelas {assignedKelas}
              </span>
            )}
          </div>
          <p className="text-slate-500 text-sm mt-1">
            Layanan bimbingan berbasis dinamika kelompok untuk pengembangan pribadi, sosial, belajar, dan karir.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {canPrint && (
            <button
              type="button"
              onClick={() => setShowRecapPrint(true)}
              className="bg-white hover:bg-slate-100 text-slate-700 px-4 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 border border-slate-200 shadow-xs whitespace-nowrap"
            >
              <Printer className="w-4 h-4 text-indigo-600" /> Cetak Laporan
            </button>
          )}
          {canCreate && (
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(true);
              }}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 shadow-lg shadow-indigo-100 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" /> Tambah Bimbingan Kelompok
            </button>
          )}
        </div>
      </div>

      {/* Modal Tambah / Edit Bimbingan Kelompok */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => !isSubmitting && resetForm()} />
          <div className="relative bg-white w-full max-w-3xl rounded-3xl shadow-2xl border border-indigo-100 max-h-[90vh] flex flex-col overflow-hidden">
            <div className="h-1.5 w-full bg-indigo-600 shrink-0" />
            <div className="p-6 pb-4 border-b border-slate-100 flex justify-between items-center shrink-0">
              <div>
                <h2 className="font-bold text-xl text-slate-800">
                  {editingItem ? 'Edit Catatan Bimbingan Kelompok' : 'Catat Sesi Bimbingan Kelompok'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Lengkapi topik bahasan, teknik bimbingan, daftar anggota kelompok, dan evaluasi.
                </p>
              </div>
              <button type="button" onClick={resetForm} disabled={isSubmitting} className="text-slate-400 hover:text-slate-600 transition-colors p-1 rounded-lg hover:bg-slate-100">
                <X className="w-6 h-6" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 overflow-y-auto space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="md:col-span-2 lg:col-span-3 space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">
                    Topik / Materi Bimbingan *
                  </label>
                  <input
                    type="text"
                    value={topik}
                    onChange={(e) => setTopik(e.target.value)}
                    placeholder="Contoh: Manajemen Waktu Belajar, Etika Pergaulan, Perencanaan Karir..."
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Tanggal *</label>
                  <input
                    type="date"
                    value={tanggal}
                    onChange={(e) => setTanggal(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Bidang Bimbingan *</label>
                  <select
                    value={bidang}
                    onChange={(e) => setBidang(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
                  >
                    <option value="">-- Pilih Bidang --</option>
                    {isCustomBidang && <option value={bidang}>{bidang}</option>}
                    {BIDANG_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Teknik Layanan *</label>
                  <select
                    value={teknik}
                    onChange={(e) => setTeknik(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
                  >
                    {isCustomTeknik && <option value={teknik}>{teknik}</option>}
                    {TEKNIK_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Kelompok / Sasaran Kelas</label>
                  {assignedKelas ? (
                    <input
                      type="text"
                      readOnly
                      value={`Kelas ${assignedKelas}`}
                      className="w-full p-3 bg-slate-100 border border-slate-200 rounded-xl font-bold text-slate-700 cursor-not-allowed"
                    />
                  ) : (
                    <select
                      value={kelasKelompok}
                      onChange={(e) => setKelasKelompok(e.target.value)}
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
                    >
                      <option value="Lintas Kelas">Lintas Kelas</option>
                      {isCustomKelasKelompok && <option value={kelasKelompok}>{kelasKelompok}</option>}
                      {classes.map(c => <option key={c} value={c}>Kelas {c}</option>)}
                    </select>
                  )}
                </div>

                <div className="md:col-span-1 lg:col-span-2 space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Pemimpin Kelompok (Guru BK)</label>
                  <input
                    type="text"
                    readOnly
                    value={guru}
                    className="w-full p-3 bg-slate-100 border border-slate-200 rounded-xl font-bold text-slate-700 cursor-not-allowed"
                  />
                </div>
              </div>

              {/* Pemilih Peserta Kelompok */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-800">Anggota Kelompok</h3>
                    <p className="text-xs text-slate-500">Pilih siswa yang menjadi anggota kelompok pada sesi ini.</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-bold text-indigo-700 tabular-nums">
                      {siswaIds.length} siswa dipilih
                    </span>
                    {memberKelas !== 'Semua' && (
                      <button
                        type="button"
                        onClick={selectAllInMemberKelas}
                        className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 transition-colors whitespace-nowrap"
                      >
                        Pilih Semua {memberKelas}
                      </button>
                    )}
                    {siswaIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSiswaIds([])}
                        className="text-xs font-semibold text-rose-600 hover:text-rose-700 px-2 py-1 rounded-lg hover:bg-rose-50 transition-colors"
                      >
                        Kosongkan
                      </button>
                    )}
                  </div>
                </div>

                {siswaIds.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {siswaIds.map(id => {
                      const s = siswa.find(item => item.id === id);
                      if (!s) return null;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => toggleMember(id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-indigo-200 text-indigo-800 rounded-lg text-xs font-semibold hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 transition-colors"
                        >
                          <span>{s.nama} ({s.kelas})</span>
                          <X className="w-3.5 h-3.5" />
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      placeholder="Cari nama siswa..."
                      className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  {!assignedKelas && (
                    <select
                      value={memberKelas}
                      onChange={(e) => setMemberKelas(e.target.value)}
                      className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="Semua">Semua Kelas</option>
                      {classes.map(c => <option key={c} value={c}>Kelas {c}</option>)}
                    </select>
                  )}
                </div>

                <div className="max-h-44 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pr-1">
                  {filteredMemberCandidates.map(s => {
                    const selected = siswaIds.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => toggleMember(s.id)}
                        className={cn(
                          "flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left transition-all text-xs",
                          selected
                            ? "bg-indigo-50 border-indigo-400 text-indigo-900 font-bold"
                            : "bg-white border-slate-200 text-slate-700 hover:border-slate-300"
                        )}
                      >
                        <span className="truncate">
                          {s.nama} <span className="text-slate-400 font-normal">· {s.kelas}</span>
                        </span>
                        <span
                          className={cn(
                            "w-4 h-4 rounded flex items-center justify-center shrink-0 border",
                            selected ? "bg-indigo-600 border-indigo-600 text-white" : "border-slate-300 bg-white"
                          )}
                        >
                          {selected && <Check className="w-3 h-3" />}
                        </span>
                      </button>
                    );
                  })}
                  {filteredMemberCandidates.length === 0 && (
                    <div className="col-span-full py-6 text-center text-xs text-slate-400">
                      Tidak ada siswa yang sesuai pencarian.
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">
                  Pelaksanaan &amp; Dinamika Kelompok *
                </label>
                <textarea
                  value={keterangan}
                  onChange={(e) => setKeterangan(e.target.value)}
                  placeholder="Ringkasan jalannya kegiatan, partisipasi anggota, dan kesimpulan kelompok..."
                  className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all font-medium min-h-24"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">
                  Evaluasi &amp; Tindak Lanjut
                </label>
                <textarea
                  value={tindaklanjut}
                  onChange={(e) => setTindaklanjut(e.target.value)}
                  placeholder="Rencana evaluasi lanjutan atau jadwal pertemuan berikutnya..."
                  className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all font-medium min-h-20"
                />
              </div>

              <div className="pt-3 flex justify-end gap-3 border-t border-slate-100">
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
                  className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-7 py-2.5 rounded-xl font-bold shadow-lg shadow-indigo-100 transition-all active:scale-95 text-sm"
                >
                  {isSubmitting ? 'Menyimpan...' : editingItem ? 'Simpan Perubahan' : 'Simpan Bimbingan Kelompok'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* List & Filter */}
      <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden">
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-4">
          <div className="flex flex-col sm:flex-row gap-3 flex-1">
            <div className="relative flex-1 sm:max-w-md">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari topik, teknik, atau nama peserta..."
                className="w-full pl-11 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-sm font-medium"
              />
            </div>
            <select
              value={selectedBidang}
              onChange={(e) => setSelectedBidang(e.target.value)}
              className="px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-sm font-bold text-slate-600"
            >
              <option value="Semua">Semua Bidang</option>
              {BIDANG_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
            </select>
            {!assignedKelas && (
              <select
                value={selectedKelasFilter}
                onChange={(e) => setSelectedKelasFilter(e.target.value)}
                className="px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-sm font-bold text-slate-600"
              >
                <option value="Semua">Semua Kelas</option>
                {classes.map(c => <option key={c} value={c}>Kelas {c}</option>)}
              </select>
            )}
          </div>
          <div className="text-xs font-bold text-slate-400 uppercase tracking-widest tabular-nums">
            {filteredRecords.length} Kegiatan Tercatat
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 xl:grid-cols-2 gap-6">
          {filteredRecords.map((item) => {
            const participants = (item.siswaIds || [])
              .map(id => siswa.find(s => s.id === id))
              .filter((s): s is Siswa => Boolean(s));
            const sessionDate = new Date(item.tanggal);

            return (
              <div
                key={item.id}
                className="bg-white border border-slate-200 rounded-2xl shadow-xs hover:shadow-md transition-all flex flex-col overflow-hidden"
              >
                <div className="p-5 flex-1 space-y-4">
                  <div className="flex justify-between items-start gap-4">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="bg-indigo-50 text-indigo-600 p-2.5 rounded-xl shrink-0">
                        <Users className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-slate-900 text-base leading-snug">{item.topik}</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {item.kelas || 'Lintas Kelas'} · {participants.length} Peserta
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
                    <span className="font-bold text-indigo-700">{item.bidang}</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                      <BookOpen className="w-3.5 h-3.5 text-slate-500" /> {item.teknik}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <User className="w-3.5 h-3.5" /> {item.guru}
                    </span>
                  </div>

                  {participants.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Daftar Anggota</p>
                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                        {participants.map(p => `${p.nama} (${p.kelas})`).join(', ')}
                      </p>
                    </div>
                  )}

                  <div className="space-y-1">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Pelaksanaan &amp; Dinamika</p>
                    <p className="text-slate-600 text-sm leading-relaxed whitespace-pre-line">{item.keterangan}</p>
                  </div>

                  {item.tindaklanjut ? (
                    <div className="p-4 bg-indigo-50/60 rounded-xl border border-indigo-100 space-y-1">
                      <p className="text-xs font-bold text-indigo-700 uppercase tracking-wider">Evaluasi &amp; Tindak Lanjut</p>
                      <p className="text-indigo-950 text-sm font-semibold leading-relaxed">{item.tindaklanjut}</p>
                    </div>
                  ) : (
                    <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl text-center">
                      <p className="text-slate-400 text-xs italic">Belum ada tindak lanjut dicatat</p>
                    </div>
                  )}
                </div>

                {(canPrint || canEdit || canDelete) && (
                  <div className="bg-slate-50 px-4 py-2.5 flex items-center justify-between border-t border-slate-100">
                    {canPrint ? (
                      <button
                        type="button"
                        onClick={() => setPrintItem(item)}
                        className="text-xs font-bold text-slate-600 hover:text-indigo-700 flex items-center gap-1.5 py-1 px-2.5 rounded-lg hover:bg-white transition-all"
                        title="Cetak Laporan Bimbingan Kelompok"
                      >
                        <Printer className="w-3.5 h-3.5" /> Cetak Laporan
                      </button>
                    ) : <span />}

                    {(canEdit || canDelete) && (
                      <div className="flex gap-1">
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
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {filteredRecords.length === 0 && (
            <div className="col-span-full py-20 text-center space-y-3">
              <p className="text-slate-400 italic text-sm">Belum ada catatan bimbingan kelompok yang sesuai</p>
              {canCreate && (
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    setShowForm(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-xl text-xs font-bold transition-colors"
                >
                  <Plus className="w-4 h-4" /> Catat Bimbingan Kelompok Pertama
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Single Session Print Modal */}
      {printItem && (() => {
        const participants = (printItem.siswaIds || [])
          .map(id => siswa.find(s => s.id === id))
          .filter((s): s is Siswa => Boolean(s));
        return (
          <PrintReportModal
            title="Cetak Berita Acara Bimbingan Kelompok"
            reportHeading="LAPORAN PELAKSANAAN BIMBINGAN KELOMPOK"
            defaultNomor={`BK-BKP/${format(new Date(printItem.tanggal), 'yyyy/MM')}/${printItem.id.substring(0, 5)}`}
            defaultTanggal={printItem.tanggal}
            guruNama={printItem.guru || activeGuru}
            onClose={() => setPrintItem(null)}
          >
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
              <div className="grid grid-cols-3 gap-2">
                <span className="font-bold text-slate-500">Topik / Materi:</span>
                <span className="col-span-2 font-bold text-slate-900">{printItem.topik}</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <span className="font-bold text-slate-500">Hari / Tanggal:</span>
                <span className="col-span-2 font-medium text-slate-900">
                  {format(new Date(printItem.tanggal), 'EEEE, dd MMMM yyyy', { locale: idID })}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <span className="font-bold text-slate-500">Bidang / Teknik:</span>
                <span className="col-span-2 font-medium text-slate-900">{printItem.bidang} · {printItem.teknik}</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <span className="font-bold text-slate-500">Sasaran / Kelas:</span>
                <span className="col-span-2 font-medium text-slate-900">{printItem.kelas || 'Lintas Kelas'} ({participants.length} Peserta)</span>
              </div>
            </div>

            <div>
              <h4 className="font-bold text-slate-800 uppercase tracking-wide mb-2 border-b border-slate-200 pb-1">
                A. Daftar Anggota Kelompok:
              </h4>
              <table className="w-full border-collapse border border-slate-300 text-xs">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-300 px-2.5 py-1.5 text-center w-10">No</th>
                    <th className="border border-slate-300 px-2.5 py-1.5 text-left">Nama Siswa</th>
                    <th className="border border-slate-300 px-2.5 py-1.5 text-center w-24">Kelas</th>
                  </tr>
                </thead>
                <tbody>
                  {participants.map((p, idx) => (
                    <tr key={p.id}>
                      <td className="border border-slate-300 px-2.5 py-1 text-center tabular-nums">{idx + 1}</td>
                      <td className="border border-slate-300 px-2.5 py-1 font-medium">{p.nama}</td>
                      <td className="border border-slate-300 px-2.5 py-1 text-center">{p.kelas}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div>
              <h4 className="font-bold text-slate-800 uppercase tracking-wide mb-1 border-b border-slate-200 pb-1">
                B. Pelaksanaan &amp; Dinamika Kelompok:
              </h4>
              <p className="text-slate-700 leading-relaxed whitespace-pre-line p-2.5 bg-slate-50/50 rounded-lg">
                {printItem.keterangan}
              </p>
            </div>

            <div>
              <h4 className="font-bold text-slate-800 uppercase tracking-wide mb-1 border-b border-slate-200 pb-1">
                C. Evaluasi &amp; Tindak Lanjut:
              </h4>
              <p className="text-slate-700 leading-relaxed whitespace-pre-line p-2.5 bg-slate-50/50 rounded-lg italic">
                {printItem.tindaklanjut || 'Belum ada tindak lanjut khusus yang dicatat.'}
              </p>
            </div>
          </PrintReportModal>
        );
      })()}

      {/* Recap Print Modal */}
      {showRecapPrint && (
        <PrintReportModal
          title="Cetak Laporan Rekapitulasi Bimbingan Kelompok"
          reportHeading="LAPORAN REKAPITULASI LAYANAN BIMBINGAN KELOMPOK"
          defaultNomor={`BK-RBKP/${new Date().getFullYear()}/${String(new Date().getMonth() + 1).padStart(2, '0')}`}
          guruNama={activeGuru}
          onClose={() => setShowRecapPrint(false)}
        >
          <div className="flex flex-wrap justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs">
            <span><strong>Bidang:</strong> {selectedBidang}</span>
            <span><strong>Filter Kelas:</strong> {assignedKelas || selectedKelasFilter}</span>
            <span><strong>Total Kegiatan:</strong> {filteredRecords.length} Sesi</span>
          </div>

          <table className="w-full border-collapse border border-slate-300 text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-800">
                <th className="border border-slate-300 px-2 py-2 text-center w-9">No</th>
                <th className="border border-slate-300 px-2 py-2 text-center w-24">Tanggal</th>
                <th className="border border-slate-300 px-2 py-2 text-left">Topik &amp; Teknik</th>
                <th className="border border-slate-300 px-2 py-2 text-center w-20">Bidang</th>
                <th className="border border-slate-300 px-2 py-2 text-center w-20">Peserta</th>
                <th className="border border-slate-300 px-2 py-2 text-left">Pelaksanaan</th>
                <th className="border border-slate-300 px-2 py-2 text-left">Tindak Lanjut</th>
              </tr>
            </thead>
            <tbody>
              {filteredRecords.map((item, idx) => (
                <tr key={item.id}>
                  <td className="border border-slate-300 px-2 py-1.5 text-center tabular-nums">{idx + 1}</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center tabular-nums">{format(new Date(item.tanggal), 'dd/MM/yyyy')}</td>
                  <td className="border border-slate-300 px-2 py-1.5">
                    <div className="font-semibold">{item.topik}</div>
                    <div className="text-[10px] text-slate-500">{item.teknik} · {item.kelas || 'Lintas Kelas'}</div>
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center">{item.bidang}</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center tabular-nums">{(item.siswaIds || []).length} siswa</td>
                  <td className="border border-slate-300 px-2 py-1.5">{item.keterangan}</td>
                  <td className="border border-slate-300 px-2 py-1.5">{item.tindaklanjut || '-'}</td>
                </tr>
              ))}
              {filteredRecords.length === 0 && (
                <tr>
                  <td colSpan={7} className="border border-slate-300 px-3 py-6 text-center text-slate-400 italic">
                    Tidak ada catatan bimbingan kelompok untuk dicetak.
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
                Apakah Anda yakin ingin menghapus catatan bimbingan kelompok ini? Tindakan ini tidak dapat dibatalkan.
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
