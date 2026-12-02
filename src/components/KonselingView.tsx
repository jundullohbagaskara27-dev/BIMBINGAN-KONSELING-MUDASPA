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
  Check
} from 'lucide-react';
import { Siswa, Konseling, Settings } from '../types.ts';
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

interface KonselingViewProps {
  konseling: Konseling[];
  siswa: Siswa[];
  settings: Settings;
}

export default function KonselingView({ konseling, siswa, settings }: KonselingViewProps) {
  const [showForm, setShowForm] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [editingKonseling, setEditingKonseling] = useState<Konseling | null>(null);

  // Form State
  const activeGuru = settings.guru_nama || settings.guru1_nama || 'Jundi Jundulloh, S.Pd';
  const [jenis, setJenis] = useState<'Individu' | 'Kelompok'>('Individu');
  const [siswaId, setSiswaId] = useState('');
  const [siswaIds, setSiswaIds] = useState<string[]>([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [memberKelas, setMemberKelas] = useState('Semua');
  const [tanggal, setTanggal] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [layanan, setLayanan] = useState('');
  const [guru, setGuru] = useState(activeGuru);
  const [keterangan, setKeterangan] = useState('');
  const [tindaklanjut, setTindaklanjut] = useState('');

  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [selectedKelas, setSelectedKelas] = useState<string>('Semua');
  const [selectedJenis, setSelectedJenis] = useState<'Semua' | 'Individu' | 'Kelompok'>('Semua');

  const classes = Array.from(new Set(siswa.map(s => s.kelas))).sort();

  const resetForm = () => {
    setJenis('Individu');
    setSiswaId('');
    setSiswaIds([]);
    setMemberSearch('');
    setMemberKelas('Semua');
    setTanggal(format(new Date(), 'yyyy-MM-dd'));
    setLayanan('');
    setGuru(activeGuru);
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

    setIsDeleting(true);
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
      setIsDeleting(false);
    }
  };

  const handleEdit = (k: Konseling) => {
    const kJenis: 'Individu' | 'Kelompok' = k.jenis === 'Kelompok' || (k.siswaIds && k.siswaIds.length > 1) ? 'Kelompok' : 'Individu';
    setEditingKonseling(k);
    setJenis(kJenis);
    setSiswaId(k.siswaId || '');
    setSiswaIds(k.siswaIds && k.siswaIds.length > 0 ? k.siswaIds : (k.siswaId ? [k.siswaId] : []));
    setTanggal(k.tanggal);
    setLayanan(k.layanan);
    setGuru(k.guru);
    setKeterangan(k.keterangan);
    setTindaklanjut(k.tindaklanjut || '');
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Layanan Konseling</h1>
          <p className="text-slate-500 text-sm mt-1">Dokumentasi sesi konseling individu maupun konseling kelompok siswa.</p>
        </div>
        <button 
          onClick={() => { resetForm(); setShowForm(true); }}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 shadow-lg shadow-blue-100 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" /> Tambah Sesi
        </button>
      </div>

      {showForm && (
        <div className="bg-white p-6 md:p-8 rounded-2xl shadow-xl border border-blue-100 relative overflow-hidden">
          <div className="flex justify-between items-center mb-6 pb-4 border-b border-slate-100">
            <div>
              <h2 className="font-bold text-xl text-slate-800">{editingKonseling ? 'Edit Sesi Konseling' : 'Catat Sesi Konseling Baru'}</h2>
              <p className="text-xs text-slate-500 mt-0.5">Pilih jenis konseling individu atau kelompok beserta bidang layanannya.</p>
            </div>
            <button onClick={resetForm} className="text-slate-400 hover:text-slate-600 transition-colors p-1">
              <X className="w-6 h-6" />
            </button>
          </div>
          
          <form onSubmit={handleSave} className="space-y-6">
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

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {jenis === 'Individu' ? (
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Pilih Siswa</label>
                  <select 
                    value={siswaId} onChange={(e) => setSiswaId(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all font-medium"
                  >
                    <option value="">-- Pilih Siswa --</option>
                    {siswa.map(s => <option key={s.id} value={s.id}>{s.nama} ({s.kelas})</option>)}
                  </select>
                </div>
              ) : null}

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Tanggal</label>
                <input 
                  type="date"
                  value={tanggal} onChange={(e) => setTanggal(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all font-medium"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Bidang Layanan</label>
                <select 
                  value={layanan} onChange={(e) => setLayanan(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all font-medium"
                >
                  <option value="">-- Pilih Bidang --</option>
                  <option>Pribadi</option>
                  <option>Sosial</option>
                  <option>Akademik</option>
                  <option>Karir</option>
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
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-4">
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
                  <select
                    value={memberKelas}
                    onChange={(e) => setMemberKelas(e.target.value)}
                    className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="Semua">Semua Kelas</option>
                    {classes.map(c => <option key={c} value={c}>Kelas {c}</option>)}
                  </select>
                </div>

                <div className="max-h-52 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pr-1">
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
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Catatan Konseling</label>
              <textarea 
                value={keterangan} onChange={(e) => setKeterangan(e.target.value)}
                placeholder="Detail permasalahan, dinamika sesi, dan hasil diskusi..." 
                className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all font-medium min-h-32"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Tindak Lanjut / Rekomendasi</label>
              <textarea 
                value={tindaklanjut} onChange={(e) => setTindaklanjut(e.target.value)}
                placeholder="Apa yang harus dilakukan selanjutnya..." 
                className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all font-medium min-h-24"
              />
            </div>
            
            <div>
              <button 
                type="submit"
                disabled={isDeleting}
                className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-8 py-3 rounded-xl font-bold shadow-lg shadow-blue-100 transition-all active:scale-95"
              >
                {editingKonseling ? 'Simpan Perubahan' : 'Simpan Catatan Konseling'}
              </button>
            </div>
          </form>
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
            <select 
              value={selectedKelas}
              onChange={(e) => setSelectedKelas(e.target.value)}
              className="px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all text-sm font-bold text-slate-600 outline-none"
            >
              <option value="Semua">Semua Kelas</option>
              {classes.map(c => <option key={c} value={c}>Kelas {c}</option>)}
            </select>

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

                <div className="bg-slate-50 px-4 py-2.5 flex justify-end gap-2 border-t border-slate-100">
                  <button onClick={() => handleEdit(k)} className="p-2 text-indigo-500 hover:text-indigo-700 hover:bg-white rounded-lg transition-all" title="Edit">
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button onClick={() => setDeleteId(k.id)} className="p-2 text-rose-500 hover:text-rose-700 hover:bg-white rounded-lg transition-all" title="Hapus">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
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
                  onClick={() => setDeleteId(null)}
                  disabled={isDeleting}
                  className="flex-1 px-4 py-3 rounded-xl font-bold text-slate-500 bg-slate-100 hover:bg-slate-200 transition-all font-sans"
                >
                  Batal
                </button>
                <button 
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
