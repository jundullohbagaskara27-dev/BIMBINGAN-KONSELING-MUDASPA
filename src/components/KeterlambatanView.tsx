import React, { useState } from 'react';
import { 
  Plus, 
  Search, 
  Trash2, 
  Calendar,
  Edit2,
  UserPlus,
  X,
  Printer
} from 'lucide-react';
import { Siswa, Keterlambatan, Settings, DAFTAR_KELAS_MUDASPA, RolePermissions } from '../types.ts';
import { 
  collection, 
  addDoc, 
  deleteDoc, 
  doc, 
  updateDoc,
  serverTimestamp 
} from 'firebase/firestore';
import { db, OperationType, handleFirestoreError } from '../lib/firebase.ts';
import { format } from 'date-fns';
import { id as idID } from 'date-fns/locale';
import PrintReportModal from './PrintReportModal.tsx';

interface KeterlambatanViewProps {
  keterlambatan: Keterlambatan[];
  siswa: Siswa[];
  settings: Settings;
  permissions?: RolePermissions;
}

export default function KeterlambatanView({ keterlambatan, siswa, settings, permissions }: KeterlambatanViewProps) {
  const canCreate = permissions ? permissions.canCreate : true;
  const canEdit = permissions ? permissions.canEdit : true;
  const canDelete = permissions ? permissions.canDelete : true;
  const canPrint = permissions ? permissions.canPrint : true;
  const canQuickAddSiswa = permissions ? permissions.canQuickAddSiswa : true;
  const assignedKelas = permissions?.assignedKelas;

  const [searchTerm, setSearchTerm] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const activeGuru = settings.guru_nama || settings.guru1_nama || 'Jundi Jundulloh, S.Pd';
  
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  
  // Form State Lateness
  const [siswaId, setSiswaId] = useState('');
  const [tanggal, setTanggal] = useState(format(new Date(), 'yyyy-MM-dd'));

  // Form State Quick Add Siswa
  const [isAddingSiswa, setIsAddingSiswa] = useState(false);
  const [newSiswaNama, setNewSiswaNama] = useState('');
  const [newSiswaKelas, setNewSiswaKelas] = useState('');

  const resetForm = () => {
    setEditingId(null);
    setSiswaId('');
    setTanggal(format(new Date(), 'yyyy-MM-dd'));
    setIsAddingSiswa(false);
    setNewSiswaNama('');
    setNewSiswaKelas('');
    setShowForm(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!siswaId || !tanggal) {
      alert('Siswa dan Tanggal wajib diisi!');
      return;
    }

    setIsSaving(true);
    try {
      if (editingId) {
        await updateDoc(doc(db, 'keterlambatan', editingId), {
          siswaId,
          tanggal,
          updatedAt: serverTimestamp()
        });
      } else {
        await addDoc(collection(db, 'keterlambatan'), {
          siswaId,
          tanggal,
          createdAt: serverTimestamp()
        });
      }
      resetForm();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'keterlambatan');
    } finally {
      setIsSaving(false);
    }
  };

  const handleQuickAddSiswa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSiswaNama.trim() || !newSiswaKelas) {
      alert('Nama dan Kelas wajib diisi!');
      return;
    }
    setIsSaving(true);
    try {
      const docRef = await addDoc(collection(db, 'siswa'), {
        nama: newSiswaNama.trim(),
        kelas: newSiswaKelas,
        jk: 'Laki-laki',
        createdAt: serverTimestamp()
      });
      setSiswaId(docRef.id);
      setIsAddingSiswa(false);
      setNewSiswaNama('');
      setNewSiswaKelas('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'siswa');
    } finally {
      setIsSaving(false);
    }
  };

  const handleEdit = (k: Keterlambatan) => {
    setIsAddingSiswa(false);
    setEditingId(k.id);
    setSiswaId(k.siswaId || '');
    setTanggal(k.tanggal || format(new Date(), 'yyyy-MM-dd'));
    setShowForm(true);
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setIsDeleting(true);
    try {
      await deleteDoc(doc(db, 'keterlambatan', deleteId));
      setDeleteId(null);
    } catch (error) {
      console.error("Error deleting keterlambatan:", error);
      alert("Gagal menghapus data: " + (error instanceof Error ? error.message : String(error)));
    } finally {
      setIsDeleting(false);
    }
  };

  const [selectedKelas, setSelectedKelas] = useState<string>('Semua');

  const classes = Array.from(new Set([...DAFTAR_KELAS_MUDASPA, ...siswa.map(s => s.kelas)])).filter(Boolean).sort();
  const sortedSiswa = [...siswa].sort((a, b) => a.nama.localeCompare(b.nama));

  const filteredKeterlambatan = keterlambatan
    .filter(k => {
      const targetSiswa = siswa.find(s => s.id === k.siswaId);
      if (!targetSiswa) return false;
      
      const matchesSearch = targetSiswa.nama.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesKelas = selectedKelas === 'Semua' || targetSiswa.kelas === selectedKelas;

      return matchesSearch && matchesKelas;
    })
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal));

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-3xl font-bold text-orange-600 tracking-tight">Presensi Terlambat</h1>
            {assignedKelas && (
              <span className="px-3 py-1 rounded-lg bg-teal-50 text-teal-700 border border-teal-200 text-xs font-bold">
                Kelas {assignedKelas}
              </span>
            )}
          </div>
          <p className="text-slate-500 text-sm mt-1">Pencatatan harian siswa yang datang terlambat.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canPrint && (
            <button
              type="button"
              onClick={() => setShowPrintModal(true)}
              className="bg-white hover:bg-slate-100 text-slate-700 px-4 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 border border-slate-200 shadow-xs"
            >
              <Printer className="w-4 h-4 text-orange-600" /> Cetak Laporan
            </button>
          )}
          {canCreate && (
            <button 
              type="button"
              onClick={() => { resetForm(); setShowForm(true); }}
              className="bg-orange-600 hover:bg-orange-700 text-white px-4 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 shadow-lg shadow-orange-100"
            >
              <Plus className="w-4 h-4" /> Catat Terlambat
            </button>
          )}
        </div>
      </div>

      {/* Modal Tambah / Edit Keterlambatan */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => !isSaving && resetForm()} />
          <div className="relative bg-white w-full max-w-xl rounded-3xl shadow-2xl border border-orange-100 overflow-hidden">
            <div className="h-1.5 w-full bg-orange-600" />
            <div className="p-6 pb-4 border-b border-slate-100 flex justify-between items-center">
              <div>
                <h2 className="font-bold text-xl text-slate-800">{editingId ? 'Edit Catatan Terlambat' : 'Catat Keterlambatan Baru'}</h2>
                {canQuickAddSiswa && (
                  <button 
                    type="button"
                    onClick={() => setIsAddingSiswa(!isAddingSiswa)} 
                    className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 mt-1"
                  >
                    <UserPlus className="w-3.5 h-3.5" /> {isAddingSiswa ? 'Kembali Pilih Siswa' : 'Tambah Siswa Cepat'}
                  </button>
                )}
              </div>
              <button type="button" onClick={resetForm} disabled={isSaving} className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100">
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="p-6">
              {isAddingSiswa ? (
                <form onSubmit={handleQuickAddSiswa} className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Nama Lengkap Siswa *</label>
                    <input 
                      placeholder="Nama Lengkap Siswa..."
                      value={newSiswaNama} onChange={e => setNewSiswaNama(e.target.value)}
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Kelas *</label>
                    <select 
                      value={newSiswaKelas} onChange={e => setNewSiswaKelas(e.target.value)}
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                      required
                    >
                      <option value="">-- Pilih Kelas --</option>
                      {DAFTAR_KELAS_MUDASPA.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="pt-2 flex justify-end gap-3">
                    <button type="button" onClick={() => setIsAddingSiswa(false)} className="px-5 py-2.5 rounded-xl font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 text-sm">
                      Kembali
                    </button>
                    <button type="submit" disabled={isSaving} className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold px-6 py-2.5 rounded-xl shadow-lg shadow-indigo-100 text-sm">
                      {isSaving ? 'Menyimpan...' : 'Simpan & Pilih'}
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleSave} className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Pilih Siswa *</label>
                    <select 
                      value={siswaId} onChange={(e) => setSiswaId(e.target.value)}
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 font-medium"
                      required
                    >
                      <option value="">-- Pilih Siswa --</option>
                      {siswaId && !siswa.some(s => s.id === siswaId) && (
                        <option value={siswaId}>Siswa Terpilih</option>
                      )}
                      {sortedSiswa.map(s => <option key={s.id} value={s.id}>{s.nama} ({s.kelas})</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Tanggal *</label>
                    <input 
                      type="date"
                      value={tanggal} onChange={(e) => setTanggal(e.target.value)}
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 font-medium"
                      required
                    />
                  </div>
                  <div className="pt-3 flex justify-end gap-3 border-t border-slate-100">
                    <button type="button" onClick={resetForm} disabled={isSaving} className="px-6 py-2.5 rounded-xl font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 text-sm">
                      Batal
                    </button>
                    <button type="submit" disabled={isSaving} className="bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white font-bold px-7 py-2.5 rounded-xl shadow-lg shadow-orange-100 flex items-center justify-center gap-2 text-sm">
                      {editingId ? <Edit2 className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                      {isSaving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Masukkan Data'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden">
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex flex-col md:flex-row gap-4 w-full md:w-auto flex-1">
            <div className="relative flex-1 md:max-w-md">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari nama siswa..." 
                className="w-full pl-11 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 text-sm font-medium"
              />
            </div>
            {!assignedKelas && (
              <select 
                value={selectedKelas}
                onChange={(e) => setSelectedKelas(e.target.value)}
                className="px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 transition-all text-sm font-bold text-slate-600 outline-none"
              >
                <option value="Semua">Semua Kelas</option>
                {classes.map(c => <option key={c} value={c}>Kelas {c}</option>)}
              </select>
            )}
          </div>
          <div className="flex items-center gap-4">
            <div className="text-center px-4">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">Total</p>
              <p className="text-lg font-black text-orange-600 leading-tight">{keterlambatan.length}</p>
            </div>
            <div className="w-px h-8 bg-slate-200" />
            <div className="text-center px-4">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">Siswa</p>
              <p className="text-lg font-black text-orange-600 leading-tight">{new Set(keterlambatan.map(k => k.siswaId)).size}</p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[10px] tracking-widest">
              <tr>
                <th className="px-6 py-4 text-left">Nama Siswa</th>
                <th className="px-6 py-4 text-left">Kelas</th>
                <th className="px-6 py-4 text-left">Tanggal Insiden</th>
                {(canEdit || canDelete) && <th className="px-6 py-4 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredKeterlambatan.map((k) => {
                const targetSiswa = siswa.find(s => s.id === k.siswaId);
                if (!targetSiswa) return null;
                return (
                  <tr key={k.id} className="hover:bg-orange-50/30 transition-colors group">
                    <td className="px-6 py-4 font-bold text-slate-700">{targetSiswa.nama}</td>
                    <td className="px-6 py-4">
                      <span className="bg-slate-100 text-slate-600 px-2.5 py-1 rounded-lg font-bold text-[10px] uppercase tracking-wider">{targetSiswa.kelas}</span>
                    </td>
                    <td className="px-6 py-4 text-slate-500 font-medium">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-orange-400" />
                        {format(new Date(k.tanggal), 'dd MMMM yyyy', { locale: idID })}
                      </div>
                    </td>
                    {(canEdit || canDelete) && (
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-1">
                          {canEdit && (
                            <button type="button" onClick={() => handleEdit(k)} className="p-2 text-indigo-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-all" title="Edit">
                              <Edit2 className="w-4 h-4" />
                            </button>
                          )}
                          {canDelete && (
                            <button type="button" onClick={() => setDeleteId(k.id)} className="p-2 text-rose-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all" title="Hapus">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
              {filteredKeterlambatan.length === 0 && (
                <tr>
                  <td colSpan={(canEdit || canDelete) ? 4 : 3} className="px-6 py-20 text-center text-slate-400 italic">
                    Belum ada data keterlambatan ditemukan
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Printable Report Modal */}
      {showPrintModal && (
        <PrintReportModal
          title="Cetak Laporan Presensi Terlambat"
          reportHeading="LAPORAN REKAPITULASI KETERLAMBATAN SISWA"
          defaultNomor={`BK-PT/${new Date().getFullYear()}/${String(new Date().getMonth() + 1).padStart(2, '0')}`}
          guruNama={activeGuru}
          onClose={() => setShowPrintModal(false)}
        >
          <div className="flex flex-wrap justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs">
            <span><strong>Filter Kelas:</strong> {assignedKelas || selectedKelas}</span>
            <span><strong>Total Kejadian:</strong> {filteredKeterlambatan.length} Catatan</span>
          </div>

          <table className="w-full border-collapse border border-slate-300 text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-800">
                <th className="border border-slate-300 px-3 py-2 text-center w-12">No</th>
                <th className="border border-slate-300 px-3 py-2 text-center w-36">Tanggal</th>
                <th className="border border-slate-300 px-3 py-2 text-left">Nama Siswa</th>
                <th className="border border-slate-300 px-3 py-2 text-center w-24">Kelas</th>
              </tr>
            </thead>
            <tbody>
              {filteredKeterlambatan.map((k, idx) => {
                const targetSiswa = siswa.find(s => s.id === k.siswaId);
                return (
                  <tr key={k.id}>
                    <td className="border border-slate-300 px-3 py-1.5 text-center tabular-nums">{idx + 1}</td>
                    <td className="border border-slate-300 px-3 py-1.5 text-center tabular-nums">
                      {format(new Date(k.tanggal), 'dd MMMM yyyy', { locale: idID })}
                    </td>
                    <td className="border border-slate-300 px-3 py-1.5 font-semibold">{targetSiswa?.nama || '-'}</td>
                    <td className="border border-slate-300 px-3 py-1.5 text-center">{targetSiswa?.kelas || '-'}</td>
                  </tr>
                );
              })}
              {filteredKeterlambatan.length === 0 && (
                <tr>
                  <td colSpan={4} className="border border-slate-300 px-3 py-6 text-center text-slate-400 italic">
                    Tidak ada data keterlambatan untuk dicetak.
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
                Apakah Anda yakin ingin menghapus data keterlambatan ini? Tindakan ini tidak dapat dibatalkan.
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
