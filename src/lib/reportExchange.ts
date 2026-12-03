import * as XLSX from 'xlsx';
import {
  collection,
  doc,
  serverTimestamp,
  writeBatch
} from 'firebase/firestore';
import { db, OperationType, handleFirestoreError } from './firebase.ts';
import {
  Siswa,
  Konseling,
  BimbinganKelompok,
  Konsultasi,
  KoordinasiOrtu,
  HomeVisit,
  Pelanggaran,
  Keterlambatan,
  CatatanPerkembangan,
  DAFTAR_KELAS_MUDASPA
} from '../types.ts';

export type MenuKey =
  | 'siswa'
  | 'pelanggaran'
  | 'keterlambatan'
  | 'konseling'
  | 'bimbingankelompok'
  | 'konsultasi'
  | 'koordinasiortu'
  | 'homevisit'
  | 'catatanperkembangan';

export interface AllMenuData {
  siswa: Siswa[];
  pelanggaran: Pelanggaran[];
  keterlambatan: Keterlambatan[];
  konseling: Konseling[];
  bimbinganKelompok: BimbinganKelompok[];
  konsultasi: Konsultasi[];
  koordinasiOrtu: KoordinasiOrtu[];
  homeVisit: HomeVisit[];
  catatanPerkembangan: CatatanPerkembangan[];
}

export interface RecapClassRow {
  kelas: string;
  siswa: number;
  pelanggaran: number;
  keterlambatan: number;
  konseling: number;
  bimbinganKelompok: number;
  konsultasi: number;
  koordinasiOrtu: number;
  homeVisit: number;
  catatanPerkembangan: number;
  totalLayanan: number;
}

export interface RecapStudentRow {
  id: string;
  nama: string;
  kelas: string;
  jk: string;
  pelanggaran: number;
  keterlambatan: number;
  konseling: number;
  bimbinganKelompok: number;
  konsultasi: number;
  koordinasiOrtu: number;
  homeVisit: number;
  catatanPerkembangan: number;
  totalAktivitas: number;
}

export interface ParsedImportItem<T = Record<string, unknown>> {
  payload: T;
  studentHint?: { nama: string; kelas: string };
  studentHints?: Array<{ nama: string; kelas: string }>;
}

export interface ImportPreviewResult {
  fileName: string;
  format: 'xlsx' | 'csv' | 'json';
  detectedMenus: MenuKey[];
  items: Record<MenuKey, ParsedImportItem[]>;
  newStudentsFromHint: Array<{ nama: string; kelas: string; jk: 'Laki-laki' | 'Perempuan' }>;
  duplicatesSkipped: Record<MenuKey, number>;
  warnings: string[];
}

export interface ImportCommitSummary {
  inserted: Record<MenuKey, number>;
  autoCreatedSiswa: number;
  totalInserted: number;
}

export const MENU_LABELS: Record<MenuKey, string> = {
  siswa: 'Data Siswa',
  pelanggaran: 'Pelanggaran',
  keterlambatan: 'Keterlambatan',
  konseling: 'Konseling',
  bimbingankelompok: 'Bimbingan Kelompok',
  konsultasi: 'Konsultasi',
  koordinasiortu: 'Koordinasi Orang Tua',
  homevisit: 'Home Visit',
  catatanperkembangan: 'Catatan Perkembangan'
};

export const ALL_MENU_KEYS: MenuKey[] = [
  'siswa',
  'pelanggaran',
  'keterlambatan',
  'konseling',
  'bimbingankelompok',
  'konsultasi',
  'koordinasiortu',
  'homevisit',
  'catatanperkembangan'
];

