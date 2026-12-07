import React, { useState } from 'react';
import { 
  Plus, 
  Search, 
  Edit2, 
  Trash2, 
  X,
  MessageSquare,
  User,
  Users,
  CheckCircle,
  Check,
  Printer
} from 'lucide-react';
import { Siswa, Konseling, Settings, RolePermissions } from '../types.ts';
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

interface KonselingViewProps {
  konseling: Konseling[];
  siswa: Siswa[];
  settings: Settings;
  permissions?: RolePermissions;
}

const LAYANAN_OPTIONS = ['Pribadi', 'Sosial', 'Akademik', 'Karir'];

export default function KonselingView({ konseling, siswa, settings, permissions }: KonselingViewProps) {
  const canCreate = permissions ? permissions.canCreate : true;
  const canEdit = permissions ? permissions.canEdit : true;
  const canDelete = permissions ? permissions.canDelete : true;
  const canPrint = permissions ? permissions.canPrint : true;
  const assignedKelas = permissions?.assignedKelas;

  const [showForm, setShowForm] = useState(false);
  const [showRecapPrint, setShowRecapPrint] = useState(false);
  const [printItem, setPrintItem] = useState<Konseling | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [editingKonseling, setEditingKonseling] = useState<Konseling | null>(null);

  // Form State
  const activeGuru = settings.guru_nama || settings.guru1_nama || 'Jundi Jundulloh, S.Pd';
  const defaultPelaksana =
    permissions?.role === 'wali_kelas'
      ? `${permissions.userName} (Wali Kelas ${permissions.assignedKelas || ''})`.trim()
      : activeGuru;
  const [jenis, setJenis] = useState<'Individu' | 'Kelompok'>('Individu');
  const [siswaId, setSiswaId] = useState('');
  const [siswaIds, setSiswaIds] = useState<string[]>([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [memberKelas, setMemberKelas] = useState('Semua');
  const [tanggal, setTanggal] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [layanan, setLayanan] = useState('');
  const [guru, setGuru] = useState(defaultPelaksana);
  const [keterangan, setKeterangan] = useState('');
  const [tindaklanjut, setTindaklanjut] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [selectedKelas, setSelectedKelas] = useState<string>('Semua');
  const [selectedJenis, setSelectedJenis] = useState<'Semua' | 'Individu' | 'Kelompok'>('Semua');

  const classes = Array.from(new Set(siswa.map(s => s.kelas))).filter(Boolean).sort();
  const isCustomLayanan = Boolean(layanan && !LAYANAN_OPTIONS.includes(layanan));

  const resetForm = () => {
    setJenis('Individu');
    setSiswaId('');
    setSiswaIds([]);
    setMemberSearch('');
    setMemberKelas('Semua');
    setTanggal(format(new Date(), 'yyyy-MM-dd'));
    setLayanan('');
    setGuru(defaultPelaksana);
    setKeterangan('');
    setTindaklanjut('');
    setEditingKonseling(null);
    setShowForm(false);
  };

  const toggleMember = (id: string) => {
    setSiswaIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetIds = jenis === 'Kelompok' ? siswaIds : (siswaId ? [siswaId] : []);

    if (jenis === 'Individu' && !siswaId) {
      alert('Silakan pilih siswa untuk konseling individu!');
      return;
    }
    if (jenis === 'Kelompok' && targetIds.length < 2) {
      alert('Untuk konseling kelompok, pilih minimal 2 siswa peserta!');
      return;
    }
    if (!tanggal || !layanan || !guru || !keterangan.trim()) {
      alert('Tanggal, jenis layanan, guru, dan catatan konseling wajib diisi!');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        jenis,
        siswaId: targetIds[0],
        siswaIds: targetIds,
        tanggal,
        layanan,
        guru,
        keterangan: keterangan.trim(),
        tindaklanjut: tindaklanjut.trim(),
      };

      if (editingKonseling) {
        const docRef = doc(db, 'konseling', editingKonseling.id);
        await updateDoc(docRef, {
          ...payload,
          updatedAt: serverTimestamp()
        });
      } else {
        await addDoc(collection(db, 'konseling'), {
          ...payload,
          createdAt: serverTimestamp()
        });
      }
      resetForm();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'konseling');
    } finally {
      setIsSaving(false);
    }
  };

  const handleEdit = (k: Konseling) => {
    const kJenis: 'Individu' | 'Kelompok' = k.jenis === 'Kelompok' || (k.siswaIds && k.siswaIds.length > 1) ? 'Kelompok' : 'Individu';
    setEditingKonseling(k);
    setJenis(kJenis);
    setSiswaId(k.siswaId || (k.siswaIds && k.siswaIds[0]) || '');
    setSiswaIds(k.siswaIds && k.siswaIds.length > 0 ? k.siswaIds : (k.siswaId ? [k.siswaId] : []));
    setMemberSearch('');
    setMemberKelas('Semua');
    setTanggal(k.tanggal || format(new Date(), 'yyyy-MM-dd'));
    setLayanan(k.layanan || '');
    setGuru(k.guru || activeGuru);
    setKeterangan(k.keterangan || '');
    setTindaklanjut(k.tindaklanjut || '');
    setShowForm(true);
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setIsDeleting(true);
    try {
      await deleteDoc(doc(db, 'konseling', deleteId));
      setDeleteId(null);
    } catch (error) {
      console.error("Error deleting konseling:", error);
      alert("Gagal menghapus data: " + (error instanceof Error ? error.message : String(error)));
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredMemberCandidates = siswa.filter(s => {
    const matchesKelas = memberKelas === 'Semua' || s.kelas === memberKelas;
    const matchesSearch = s.nama.toLowerCase().includes(memberSearch.toLowerCase()) ||
                          s.kelas.toLowerCase().includes(memberSearch.toLowerCase());
    return matchesKelas && matchesSearch;
  });

  const getParticipantList = (k: Konseling): Siswa[] => {
    const ids = k.siswaIds && k.siswaIds.length > 0 ? k.siswaIds : (k.siswaId ? [k.siswaId] : []);
    return ids.map(id => siswa.find(s => s.id === id)).filter((s): s is Siswa => Boolean(s));
  };

  const filteredKonseling = konseling.filter(k => {
    const participants = getParticipantList(k);
    if (participants.length === 0) return false;

    const kJenis: 'Individu' | 'Kelompok' = k.jenis === 'Kelompok' || participants.length > 1 ? 'Kelompok' : 'Individu';
    const matchesJenis = selectedJenis === 'Semua' || kJenis === selectedJenis;

    const matchesSearch =
      participants.some(p => p.nama.toLowerCase().includes(searchTerm.toLowerCase())) ||
      k.layanan.toLowerCase().includes(searchTerm.toLowerCase()) ||
      k.guru.toLowerCase().includes(searchTerm.toLowerCase()) ||
      k.keterangan.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesKelas = selectedKelas === 'Semua' || participants.some(p => p.kelas === selectedKelas);

    return matchesJenis && matchesSearch && matchesKelas;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Layanan Konseling</h1>
            {assignedKelas && (
              <span className="px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold">
                Kelas {assignedKelas}
              </span>
            )}
          </div>
          <p className="text-slate-500 text-sm mt-1">Dokumentasi sesi konseling individu maupun konseling kelompok siswa.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {canPrint && (
            <button
              type="button"
              onClick={() => setShowRecapPrint(true)}
              className="bg-white hover:bg-slate-100 text-slate-700 px-4 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 border border-slate-200 shadow-xs whitespace-nowrap"
            >
              <Printer className="w-4 h-4 text-blue-600" /> Cetak Laporan
            </button>
          )}
          {canCreate && (
            <button 
              type="button"
              onClick={() => { resetForm(); setShowForm(true); }}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 shadow-lg shadow-blue-100 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" /> Tambah Sesi
            </button>
          )}
        </div>
      </div>

      {/* Modal Tambah / Edit Konseling */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => !isSaving && resetForm()} />
          <div className="relative bg-white w-full max-w-3xl rounded-3xl shadow-2xl border border-blue-100 max-h-[90vh] flex flex-col overflow-hidden">
            <div className="h-1.5 w-full bg-blue-600 shrink-0" />
            <div className="p-6 pb-4 border-b border-slate-100 flex justify-between items-center shrink-0">
              <div>
                <h2 className="font-bold text-xl text-slate-800">{editingKonseling ? 'Edit Sesi Konseling' : 'Catat Sesi Konseling Baru'}</h2>
                <p className="text-xs text-slate-500 mt-0.5">Pilih jenis konseling individu atau kelompok beserta bidang layanannya.</p>
              </div>
              <button type="button" onClick={resetForm} disabled={isSaving} className="text-slate-400 hover:text-slate-600 transition-colors p-1 rounded-lg hover:bg-slate-100">
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <form onSubmit={handleSave} className="p-6 overflow-y-auto space-y-5">
              {/* Jenis Konseling Selector: Individu vs Kelompok */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Jenis Sesi Konseling</label>
                <div className="grid grid-cols-2 gap-3 max-w-md">
                  <button
                    type="button"
                    onClick={() => setJenis('Individu')}
                    className={cn(
                      "flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl font-bold text-sm border transition-all whitespace-nowrap",
                      jenis === 'Individu'
                        ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    )}
                  >
                    <User className="w-4 h-4" />
                    Konseling Individu
                  </button>
                  <button
                    type="button"
                    onClick={() => setJenis('Kelompok')}
                    className={cn(
                      "flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl font-bold text-sm border transition-all whitespace-nowrap",
                      jenis === 'Kelompok'
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    )}
                  >
                    <Users className="w-4 h-4" />
                    Konseling Kelompok
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {jenis === 'Individu' && (
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Pilih Siswa *</label>
                    <select 
                      value={siswaId} onChange={(e) => setSiswaId(e.target.value)}
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all font-medium"
                    >
                      <option value="">-- Pilih Siswa --</option>
                      {siswaId && !siswa.some(s => s.id === siswaId) && (
                        <option value={siswaId}>Siswa Terpilih</option>
                      )}
                      {siswa.map(s => <option key={s.id} value={s.id}>{s.nama} ({s.kelas})</option>)}
                    </select>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Tanggal *</label>
                  <input 
                    type="date"
                    value={tanggal} onChange={(e) => setTanggal(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all font-medium"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Bidang Layanan *</label>
                  <select 
                    value={layanan} onChange={(e) => setLayanan(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all font-medium"
                  >
                    <option value="">-- Pilih Bidang --</option>
                    {isCustomLayanan && <option value={layanan}>{layanan}</option>}
                    {LAYANAN_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Guru Pembimbing</label>
                  <input 
                    type="text"
                    readOnly
                    value={guru}
                    className="w-full p-3 bg-slate-100 border border-slate-200 rounded-xl font-bold text-slate-700 cursor-not-allowed"
                  />
                </div>
              </div>

              {/* Multi-Student Picker for Konseling Kelompok */}
              {jenis === 'Kelompok' && (
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-800">Peserta Konseling Kelompok</h3>
                      <p className="text-xs text-slate-500">Pilih minimal 2 siswa yang mengikuti sesi konseling kelompok.</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-indigo-700 tabular-nums">
                        {siswaIds.length} siswa dipilih
                      </span>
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
                            title="Klik untuk hapus dari peserta"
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
                        placeholder="Cari nama siswa peserta..."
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
                          <span className="truncate">{s.nama} <span className="text-slate-400 font-normal">· {s.kelas}</span></span>
                          <span className={cn(
                            "w-4 h-4 rounded flex items-center justify-center shrink-0 border",
                            selected ? "bg-indigo-600 border-indigo-600 text-white" : "border-slate-300 bg-white"
                          )}>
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
              )}

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Catatan Konseling *</label>
                <textarea 
                  value={keterangan} onChange={(e) => setKeterangan(e.target.value)}
                  placeholder="Detail permasalahan, dinamika sesi, dan hasil diskusi..." 
                  className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all font-medium min-h-24"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Tindak Lanjut / Rekomendasi</label>
                <textarea 
                  value={tindaklanjut} onChange={(e) => setTindaklanjut(e.target.value)}
                  placeholder="Apa yang harus dilakukan selanjutnya..." 
                  className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all font-medium min-h-20"
                />
              </div>
              
              <div className="pt-3 flex justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={resetForm}
                  disabled={isSaving}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-600 px-6 py-2.5 rounded-xl font-bold text-sm transition-all"
                >
                  Batal
                </button>
                <button 
                  type="submit"
                  disabled={isSaving}
                  className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-7 py-2.5 rounded-xl font-bold shadow-lg shadow-blue-100 transition-all active:scale-95 text-sm"
                >
                  {isSaving ? 'Menyimpan...' : editingKonseling ? 'Simpan Perubahan' : 'Simpan Catatan Konseling'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Grid of Cards */}
      <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden">
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-4">
          <div className="flex flex-col sm:flex-row gap-3 flex-1">
            <div className="relative flex-1 sm:max-w-md">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari berdasarkan nama siswa, layanan, atau catatan..." 
                className="w-full pl-11 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all text-sm font-medium"
              />
            </div>
            {!assignedKelas && (
              <select 
                value={selectedKelas}
                onChange={(e) => setSelectedKelas(e.target.value)}
                className="px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all text-sm font-bold text-slate-600 outline-none"
              >
                <option value="Semua">Semua Kelas</option>
                {classes.map(c => <option key={c} value={c}>Kelas {c}</option>)}
              </select>
            )}

            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl shrink-0">
              {(['Semua', 'Individu', 'Kelompok'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setSelectedJenis(tab)}
                  className={cn(
                    "px-3 py-1.5 text-xs font-bold rounded-lg transition-all whitespace-nowrap",
                    selectedJenis === tab
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>
          <div className="text-xs font-bold text-slate-400 uppercase tracking-widest tabular-nums">{filteredKonseling.length} Sesi Tercatat</div>
        </div>

        <div className="p-6 grid grid-cols-1 xl:grid-cols-2 gap-6">
          {filteredKonseling.map((k) => {
            const participants = getParticipantList(k);
            if (participants.length === 0) return null;

            const isKelompok = k.jenis === 'Kelompok' || participants.length > 1;
            const sessionDate = new Date(k.tanggal);

            return (
              <div key={k.id} className="bg-white border border-slate-200 rounded-2xl shadow-xs hover:shadow-md transition-all group overflow-hidden flex flex-col">
                <div className="p-5 flex-1 space-y-4">
                  <div className="flex justify-between items-start gap-4">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className={cn("p-2.5 rounded-xl shrink-0", isKelompok ? "bg-indigo-50 text-indigo-600" : "bg-blue-50 text-blue-600")}>
                        {isKelompok ? <Users className="w-5 h-5" /> : <MessageSquare className="w-5 h-5" />}
                      </div>
                      <div className="min-w-0">
                        {isKelompok ? (
                          <>
                            <h3 className="font-bold text-slate-900">
                              Konseling Kelompok ({participants.length} Siswa)
                            </h3>
                            <p className="text-slate-500 text-xs mt-0.5 line-clamp-2">
                              {participants.map(p => `${p.nama} (${p.kelas})`).join(', ')}
                            </p>
                          </>
                        ) : (
                          <>
                            <h3 className="font-bold text-slate-900 truncate">{participants[0].nama}</h3>
                            <p className="text-slate-500 text-xs font-medium">{participants[0].kelas}</p>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs text-slate-400">{format(sessionDate, 'eeee', { locale: idID })}</p>
                      <p className="font-bold text-slate-700 text-sm tabular-nums">{format(sessionDate, 'dd MMM yyyy', { locale: idID })}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 border-y border-slate-100 py-2.5">
                    <span className={cn("font-bold", isKelompok ? "text-indigo-700" : "text-blue-700")}>
                      {isKelompok ? 'Kelompok' : 'Individu'}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-600" /> {k.layanan}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <User className="w-3.5 h-3.5" /> {k.guru}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Catatan Sesi</p>
                    <p className="text-slate-600 text-sm leading-relaxed whitespace-pre-line">{k.keterangan}</p>
                  </div>

                  {k.tindaklanjut ? (
                    <div className="p-4 bg-blue-50/60 rounded-xl border border-blue-100 space-y-1">
                      <p className="text-xs font-bold text-blue-700 uppercase tracking-wider">Rencana Tindak Lanjut</p>
                      <p className="text-blue-900 text-sm font-semibold leading-relaxed">{k.tindaklanjut}</p>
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
                        onClick={() => setPrintItem(k)}
                        className="text-xs font-bold text-slate-600 hover:text-blue-700 flex items-center gap-1.5 py-1 px-2.5 rounded-lg hover:bg-white transition-all"
                        title="Cetak Catatan Konseling"
                      >
                        <Printer className="w-3.5 h-3.5" /> Cetak Catatan
                      </button>
                    ) : <span />}

                    {(canEdit || canDelete) && (
                      <div className="flex gap-1">
                        {canEdit && (
                          <button type="button" onClick={() => handleEdit(k)} className="p-2 text-indigo-500 hover:text-indigo-700 hover:bg-white rounded-lg transition-all" title="Edit">
                            <Edit2 className="w-4 h-4" />
                          </button>
                        )}
                        {canDelete && (
                          <button type="button" onClick={() => setDeleteId(k.id)} className="p-2 text-rose-500 hover:text-rose-700 hover:bg-white rounded-lg transition-all" title="Hapus">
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
          {filteredKonseling.length === 0 && (
            <div className="col-span-full py-20 text-center text-slate-400 italic">
              Tidak ada catatan konseling
            </div>
          )}
        </div>
      </div>

      {/* Single Session Print Modal */}
      {printItem && (() => {
        const participants = getParticipantList(printItem);
        const isKelompok = printItem.jenis === 'Kelompok' || participants.length > 1;
        return (
          <PrintReportModal
            title="Cetak Catatan Layanan Konseling"
            reportHeading={isKelompok ? 'LAPORAN PELAKSANAAN KONSELING KELOMPOK' : 'LAPORAN PELAKSANAAN KONSELING INDIVIDU'}
            defaultNomor={`BK-KS/${format(new Date(printItem.tanggal), 'yyyy/MM')}/${printItem.id.substring(0, 5)}`}
            defaultTanggal={printItem.tanggal}
            guruNama={printItem.guru || activeGuru}
            onClose={() => setPrintItem(null)}
          >
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
              <div className="grid grid-cols-3 gap-2">
                <span className="font-bold text-slate-500">Jenis Layanan:</span>
                <span className="col-span-2 font-bold text-slate-900">{isKelompok ? 'Konseling Kelompok' : 'Konseling Individu'}</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <span className="font-bold text-slate-500">Bidang Bimbingan:</span>
                <span className="col-span-2 font-medium text-slate-900">{printItem.layanan}</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <span className="font-bold text-slate-500">Hari / Tanggal:</span>
                <span className="col-span-2 font-medium text-slate-900">
                  {format(new Date(printItem.tanggal), 'EEEE, dd MMMM yyyy', { locale: idID })}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <span className="font-bold text-slate-500">{isKelompok ? 'Peserta Siswa:' : 'Nama Siswa:'}</span>
                <div className="col-span-2 font-bold text-slate-900">
                  {isKelompok ? (
                    <ol className="list-decimal list-inside space-y-0.5 font-medium">
                      {participants.map(p => (
                        <li key={p.id}><span className="font-bold">{p.nama}</span> ({p.kelas})</li>
                      ))}
                    </ol>
                  ) : (
                    <span>{participants[0] ? `${participants[0].nama} (${participants[0].kelas})` : '-'}</span>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <h4 className="font-bold text-slate-800 uppercase tracking-wide mb-1 border-b border-slate-200 pb-1">
                  A. Catatan Proses &amp; Permasalahan:
                </h4>
                <p className="text-slate-700 leading-relaxed whitespace-pre-line p-2.5 bg-slate-50/50 rounded-lg">
                  {printItem.keterangan}
                </p>
              </div>
              <div>
                <h4 className="font-bold text-slate-800 uppercase tracking-wide mb-1 border-b border-slate-200 pb-1">
                  B. Rencana Tindak Lanjut:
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
          title="Cetak Laporan Rekapitulasi Konseling"
          reportHeading="LAPORAN REKAPITULASI LAYANAN KONSELING"
          defaultNomor={`BK-RKS/${new Date().getFullYear()}/${String(new Date().getMonth() + 1).padStart(2, '0')}`}
          guruNama={activeGuru}
          onClose={() => setShowRecapPrint(false)}
        >
          <div className="flex flex-wrap justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs">
            <span><strong>Jenis:</strong> {selectedJenis}</span>
            <span><strong>Filter Kelas:</strong> {assignedKelas || selectedKelas}</span>
            <span><strong>Jumlah Sesi:</strong> {filteredKonseling.length} Sesi</span>
          </div>

          <table className="w-full border-collapse border border-slate-300 text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-800">
                <th className="border border-slate-300 px-2 py-2 text-center w-9">No</th>
                <th className="border border-slate-300 px-2 py-2 text-center w-24">Tanggal</th>
                <th className="border border-slate-300 px-2 py-2 text-center w-20">Jenis</th>
                <th className="border border-slate-300 px-2 py-2 text-left">Siswa / Peserta</th>
                <th className="border border-slate-300 px-2 py-2 text-center w-20">Bidang</th>
                <th className="border border-slate-300 px-2 py-2 text-left">Catatan Sesi</th>
                <th className="border border-slate-300 px-2 py-2 text-left">Tindak Lanjut</th>
              </tr>
            </thead>
            <tbody>
              {filteredKonseling.map((k, idx) => {
                const participants = getParticipantList(k);
                const isKelompok = k.jenis === 'Kelompok' || participants.length > 1;
                return (
                  <tr key={k.id}>
                    <td className="border border-slate-300 px-2 py-1.5 text-center tabular-nums">{idx + 1}</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center tabular-nums">{format(new Date(k.tanggal), 'dd/MM/yyyy')}</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center">{isKelompok ? 'Kelompok' : 'Individu'}</td>
                    <td className="border border-slate-300 px-2 py-1.5 font-medium">
                      {participants.map(p => `${p.nama} (${p.kelas})`).join(', ')}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center">{k.layanan}</td>
                    <td className="border border-slate-300 px-2 py-1.5">{k.keterangan}</td>
                    <td className="border border-slate-300 px-2 py-1.5">{k.tindaklanjut || '-'}</td>
                  </tr>
                );
              })}
              {filteredKonseling.length === 0 && (
                <tr>
                  <td colSpan={7} className="border border-slate-300 px-3 py-6 text-center text-slate-400 italic">
                    Tidak ada catatan konseling untuk dicetak.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </PrintReportModal>
      )}

      {/* Delete Confirmation Modal */}
      {deleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => !isDeleting && setDeleteId(null)} />
          <div className="relative bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
            <div className="p-6 bg-rose-50 border-b border-rose-100">
              <div className="flex items-center gap-3 text-rose-600">
                <Trash2 className="w-6 h-6" />
                <h3 className="font-black text-lg uppercase tracking-tight">Konfirmasi Hapus</h3>
              </div>
            </div>
            <div className="p-8 space-y-6">
              <p className="text-slate-600 leading-relaxed font-sans">
                Apakah Anda yakin ingin menghapus catatan konseling ini? Tindakan ini tidak dapat dibatalkan.
              </p>
              <div className="flex gap-3">
                <button 
                  type="button"
                  onClick={() => setDeleteId(null)}
                  disabled={isDeleting}
                  className="flex-1 px-4 py-3 rounded-xl font-bold text-slate-500 bg-slate-100 hover:bg-slate-200 transition-all font-sans"
                >
                  Batal
                </button>
                <button 
                  type="button"
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="flex-1 px-4 py-3 rounded-xl font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-lg shadow-rose-200 transition-all flex items-center justify-center gap-2 font-sans"
                >
                  {isDeleting ? 'Menghapus...' : 'Ya, Hapus'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
