import React, { useState } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  X,
  UserCheck,
  User,
  Phone
} from 'lucide-react';
import { Siswa, Konsultasi, Settings } from '../types.ts';
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp
} from 'firebase/firestore';
import { db, OperationType, handleFirestoreError } from '../lib/firebase.ts';
import { format } from 'date-fns';
import { id as idID } from 'date-fns/locale';

interface KonsultasiViewProps {
  konsultasi: Konsultasi[];
  siswa: Siswa[];
  settings: Settings;
}

const PERAN_OPTIONS: Konsultasi['peranKonsulti'][] = [
  'Orang Tua / Wali',
  'Wali Kelas',
  'Guru Mata Pelajaran',
  'Pimpinan Sekolah',
  'Lainnya'
];

export default function KonsultasiView({
  konsultasi,
  siswa,
  settings
}: KonsultasiViewProps) {
  const [showForm, setShowForm] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPeran, setSelectedPeran] = useState('Semua');
  const [selectedKelas, setSelectedKelas] = useState('Semua');
  const [editingItem, setEditingItem] = useState<Konsultasi | null>(null);

  // Form State
  const activeGuru = settings.guru_nama || settings.guru1_nama || 'Jundi Jundulloh, S.Pd';
  const [formKelasFilter, setFormKelasFilter] = useState('Semua');
  const [siswaId, setSiswaId] = useState('');
  const [tanggal, setTanggal] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [konsultiNama, setKonsultiNama] = useState('');
  const [peranKonsulti, setPeranKonsulti] = useState<Konsultasi['peranKonsulti']>('Orang Tua / Wali');
  const [kontakKonsulti, setKontakKonsulti] = useState('');
  const [layanan, setLayanan] = useState('');
  const [topik, setTopik] = useState('');
  const [guru, setGuru] = useState(activeGuru);
  const [keterangan, setKeterangan] = useState('');
  const [tindaklanjut, setTindaklanjut] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const classes = Array.from(new Set(siswa.map(s => s.kelas))).sort();

  const resetForm = () => {
    setFormKelasFilter('Semua');
    setSiswaId('');
    setTanggal(format(new Date(), 'yyyy-MM-dd'));
    setKonsultiNama('');
    setPeranKonsulti('Orang Tua / Wali');
    setKontakKonsulti('');
    setLayanan('');
    setTopik('');
    setGuru(activeGuru);
    setKeterangan('');
    setTindaklanjut('');
    setEditingItem(null);
    setShowForm(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!siswaId || !tanggal || !konsultiNama.trim() || !peranKonsulti || !layanan || !topik.trim() || !keterangan.trim()) {
      alert('Siswa, tanggal, nama & peran konsulti, bidang, topik, dan hasil konsultasi wajib diisi!');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        siswaId,
        tanggal,
        konsultiNama: konsultiNama.trim(),
        peranKonsulti,
        kontakKonsulti: kontakKonsulti.trim(),
        layanan,
        topik: topik.trim(),
        guru,
        keterangan: keterangan.trim(),
        tindaklanjut: tindaklanjut.trim()
      };

      if (editingItem) {
        await updateDoc(doc(db, 'konsultasi', editingItem.id), {
          ...payload,
          updatedAt: serverTimestamp()
        });
      } else {
        await addDoc(collection(db, 'konsultasi'), {
          ...payload,
          createdAt: serverTimestamp()
        });
      }
      resetForm();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'konsultasi');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (item: Konsultasi) => {
    setEditingItem(item);
    setFormKelasFilter('Semua');
    setSiswaId(item.siswaId);
    setTanggal(item.tanggal);
    setKonsultiNama(item.konsultiNama);
    setPeranKonsulti(item.peranKonsulti);
    setKontakKonsulti(item.kontakKonsulti || '');
    setLayanan(item.layanan);
    setTopik(item.topik);
    setGuru(item.guru);
    setKeterangan(item.keterangan);
    setTindaklanjut(item.tindaklanjut || '');
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setIsSubmitting(true);
    try {
      await deleteDoc(doc(db, 'konsultasi', deleteId));
      setDeleteId(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `konsultasi/${deleteId}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const formSiswaOptions = siswa.filter(
    s => formKelasFilter === 'Semua' || s.kelas === formKelasFilter
  );

  const filteredRecords = konsultasi.filter(item => {
    const targetSiswa = siswa.find(s => s.id === item.siswaId);
    if (!targetSiswa) return false;

    const matchesSearch =
      targetSiswa.nama.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.konsultiNama.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.topik.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.keterangan.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesPeran = selectedPeran === 'Semua' || item.peranKonsulti === selectedPeran;
    const matchesKelas = selectedKelas === 'Semua' || targetSiswa.kelas === selectedKelas;

    return matchesSearch && matchesPeran && matchesKelas;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Layanan Konsultasi</h1>
          <p className="text-slate-500 text-sm mt-1">
            Dokumentasi konsultasi dengan orang tua, wali kelas, guru mata pelajaran, atau pihak terkait mengenai siswa.
          </p>
        </div>
        <button
          onClick={() => {
            resetForm();
            setShowForm(true);
          }}
          className="bg-teal-600 hover:bg-teal-700 text-white px-4 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 shadow-lg shadow-teal-100 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" /> Tambah Konsultasi
        </button>
      </div>

      {showForm && (
        <div className="bg-white p-6 md:p-8 rounded-2xl shadow-xl border border-teal-100">
          <div className="flex justify-between items-center mb-6 pb-4 border-b border-slate-100">
            <div>
              <h2 className="font-bold text-xl text-slate-800">
                {editingItem ? 'Edit Catatan Konsultasi' : 'Catat Sesi Konsultasi Baru'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Catat identitas konsulti (pihak yang berkonsultasi), siswa terkait, pokok bahasan, dan kesepakatan.
              </p>
            </div>
            <button onClick={resetForm} className="text-slate-400 hover:text-slate-600 transition-colors p-1">
              <X className="w-6 h-6" />
            </button>
          </div>

          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Filter Kelas Siswa</label>
              <select
                value={formKelasFilter}
                onChange={(e) => setFormKelasFilter(e.target.value)}
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all font-medium"
              >
                <option value="Semua">Semua Kelas</option>
                {classes.map(c => <option key={c} value={c}>Kelas {c}</option>)}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Siswa Terkait</label>
              <select
                value={siswaId}
                onChange={(e) => setSiswaId(e.target.value)}
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all font-medium"
              >
                <option value="">-- Pilih Siswa --</option>
                {formSiswaOptions.map(s => (
                  <option key={s.id} value={s.id}>{s.nama} ({s.kelas})</option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Tanggal Konsultasi</label>
              <input
                type="date"
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all font-medium"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Nama Konsulti (Pihak Bertanya)</label>
              <input
                type="text"
                value={konsultiNama}
                onChange={(e) => setKonsultiNama(e.target.value)}
                placeholder="Nama Orang Tua / Wali Kelas / Guru..."
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all font-medium"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Peran Konsulti</label>
              <select
                value={peranKonsulti}
                onChange={(e) => setPeranKonsulti(e.target.value as Konsultasi['peranKonsulti'])}
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all font-medium"
              >
                {PERAN_OPTIONS.map(opt => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">No. HP / Kontak (Opsional)</label>
              <input
                type="text"
                value={kontakKonsulti}
                onChange={(e) => setKontakKonsulti(e.target.value)}
                placeholder="08xxxxxxxxxx"
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all font-medium"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Bidang Layanan</label>
              <select
                value={layanan}
                onChange={(e) => setLayanan(e.target.value)}
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all font-medium"
              >
                <option value="">-- Pilih Bidang --</option>
                <option>Pribadi</option>
                <option>Sosial</option>
                <option>Akademik</option>
                <option>Karir</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Topik / Hal yang Dikonsultasikan</label>
              <input
                type="text"
                value={topik}
                onChange={(e) => setTopik(e.target.value)}
                placeholder="Contoh: Penurunan nilai, kehadiran, adaptasi kelas..."
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all font-medium"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Konsultan (Guru BK)</label>
              <input
                type="text"
                readOnly
                value={guru}
                className="w-full p-3 bg-slate-100 border border-slate-200 rounded-xl font-bold text-slate-700 cursor-not-allowed"
              />
            </div>

            <div className="md:col-span-2 lg:col-span-3 space-y-1">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Hasil Pembahasan Konsultasi</label>
              <textarea
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
                placeholder="Uraian kondisi siswa, masukan dari pihak konsulti, dan saran/pendampingan yang disepakati..."
                className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all font-medium min-h-32"
              />
            </div>

            <div className="md:col-span-2 lg:col-span-3 space-y-1">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Kesepakatan & Tindak Lanjut</label>
              <textarea
                value={tindaklanjut}
                onChange={(e) => setTindaklanjut(e.target.value)}
                placeholder="Langkah konkret yang dilakukan bersama orang tua / wali kelas / guru..."
                className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all font-medium min-h-24"
              />
            </div>

            <div className="md:col-span-2 lg:col-span-3">
              <button
                type="submit"
                disabled={isSubmitting}
                className="bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white px-8 py-3 rounded-xl font-bold shadow-lg shadow-teal-100 transition-all active:scale-95"
              >
                {editingItem ? 'Simpan Perubahan' : 'Simpan Catatan Konsultasi'}
              </button>
            </div>
          </form>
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
                placeholder="Cari siswa, nama konsulti, atau topik..."
                className="w-full pl-11 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all text-sm font-medium"
              />
            </div>
            <select
              value={selectedPeran}
              onChange={(e) => setSelectedPeran(e.target.value)}
              className="px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all text-sm font-bold text-slate-600"
            >
              <option value="Semua">Semua Peran Konsulti</option>
              {PERAN_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
            </select>
            <select
              value={selectedKelas}
              onChange={(e) => setSelectedKelas(e.target.value)}
              className="px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all text-sm font-bold text-slate-600"
            >
              <option value="Semua">Semua Kelas</option>
              {classes.map(c => <option key={c} value={c}>Kelas {c}</option>)}
            </select>
          </div>
          <div className="text-xs font-bold text-slate-400 uppercase tracking-widest tabular-nums">
            {filteredRecords.length} Konsultasi Tercatat
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 xl:grid-cols-2 gap-6">
          {filteredRecords.map((item) => {
            const targetSiswa = siswa.find(s => s.id === item.siswaId);
            if (!targetSiswa) return null;
            const sessionDate = new Date(item.tanggal);

            return (
              <div
                key={item.id}
                className="bg-white border border-slate-200 rounded-2xl shadow-xs hover:shadow-md transition-all flex flex-col overflow-hidden"
              >
                <div className="p-5 flex-1 space-y-4">
                  <div className="flex justify-between items-start gap-4">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="bg-teal-50 text-teal-600 p-2.5 rounded-xl shrink-0">
                        <UserCheck className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-slate-900 leading-snug">{item.topik}</h3>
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
                    <span className="font-bold text-teal-700">{item.peranKonsulti}</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="font-semibold text-slate-800">{item.konsultiNama}</span>
                    {item.kontakKonsulti && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="inline-flex items-center gap-1 text-slate-500 tabular-nums">
                          <Phone className="w-3 h-3" /> {item.kontakKonsulti}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="text-slate-600 font-medium">{item.layanan}</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <User className="w-3.5 h-3.5" /> {item.guru}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Hasil Pembahasan</p>
                    <p className="text-slate-600 text-sm leading-relaxed whitespace-pre-line">{item.keterangan}</p>
                  </div>

                  {item.tindaklanjut ? (
                    <div className="p-4 bg-teal-50/60 rounded-xl border border-teal-100 space-y-1">
                      <p className="text-xs font-bold text-teal-700 uppercase tracking-wider">Kesepakatan & Tindak Lanjut</p>
                      <p className="text-teal-950 text-sm font-semibold leading-relaxed">{item.tindaklanjut}</p>
                    </div>
                  ) : (
                    <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl text-center">
                      <p className="text-slate-400 text-xs italic">Belum ada tindak lanjut dicatat</p>
                    </div>
                  )}
                </div>

                <div className="bg-slate-50 px-4 py-2.5 flex justify-end gap-2 border-t border-slate-100">
                  <button
                    onClick={() => handleEdit(item)}
                    className="p-2 text-indigo-500 hover:text-indigo-700 hover:bg-white rounded-lg transition-all"
                    title="Edit"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setDeleteId(item.id)}
                    className="p-2 text-rose-500 hover:text-rose-700 hover:bg-white rounded-lg transition-all"
                    title="Hapus"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}

          {filteredRecords.length === 0 && (
            <div className="col-span-full py-20 text-center space-y-3">
              <p className="text-slate-400 italic text-sm">Belum ada catatan konsultasi yang sesuai</p>
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setShowForm(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 bg-teal-50 text-teal-700 hover:bg-teal-100 rounded-xl text-xs font-bold transition-colors"
              >
                <Plus className="w-4 h-4" /> Catat Konsultasi Pertama
              </button>
            </div>
          )}
        </div>
      </div>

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
                Apakah Anda yakin ingin menghapus catatan konsultasi ini? Tindakan ini tidak dapat dibatalkan.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setDeleteId(null)}
                  disabled={isSubmitting}
                  className="flex-1 px-4 py-3 rounded-xl font-bold text-slate-500 bg-slate-100 hover:bg-slate-200 transition-all"
                >
                  Batal
                </button>
                <button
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