export function normalizeName(name: string): string {
  return String(name || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

export function normalizeDateStr(val: unknown): string {
  if (val === null || val === undefined || val === '') {
    return new Date().toISOString().split('T')[0];
  }
  if (typeof val === 'number' && Number.isFinite(val)) {
    // Excel serial date number
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      const y = String(parsed.y).padStart(4, '0');
      const m = String(parsed.m).padStart(2, '0');
      const d = String(parsed.d).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }
  const raw = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
    return raw.slice(0, 10);
  }
  const dmyMatch = raw.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmyMatch) {
    const [, dd, mm, yyyy] = dmyMatch;
    return `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
  }
  const dateObj = new Date(raw);
  if (!Number.isNaN(dateObj.getTime())) {
    return dateObj.toISOString().split('T')[0];
  }
  return new Date().toISOString().split('T')[0];
}

export function buildClassRecap(data: AllMenuData): RecapClassRow[] {
  const siswaMap = new Map(data.siswa.map(s => [s.id, s]));
  const classesSet = new Set<string>([
    ...DAFTAR_KELAS_MUDASPA,
    ...data.siswa.map(s => s.kelas).filter(Boolean)
  ]);
  const sortedClasses = Array.from(classesSet).sort();

  const map = new Map<string, RecapClassRow>();
  for (const k of sortedClasses) {
    map.set(k, {
      kelas: k,
      siswa: 0,
      pelanggaran: 0,
      keterlambatan: 0,
      konseling: 0,
      bimbinganKelompok: 0,
      konsultasi: 0,
      koordinasiOrtu: 0,
      homeVisit: 0,
      catatanPerkembangan: 0,
      totalLayanan: 0
    });
  }

  const ensureRow = (kelas: string): RecapClassRow => {
    const key = kelas || 'Lainnya';
    let row = map.get(key);
    if (!row) {
      row = {
        kelas: key,
        siswa: 0,
        pelanggaran: 0,
        keterlambatan: 0,
        konseling: 0,
        bimbinganKelompok: 0,
        konsultasi: 0,
        koordinasiOrtu: 0,
        homeVisit: 0,
        catatanPerkembangan: 0,
        totalLayanan: 0
      };
      map.set(key, row);
    }
    return row;
  };

  data.siswa.forEach(s => {
    ensureRow(s.kelas).siswa += 1;
  });

  data.pelanggaran.forEach(p => {
    const s = siswaMap.get(p.siswaId);
    const row = ensureRow(s?.kelas || 'Lainnya');
    row.pelanggaran += 1;
    row.totalLayanan += 1;
  });

  data.keterlambatan.forEach(k => {
    const s = siswaMap.get(k.siswaId);
    const row = ensureRow(s?.kelas || 'Lainnya');
    row.keterlambatan += 1;
    row.totalLayanan += 1;
  });

  data.konseling.forEach(k => {
    const ids = k.siswaIds && k.siswaIds.length > 0 ? k.siswaIds : k.siswaId ? [k.siswaId] : [];
    const firstS = siswaMap.get(ids[0] || '');
    const row = ensureRow(firstS?.kelas || 'Lainnya');
    row.konseling += 1;
    row.totalLayanan += 1;
  });

  data.bimbinganKelompok.forEach(bk => {
    const firstS = siswaMap.get((bk.siswaIds && bk.siswaIds[0]) || '');
    const row = ensureRow(bk.kelas && bk.kelas !== 'Lintas Kelas' ? bk.kelas : firstS?.kelas || 'Lintas Kelas');
    row.bimbinganKelompok += 1;
    row.totalLayanan += 1;
  });

  data.konsultasi.forEach(ks => {
    const s = siswaMap.get(ks.siswaId);
    const row = ensureRow(s?.kelas || 'Lainnya');
    row.konsultasi += 1;
    row.totalLayanan += 1;
  });

  data.koordinasiOrtu.forEach(ko => {
    const s = siswaMap.get(ko.siswaId);
    const row = ensureRow(s?.kelas || 'Lainnya');
    row.koordinasiOrtu += 1;
    row.totalLayanan += 1;
  });

  data.homeVisit.forEach(hv => {
    const s = siswaMap.get(hv.siswaId);
    const row = ensureRow(s?.kelas || 'Lainnya');
    row.homeVisit += 1;
    row.totalLayanan += 1;
  });

  data.catatanPerkembangan.forEach(cp => {
    const s = siswaMap.get(cp.siswaId);
    const row = ensureRow(s?.kelas || 'Lainnya');
    row.catatanPerkembangan += 1;
    row.totalLayanan += 1;
  });

  return Array.from(map.values()).filter(
    r => r.siswa > 0 || r.totalLayanan > 0
  );
}

export function buildStudentRecap(data: AllMenuData): RecapStudentRow[] {
  const counts = new Map<string, RecapStudentRow>();
  data.siswa.forEach(s => {
    counts.set(s.id, {
      id: s.id,
      nama: s.nama,
      kelas: s.kelas,
      jk: s.jk,
      pelanggaran: 0,
      keterlambatan: 0,
      konseling: 0,
      bimbinganKelompok: 0,
      konsultasi: 0,
      koordinasiOrtu: 0,
      homeVisit: 0,
      catatanPerkembangan: 0,
      totalAktivitas: 0
    });
  });

  const bump = (siswaId: string, field: keyof Omit<RecapStudentRow, 'id' | 'nama' | 'kelas' | 'jk' | 'totalAktivitas'>) => {
    const row = counts.get(siswaId);
    if (row) {
      row[field] += 1;
      row.totalAktivitas += 1;
    }
  };

  data.pelanggaran.forEach(p => bump(p.siswaId, 'pelanggaran'));
  data.keterlambatan.forEach(k => bump(k.siswaId, 'keterlambatan'));
  data.konseling.forEach(k => {
    const ids = k.siswaIds && k.siswaIds.length > 0 ? k.siswaIds : k.siswaId ? [k.siswaId] : [];
    ids.forEach(id => bump(id, 'konseling'));
  });
  data.bimbinganKelompok.forEach(bk => {
    (bk.siswaIds || []).forEach(id => bump(id, 'bimbinganKelompok'));
  });
  data.konsultasi.forEach(ks => bump(ks.siswaId, 'konsultasi'));
  data.koordinasiOrtu.forEach(ko => bump(ko.siswaId, 'koordinasiOrtu'));
  data.homeVisit.forEach(hv => bump(hv.siswaId, 'homeVisit'));
  data.catatanPerkembangan.forEach(cp => bump(cp.siswaId, 'catatanPerkembangan'));

  return Array.from(counts.values()).sort((a, b) => {
    const kCmp = a.kelas.localeCompare(b.kelas);
    if (kCmp !== 0) return kCmp;
    return a.nama.localeCompare(b.nama);
  });
}

export function exportAllToExcel(
  data: AllMenuData,
  guruNama: string,
  periodeLabel: string
) {
  const siswaMap = new Map(data.siswa.map(s => [s.id, s]));
  const wb = XLSX.utils.book_new();

  // Sheet 1: Rekap Semua Menu
  const classRecap = buildClassRecap(data);
  const rekapAoA: (string | number)[][] = [
    ['REKAPITULASI SEMUA LAPORAN BIMBINGAN & KONSELING'],
    ['SMA MUHAMMADIYAH SINGAPARNA'],
    [`Guru BK: ${guruNama}`, '', `Periode / Filter: ${periodeLabel}`, '', `Tanggal Unduh: ${new Date().toLocaleDateString('id-ID')}`],
    [],
    ['A. RINGKASAN TOTAL PER MENU'],
    ['No', 'Menu / Jenis Layanan', 'Jumlah Data'],
    [1, 'Data Siswa', data.siswa.length],
    [2, 'Pelanggaran', data.pelanggaran.length],
    [3, 'Keterlambatan', data.keterlambatan.length],
    [4, 'Konseling (Individu & Kelompok)', data.konseling.length],
    [5, 'Bimbingan Kelompok', data.bimbinganKelompok.length],
    [6, 'Konsultasi', data.konsultasi.length],
    [7, 'Koordinasi Orang Tua', data.koordinasiOrtu.length],
    [8, 'Home Visit', data.homeVisit.length],
    [9, 'Catatan Perkembangan', data.catatanPerkembangan.length],
    [
      '',
      'TOTAL CATATAN LAYANAN BK (NON-MASTER SISWA)',
      data.pelanggaran.length +
        data.keterlambatan.length +
        data.konseling.length +
        data.bimbinganKelompok.length +
        data.konsultasi.length +
        data.koordinasiOrtu.length +
        data.homeVisit.length +
        data.catatanPerkembangan.length
    ],
    [],
    ['B. REKAPITULASI LAYANAN PER KELAS'],
    [
      'Kelas',
      'Jml Siswa',
      'Pelanggaran',
      'Keterlambatan',
      'Konseling',
      'Bimbingan Kelompok',
      'Konsultasi',
      'Koordinasi Ortu',
      'Home Visit',
      'Catatan Perkembangan',
      'Total Layanan'
    ],
    ...classRecap.map(r => [
      r.kelas,
      r.siswa,
      r.pelanggaran,
      r.keterlambatan,
      r.konseling,
      r.bimbinganKelompok,
      r.konsultasi,
      r.koordinasiOrtu,
      r.homeVisit,
      r.catatanPerkembangan,
      r.totalLayanan
    ])
  ];
  const wsRekap = XLSX.utils.aoa_to_sheet(rekapAoA);
  wsRekap['!cols'] = [
    { wch: 12 },
    { wch: 32 },
    { wch: 14 },
    { wch: 15 },
    { wch: 12 },
    { wch: 20 },
    { wch: 12 },
    { wch: 16 },
    { wch: 12 },
    { wch: 20 },
    { wch: 15 }
  ];
  XLSX.utils.book_append_sheet(wb, wsRekap, 'Rekap Semua Menu');

  // Sheet 2: Rekap Per Siswa
  const studentRecap = buildStudentRecap(data);
  const wsStudentRecap = XLSX.utils.json_to_sheet(
    studentRecap.map((r, idx) => ({
      No: idx + 1,
      'Nama Siswa': r.nama,
      Kelas: r.kelas,
      'Jenis Kelamin': r.jk,
      Pelanggaran: r.pelanggaran,
      Keterlambatan: r.keterlambatan,
      Konseling: r.konseling,
      'Bimbingan Kelompok': r.bimbinganKelompok,
      Konsultasi: r.konsultasi,
      'Koordinasi Ortu': r.koordinasiOrtu,
      'Home Visit': r.homeVisit,
      'Catatan Perkembangan': r.catatanPerkembangan,
      'Total Aktivitas': r.totalAktivitas
    }))
  );
  XLSX.utils.book_append_sheet(wb, wsStudentRecap, 'Rekap Per Siswa');

  // Sheet 3: Data Siswa
  const wsSiswa = XLSX.utils.json_to_sheet(
    data.siswa.map((s, idx) => ({
      No: idx + 1,
      'Nama Siswa': s.nama,
      Kelas: s.kelas,
      'Jenis Kelamin': s.jk
    }))
  );
  XLSX.utils.book_append_sheet(wb, wsSiswa, 'Data Siswa');

  // Sheet 4: Pelanggaran
  const wsPelanggaran = XLSX.utils.json_to_sheet(
    data.pelanggaran.map((p, idx) => {
      const s = siswaMap.get(p.siswaId);
      return {
        No: idx + 1,
        Tanggal: p.tanggal,
        'Nama Siswa': s?.nama || p.siswaId,
        Kelas: s?.kelas || '-',
        'Jenis Pelanggaran': p.jenis,
        Keterangan: p.keterangan || ''
      };
    })
  );
  XLSX.utils.book_append_sheet(wb, wsPelanggaran, 'Pelanggaran');

  // Sheet 5: Keterlambatan
  const wsTerlambat = XLSX.utils.json_to_sheet(
    data.keterlambatan.map((k, idx) => {
      const s = siswaMap.get(k.siswaId);
      return {
        No: idx + 1,
        Tanggal: k.tanggal,
        'Nama Siswa': s?.nama || k.siswaId,
        Kelas: s?.kelas || '-'
      };
    })
  );
  XLSX.utils.book_append_sheet(wb, wsTerlambat, 'Keterlambatan');

  // Sheet 6: Konseling
  const wsKonseling = XLSX.utils.json_to_sheet(
    data.konseling.map((k, idx) => {
      const ids = k.siswaIds && k.siswaIds.length > 0 ? k.siswaIds : k.siswaId ? [k.siswaId] : [];
      const names = ids.map(id => siswaMap.get(id)?.nama || id).join('; ');
      const classes = Array.from(new Set(ids.map(id => siswaMap.get(id)?.kelas).filter(Boolean))).join(', ');
      return {
        No: idx + 1,
        Tanggal: k.tanggal,
        Jenis: k.jenis || (ids.length > 1 ? 'Kelompok' : 'Individu'),
        'Nama Siswa': names,
        Kelas: classes || '-',
        'Bidang Layanan': k.layanan,
        'Guru BK': k.guru,
        Keterangan: k.keterangan,
        'Tindak Lanjut': k.tindaklanjut || ''
      };
    })
  );
  XLSX.utils.book_append_sheet(wb, wsKonseling, 'Konseling');

  // Sheet 7: Bimbingan Kelompok
  const wsBK = XLSX.utils.json_to_sheet(
    data.bimbinganKelompok.map((bk, idx) => {
      const names = (bk.siswaIds || []).map(id => siswaMap.get(id)?.nama || id).join('; ');
      return {
        No: idx + 1,
        Tanggal: bk.tanggal,
        Topik: bk.topik,
        Bidang: bk.bidang,
        Teknik: bk.teknik,
        'Sasaran Kelas': bk.kelas || 'Lintas Kelas',
        Peserta: names,
        'Guru BK': bk.guru,
        Pelaksanaan: bk.keterangan,
        'Tindak Lanjut': bk.tindaklanjut || ''
      };
    })
  );
  XLSX.utils.book_append_sheet(wb, wsBK, 'Bimbingan Kelompok');

  // Sheet 8: Konsultasi
  const wsKonsultasi = XLSX.utils.json_to_sheet(
    data.konsultasi.map((ks, idx) => {
      const s = siswaMap.get(ks.siswaId);
      return {
        No: idx + 1,
        Tanggal: ks.tanggal,
        'Nama Siswa': s?.nama || ks.siswaId,
        Kelas: s?.kelas || '-',
        'Nama Konsulti': ks.konsultiNama,
        Peran: ks.peranKonsulti,
        Kontak: ks.kontakKonsulti || '',
        Bidang: ks.layanan,
        Topik: ks.topik,
        'Guru BK': ks.guru,
        'Hasil Konsultasi': ks.keterangan,
        'Tindak Lanjut': ks.tindaklanjut || ''
      };
    })
  );
  XLSX.utils.book_append_sheet(wb, wsKonsultasi, 'Konsultasi');

  // Sheet 9: Koordinasi Ortu
  const wsOrtu = XLSX.utils.json_to_sheet(
    data.koordinasiOrtu.map((ko, idx) => {
      const s = siswaMap.get(ko.siswaId);
      return {
        No: idx + 1,
        Tanggal: ko.tanggal,
        'Nama Siswa': s?.nama || ko.siswaId,
        Kelas: s?.kelas || '-',
        'Nama Ortu/Wali': ko.namaOrtu,
        Hubungan: ko.hubungan,
        Kontak: ko.kontakOrtu || '',
        Media: ko.mediaKoordinasi,
        Perihal: ko.perihal,
        Status: ko.status,
        'Guru BK': ko.guru,
        Ringkasan: ko.keterangan,
        'Tindak Lanjut': ko.tindaklanjut || ''
      };
    })
  );
  XLSX.utils.book_append_sheet(wb, wsOrtu, 'Koordinasi Ortu');

  // Sheet 10: Home Visit
  const wsHomeVisit = XLSX.utils.json_to_sheet(
    data.homeVisit.map((hv, idx) => {
      const s = siswaMap.get(hv.siswaId);
      return {
        No: idx + 1,
        Tanggal: hv.tanggal,
        'Nama Siswa': s?.nama || hv.siswaId,
        Kelas: s?.kelas || '-',
        'Bidang Layanan': hv.layanan,
        'Guru BK': hv.guru,
        Keterangan: hv.keterangan,
        'Tindak Lanjut': hv.tindaklanjut || ''
      };
    })
  );
  XLSX.utils.book_append_sheet(wb, wsHomeVisit, 'Home Visit');

  // Sheet 11: Catatan Perkembangan
  const wsCatatan = XLSX.utils.json_to_sheet(
    data.catatanPerkembangan.map((cp, idx) => {
      const s = siswaMap.get(cp.siswaId);
      return {
        No: idx + 1,
        Tanggal: cp.tanggal,
        Semester: cp.semester,
        'Nama Siswa': s?.nama || cp.siswaId,
        Kelas: s?.kelas || '-',
        Aspek: cp.aspek,
        Status: cp.statusPerkembangan,
        'Kondisi Awal': cp.kondisiAwal || '',
        'Uraian Perkembangan': cp.catatan,
        Rekomendasi: cp.rekomendasi || '',
        'Guru BK': cp.guru
      };
    })
  );
  XLSX.utils.book_append_sheet(wb, wsCatatan, 'Catatan Perkembangan');

  const dateTag = new Date().toISOString().split('T')[0];
  XLSX.writeFile(wb, `BK_MUDASPA_Rekap_Semua_Laporan_${dateTag}.xlsx`);
}

export function downloadImportTemplateExcel(guruNama: string) {
  const wb = XLSX.utils.book_new();
  const today = new Date().toISOString().split('T')[0];

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet([
      { 'Nama Siswa': 'CONTOH NAMA SISWA', Kelas: 'XII-1', 'Jenis Kelamin': 'Laki-laki' }
    ]),
    'Data Siswa'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet([
      { Tanggal: today, 'Nama Siswa': 'CONTOH NAMA SISWA', Kelas: 'XII-1', 'Jenis Pelanggaran': 'Terlambat Apel', Keterangan: 'Pembinaan lisan' }
    ]),
    'Pelanggaran'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet([
      { Tanggal: today, 'Nama Siswa': 'CONTOH NAMA SISWA', Kelas: 'XII-1' }
    ]),
    'Keterlambatan'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet([
      {
        Tanggal: today,
        Jenis: 'Individu',
        'Nama Siswa': 'CONTOH NAMA SISWA',
        Kelas: 'XII-1',
        'Bidang Layanan': 'Pribadi',
        'Guru BK': guruNama,
        Keterangan: 'Ringkasan sesi konseling',
        'Tindak Lanjut': 'Monitoring pekan depan'
      }
    ]),
    'Konseling'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet([
      {
        Tanggal: today,
        Topik: 'Perencanaan Studi Lanjut',
        Bidang: 'Karir',
        Teknik: 'Diskusi Kelompok',
        'Sasaran Kelas': 'XII-1',
        Peserta: 'CONTOH NAMA SISWA 1; CONTOH NAMA SISWA 2',
        'Guru BK': guruNama,
        Pelaksanaan: 'Berjalan lancar dan interaktif',
        'Tindak Lanjut': 'Pemetaan minat jurusan'
      }
    ]),
    'Bimbingan Kelompok'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet([
      {
        Tanggal: today,
        'Nama Siswa': 'CONTOH NAMA SISWA',
        Kelas: 'XII-1',
        'Nama Konsulti': 'CONTOH NAMA SISWA',
        Peran: 'Siswa',
        Kontak: '',
        Bidang: 'Karir',
        Topik: 'Pemilihan mapel TKA',
        'Guru BK': guruNama,
        'Hasil Konsultasi': 'Siswa memahami pilihan mapel',
        'Tindak Lanjut': 'Finalisasi pilihan'
      }
    ]),
    'Konsultasi'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet([
      {
        Tanggal: today,
        'Nama Siswa': 'CONTOH NAMA SISWA',
        Kelas: 'XII-1',
        'Nama Ortu/Wali': 'Nama Orang Tua',
        Hubungan: 'Ibu',
        Kontak: '08123456789',
        Media: 'WhatsApp / Pesan',
        Perihal: 'Koordinasi kehadiran belajar',
        Status: 'Terlaksana',
        'Guru BK': guruNama,
        Ringkasan: 'Orang tua mendukung pendampingan di rumah',
        'Tindak Lanjut': 'Evaluasi 2 minggu'
      }
    ]),
    'Koordinasi Ortu'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet([
      {
        Tanggal: today,
        'Nama Siswa': 'CONTOH NAMA SISWA',
        Kelas: 'XII-1',
        'Bidang Layanan': 'Sosial',
        'Guru BK': guruNama,
        Keterangan: 'Kunjungan rumah berjalan kondusif',
        'Tindak Lanjut': 'Pemantauan rutin'
      }
    ]),
    'Home Visit'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet([
      {
        Tanggal: today,
        Semester: 'Ganjil',
        'Nama Siswa': 'CONTOH NAMA SISWA',
        Kelas: 'XII-1',
        Aspek: 'Pribadi',
        Status: 'Baik / Kondusif',
        'Kondisi Awal': 'Siswa aktif mengikuti kegiatan belajar',
        'Uraian Perkembangan': 'Menunjukkan peningkatan disiplin dan tanggung jawab.',
        Rekomendasi: 'Pertahankan capaian positif.',
        'Guru BK': guruNama
      }
    ]),
    'Catatan Perkembangan'
  );

  XLSX.writeFile(wb, 'Template_Impor_Semua_Laporan_BK_MUDASPA.xlsx');
}

export function exportAllToCsv(data: AllMenuData, guruNama: string) {
  const escape = (str: unknown) => `"${String(str ?? '').replace(/"/g, '""')}"`;
  const siswaMap = new Map(data.siswa.map(s => [s.id, s]));

  let csvContent = `BK SMA MUDASPA - REKAP & EKSPOR SEMUA LAPORAN\nTanggal: ${new Date().toLocaleString('id-ID')}\nGuru BK: ${guruNama}\n\n`;

  csvContent += '=== DATA SISWA ===\nNama,Kelas,Jenis Kelamin,Terdaftar\n';
  data.siswa.forEach(s => {
    csvContent += `${escape(s.nama)},${escape(s.kelas)},${escape(s.jk)},${escape(s.createdAt || '')}\n`;
  });
  csvContent += '\n';

  csvContent += '=== DATA PELANGGARAN ===\nSiswa,Kelas,Tanggal,Jenis,Keterangan\n';
  data.pelanggaran.forEach(p => {
    const s = siswaMap.get(p.siswaId);
    csvContent += `${escape(s?.nama || p.siswaId)},${escape(s?.kelas || '')},${escape(p.tanggal)},${escape(p.jenis)},${escape(p.keterangan)}\n`;
  });
  csvContent += '\n';

  csvContent += '=== DATA KETERLAMBATAN ===\nSiswa,Kelas,Tanggal\n';
  data.keterlambatan.forEach(k => {
    const s = siswaMap.get(k.siswaId);
    csvContent += `${escape(s?.nama || k.siswaId)},${escape(s?.kelas || '')},${escape(k.tanggal)}\n`;
  });
  csvContent += '\n';

  csvContent += '=== DATA KONSELING ===\nJenis,Siswa,Tanggal,Layanan,Guru,Keterangan,Tindak Lanjut\n';
  data.konseling.forEach(k => {
    const ids = k.siswaIds && k.siswaIds.length > 0 ? k.siswaIds : k.siswaId ? [k.siswaId] : [];
    const names = ids.map(id => siswaMap.get(id)?.nama || id).join('; ');
    const jenis = k.jenis || (ids.length > 1 ? 'Kelompok' : 'Individu');
    csvContent += `${escape(jenis)},${escape(names)},${escape(k.tanggal)},${escape(k.layanan)},${escape(k.guru)},${escape(k.keterangan)},${escape(k.tindaklanjut)}\n`;
  });
  csvContent += '\n';

  csvContent += '=== DATA BIMBINGAN KELOMPOK ===\nTopik,Tanggal,Bidang,Teknik,Sasaran Kelas,Peserta,Guru,Pelaksanaan,Tindak Lanjut\n';
  data.bimbinganKelompok.forEach(bk => {
    const names = (bk.siswaIds || []).map(id => siswaMap.get(id)?.nama || id).join('; ');
    csvContent += `${escape(bk.topik)},${escape(bk.tanggal)},${escape(bk.bidang)},${escape(bk.teknik)},${escape(bk.kelas || 'Lintas Kelas')},${escape(names)},${escape(bk.guru)},${escape(bk.keterangan)},${escape(bk.tindaklanjut)}\n`;
  });
  csvContent += '\n';

  csvContent += '=== DATA KONSULTASI ===\nSiswa,Kelas,Tanggal,Nama Konsulti,Peran,Kontak,Bidang,Topik,Guru,Hasil,Tindak Lanjut\n';
  data.konsultasi.forEach(ks => {
    const s = siswaMap.get(ks.siswaId);
    csvContent += `${escape(s?.nama || ks.siswaId)},${escape(s?.kelas || '')},${escape(ks.tanggal)},${escape(ks.konsultiNama)},${escape(ks.peranKonsulti)},${escape(ks.kontakKonsulti || '')},${escape(ks.layanan)},${escape(ks.topik)},${escape(ks.guru)},${escape(ks.keterangan)},${escape(ks.tindaklanjut)}\n`;
  });
  csvContent += '\n';

  csvContent += '=== DATA KOORDINASI ORANG TUA ===\nSiswa,Kelas,Tanggal,Nama Ortu/Wali,Hubungan,Kontak,Media,Perihal,Status,Guru,Ringkasan,Tindak Lanjut\n';
  data.koordinasiOrtu.forEach(ko => {
    const s = siswaMap.get(ko.siswaId);
    csvContent += `${escape(s?.nama || ko.siswaId)},${escape(s?.kelas || '')},${escape(ko.tanggal)},${escape(ko.namaOrtu)},${escape(ko.hubungan)},${escape(ko.kontakOrtu || '')},${escape(ko.mediaKoordinasi)},${escape(ko.perihal)},${escape(ko.status)},${escape(ko.guru)},${escape(ko.keterangan)},${escape(ko.tindaklanjut)}\n`;
  });
  csvContent += '\n';

  csvContent += '=== DATA HOME VISIT ===\nSiswa,Kelas,Tanggal,Layanan,Guru,Keterangan,Tindak Lanjut\n';
  data.homeVisit.forEach(h => {
    const s = siswaMap.get(h.siswaId);
    csvContent += `${escape(s?.nama || h.siswaId)},${escape(s?.kelas || '')},${escape(h.tanggal)},${escape(h.layanan)},${escape(h.guru)},${escape(h.keterangan)},${escape(h.tindaklanjut)}\n`;
  });
  csvContent += '\n';

  csvContent += '=== DATA CATATAN PERKEMBANGAN ===\nSiswa,Kelas,Tanggal,Semester,Aspek,Status,Kondisi Awal,Uraian,Rekomendasi,Guru\n';
  data.catatanPerkembangan.forEach(cp => {
    const s = siswaMap.get(cp.siswaId);
    csvContent += `${escape(s?.nama || cp.siswaId)},${escape(s?.kelas || '')},${escape(cp.tanggal)},${escape(cp.semester)},${escape(cp.aspek)},${escape(cp.statusPerkembangan)},${escape(cp.kondisiAwal || '')},${escape(cp.catatan)},${escape(cp.rekomendasi || '')},${escape(cp.guru)}\n`;
  });

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `BK_MUDASPA_FullData_${new Date().toISOString().split('T')[0]}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function exportAllToJson(data: AllMenuData, guruNama: string) {
  const payload = {
    exportedAt: new Date().toISOString(),
    app: 'BK SMA MUDASPA',
    guruNama,
    collections: {
      siswa: data.siswa,
      pelanggaran: data.pelanggaran,
      keterlambatan: data.keterlambatan,
      konseling: data.konseling,
      bimbingankelompok: data.bimbinganKelompok,
      konsultasi: data.konsultasi,
      koordinasiortu: data.koordinasiOrtu,
      homevisit: data.homeVisit,
      catatanperkembangan: data.catatanPerkembangan
    }
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `BK_MUDASPA_Backup_${new Date().toISOString().split('T')[0]}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

