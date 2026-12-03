import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  X,
  Printer,
  BookOpenCheck,
  User,
  Calendar,
  TrendingUp,
  AlertTriangle,
  Eye,
  CheckCircle2
} from 'lucide-react';
import {
  Siswa,
  CatatanPerkembangan,
  Konseling,
  BimbinganKelompok,
  Konsultasi,
  KoordinasiOrtu,
  HomeVisit,
  Pelanggaran,
  Keterlambatan,
  Settings,
  DAFTAR_KELAS_MUDASPA
} from '../types.ts';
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

interface CatatanPerkembanganViewProps {
  catatanPerkembangan: CatatanPerkembangan[];
  siswa: Siswa[];
  konseling: Konseling[];
  bimbinganKelompok: BimbinganKelompok[];
  konsultasi: Konsultasi[];
  koordinasiOrtu: KoordinasiOrtu[];
  homeVisit: HomeVisit[];
  pelanggaran: Pelanggaran[];
  keterlambatan: Keterlambatan[];
  settings: Settings;
}

const ASPEK_OPTIONS = [
  'Pribadi',
  'Sosial',
  'Akademik',
  'Karir',
  'Kedisiplinan',
  'Emosi & Kesehatan'
];

const STATUS_OPTIONS: CatatanPerkembangan['statusPerkembangan'][] = [
  'Baik / Kondusif',
  'Berkembang Positif',
  'Perlu Pendampingan',
  'Prioritas Khusus'
];

const STATUS_BADGE_MAP: Record<CatatanPerkembangan['statusPerkembangan'], string> = {
  'Baik / Kondusif': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Berkembang Positif': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Perlu Pendampingan': 'bg-amber-50 text-amber-700 border-amber-200',
  'Prioritas Khusus': 'bg-rose-50 text-rose-700 border-rose-200'
};

