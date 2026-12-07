import React, { useState } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  X,
  UserCheck,
  User,
  Phone,
  Printer
} from 'lucide-react';
import { Siswa, Konsultasi, Settings, RolePermissions } from '../types.ts';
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
import PrintReportModal from './PrintReportModal.tsx';

interface KonsultasiViewProps {
  konsultasi: Konsultasi[];
  siswa: Siswa[];
  settings: Settings;
  permissions?: RolePermissions;
}

const PERAN_OPTIONS: Konsultasi['peranKonsulti'][] = [
  'Siswa',
  'Orang Tua / Wali',
  'Wali Kelas',
  'Guru Mata Pelajaran',
  'Pimpinan Sekolah',
  'Lainnya'
];

const LAYANAN_OPTIONS = ['Pribadi', 'Sosial', 'Akademik', 'Karir'];

export default function KonsultasiView({
  konsultasi,
  siswa,
  settings,
  permissions
}: KonsultasiViewProps) {
  const canCreate = permissions ? permissions.canCreate : true;
  const canEdit = permissions ? permissions.canEdit : true;
  const canDelete = permissions ? permissions.canDelete : true;
  const canPrint = permissions ? permissions.canPrint : true;
  const assignedKelas = permissions?.assignedKelas;
  const isWaliKelas = permissions?.role === 'wali_kelas';

  const [showForm, setShowForm] = useState(false);
  const [showRecapPrint, setShowRecapPrint] = useState(false);
  const [printItem, setPrintItem] = useState<Konsultasi | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPeran, setSelectedPeran] = useState('Semua');
  const [selectedKelas, setSelectedKelas] = useState('Semua');
  const [editingItem, setEditingItem] = useState<Konsultasi | null>(null);

  // Form State
  const activeGuru = settings.guru_nama || settings.guru1_nama || 'Jundi Jundulloh, S.Pd';
  const [formKelasFilter, setFormKelasFilter] = useState('Semua');
  const [siswaId, setSiswaId] = useState('');
  const [tanggal, setTanggal] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [konsultiNama, setKonsultiNama] = useState(isWaliKelas ? permissions.userName : '');
  const [peranKonsulti, setPeranKonsulti] = useState<Konsultasi['peranKonsulti']>(
    isWaliKelas ? 'Wali Kelas' : 'Orang Tua / Wali'
  );
  const [kontakKonsulti, setKontakKonsulti] = useState('');
  const [layanan, setLayanan] = useState('');
  const [topik, setTopik] = useState('');
  const [guru, setGuru] = useState(activeGuru);
  const [keterangan, setKeterangan] = useState('');
  const [tindaklanjut, setTindaklanjut] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const classes = Array.from(new Set(siswa.map(s => s.kelas))).filter(Boolean).sort();
  const isCustomLayanan = Boolean(layanan && !LAYANAN_OPTIONS.includes(layanan));

  const resetForm = () => {
    setFormKelasFilter('Semua');
    setSiswaId('');
    setTanggal(format(new Date(), 'yyyy-MM-dd'));
    setKonsultiNama(isWaliKelas ? permissions.userName : '');
    setPeranKonsulti(isWaliKelas ? 'Wali Kelas' : 'Orang Tua / Wali');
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
    setSiswaId(item.siswaId || '');
    setTanggal(item.tanggal || format(new Date(), 'yyyy-MM-dd'));
    setKonsultiNama(item.konsultiNama || '');
    setPeranKonsulti(item.peranKonsulti || 'Orang Tua / Wali');
    setKontakKonsulti(item.kontakKonsulti || '');
    setLayanan(item.layanan || '');
    setTopik(item.topik || '');
    setGuru(item.guru || activeGuru);
    setKeterangan(item.keterangan || '');
    setTindaklanjut(item.tindaklanjut || '');
    setShowForm(true);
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
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Layanan Konsultasi</h1>
            {assignedKelas && (
              <span className="px-3 py-1 rounded-full bg-teal-50 text-teal-700 border border-teal-200 text-xs font-bold">
                Kelas {assignedKelas}
              </span>
            )}
          </div>
          <p className="text-slate-500 text-sm mt-1">
            Dokumentasi konsultasi dengan orang tua, wali kelas, guru mata pelajaran, atau pihak terkait mengenai siswa.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {canPrint && (
            <button
              type="button"
              onClick={() => setShowRecapPrint(true)}
              className="bg-white hover:bg-slate-100 text-slate-700 px-4 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 border border-slate-200 shadow-xs whitespace-nowrap"
            >
              <Printer className="w-4 h-4 text-teal-600" /> Cetak Laporan
            </button>
          )}
          {canCreate && (
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(true);
              }}
              className="bg-teal-600 hover:bg-teal-700 text-white px-4 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 shadow-lg shadow-teal-100 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" /> Tambah Konsultasi
            </button>
          )}
        </div>
      </div>

      {/* Modal Tambah / Edit Konsultasi */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => !isSubmitting && resetForm()} />
          <div className="relative bg-white w-full max-w-3xl rounded-3xl shadow-2xl border border-teal-100 max-h-[90vh] flex flex-col overflow-hidden">
            <div className="h-1.5 w-full bg-teal-600 shrink-0" />
            <div className="p-6 pb-4 border-b border-slate-100 flex justify-between items-center shrink-0">
              <div>
                <h2 className="font-bold text-xl text-slate-800">
                  {editingItem ? 'Edit Catatan Konsultasi' : 'Catat Sesi Konsultasi Baru'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Catat identitas konsulti (pihak yang berkonsultasi), siswa terkait, pokok bahasan, dan kesepakatan.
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
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all font-medium"
                  >
                    <option value="Semua">Semua Kelas</option>
                    {classes.map(c => <option key={c} value={c}>Kelas {c}</option>)}
                  </select>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Siswa Terkait *</label>
                <select
                  value={siswaId}
                  onChange={(e) => setSiswaId(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all font-medium"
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
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Tanggal Konsultasi *</label>
                <input
                  type="date"
                  value={tanggal}
                  onChange={(e) => setTanggal(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all font-medium"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Nama Konsulti *</label>
                <input
                  type="text"
                  value={konsultiNama}
                  onChange={(e) => setKonsultiNama(e.target.value)}
                  placeholder="Nama Orang Tua / Wali Kelas / Guru..."
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all font-medium"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Peran Konsulti *</label>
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
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">No. HP / Kontak</label>
                <input
                  type="text"
                  value={kontakKonsulti}
                  onChange={(e) => setKontakKonsulti(e.target.value)}
                  placeholder="08xxxxxxxxxx"
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all font-medium"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Bidang Layanan *</label>
                <select
                  value={layanan}
                  onChange={(e) => setLayanan(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all font-medium"
                >
                  <option value="">-- Pilih Bidang --</option>
                  {isCustomLayanan && <option value={layanan}>{layanan}</option>}
                  {LAYANAN_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Topik / Hal Konsultasi *</label>
                <input
                  type="text"
                  value={topik}
                  onChange={(e) => setTopik(e.target.value)}
                  placeholder="Penurunan nilai, kehadiran, adaptasi..."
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
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Hasil Pembahasan Konsultasi *</label>
                <textarea
                  value={keterangan}
                  onChange={(e) => setKeterangan(e.target.value)}
                  placeholder="Uraian kondisi siswa, masukan dari pihak konsulti, dan saran/pendampingan yang disepakati..."
                  className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all font-medium min-h-24"
                />
              </div>

              <div className="md:col-span-2 lg:col-span-3 space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Kesepakatan &amp; Tindak Lanjut</label>
                <textarea
                  value={tindaklanjut}
                  onChange={(e) => setTindaklanjut(e.target.value)}
                  placeholder="Langkah konkret yang dilakukan bersama orang tua / wali kelas / guru..."
                  className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all font-medium min-h-20"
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
                  className="bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white px-7 py-2.5 rounded-xl font-bold shadow-lg shadow-teal-100 transition-all active:scale-95 text-sm"
                >
                  {isSubmitting ? 'Menyimpan...' : editingItem ? 'Simpan Perubahan' : 'Simpan Catatan Konsultasi'}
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
            {!assignedKelas && (
              <select
                value={selectedKelas}
                onChange={(e) => setSelectedKelas(e.target.value)}
                className="px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all text-sm font-bold text-slate-600"
              >
                <option value="Semua">Semua Kelas</option>
                {classes.map(c => <option key={c} value={c}>Kelas {c}</option>)}
              </select>
            )}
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
                      <p className="text-xs font-bold text-teal-700 uppercase tracking-wider">Kesepakatan &amp; Tindak Lanjut</p>
                      <p className="text-teal-950 text-sm font-semibold leading-relaxed">{item.tindaklanjut}</p>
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
                        className="text-xs font-bold text-slate-600 hover:text-teal-700 flex items-center gap-1.5 py-1 px-2.5 rounded-lg hover:bg-white transition-all"
                        title="Cetak Catatan Konsultasi"
                      >
                        <Printer className="w-3.5 h-3.5" /> Cetak Catatan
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
              <p className="text-slate-400 italic text-sm">Belum ada catatan konsultasi yang sesuai</p>
              {canCreate && (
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
              )}
            </div>
          )}
        </div>
      </div>

      {/* Single Session Print Modal */}
      {printItem && (() => {
        const student = siswa.find(s => s.id === printItem.siswaId);
        return (
          <PrintReportModal
            title="Cetak Catatan Layanan Konsultasi"
            reportHeading="CATATAN PELAKSANAAN LAYANAN KONSULTASI"
            defaultNomor={`BK-KSL/${format(new Date(printItem.tanggal), 'yyyy/MM')}/${printItem.id.substring(0, 5)}`}
            defaultTanggal={printItem.tanggal}
            guruNama={printItem.guru || activeGuru}
            leftSignature={{
              label: `Pihak Konsulti (${printItem.peranKonsulti})`,
              name: printItem.konsultiNama
            }}
            onClose={() => setPrintItem(null)}
          >
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
              <div className="grid grid-cols-3 gap-2">
                <span className="font-bold text-slate-500">Topik Konsultasi:</span>
                <span className="col-span-2 font-bold text-slate-900">{printItem.topik}</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <span className="font-bold text-slate-500">Siswa Terkait:</span>
                <span className="col-span-2 font-bold text-slate-900">{student ? `${student.nama} (${student.kelas})` : '-'}</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <span className="font-bold text-slate-500">Nama &amp; Peran Konsulti:</span>
                <span className="col-span-2 font-medium text-slate-900">
                  {printItem.konsultiNama} ({printItem.peranKonsulti}){printItem.kontakKonsulti ? ` · ${printItem.kontakKonsulti}` : ''}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <span className="font-bold text-slate-500">Hari / Tanggal:</span>
                <span className="col-span-2 font-medium text-slate-900">
                  {format(new Date(printItem.tanggal), 'EEEE, dd MMMM yyyy', { locale: idID })} · Bidang {printItem.layanan}
                </span>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <h4 className="font-bold text-slate-800 uppercase tracking-wide mb-1 border-b border-slate-200 pb-1">
                  A. Hasil Pembahasan Konsultasi:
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
          title="Cetak Laporan Rekapitulasi Konsultasi"
          reportHeading="LAPORAN REKAPITULASI LAYANAN KONSULTASI"
          defaultNomor={`BK-RKSL/${new Date().getFullYear()}/${String(new Date().getMonth() + 1).padStart(2, '0')}`}
          guruNama={activeGuru}
          onClose={() => setShowRecapPrint(false)}
        >
          <div className="flex flex-wrap justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs">
            <span><strong>Peran Konsulti:</strong> {selectedPeran}</span>
            <span><strong>Filter Kelas:</strong> {assignedKelas || selectedKelas}</span>
            <span><strong>Total Konsultasi:</strong> {filteredRecords.length} Sesi</span>
          </div>

          <table className="w-full border-collapse border border-slate-300 text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-800">
                <th className="border border-slate-300 px-2 py-2 text-center w-9">No</th>
                <th className="border border-slate-300 px-2 py-2 text-center w-24">Tanggal</th>
                <th className="border border-slate-300 px-2 py-2 text-left">Siswa</th>
                <th className="border border-slate-300 px-2 py-2 text-left">Konsulti</th>
                <th className="border border-slate-300 px-2 py-2 text-left">Topik</th>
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
                      <div className="font-semibold">{item.konsultiNama}</div>
                      <div className="text-[10px] text-slate-500">{item.peranKonsulti}</div>
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5">{item.topik}</td>
                    <td className="border border-slate-300 px-2 py-1.5">
                      <div>{item.keterangan}</div>
                      {item.tindaklanjut && <div className="text-[10px] text-slate-600 italic mt-0.5">TL: {item.tindaklanjut}</div>}
                    </td>
                  </tr>
                );
              })}
              {filteredRecords.length === 0 && (
                <tr>
                  <td colSpan={6} className="border border-slate-300 px-3 py-6 text-center text-slate-400 italic">
                    Tidak ada catatan konsultasi untuk dicetak.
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
                Apakah Anda yakin ingin menghapus catatan konsultasi ini? Tindakan ini tidak dapat dibatalkan.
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