// ============================================================================
// SMART MULTI-MENU IMPORT PARSER & BATCH COMMITTER
// ============================================================================

function detectMenuFromSheetName(sheetName: string): MenuKey | null {
  const norm = sheetName.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (norm.includes('rekap')) return null; // skip summary sheets
  if (norm === 'siswa' || norm === 'datasiswa') return 'siswa';
  if (norm.includes('pelanggaran')) return 'pelanggaran';
  if (norm.includes('keterlambatan') || norm.includes('terlambat')) return 'keterlambatan';
  if (norm === 'konseling' || norm === 'datakonseling') return 'konseling';
  if (norm.includes('bimbingankelompok') || norm === 'bimbingan') return 'bimbingankelompok';
  if (norm.includes('konsultasi')) return 'konsultasi';
  if (norm.includes('koordinasi') || norm.includes('ortu') || norm.includes('orangtua')) return 'koordinasiortu';
  if (norm.includes('homevisit') || norm.includes('kunjungan')) return 'homevisit';
  if (norm.includes('perkembangan') || norm.includes('catatan')) return 'catatanperkembangan';
  return null;
}

function getField(row: Record<string, unknown>, candidates: string[]): string {
  const entries = Object.entries(row);
  for (const cand of candidates) {
    const candNorm = cand.toLowerCase().replace(/[^a-z0-9]/g, '');
    const match = entries.find(([k]) => k.toLowerCase().replace(/[^a-z0-9]/g, '') === candNorm);
    if (match && match[1] !== undefined && match[1] !== null && String(match[1]).trim() !== '') {
      return String(match[1]).trim();
    }
  }
  return '';
}