export default function CatatanPerkembanganView({
  catatanPerkembangan,
  siswa,
  konseling,
  bimbinganKelompok,
  konsultasi,
  koordinasiOrtu,
  homeVisit,
  pelanggaran,
  keterlambatan,
  settings
}: CatatanPerkembanganViewProps) {
  const [activeTab, setActiveTab] = useState<'per_siswa' | 'semua_catatan'>('per_siswa');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedKelas, setSelectedKelas] = useState('Semua');
  const [selectedStatus, setSelectedStatus] = useState<'Semua' | CatatanPerkembangan['statusPerkembangan'] | 'Belum Dicatat'>('Semua');
  const [selectedAspek, setSelectedAspek] = useState('Semua');

  // Form Modal State
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<CatatanPerkembangan | null>(null);
  const activeGuru = settings.guru_nama || settings.guru1_nama || 'Jundi Jundulloh, S.Pd';

  const [formKelasFilter, setFormKelasFilter] = useState('Semua');
  const [siswaId, setSiswaId] = useState('');
  const [tanggal, setTanggal] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [semester, setSemester] = useState('Ganjil');
  const [aspek, setAspek] = useState('Pribadi');
  const [statusPerkembangan, setStatusPerkembangan] = useState<CatatanPerkembangan['statusPerkembangan']>('Baik / Kondusif');
  const [kondisiAwal, setKondisiAwal] = useState('');
  const [catatan, setCatatan] = useState('');
  const [rekomendasi, setRekomendasi] = useState('');
  const [guru, setGuru] = useState(activeGuru);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Detail & Print Modals
  const [detailSiswa, setDetailSiswa] = useState<Siswa | null>(null);
  const [printStudent, setPrintStudent] = useState<Siswa | null>(null);
  const [printSingleNote, setPrintSingleNote] = useState<CatatanPerkembangan | null>(null);
  const [showRecapPrint, setShowRecapPrint] = useState(false);

  // Delete Confirm
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const classes = useMemo(
    () =>
      Array.from(
        new Set([...DAFTAR_KELAS_MUDASPA, ...siswa.map(s => s.kelas)])
      )
        .filter(Boolean)
        .sort(),
    [siswa]
  );

  const siswaMap = useMemo(() => new Map(siswa.map(s => [s.id, s])), [siswa]);

  // Group notes & BK service history per student
  const studentSummaryMap = useMemo(() => {
    const map = new Map<
      string,
      {
        notes: CatatanPerkembangan[];
        konselingCount: number;
        bimbKelCount: number;
        konsultasiCount: number;
        ortuCount: number;
        homeVisitCount: number;
        pelanggaranCount: number;
        terlambatCount: number;
      }
    >();

    const ensure = (id: string) => {
      let item = map.get(id);
      if (!item) {
        item = {
          notes: [],
          konselingCount: 0,
          bimbKelCount: 0,
          konsultasiCount: 0,
          ortuCount: 0,
          homeVisitCount: 0,
          pelanggaranCount: 0,
          terlambatCount: 0
        };
        map.set(id, item);
      }
      return item;
    };

    catatanPerkembangan.forEach(c => {
      ensure(c.siswaId).notes.push(c);
    });
    map.forEach(entry => {
      entry.notes.sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));
    });

    konseling.forEach(k => {
      const ids = k.siswaIds && k.siswaIds.length > 0 ? k.siswaIds : k.siswaId ? [k.siswaId] : [];
      ids.forEach(id => {
        ensure(id).konselingCount += 1;
      });
    });
    bimbinganKelompok.forEach(bk => {
      (bk.siswaIds || []).forEach(id => {
        ensure(id).bimbKelCount += 1;
      });
    });
    konsultasi.forEach(ks => {
      ensure(ks.siswaId).konsultasiCount += 1;
    });
    koordinasiOrtu.forEach(ko => {
      ensure(ko.siswaId).ortuCount += 1;
    });
    homeVisit.forEach(hv => {
      ensure(hv.siswaId).homeVisitCount += 1;
    });
    pelanggaran.forEach(p => {
      ensure(p.siswaId).pelanggaranCount += 1;
    });
    keterlambatan.forEach(t => {
      ensure(t.siswaId).terlambatCount += 1;
    });

    return map;
  }, [
    catatanPerkembangan,
    konseling,
    bimbinganKelompok,
    konsultasi,
    koordinasiOrtu,
    homeVisit,
    pelanggaran,
    keterlambatan
  ]);

  const studentsWithNoteCount = useMemo(
    () =>
      siswa.filter(s => (studentSummaryMap.get(s.id)?.notes.length || 0) > 0).length,
    [siswa, studentSummaryMap]
  );

  const priorityCount = useMemo(
    () =>
      catatanPerkembangan.filter(
        c =>
          c.statusPerkembangan === 'Perlu Pendampingan' ||
          c.statusPerkembangan === 'Prioritas Khusus'
      ).length,
    [catatanPerkembangan]
  );

  const positiveCount = useMemo(
    () =>
      catatanPerkembangan.filter(
        c =>
          c.statusPerkembangan === 'Baik / Kondusif' ||
          c.statusPerkembangan === 'Berkembang Positif'
      ).length,
    [catatanPerkembangan]
  );

  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return [...siswa]
      .filter(s => {
        if (selectedKelas !== 'Semua' && s.kelas !== selectedKelas) return false;
        const summary = studentSummaryMap.get(s.id);
        const latestNote = summary?.notes[0];
        if (selectedStatus === 'Belum Dicatat') {
          if (latestNote) return false;
        } else if (selectedStatus !== 'Semua') {
          if (!latestNote || latestNote.statusPerkembangan !== selectedStatus) return false;
        }
        if (selectedAspek !== 'Semua') {
          const hasAspek = summary?.notes.some(n => n.aspek === selectedAspek);
          if (!hasAspek) return false;
        }
        if (q) {
          const matchName = s.nama.toLowerCase().includes(q);
          const matchKelas = s.kelas.toLowerCase().includes(q);
          const matchNote = summary?.notes.some(
            n =>
              n.catatan.toLowerCase().includes(q) ||
              (n.rekomendasi || '').toLowerCase().includes(q)
          );
          if (!matchName && !matchKelas && !matchNote) return false;
        }
        return true;
      })
      .sort((a, b) => a.kelas.localeCompare(b.kelas) || a.nama.localeCompare(b.nama));
  }, [siswa, searchTerm, selectedKelas, selectedStatus, selectedAspek, studentSummaryMap]);

  const filteredNotes = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return [...catatanPerkembangan]
      .filter(item => {
        const s = siswaMap.get(item.siswaId);
        if (selectedKelas !== 'Semua' && s?.kelas !== selectedKelas) return false;
        if (selectedAspek !== 'Semua' && item.aspek !== selectedAspek) return false;
        if (
          selectedStatus !== 'Semua' &&
          selectedStatus !== 'Belum Dicatat' &&
          item.statusPerkembangan !== selectedStatus
        ) {
          return false;
        }
        if (q) {
          const matchSiswa = (s?.nama || '').toLowerCase().includes(q);
          const matchCatatan = item.catatan.toLowerCase().includes(q);
          const matchRek = (item.rekomendasi || '').toLowerCase().includes(q);
          if (!matchSiswa && !matchCatatan && !matchRek) return false;
        }
        return true;
      })
      .sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));
  }, [
    catatanPerkembangan,
    siswaMap,
    searchTerm,
    selectedKelas,
    selectedAspek,
    selectedStatus
  ]);

  const resetForm = () => {
    setFormKelasFilter('Semua');
    setSiswaId('');
    setTanggal(format(new Date(), 'yyyy-MM-dd'));
    setSemester('Ganjil');
    setAspek('Pribadi');
    setStatusPerkembangan('Baik / Kondusif');
    setKondisiAwal('');
    setCatatan('');
    setRekomendasi('');
    setGuru(activeGuru);
    setFormError(null);
    setEditingItem(null);
    setShowForm(false);
  };

  const openAddForStudent = (s?: Siswa) => {
    resetForm();
    if (s) {
      setFormKelasFilter(s.kelas);
      setSiswaId(s.id);
    }
    setShowForm(true);
  };

  const handleEdit = (item: CatatanPerkembangan) => {
    const s = siswaMap.get(item.siswaId);
    setEditingItem(item);
    setFormKelasFilter(s?.kelas || 'Semua');
    setSiswaId(item.siswaId);
    setTanggal(item.tanggal || format(new Date(), 'yyyy-MM-dd'));
    setSemester(item.semester || 'Ganjil');
    setAspek(item.aspek || 'Pribadi');
    setStatusPerkembangan(item.statusPerkembangan || 'Baik / Kondusif');
    setKondisiAwal(item.kondisiAwal || '');
    setCatatan(item.catatan || '');
    setRekomendasi(item.rekomendasi || '');
    setGuru(item.guru || activeGuru);
    setFormError(null);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!siswaId || !tanggal || !aspek.trim() || !catatan.trim()) {
      setFormError('Siswa, tanggal, aspek perkembangan, dan uraian catatan wajib diisi.');
      return;
    }

    setIsSubmitting(true);
    setFormError(null);
    try {
      const payload = {
        siswaId,
        tanggal,
        semester,
        aspek: aspek.trim(),
        statusPerkembangan,
        kondisiAwal: kondisiAwal.trim(),
        catatan: catatan.trim(),
        rekomendasi: rekomendasi.trim(),
        guru: guru.trim() || activeGuru
      };

      if (editingItem) {
        await updateDoc(doc(db, 'catatanperkembangan', editingItem.id), {
          ...payload,
          updatedAt: serverTimestamp()
        });
      } else {
        await addDoc(collection(db, 'catatanperkembangan'), {
          ...payload,
          createdAt: serverTimestamp()
        });
      }
      resetForm();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'catatanperkembangan');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setIsDeleting(true);
    try {
      await deleteDoc(doc(db, 'catatanperkembangan', deleteId));
      setDeleteId(null);
    } catch (error) {
      console.error('Error deleting catatan perkembangan:', error);
    } finally {
      setIsDeleting(false);
    }
  };

  const formatTgl = (tgl: string) => {
    try {
      return format(new Date(tgl), 'dd MMM yyyy', { locale: idID });
    } catch {
      return tgl;
    }
  };

  const formSiswaList = useMemo(() => {
    return [...siswa]
      .filter(s => formKelasFilter === 'Semua' || s.kelas === formKelasFilter || s.id === siswaId)
      .sort((a, b) => a.kelas.localeCompare(b.kelas) || a.nama.localeCompare(b.nama));
  }, [siswa, formKelasFilter, siswaId]);

  const isCustomAspek = Boolean(aspek && !ASPEK_OPTIONS.includes(aspek));

  // Helper to build chronological student timeline for detail/print
  const buildStudentTimeline = (s: Siswa) => {
    const events: Array<{
      tanggal: string;
      sumber: string;
      judul: string;
      detail: string;
      badge: string;
    }> = [];

    catatanPerkembangan
      .filter(c => c.siswaId === s.id)
      .forEach(c => {
        events.push({
          tanggal: c.tanggal,
          sumber: 'Catatan Perkembangan',
          judul: `${c.aspek} • ${c.statusPerkembangan}`,
          detail: c.catatan + (c.rekomendasi ? ` | Rekomendasi: ${c.rekomendasi}` : ''),
          badge: 'bg-indigo-100 text-indigo-800'
        });
      });

    konseling
      .filter(k => k.siswaId === s.id || (k.siswaIds || []).includes(s.id))
      .forEach(k => {
        events.push({
          tanggal: k.tanggal,
          sumber: `Konseling (${k.jenis || 'Individu'})`,
          judul: `Bidang ${k.layanan}`,
          detail: k.keterangan + (k.tindaklanjut ? ` | TL: ${k.tindaklanjut}` : ''),
          badge: 'bg-blue-100 text-blue-800'
        });
      });

    konsultasi
      .filter(ks => ks.siswaId === s.id)
      .forEach(ks => {
        events.push({
          tanggal: ks.tanggal,
          sumber: 'Konsultasi',
          judul: `[${ks.layanan}] ${ks.topik}`,
          detail: ks.keterangan + (ks.tindaklanjut ? ` | TL: ${ks.tindaklanjut}` : ''),
          badge: 'bg-cyan-100 text-cyan-800'
        });
      });

    koordinasiOrtu
      .filter(ko => ko.siswaId === s.id)
      .forEach(ko => {
        events.push({
          tanggal: ko.tanggal,
          sumber: 'Koordinasi Ortu',
          judul: `${ko.perihal} (${ko.status})`,
          detail: `${ko.namaOrtu} (${ko.hubungan}): ${ko.keterangan}`,
          badge: 'bg-teal-100 text-teal-800'
        });
      });

    homeVisit
      .filter(hv => hv.siswaId === s.id)
      .forEach(hv => {
        events.push({
          tanggal: hv.tanggal,
          sumber: 'Home Visit',
          judul: `Bidang ${hv.layanan}`,
          detail: hv.keterangan + (hv.tindaklanjut ? ` | TL: ${hv.tindaklanjut}` : ''),
          badge: 'bg-emerald-100 text-emerald-800'
        });
      });

    pelanggaran
      .filter(p => p.siswaId === s.id)
      .forEach(p => {
        events.push({
          tanggal: p.tanggal,
          sumber: 'Pelanggaran',
          judul: p.jenis,
          detail: p.keterangan || '-',
          badge: 'bg-rose-100 text-rose-800'
        });
      });

    keterlambatan
      .filter(t => t.siswaId === s.id)
      .forEach(t => {
        events.push({
          tanggal: t.tanggal,
          sumber: 'Keterlambatan',
          judul: 'Tercatat terlambat masuk sekolah',
          detail: '-',
          badge: 'bg-amber-100 text-amber-800'
        });
      });

    return events.sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
            Catatan Perkembangan Siswa
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Pemantauan perkembangan berkala dan rekam jejak layanan BK untuk setiap peserta didik.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowRecapPrint(true)}
            className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 px-4 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 shadow-xs"
          >
            <Printer className="w-4 h-4 text-indigo-600" /> Cetak Rekap
          </button>
          <button
            type="button"
            onClick={() => openAddForStudent()}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 shadow-lg shadow-indigo-100"
          >
            <Plus className="w-5 h-5" /> Tambah Catatan
          </button>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Siswa Terpantau
            </span>
            <User className="w-5 h-5 text-indigo-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2 tabular-nums">
            {studentsWithNoteCount}{' '}
            <span className="text-sm font-semibold text-slate-400">
              / {siswa.length}
            </span>
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Total Catatan
            </span>
            <BookOpenCheck className="w-5 h-5 text-blue-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2 tabular-nums">
            {catatanPerkembangan.length}
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Kondisi Baik / Positif
            </span>
            <TrendingUp className="w-5 h-5 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-emerald-700 mt-2 tabular-nums">
            {positiveCount}
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Perlu Pendampingan
            </span>
            <AlertTriangle className="w-5 h-5 text-amber-600" />
          </div>
          <p className="text-2xl font-black text-amber-700 mt-2 tabular-nums">
            {priorityCount}
          </p>
        </div>
      </div>

      {/* Mode Tabs + Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('per_siswa')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'per_siswa'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Per Siswa ({filteredStudents.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('semua_catatan')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'semua_catatan'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Riwayat Semua Catatan ({filteredNotes.length})
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Cari nama siswa atau isi catatan..."
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <select
            value={selectedKelas}
            onChange={e => setSelectedKelas(e.target.value)}
            className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="Semua">Semua Kelas</option>
            {classes.map(c => (
              <option key={c} value={c}>
                Kelas {c}
              </option>
            ))}
          </select>

          <select
            value={selectedAspek}
            onChange={e => setSelectedAspek(e.target.value)}
            className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="Semua">Semua Aspek</option>
            {ASPEK_OPTIONS.map(a => (
              <option key={a} value={a}>
                Aspek: {a}
              </option>
            ))}
          </select>

          <select
            value={selectedStatus}
            onChange={e =>
              setSelectedStatus(
                e.target.value as
                  | 'Semua'
                  | CatatanPerkembangan['statusPerkembangan']
                  | 'Belum Dicatat'
              )
            }
            className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="Semua">Semua Status Perkembangan</option>
            {STATUS_OPTIONS.map(st => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
            {activeTab === 'per_siswa' && (
              <option value="Belum Dicatat">Belum Ada Catatan</option>
            )}
          </select>
        </div>
      </div>

      {/* TAB 1: PER SISWA */}
      {activeTab === 'per_siswa' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="px-4 py-3.5 w-12 text-center">No</th>
                  <th className="px-4 py-3.5">Peserta Didik</th>
                  <th className="px-4 py-3.5">Rekam Layanan BK</th>
                  <th className="px-4 py-3.5">Perkembangan Terakhir</th>
                  <th className="px-4 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredStudents.map((s, idx) => {
                  const sum = studentSummaryMap.get(s.id);
                  const latest = sum?.notes[0];
                  const notesCount = sum?.notes.length || 0;
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3.5 text-center font-bold text-slate-400 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-slate-900">{s.nama}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Kelas <span className="font-semibold text-indigo-600">{s.kelas}</span> • {s.jk}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1">
                          <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-semibold text-[10px]">
                            Catatan: {notesCount}
                          </span>
                          {(sum?.konselingCount || 0) > 0 && (
                            <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold text-[10px]">
                              Konseling: {sum?.konselingCount}
                            </span>
                          )}
                          {(sum?.konsultasiCount || 0) > 0 && (
                            <span className="px-2 py-0.5 rounded bg-cyan-50 text-cyan-700 font-semibold text-[10px]">
                              Konsultasi: {sum?.konsultasiCount}
                            </span>
                          )}
                          {(sum?.pelanggaranCount || 0) > 0 && (
                            <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 font-semibold text-[10px]">
                              Pelanggaran: {sum?.pelanggaranCount}
                            </span>
                          )}
                          {(sum?.terlambatCount || 0) > 0 && (
                            <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 font-semibold text-[10px]">
                              Terlambat: {sum?.terlambatCount}
                            </span>
                          )}
                          {(sum?.ortuCount || 0) > 0 && (
                            <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-700 font-semibold text-[10px]">
                              Ortu: {sum?.ortuCount}
                            </span>
                          )}
                          {(sum?.homeVisitCount || 0) > 0 && (
                            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold text-[10px]">
                              Home Visit: {sum?.homeVisitCount}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 max-w-xs">
                        {latest ? (
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                                  STATUS_BADGE_MAP[latest.statusPerkembangan] ||
                                  'bg-slate-100 text-slate-700 border-slate-200'
                                }`}
                              >
                                {latest.statusPerkembangan}
                              </span>
                              <span className="text-[10px] font-semibold text-slate-400">
                                {latest.aspek} • {formatTgl(latest.tanggal)}
                              </span>
                            </div>
                            <p className="text-slate-600 line-clamp-2 leading-relaxed">
                              {latest.catatan}
                            </p>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">
                            Belum ada catatan perkembangan
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openAddForStudent(s)}
                            className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-bold text-[11px] flex items-center gap-1 transition-all"
                            title="Catat Perkembangan Siswa Ini"
                          >
                            <Plus className="w-3.5 h-3.5" /> Catat
                          </button>
                          <button
                            type="button"
                            onClick={() => setDetailSiswa(s)}
                            className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold text-[11px] flex items-center gap-1 transition-all"
                            title="Lihat Profil & Riwayat Lengkap"
                          >
                            <Eye className="w-3.5 h-3.5" /> Riwayat
                          </button>
                          <button
                            type="button"
                            onClick={() => setPrintStudent(s)}
                            className="p-1.5 bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 rounded-lg transition-all"
                            title="Cetak Buku Catatan Perkembangan Siswa"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredStudents.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                      Tidak ada siswa yang sesuai dengan filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: DAFTAR SEMUA CATATAN */}
      {activeTab === 'semua_catatan' && (
        <div className="grid gap-4">
          {filteredNotes.map(item => {
            const s = siswaMap.get(item.siswaId);
            return (
              <div
                key={item.id}
                className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-all space-y-3"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-base text-slate-900">
                      {s?.nama || item.siswaId}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold">
                      {s?.kelas || '-'}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-lg border text-xs font-bold ${
                        STATUS_BADGE_MAP[item.statusPerkembangan] ||
                        'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {item.statusPerkembangan}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold">
                      Aspek {item.aspek} • Semester {item.semester}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-500 flex items-center gap-1 mr-2">
                      <Calendar className="w-3.5 h-3.5" /> {formatTgl(item.tanggal)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPrintSingleNote(item)}
                      className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                      title="Cetak Catatan"
                    >
                      <Printer className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEdit(item)}
                      className="p-2 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-all"
                      title="Edit Catatan"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteId(item.id)}
                      className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                      title="Hapus Catatan"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {item.kondisiAwal && (
                  <div className="text-xs text-slate-600 bg-slate-50 px-3.5 py-2 rounded-xl border border-slate-100">
                    <strong className="text-slate-700">Kondisi Awal / Observasi:</strong>{' '}
                    {item.kondisiAwal}
                  </div>
                )}

                <div className="text-sm text-slate-700 leading-relaxed">
                  {item.catatan}
                </div>

                {item.rekomendasi && (
                  <div className="text-xs text-indigo-800 bg-indigo-50/70 px-3.5 py-2 rounded-xl border border-indigo-100">
                    <strong>Rekomendasi / Tindak Lanjut:</strong> {item.rekomendasi}
                  </div>
                )}

                <div className="text-[11px] text-slate-400 font-medium">
                  Dicatat oleh: {item.guru}
                </div>
              </div>
            );
          })}

          {filteredNotes.length === 0 && (
            <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center text-slate-400">
              Belum ada catatan perkembangan yang sesuai filter. Klik &quot;Tambah Catatan&quot; untuk mulai mencatat perkembangan siswa.
            </div>
          )}
        </div>
      )}

      {/* MODAL TAMBAH / EDIT CATATAN PERKEMBANGAN */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h2 className="font-bold text-lg text-slate-900">
                {editingItem
                  ? 'Edit Catatan Perkembangan Siswa'
                  : 'Tambah Catatan Perkembangan Siswa'}
              </h2>
              <button
                type="button"
                onClick={resetForm}
                className="p-2 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-200 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 overflow-y-auto space-y-4">
              {formError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Filter Kelas
                  </label>
                  <select
                    value={formKelasFilter}
                    onChange={e => setFormKelasFilter(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="Semua">Semua Kelas</option>
                    {classes.map(c => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Nama Peserta Didik *
                  </label>
                  <select
                    value={siswaId}
                    onChange={e => setSiswaId(e.target.value)}
                    required
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">-- Pilih Siswa --</option>
                    {formSiswaList.map(s => (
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
                    Tanggal *
                  </label>
                  <input
                    type="date"
                    value={tanggal}
                    onChange={e => setTanggal(e.target.value)}
                    required
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Semester
                  </label>
                  <select
                    value={semester}
                    onChange={e => setSemester(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="Ganjil">Semester Ganjil</option>
                    <option value="Genap">Semester Genap</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Aspek Perkembangan *
                  </label>
                  <select
                    value={aspek}
                    onChange={e => setAspek(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {ASPEK_OPTIONS.map(a => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                    {isCustomAspek && <option value={aspek}>{aspek}</option>}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Status Perkembangan *
                  </label>
                  <select
                    value={statusPerkembangan}
                    onChange={e =>
                      setStatusPerkembangan(
                        e.target.value as CatatanPerkembangan['statusPerkembangan']
                      )
                    }
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {STATUS_OPTIONS.map(st => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Guru BK
                  </label>
                  <input
                    value={guru}
                    onChange={e => setGuru(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Kondisi Awal / Temuan Observasi (Opsional)
                </label>
                <input
                  value={kondisiAwal}
                  onChange={e => setKondisiAwal(e.target.value)}
                  placeholder="Contoh: Siswa mulai aktif bertanya dan hadir tepat waktu..."
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Uraian Catatan Perkembangan *
                </label>
                <textarea
                  value={catatan}
                  onChange={e => setCatatan(e.target.value)}
                  rows={4}
                  required
                  placeholder="Tuliskan perkembangan sikap, akademik, sosial, kemandirian, atau hasil pemantauan siswa..."
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Rekomendasi / Rencana Pendampingan (Opsional)
                </label>
                <textarea
                  value={rekomendasi}
                  onChange={e => setRekomendasi(e.target.value)}
                  rows={2}
                  placeholder="Contoh: Pertahankan motivasi belajar dan lanjutkan koordinasi dengan wali kelas..."
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-5 py-2.5 rounded-xl font-bold text-xs text-slate-600 bg-slate-100 hover:bg-slate-200"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-xl font-bold text-xs text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {isSubmitting
                    ? 'Menyimpan...'
                    : editingItem
                      ? 'Simpan Perubahan'
                      : 'Simpan Catatan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL RIWAYAT PERKEMBANGAN LENGKAP PER SISWA */}
      {detailSiswa && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white w-full max-w-3xl rounded-3xl shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="font-bold text-lg text-slate-900">
                  Buku Perkembangan: {detailSiswa.nama}
                </h3>
                <p className="text-xs text-slate-500">
                  Kelas {detailSiswa.kelas} • {detailSiswa.jk}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPrintStudent(detailSiswa);
                    setDetailSiswa(null);
                  }}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" /> Cetak Profil
                </button>
                <button
                  type="button"
                  onClick={() => setDetailSiswa(null)}
                  className="p-2 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto space-y-3">
              {buildStudentTimeline(detailSiswa).map((ev, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${ev.badge}`}>
                        {ev.sumber}
                      </span>
                      <span className="font-bold text-xs text-slate-800">{ev.judul}</span>
                    </div>
                    <span className="text-[11px] text-slate-500 font-medium">
                      {formatTgl(ev.tanggal)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{ev.detail}</p>
                </div>
              ))}
              {buildStudentTimeline(detailSiswa).length === 0 && (
                <div className="py-10 text-center text-slate-400 text-sm">
                  Belum ada catatan perkembangan maupun riwayat layanan BK untuk siswa ini.
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex justify-between items-center">
              <button
                type="button"
                onClick={() => {
                  const s = detailSiswa;
                  setDetailSiswa(null);
                  openAddForStudent(s);
                }}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Tambah Catatan Perkembangan
              </button>
              <button
                type="button"
                onClick={() => setDetailSiswa(null)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl text-xs font-bold"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS */}
      {deleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl p-6 space-y-4 border border-slate-200">
            <h3 className="font-bold text-lg text-slate-900">Hapus Catatan?</h3>
            <p className="text-xs text-slate-600">
              Catatan perkembangan ini akan dihapus secara permanen dari database.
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

      {/* PRINT: BUKU PERKEMBANGAN 1 SISWA */}
      {printStudent && (
        <PrintReportModal
          title={`Cetak Catatan Perkembangan - ${printStudent.nama}`}
          reportHeading="BUKU CATATAN PERKEMBANGAN PESERTA DIDIK"
          defaultNomor=".../BK-SMAM/CP/2026"
          guruNama={activeGuru}
          leftSignature={{
            label: 'Mengetahui, Wali Kelas / Orang Tua',
            placeholderLine: true
          }}
          onClose={() => setPrintStudent(null)}
        >
          <div className="bg-slate-50 border border-slate-300 rounded-lg p-3 grid grid-cols-2 gap-2 text-xs">
            <div>
              <strong>Nama Peserta Didik:</strong> {printStudent.nama}
            </div>
            <div>
              <strong>Kelas:</strong> {printStudent.kelas}
            </div>
            <div>
              <strong>Jenis Kelamin:</strong> {printStudent.jk}
            </div>
            <div>
              <strong>Total Rekam Aktivitas:</strong> {buildStudentTimeline(printStudent).length} catatan
            </div>
          </div>

          <table className="w-full border-collapse border border-slate-400 text-[10px]">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-400 px-1.5 py-1 w-8 text-center">No</th>
                <th className="border border-slate-400 px-2 py-1 w-20 text-left">Tanggal</th>
                <th className="border border-slate-400 px-2 py-1 w-28 text-left">Jenis Layanan</th>
                <th className="border border-slate-400 px-2 py-1 text-left">Aspek / Topik</th>
                <th className="border border-slate-400 px-2 py-1 text-left">Uraian Perkembangan &amp; Tindak Lanjut</th>
              </tr>
            </thead>
            <tbody>
              {buildStudentTimeline(printStudent).map((ev, idx) => (
                <tr key={idx}>
                  <td className="border border-slate-400 px-1.5 py-1 text-center">{idx + 1}</td>
                  <td className="border border-slate-400 px-2 py-1 tabular-nums">{ev.tanggal}</td>
                  <td className="border border-slate-400 px-2 py-1 font-semibold">{ev.sumber}</td>
                  <td className="border border-slate-400 px-2 py-1">{ev.judul}</td>
                  <td className="border border-slate-400 px-2 py-1">{ev.detail}</td>
                </tr>
              ))}
              {buildStudentTimeline(printStudent).length === 0 && (
                <tr>
                  <td colSpan={5} className="border border-slate-400 px-3 py-4 text-center text-slate-500">
                    Belum ada catatan perkembangan untuk peserta didik ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </PrintReportModal>
      )}

      {/* PRINT: 1 CATATAN PERKEMBANGAN INDIVIDU */}
      {printSingleNote && (
        <PrintReportModal
          title="Cetak Lembar Catatan Perkembangan"
          reportHeading="LEMBAR CATATAN PERKEMBANGAN PESERTA DIDIK"
          defaultNomor=".../BK-SMAM/CP/2026"
          defaultTanggal={printSingleNote.tanggal}
          guruNama={printSingleNote.guru || activeGuru}
          leftSignature={{
            label: 'Mengetahui, Wali Kelas',
            placeholderLine: true
          }}
          onClose={() => setPrintSingleNote(null)}
        >
          {(() => {
            const s = siswaMap.get(printSingleNote.siswaId);
            return (
              <div className="space-y-3 text-xs">
                <table className="w-full border-collapse border border-slate-400">
                  <tbody>
                    <tr>
                      <td className="border border-slate-400 px-3 py-1.5 font-bold bg-slate-50 w-44">Nama Siswa</td>
                      <td className="border border-slate-400 px-3 py-1.5">{s?.nama || printSingleNote.siswaId}</td>
                    </tr>
                    <tr>
                      <td className="border border-slate-400 px-3 py-1.5 font-bold bg-slate-50">Kelas / Jenis Kelamin</td>
                      <td className="border border-slate-400 px-3 py-1.5">{s ? `${s.kelas} (${s.jk})` : '-'}</td>
                    </tr>
                    <tr>
                      <td className="border border-slate-400 px-3 py-1.5 font-bold bg-slate-50">Tanggal &amp; Semester</td>
                      <td className="border border-slate-400 px-3 py-1.5">{formatTgl(printSingleNote.tanggal)} • Semester {printSingleNote.semester}</td>
                    </tr>
                    <tr>
                      <td className="border border-slate-400 px-3 py-1.5 font-bold bg-slate-50">Aspek Perkembangan</td>
                      <td className="border border-slate-400 px-3 py-1.5">{printSingleNote.aspek}</td>
                    </tr>
                    <tr>
                      <td className="border border-slate-400 px-3 py-1.5 font-bold bg-slate-50">Status Perkembangan</td>
                      <td className="border border-slate-400 px-3 py-1.5 font-bold">{printSingleNote.statusPerkembangan}</td>
                    </tr>
                    {printSingleNote.kondisiAwal && (
                      <tr>
                        <td className="border border-slate-400 px-3 py-1.5 font-bold bg-slate-50">Kondisi Awal</td>
                        <td className="border border-slate-400 px-3 py-1.5">{printSingleNote.kondisiAwal}</td>
                      </tr>
                    )}
                    <tr>
                      <td className="border border-slate-400 px-3 py-2 font-bold bg-slate-50 align-top">Uraian Perkembangan</td>
                      <td className="border border-slate-400 px-3 py-2 whitespace-pre-wrap">{printSingleNote.catatan}</td>
                    </tr>
                    <tr>
                      <td className="border border-slate-400 px-3 py-2 font-bold bg-slate-50 align-top">Rekomendasi / TL</td>
                      <td className="border border-slate-400 px-3 py-2 whitespace-pre-wrap">{printSingleNote.rekomendasi || '-'}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            );
          })()}
        </PrintReportModal>
      )}

      {/* PRINT: REKAP SEMUA CATATAN PERKEMBANGAN */}
      {showRecapPrint && (
        <PrintReportModal
          title="Cetak Rekap Catatan Perkembangan Siswa"
          reportHeading="REKAPITULASI CATATAN PERKEMBANGAN SISWA"
          defaultNomor=".../BK-SMAM/REKAP-CP/2026"
          guruNama={activeGuru}
          leftSignature={{
            label: 'Mengetahui, Kepala Sekolah',
            placeholderLine: true
          }}
          onClose={() => setShowRecapPrint(false)}
        >
          <p className="text-xs text-slate-700">
            Filter: <strong>{selectedKelas === 'Semua' ? 'Semua Kelas' : `Kelas ${selectedKelas}`}</strong> • Total Catatan: <strong>{filteredNotes.length}</strong>
          </p>
          <table className="w-full border-collapse border border-slate-400 text-[10px]">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-400 px-1.5 py-1 w-8 text-center">No</th>
                <th className="border border-slate-400 px-2 py-1 w-20 text-left">Tanggal</th>
                <th className="border border-slate-400 px-2 py-1 text-left">Nama Siswa</th>
                <th className="border border-slate-400 px-1.5 py-1 w-14 text-center">Kelas</th>
                <th className="border border-slate-400 px-2 py-1 w-20 text-left">Aspek</th>
                <th className="border border-slate-400 px-2 py-1 w-24 text-left">Status</th>
                <th className="border border-slate-400 px-2 py-1 text-left">Uraian &amp; Rekomendasi</th>
              </tr>
            </thead>
            <tbody>
              {filteredNotes.map((item, idx) => {
                const s = siswaMap.get(item.siswaId);
                return (
                  <tr key={item.id}>
                    <td className="border border-slate-400 px-1.5 py-1 text-center">{idx + 1}</td>
                    <td className="border border-slate-400 px-2 py-1 tabular-nums">{item.tanggal}</td>
                    <td className="border border-slate-400 px-2 py-1 font-medium">{s?.nama || item.siswaId}</td>
                    <td className="border border-slate-400 px-1.5 py-1 text-center">{s?.kelas || '-'}</td>
                    <td className="border border-slate-400 px-2 py-1">{item.aspek}</td>
                    <td className="border border-slate-400 px-2 py-1 font-semibold">{item.statusPerkembangan}</td>
                    <td className="border border-slate-400 px-2 py-1">
                      <div>{item.catatan}</div>
                      {item.rekomendasi && (
                        <div className="text-slate-600 mt-0.5">Rekomendasi: {item.rekomendasi}</div>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filteredNotes.length === 0 && (
                <tr>
                  <td colSpan={7} className="border border-slate-400 px-3 py-4 text-center text-slate-500">
                    Tidak ada catatan perkembangan pada filter yang dipilih.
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