function getRawField(row: Record<string, unknown>, candidates: string[]): unknown {
  const entries = Object.entries(row);
  for (const cand of candidates) {
    const candNorm = cand.toLowerCase().replace(/[^a-z0-9]/g, '');
    const match = entries.find(([k]) => k.toLowerCase().replace(/[^a-z0-9]/g, '') === candNorm);
    if (match && match[1] !== undefined && match[1] !== null && String(match[1]).trim() !== '') {
      return match[1];
    }
  }
  return '';
}

function emptyMenuRecord<T>(init: () => T): Record<MenuKey, T> {
  return {
    siswa: init(),
    pelanggaran: init(),
    keterlambatan: init(),
    konseling: init(),
    bimbingankelompok: init(),
    konsultasi: init(),
    koordinasiortu: init(),
    homevisit: init(),
    catatanperkembangan: init()
  };
}

export async function parseImportFile(
  file: File,
  targetMode: 'auto' | MenuKey,
  existingData: AllMenuData,
  defaultGuru: string
): Promise<ImportPreviewResult> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const items = emptyMenuRecord<ParsedImportItem[]>(() => []);
  const duplicatesSkipped = emptyMenuRecord<number>(() => 0);
  const warnings: string[] = [];
  const detectedSet = new Set<MenuKey>();

  const existingSiswaMap = new Map<string, Siswa>();
  existingData.siswa.forEach(s => {
    existingSiswaMap.set(`${s.kelas}|${normalizeName(s.nama)}`, s);
    if (!existingSiswaMap.has(`*|${normalizeName(s.nama)}`)) {
      existingSiswaMap.set(`*|${normalizeName(s.nama)}`, s);
    }
  });
  const siswaById = new Map(existingData.siswa.map(s => [s.id, s]));

  // Existing dedup keys
  const dedupSets = {
    siswa: new Set(existingData.siswa.map(s => `${s.kelas}|${normalizeName(s.nama)}`)),
    pelanggaran: new Set(
      existingData.pelanggaran.map(p => {
        const s = siswaById.get(p.siswaId);
        return `${normalizeName(s?.nama || p.siswaId)}|${p.tanggal}|${normalizeName(p.jenis)}`;
      })
    ),
    keterlambatan: new Set(
      existingData.keterlambatan.map(k => {
        const s = siswaById.get(k.siswaId);
        return `${normalizeName(s?.nama || k.siswaId)}|${k.tanggal}`;
      })
    ),
    konseling: new Set(
      existingData.konseling.map(k => {
        const ids = k.siswaIds && k.siswaIds.length > 0 ? k.siswaIds : k.siswaId ? [k.siswaId] : [];
        const names = ids.map(id => normalizeName(siswaById.get(id)?.nama || id)).sort().join(';');
        return `${names}|${k.tanggal}|${normalizeName(k.layanan)}|${normalizeName(k.keterangan).slice(0, 30)}`;
      })
    ),
    bimbingankelompok: new Set(
      existingData.bimbinganKelompok.map(bk => `${normalizeName(bk.topik)}|${bk.tanggal}`)
    ),
    konsultasi: new Set(
      existingData.konsultasi.map(ks => {
        const s = siswaById.get(ks.siswaId);
        return `${normalizeName(s?.nama || ks.siswaId)}|${ks.tanggal}|${normalizeName(ks.topik)}`;
      })
    ),
    koordinasiortu: new Set(
      existingData.koordinasiOrtu.map(ko => {
        const s = siswaById.get(ko.siswaId);
        return `${normalizeName(s?.nama || ko.siswaId)}|${ko.tanggal}|${normalizeName(ko.perihal)}`;
      })
    ),
    homevisit: new Set(
      existingData.homeVisit.map(hv => {
        const s = siswaById.get(hv.siswaId);
        return `${normalizeName(s?.nama || hv.siswaId)}|${hv.tanggal}|${normalizeName(hv.layanan)}`;
      })
    ),
    catatanperkembangan: new Set(
      existingData.catatanPerkembangan.map(cp => {
        const s = siswaById.get(cp.siswaId);
        return `${normalizeName(s?.nama || cp.siswaId)}|${cp.tanggal}|${normalizeName(cp.aspek)}|${normalizeName(cp.catatan).slice(0, 30)}`;
      })
    )
  };

  const pendingStudentCreation = new Map<string, { nama: string; kelas: string; jk: 'Laki-laki' | 'Perempuan' }>();

  const ensureStudentHint = (nama: string, kelas: string, jk?: 'Laki-laki' | 'Perempuan') => {
    const norm = normalizeName(nama);
    if (!norm) return;
    const cleanKelas = kelas && kelas !== '-' ? kelas.trim() : '';
    const existing =
      (cleanKelas ? existingSiswaMap.get(`${cleanKelas}|${norm}`) : undefined) ||
      existingSiswaMap.get(`*|${norm}`);

    if (!existing) {
      const pendingKey = `${cleanKelas || 'X-1'}|${norm}`;
      if (!pendingStudentCreation.has(pendingKey)) {
        pendingStudentCreation.set(pendingKey, {
          nama: nama.trim(),
          kelas: cleanKelas || 'X-1',
          jk: jk || 'Laki-laki'
        });
      }
    }
  };

  const processRowsForMenu = (menu: MenuKey, rows: Record<string, unknown>[]) => {
    if (!rows.length) return;
    detectedSet.add(menu);

    for (const row of rows) {
      if (menu === 'siswa') {
        const nama = getField(row, ['Nama Siswa', 'Nama', 'nama']);
        const kelas = getField(row, ['Kelas', 'kelas']) || 'X-1';
        const jkRaw = getField(row, ['Jenis Kelamin', 'JK', 'jk']).toLowerCase();
        const jk: 'Laki-laki' | 'Perempuan' = jkRaw.startsWith('p') || jkRaw.includes('perempuan') ? 'Perempuan' : 'Laki-laki';
        if (!nama) continue;
        const key = `${kelas}|${normalizeName(nama)}`;
        if (dedupSets.siswa.has(key)) {
          duplicatesSkipped.siswa += 1;
          continue;
        }
        dedupSets.siswa.add(key);
        items.siswa.push({ payload: { nama, kelas, jk } });
        existingSiswaMap.set(key, { id: `pending:${key}`, nama, kelas, jk, createdAt: '' });
      } else if (menu === 'pelanggaran') {
        const nama = getField(row, ['Nama Siswa', 'Siswa', 'Nama', 'siswaId']);
        const kelas = getField(row, ['Kelas', 'kelas']);
        const tanggal = normalizeDateStr(getRawField(row, ['Tanggal', 'tanggal']));
        const jenis = getField(row, ['Jenis Pelanggaran', 'Jenis', 'jenis']);
        const keterangan = getField(row, ['Keterangan', 'keterangan']) || '-';
        if (!nama || !jenis) continue;
        const dedupKey = `${normalizeName(nama)}|${tanggal}|${normalizeName(jenis)}`;
        if (dedupSets.pelanggaran.has(dedupKey)) {
          duplicatesSkipped.pelanggaran += 1;
          continue;
        }
        dedupSets.pelanggaran.add(dedupKey);
        ensureStudentHint(nama, kelas);
        items.pelanggaran.push({
          payload: { tanggal, jenis, keterangan },
          studentHint: { nama, kelas }
        });
      } else if (menu === 'keterlambatan') {
        const nama = getField(row, ['Nama Siswa', 'Siswa', 'Nama', 'siswaId']);
        const kelas = getField(row, ['Kelas', 'kelas']);
        const tanggal = normalizeDateStr(getRawField(row, ['Tanggal', 'tanggal']));
        if (!nama) continue;
        const dedupKey = `${normalizeName(nama)}|${tanggal}`;
        if (dedupSets.keterlambatan.has(dedupKey)) {
          duplicatesSkipped.keterlambatan += 1;
          continue;
        }
        dedupSets.keterlambatan.add(dedupKey);
        ensureStudentHint(nama, kelas);
        items.keterlambatan.push({
          payload: { tanggal },
          studentHint: { nama, kelas }
        });
      } else if (menu === 'konseling') {
        const rawNama = getField(row, ['Nama Siswa', 'Siswa', 'Nama', 'siswaId']);
        const kelas = getField(row, ['Kelas', 'kelas']);
        const tanggal = normalizeDateStr(getRawField(row, ['Tanggal', 'tanggal']));
        const layanan = getField(row, ['Bidang Layanan', 'Layanan', 'Bidang', 'layanan']) || 'Pribadi';
        const guru = getField(row, ['Guru BK', 'Guru', 'guru']) || defaultGuru;
        const keterangan = getField(row, ['Keterangan', 'keterangan']) || '-';
        const tindaklanjut = getField(row, ['Tindak Lanjut', 'tindaklanjut']);
        const rawJenis = getField(row, ['Jenis', 'jenis']);
        if (!rawNama) continue;
        const names = rawNama.split(/[;,]/).map(s => s.trim()).filter(Boolean);
        const jenis: 'Individu' | 'Kelompok' =
          rawJenis.toLowerCase().includes('kelompok') || names.length > 1 ? 'Kelompok' : 'Individu';
        const normNames = names.map(n => normalizeName(n)).sort().join(';');
        const dedupKey = `${normNames}|${tanggal}|${normalizeName(layanan)}|${normalizeName(keterangan).slice(0, 30)}`;
        if (dedupSets.konseling.has(dedupKey)) {
          duplicatesSkipped.konseling += 1;
          continue;
        }
        dedupSets.konseling.add(dedupKey);
        names.forEach(n => ensureStudentHint(n, kelas));
        items.konseling.push({
          payload: { tanggal, jenis, layanan, guru, keterangan, tindaklanjut },
          studentHints: names.map(n => ({ nama: n, kelas }))
        });
      } else if (menu === 'bimbingankelompok') {
        const tanggal = normalizeDateStr(getRawField(row, ['Tanggal', 'tanggal']));
        const topik = getField(row, ['Topik', 'topik']);
        const bidang = getField(row, ['Bidang', 'Bidang Layanan', 'bidang']) || 'Pribadi';
        const teknik = getField(row, ['Teknik', 'teknik']) || 'Diskusi Kelompok';
        const kelas = getField(row, ['Sasaran Kelas', 'Kelas', 'kelas']) || 'Lintas Kelas';
        const rawPeserta = getField(row, ['Peserta', 'Nama Siswa', 'Siswa', 'siswaIds']);
        const guru = getField(row, ['Guru BK', 'Guru', 'guru']) || defaultGuru;
        const keterangan = getField(row, ['Pelaksanaan', 'Keterangan', 'keterangan']) || '-';
        const tindaklanjut = getField(row, ['Tindak Lanjut', 'tindaklanjut']);
        if (!topik) continue;
        const dedupKey = `${normalizeName(topik)}|${tanggal}`;
        if (dedupSets.bimbingankelompok.has(dedupKey)) {
          duplicatesSkipped.bimbingankelompok += 1;
          continue;
        }
        dedupSets.bimbingankelompok.add(dedupKey);
        const names = rawPeserta ? rawPeserta.split(/[;,]/).map(s => s.trim()).filter(Boolean) : [];
        names.forEach(n => ensureStudentHint(n, kelas === 'Lintas Kelas' ? '' : kelas));
        items.bimbingankelompok.push({
          payload: { tanggal, topik, bidang, teknik, kelas, guru, keterangan, tindaklanjut },
          studentHints: names.map(n => ({ nama: n, kelas: kelas === 'Lintas Kelas' ? '' : kelas }))
        });
      } else if (menu === 'konsultasi') {
        const nama = getField(row, ['Nama Siswa', 'Siswa', 'Nama', 'siswaId']);
        const kelas = getField(row, ['Kelas', 'kelas']);
        const tanggal = normalizeDateStr(getRawField(row, ['Tanggal', 'tanggal']));
        const konsultiNama = getField(row, ['Nama Konsulti', 'konsultiNama']) || nama;
        const peranRaw = getField(row, ['Peran', 'Peran Konsulti', 'peranKonsulti']) || 'Siswa';
        const validPeran = ['Siswa', 'Orang Tua / Wali', 'Wali Kelas', 'Guru Mata Pelajaran', 'Pimpinan Sekolah', 'Lainnya'];
        const peranKonsulti = validPeran.includes(peranRaw) ? peranRaw : 'Lainnya';
        const kontakKonsulti = getField(row, ['Kontak', 'Kontak Konsulti', 'kontakKonsulti']);
        const layanan = getField(row, ['Bidang', 'Bidang Layanan', 'Layanan', 'layanan']) || 'Karir';
        const topik = getField(row, ['Topik', 'topik']);
        const guru = getField(row, ['Guru BK', 'Guru', 'guru']) || defaultGuru;
        const keterangan = getField(row, ['Hasil Konsultasi', 'Hasil', 'Keterangan', 'keterangan']) || '-';
        const tindaklanjut = getField(row, ['Tindak Lanjut', 'tindaklanjut']);
        if (!nama || !topik) continue;
        const dedupKey = `${normalizeName(nama)}|${tanggal}|${normalizeName(topik)}`;
        if (dedupSets.konsultasi.has(dedupKey)) {
          duplicatesSkipped.konsultasi += 1;
          continue;
        }
        dedupSets.konsultasi.add(dedupKey);
        ensureStudentHint(nama, kelas);
        items.konsultasi.push({
          payload: {
            tanggal,
            konsultiNama,
            peranKonsulti,
            kontakKonsulti,
            layanan,
            topik,
            guru,
            keterangan,
            tindaklanjut
          },
          studentHint: { nama, kelas }
        });
      } else if (menu === 'koordinasiortu') {
        const nama = getField(row, ['Nama Siswa', 'Siswa', 'Nama', 'siswaId']);
        const kelas = getField(row, ['Kelas', 'kelas']);
        const tanggal = normalizeDateStr(getRawField(row, ['Tanggal', 'tanggal']));
        const namaOrtu = getField(row, ['Nama Ortu/Wali', 'Nama Ortu', 'namaOrtu']);
        const hubRaw = getField(row, ['Hubungan', 'hubungan']) || 'Wali';
        const hubungan = (['Ayah', 'Ibu', 'Wali'].includes(hubRaw) ? hubRaw : 'Wali') as 'Ayah' | 'Ibu' | 'Wali';
        const kontakOrtu = getField(row, ['Kontak', 'kontakOrtu']);
        const mediaRaw = getField(row, ['Media', 'Media Koordinasi', 'mediaKoordinasi']) || 'WhatsApp / Pesan';
        const validMedia = ['Tatap Muka di Sekolah', 'WhatsApp / Pesan', 'Telepon', 'Surat Panggilan', 'Video Call'];
        const mediaKoordinasi = validMedia.includes(mediaRaw) ? mediaRaw : 'WhatsApp / Pesan';
        const perihal = getField(row, ['Perihal', 'perihal']);
        const statusRaw = getField(row, ['Status', 'status']) || 'Terlaksana';
        const status = (['Direncanakan', 'Menunggu Respon', 'Terlaksana'].includes(statusRaw)
          ? statusRaw
          : 'Terlaksana') as 'Direncanakan' | 'Menunggu Respon' | 'Terlaksana';
        const guru = getField(row, ['Guru BK', 'Guru', 'guru']) || defaultGuru;
        const keterangan = getField(row, ['Ringkasan', 'Keterangan', 'keterangan']) || '-';
        const tindaklanjut = getField(row, ['Tindak Lanjut', 'tindaklanjut']);
        if (!nama || !namaOrtu || !perihal) continue;
        const dedupKey = `${normalizeName(nama)}|${tanggal}|${normalizeName(perihal)}`;
        if (dedupSets.koordinasiortu.has(dedupKey)) {
          duplicatesSkipped.koordinasiortu += 1;
          continue;
        }
        dedupSets.koordinasiortu.add(dedupKey);
        ensureStudentHint(nama, kelas);
        items.koordinasiortu.push({
          payload: {
            tanggal,
            namaOrtu,
            hubungan,
            kontakOrtu,
            mediaKoordinasi,
            perihal,
            status,
            guru,
            keterangan,
            tindaklanjut
          },
          studentHint: { nama, kelas }
        });
      } else if (menu === 'homevisit') {
        const nama = getField(row, ['Nama Siswa', 'Siswa', 'Nama', 'siswaId']);
        const kelas = getField(row, ['Kelas', 'kelas']);
        const tanggal = normalizeDateStr(getRawField(row, ['Tanggal', 'tanggal']));
        const layanan = getField(row, ['Bidang Layanan', 'Layanan', 'layanan']) || 'Sosial';
        const guru = getField(row, ['Guru BK', 'Guru', 'guru']) || defaultGuru;
        const keterangan = getField(row, ['Keterangan', 'keterangan']) || '-';
        const tindaklanjut = getField(row, ['Tindak Lanjut', 'tindaklanjut']);
        if (!nama) continue;
        const dedupKey = `${normalizeName(nama)}|${tanggal}|${normalizeName(layanan)}`;
        if (dedupSets.homevisit.has(dedupKey)) {
          duplicatesSkipped.homevisit += 1;
          continue;
        }
        dedupSets.homevisit.add(dedupKey);
        ensureStudentHint(nama, kelas);
        items.homevisit.push({
          payload: { tanggal, layanan, guru, keterangan, tindaklanjut },
          studentHint: { nama, kelas }
        });
      } else if (menu === 'catatanperkembangan') {
        const nama = getField(row, ['Nama Siswa', 'Siswa', 'Nama', 'siswaId']);
        const kelas = getField(row, ['Kelas', 'kelas']);
        const tanggal = normalizeDateStr(getRawField(row, ['Tanggal', 'tanggal']));
        const semester = getField(row, ['Semester', 'semester']) || 'Ganjil';
        const aspek = getField(row, ['Aspek', 'Aspek Perkembangan', 'aspek']) || 'Pribadi';
        const statusRaw = getField(row, ['Status', 'Status Perkembangan', 'statusPerkembangan']) || 'Baik / Kondusif';
        const validStatus = ['Baik / Kondusif', 'Berkembang Positif', 'Perlu Pendampingan', 'Prioritas Khusus'];
        const statusPerkembangan = validStatus.includes(statusRaw) ? statusRaw : 'Baik / Kondusif';
        const kondisiAwal = getField(row, ['Kondisi Awal', 'kondisiAwal']);
        const catatan = getField(row, ['Uraian Perkembangan', 'Uraian', 'Catatan', 'catatan']);
        const rekomendasi = getField(row, ['Rekomendasi', 'Tindak Lanjut', 'rekomendasi']);
        const guru = getField(row, ['Guru BK', 'Guru', 'guru']) || defaultGuru;
        if (!nama || !catatan) continue;
        const dedupKey = `${normalizeName(nama)}|${tanggal}|${normalizeName(aspek)}|${normalizeName(catatan).slice(0, 30)}`;
        if (dedupSets.catatanperkembangan.has(dedupKey)) {
          duplicatesSkipped.catatanperkembangan += 1;
          continue;
        }
        dedupSets.catatanperkembangan.add(dedupKey);
        ensureStudentHint(nama, kelas);
        items.catatanperkembangan.push({
          payload: {
            tanggal,
            semester,
            aspek,
            statusPerkembangan,
            kondisiAwal,
            catatan,
            rekomendasi,
            guru
          },
          studentHint: { nama, kelas }
        });
      }
    }
  };

  if (ext === 'json') {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const cols = parsed.collections || parsed;
    const jsonKeyMap: Array<[string, MenuKey]> = [
      ['siswa', 'siswa'],
      ['pelanggaran', 'pelanggaran'],
      ['keterlambatan', 'keterlambatan'],
      ['konseling', 'konseling'],
      ['bimbingankelompok', 'bimbingankelompok'],
      ['bimbinganKelompok', 'bimbingankelompok'],
      ['konsultasi', 'konsultasi'],
      ['koordinasiortu', 'koordinasiortu'],
      ['koordinasiOrtu', 'koordinasiortu'],
      ['homevisit', 'homevisit'],
      ['homeVisit', 'homevisit'],
      ['catatanperkembangan', 'catatanperkembangan'],
      ['catatanPerkembangan', 'catatanperkembangan']
    ];

    // Map backup JSON student IDs to student names so cross-reference survives
    const jsonSiswaMap = new Map<string, { nama: string; kelas: string }>();
    if (Array.isArray(cols.siswa)) {
      cols.siswa.forEach((s: Record<string, unknown>) => {
        if (s.id && s.nama) {
          jsonSiswaMap.set(String(s.id), {
            nama: String(s.nama),
            kelas: String(s.kelas || '')
          });
        }
      });
    }

    for (const [jsonKey, menu] of jsonKeyMap) {
      if (targetMode !== 'auto' && targetMode !== menu) continue;
      const arr = cols[jsonKey];
      if (!Array.isArray(arr)) continue;
      const enriched = arr.map((item: Record<string, unknown>) => {
        const clone = { ...item };
        if (typeof clone.siswaId === 'string' && !clone['Nama Siswa']) {
          const hint = jsonSiswaMap.get(clone.siswaId) || siswaById.get(clone.siswaId);
          if (hint) {
            clone['Nama Siswa'] = hint.nama;
            clone['Kelas'] = hint.kelas;
          }
        }
        if (Array.isArray(clone.siswaIds) && !clone['Peserta'] && !clone['Nama Siswa']) {
          const names = clone.siswaIds
            .map((id: unknown) => {
              const sid = String(id);
              return (jsonSiswaMap.get(sid) || siswaById.get(sid))?.nama || sid;
            })
            .join('; ');
          clone['Peserta'] = names;
          clone['Nama Siswa'] = names;
        }
        return clone;
      });
      processRowsForMenu(menu, enriched);
    }

    return {
      fileName: file.name,
      format: 'json',
      detectedMenus: Array.from(detectedSet),
      items,
      newStudentsFromHint: Array.from(pendingStudentCreation.values()),
      duplicatesSkipped,
      warnings
    };
  }

  // Excel (.xlsx, .xls) or CSV (.csv)
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });

  for (const sheetName of wb.SheetNames) {
    const sheet = wb.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
    if (!rows.length) continue;

    let menu: MenuKey | null = null;
    if (targetMode !== 'auto') {
      menu = targetMode;
    } else {
      menu = detectMenuFromSheetName(sheetName);
    }

    if (!menu) {
      if (wb.SheetNames.length === 1 && ext === 'csv') {
        warnings.push(
          `File CSV "${file.name}" memerlukan pilihan menu target spesifik (selain "Otomatis").`
        );
      }
      continue;
    }
    processRowsForMenu(menu, rows);
  }

  if (detectedSet.size === 0 && warnings.length === 0) {
    warnings.push(
      'Tidak ditemukan sheet atau data laporan yang sesuai. Pastikan nama sheet sesuai (Data Siswa, Pelanggaran, Keterlambatan, Konseling, Bimbingan Kelompok, Konsultasi, Koordinasi Ortu, Home Visit) atau pilih target menu spesifik.'
    );
  }

  return {
    fileName: file.name,
    format: ext === 'csv' ? 'csv' : 'xlsx',
    detectedMenus: Array.from(detectedSet),
    items,
    newStudentsFromHint: Array.from(pendingStudentCreation.values()),
    duplicatesSkipped,
    warnings
  };
}

export async function commitImportToFirestore(
  preview: ImportPreviewResult,
  existingSiswa: Siswa[]
): Promise<ImportCommitSummary> {
  const inserted = emptyMenuRecord<number>(() => 0);
  let autoCreatedSiswa = 0;

  const siswaLookup = new Map<string, string>();
  existingSiswa.forEach(s => {
    siswaLookup.set(`${s.kelas}|${normalizeName(s.nama)}`, s.id);
    if (!siswaLookup.has(`*|${normalizeName(s.nama)}`)) {
      siswaLookup.set(`*|${normalizeName(s.nama)}`, s.id);
    }
  });

  const ops: Array<{ collectionName: string; id: string; data: Record<string, unknown> }> = [];

  // 1. Explicit Data Siswa entries
  for (const entry of preview.items.siswa) {
    const p = entry.payload as { nama: string; kelas: string; jk: 'Laki-laki' | 'Perempuan' };
    const newRef = doc(collection(db, 'siswa'));
    ops.push({
      collectionName: 'siswa',
      id: newRef.id,
      data: {
        nama: p.nama,
        kelas: p.kelas,
        jk: p.jk,
        createdAt: serverTimestamp()
      }
    });
    siswaLookup.set(`${p.kelas}|${normalizeName(p.nama)}`, newRef.id);
    if (!siswaLookup.has(`*|${normalizeName(p.nama)}`)) {
      siswaLookup.set(`*|${normalizeName(p.nama)}`, newRef.id);
    }
    inserted.siswa += 1;
  }

  // 2. Auto-create missing referenced students if not already in siswaLookup
  for (const hint of preview.newStudentsFromHint) {
    const norm = normalizeName(hint.nama);
    const key = `${hint.kelas}|${norm}`;
    if (!siswaLookup.has(key) && !siswaLookup.has(`*|${norm}`)) {
      const newRef = doc(collection(db, 'siswa'));
      ops.push({
        collectionName: 'siswa',
        id: newRef.id,
        data: {
          nama: hint.nama,
          kelas: hint.kelas,
          jk: hint.jk,
          createdAt: serverTimestamp()
        }
      });
      siswaLookup.set(key, newRef.id);
      siswaLookup.set(`*|${norm}`, newRef.id);
      autoCreatedSiswa += 1;
    }
  }

  const resolveStudentId = (hint?: { nama: string; kelas: string }): string => {
    if (!hint) return '';
    const norm = normalizeName(hint.nama);
    return (
      (hint.kelas ? siswaLookup.get(`${hint.kelas}|${norm}`) : undefined) ||
      siswaLookup.get(`*|${norm}`) ||
      ''
    );
  };

  // 3. Remaining 7 menus
  const simpleSingleStudentMenus: Array<Exclude<MenuKey, 'siswa' | 'konseling' | 'bimbingankelompok'>> = [
    'pelanggaran',
    'keterlambatan',
    'konsultasi',
    'koordinasiortu',
    'homevisit',
    'catatanperkembangan'
  ];

  for (const menu of simpleSingleStudentMenus) {
    for (const entry of preview.items[menu]) {
      const sid = resolveStudentId(entry.studentHint);
      if (!sid) continue;
      const newRef = doc(collection(db, menu));
      ops.push({
        collectionName: menu,
        id: newRef.id,
        data: {
          ...entry.payload,
          siswaId: sid,
          createdAt: serverTimestamp()
        }
      });
      inserted[menu] += 1;
    }
  }

  // Konseling (supports both single and multiple students)
  for (const entry of preview.items.konseling) {
    const ids = (entry.studentHints || []).map(h => resolveStudentId(h)).filter(Boolean);
    if (ids.length === 0) continue;
    const newRef = doc(collection(db, 'konseling'));
    ops.push({
      collectionName: 'konseling',
      id: newRef.id,
      data: {
        ...entry.payload,
        siswaId: ids[0],
        siswaIds: ids,
        createdAt: serverTimestamp()
      }
    });
    inserted.konseling += 1;
  }

  // Bimbingan Kelompok
  for (const entry of preview.items.bimbingankelompok) {
    const ids = (entry.studentHints || []).map(h => resolveStudentId(h)).filter(Boolean);
    const newRef = doc(collection(db, 'bimbingankelompok'));
    ops.push({
      collectionName: 'bimbingankelompok',
      id: newRef.id,
      data: {
        ...entry.payload,
        siswaIds: ids,
        createdAt: serverTimestamp()
      }
    });
    inserted.bimbingankelompok += 1;
  }

  // Commit in chunks of 400
  const CHUNK_SIZE = 400;
  try {
    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const chunk = ops.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const op of chunk) {
        batch.set(doc(db, op.collectionName, op.id), op.data);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch-import');
  }

  const totalInserted =
    ALL_MENU_KEYS.reduce((acc, k) => acc + inserted[k], 0) + autoCreatedSiswa;

  return {
    inserted,
    autoCreatedSiswa,
    totalInserted
  };
}
