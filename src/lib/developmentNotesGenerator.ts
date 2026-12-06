import {
  Siswa,
  Konseling,
  BimbinganKelompok,
  Konsultasi,
  KoordinasiOrtu,
  HomeVisit,
  Pelanggaran,
  Keterlambatan,
  CatatanPerkembangan
} from '../types.ts';

export type SourceMenuKey =
  | 'konseling'
  | 'bimbingankelompok'
  | 'konsultasi'
  | 'koordinasiortu'
  | 'homevisit'
  | 'pelanggaran'
  | 'keterlambatan';

export interface SourceMenuMeta {
  key: SourceMenuKey;
  label: string;
  shortLabel: string;
  badgeClass: string;
}

export const SOURCE_MENU_LIST: SourceMenuMeta[] = [
  {
    key: 'konseling',
    label: 'Konseling (Individu & Kelompok)',
    shortLabel: 'Konseling',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200'
  },
  {
    key: 'bimbingankelompok',
    label: 'Bimbingan Kelompok',
    shortLabel: 'Bimb. Kelompok',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200'
  },
  {
    key: 'konsultasi',
    label: 'Konsultasi',
    shortLabel: 'Konsultasi',
    badgeClass: 'bg-cyan-50 text-cyan-700 border-cyan-200'
  },
  {
    key: 'koordinasiortu',
    label: 'Koordinasi Orang Tua',
    shortLabel: 'Koordinasi Ortu',
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200'
  },
  {
    key: 'homevisit',
    label: 'Home Visit',
    shortLabel: 'Home Visit',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200'
  },
  {
    key: 'pelanggaran',
    label: 'Pelanggaran',
    shortLabel: 'Pelanggaran',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200'
  },
  {
    key: 'keterlambatan',
    label: 'Keterlambatan',
    shortLabel: 'Keterlambatan',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200'
  }
];

export interface StudentAllSourceRecords {
  konseling: Konseling[];
  bimbingankelompok: BimbinganKelompok[];
  konsultasi: Konsultasi[];
  koordinasiortu: KoordinasiOrtu[];
  homevisit: HomeVisit[];
  pelanggaran: Pelanggaran[];
  keterlambatan: Keterlambatan[];
}

export interface GeneratedDevelopmentDraft {
  siswaId: string;
  latestActivityDate: string;
  aspek: string;
  statusPerkembangan: CatatanPerkembangan['statusPerkembangan'];
  kondisiAwal: string;
  catatan: string;
  rekomendasi: string;
  sourceCounts: Record<SourceMenuKey, number>;
  totalSelectedRecords: number;
}

function formatShortDate(dateStr: string): string {
  if (!dateStr) return '-';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
  ];
  const m = parseInt(parts[1], 10);
  const monthName = months[m - 1] || parts[1];
  return `${parts[2]} ${monthName} ${parts[0]}`;
}

export function getStudentSourceRecords(
  siswaId: string,
  allData: {
    konseling: Konseling[];
    bimbinganKelompok: BimbinganKelompok[];
    konsultasi: Konsultasi[];
    koordinasiOrtu: KoordinasiOrtu[];
    homeVisit: HomeVisit[];
    pelanggaran: Pelanggaran[];
    keterlambatan: Keterlambatan[];
  }
): StudentAllSourceRecords {
  const sortDesc = <T extends { tanggal: string }>(arr: T[]) =>
    [...arr].sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));

  return {
    konseling: sortDesc(
      allData.konseling.filter(
        k => k.siswaId === siswaId || (k.siswaIds || []).includes(siswaId)
      )
    ),
    bimbingankelompok: sortDesc(
      allData.bimbinganKelompok.filter(bk => (bk.siswaIds || []).includes(siswaId))
    ),
    konsultasi: sortDesc(allData.konsultasi.filter(ks => ks.siswaId === siswaId)),
    koordinasiortu: sortDesc(allData.koordinasiOrtu.filter(ko => ko.siswaId === siswaId)),
    homevisit: sortDesc(allData.homeVisit.filter(hv => hv.siswaId === siswaId)),
    pelanggaran: sortDesc(allData.pelanggaran.filter(p => p.siswaId === siswaId)),
    keterlambatan: sortDesc(allData.keterlambatan.filter(t => t.siswaId === siswaId))
  };
}

function inferAspek(
  records: StudentAllSourceRecords,
  selectedSources: Set<SourceMenuKey>
): string {
  const pelCount = selectedSources.has('pelanggaran') ? records.pelanggaran.length : 0;
  const telCount = selectedSources.has('keterlambatan') ? records.keterlambatan.length : 0;

  const domainScores: Record<string, number> = {
    Kedisiplinan: 0,
    Karir: 0,
    Akademik: 0,
    Sosial: 0,
    Pribadi: 0,
    'Emosi & Kesehatan': 0
  };

  if (pelCount > 0) domainScores.Kedisiplinan += pelCount * 3;
  if (telCount > 0) domainScores.Kedisiplinan += telCount >= 5 ? 4 : telCount >= 2 ? 2 : 1;

  const scoreText = (raw: string | undefined, weight = 2) => {
    const t = (raw || '').toLowerCase();
    if (!t) return;
    if (t.includes('karir') || t.includes('tka') || t.includes('kuliah') || t.includes('studi lanjut')) {
      domainScores.Karir += weight;
    } else if (t.includes('belajar') || t.includes('akademik') || t.includes('nilai')) {
      domainScores.Akademik += weight;
    } else if (t.includes('sosial') || t.includes('teman') || t.includes('keluarga')) {
      domainScores.Sosial += weight;
    } else if (t.includes('disiplin') || t.includes('terlambat') || t.includes('tata tertib')) {
      domainScores.Kedisiplinan += weight;
    } else if (t.includes('emosi') || t.includes('kesehatan') || t.includes('stres')) {
      domainScores['Emosi & Kesehatan'] += weight;
    } else if (t.includes('pribadi')) {
      domainScores.Pribadi += weight;
    }
  };

  if (selectedSources.has('konseling')) {
    records.konseling.forEach(k => {
      scoreText(k.layanan, 2);
      scoreText(k.keterangan, 1);
    });
  }
  if (selectedSources.has('bimbingankelompok')) {
    records.bimbingankelompok.forEach(bk => {
      scoreText(bk.bidang, 2);
      scoreText(bk.topik, 1);
    });
  }
  if (selectedSources.has('konsultasi')) {
    records.konsultasi.forEach(ks => {
      scoreText(ks.layanan, 2);
      scoreText(ks.topik, 2);
    });
  }
  if (selectedSources.has('koordinasiortu')) {
    records.koordinasiortu.forEach(ko => {
      scoreText(ko.perihal, 2);
    });
  }
  if (selectedSources.has('homevisit')) {
    records.homevisit.forEach(hv => {
      scoreText(hv.layanan, 2);
      scoreText(hv.keterangan, 1);
    });
  }

  let bestAspek = 'Pribadi';
  let bestScore = -1;
  for (const [aspek, score] of Object.entries(domainScores)) {
    if (score > bestScore) {
      bestScore = score;
      bestAspek = aspek;
    }
  }
  return bestScore > 0 ? bestAspek : 'Pribadi';
}

function inferStatus(
  records: StudentAllSourceRecords,
  selectedSources: Set<SourceMenuKey>
): CatatanPerkembangan['statusPerkembangan'] {
  const pel = selectedSources.has('pelanggaran') ? records.pelanggaran.length : 0;
  const tel = selectedSources.has('keterlambatan') ? records.keterlambatan.length : 0;
  const hv = selectedSources.has('homevisit') ? records.homevisit.length : 0;
  const ks = selectedSources.has('konseling') ? records.konseling.length : 0;
  const ortu = selectedSources.has('koordinasiortu') ? records.koordinasiortu.length : 0;
  const ksl = selectedSources.has('konsultasi') ? records.konsultasi.length : 0;
  const bk = selectedSources.has('bimbingankelompok') ? records.bimbingankelompok.length : 0;

  if (pel >= 2 || tel >= 15 || (hv >= 1 && (pel >= 1 || tel >= 5))) {
    return 'Prioritas Khusus';
  }
  if (pel >= 1 || tel >= 3 || ks >= 1 || ortu >= 1 || hv >= 1) {
    return 'Perlu Pendampingan';
  }
  if (ksl >= 1 || bk >= 1) {
    return 'Berkembang Positif';
  }
  return 'Baik / Kondusif';
}

export function synthesizeDevelopmentNote(
  siswa: Siswa,
  records: StudentAllSourceRecords,
  selectedSourceKeys: SourceMenuKey[],
  fallbackDate: string
): GeneratedDevelopmentDraft | null {
  const selectedSet = new Set<SourceMenuKey>(selectedSourceKeys);

  const sourceCounts: Record<SourceMenuKey, number> = {
    konseling: selectedSet.has('konseling') ? records.konseling.length : 0,
    bimbingankelompok: selectedSet.has('bimbingankelompok') ? records.bimbingankelompok.length : 0,
    konsultasi: selectedSet.has('konsultasi') ? records.konsultasi.length : 0,
    koordinasiortu: selectedSet.has('koordinasiortu') ? records.koordinasiortu.length : 0,
    homevisit: selectedSet.has('homevisit') ? records.homevisit.length : 0,
    pelanggaran: selectedSet.has('pelanggaran') ? records.pelanggaran.length : 0,
    keterlambatan: selectedSet.has('keterlambatan') ? records.keterlambatan.length : 0
  };

  const totalSelectedRecords = Object.values(sourceCounts).reduce((acc, n) => acc + n, 0);
  if (totalSelectedRecords === 0) {
    return null;
  }

  // Latest activity date across selected records
  const allDates: string[] = [];
  if (sourceCounts.konseling > 0) records.konseling.forEach(r => r.tanggal && allDates.push(r.tanggal));
  if (sourceCounts.bimbingankelompok > 0) records.bimbingankelompok.forEach(r => r.tanggal && allDates.push(r.tanggal));
  if (sourceCounts.konsultasi > 0) records.konsultasi.forEach(r => r.tanggal && allDates.push(r.tanggal));
  if (sourceCounts.koordinasiortu > 0) records.koordinasiortu.forEach(r => r.tanggal && allDates.push(r.tanggal));
  if (sourceCounts.homevisit > 0) records.homevisit.forEach(r => r.tanggal && allDates.push(r.tanggal));
  if (sourceCounts.pelanggaran > 0) records.pelanggaran.forEach(r => r.tanggal && allDates.push(r.tanggal));
  if (sourceCounts.keterlambatan > 0) records.keterlambatan.forEach(r => r.tanggal && allDates.push(r.tanggal));
  allDates.sort((a, b) => b.localeCompare(a));
  const latestActivityDate = allDates[0] || fallbackDate;

  // Kondisi Awal summary tags
  const summaryParts: string[] = [];
  SOURCE_MENU_LIST.forEach(meta => {
    const cnt = sourceCounts[meta.key];
    if (cnt > 0) {
      summaryParts.push(`${meta.shortLabel} (${cnt}x)`);
    }
  });
  const kondisiAwal = `Sumber data terintegrasi untuk ${siswa.nama} (${siswa.kelas}): ${summaryParts.join(', ')}.`;

  // Detailed uraian catatan
  const sections: string[] = [];

  if (sourceCounts.konseling > 0) {
    const lines = records.konseling.slice(0, 4).map(k => {
      const jenis = k.jenis ? ` (${k.jenis})` : '';
      return `- [${formatShortDate(k.tanggal)}] Konseling${jenis} Bidang ${k.layanan}: ${k.keterangan || '-'}`;
    });
    if (records.konseling.length > 4) {
      lines.push(`- ...serta ${records.konseling.length - 4} sesi konseling lainnya.`);
    }
    sections.push(`Riwayat Konseling (${records.konseling.length}x):\n${lines.join('\n')}`);
  }

  if (sourceCounts.bimbingankelompok > 0) {
    const lines = records.bimbingankelompok.slice(0, 4).map(bk => {
      return `- [${formatShortDate(bk.tanggal)}] Bimbingan Kelompok (${bk.bidang}) "${bk.topik}": ${bk.keterangan || '-'}`;
    });
    if (records.bimbingankelompok.length > 4) {
      lines.push(`- ...serta ${records.bimbingankelompok.length - 4} kegiatan bimbingan kelompok lainnya.`);
    }
    sections.push(`Riwayat Bimbingan Kelompok (${records.bimbingankelompok.length}x):\n${lines.join('\n')}`);
  }

  if (sourceCounts.konsultasi > 0) {
    const lines = records.konsultasi.slice(0, 4).map(ks => {
      return `- [${formatShortDate(ks.tanggal)}] Konsultasi [${ks.layanan}] "${ks.topik}" (${ks.peranKonsulti}): ${ks.keterangan || '-'}`;
    });
    if (records.konsultasi.length > 4) {
      lines.push(`- ...serta ${records.konsultasi.length - 4} sesi konsultasi lainnya.`);
    }
    sections.push(`Riwayat Konsultasi (${records.konsultasi.length}x):\n${lines.join('\n')}`);
  }

  if (sourceCounts.koordinasiortu > 0) {
    const lines = records.koordinasiortu.slice(0, 4).map(ko => {
      return `- [${formatShortDate(ko.tanggal)}] Koordinasi ${ko.hubungan} (${ko.namaOrtu}) - ${ko.perihal} [${ko.status}]: ${ko.keterangan || '-'}`;
    });
    if (records.koordinasiortu.length > 4) {
      lines.push(`- ...serta ${records.koordinasiortu.length - 4} catatan koordinasi orang tua lainnya.`);
    }
    sections.push(`Koordinasi Orang Tua (${records.koordinasiortu.length}x):\n${lines.join('\n')}`);
  }

  if (sourceCounts.homevisit > 0) {
    const lines = records.homevisit.slice(0, 3).map(hv => {
      return `- [${formatShortDate(hv.tanggal)}] Home Visit Bidang ${hv.layanan}: ${hv.keterangan || '-'}`;
    });
    if (records.homevisit.length > 3) {
      lines.push(`- ...serta ${records.homevisit.length - 3} kunjungan rumah lainnya.`);
    }
    sections.push(`Riwayat Home Visit (${records.homevisit.length}x):\n${lines.join('\n')}`);
  }

  if (sourceCounts.pelanggaran > 0) {
    const lines = records.pelanggaran.slice(0, 5).map(p => {
      return `- [${formatShortDate(p.tanggal)}] ${p.jenis}${p.keterangan ? `: ${p.keterangan}` : ''}`;
    });
    if (records.pelanggaran.length > 5) {
      lines.push(`- ...serta ${records.pelanggaran.length - 5} catatan pelanggaran lainnya.`);
    }
    sections.push(`Catatan Pelanggaran (${records.pelanggaran.length}x):\n${lines.join('\n')}`);
  }

  if (sourceCounts.keterlambatan > 0) {
    const sortedAsc = [...records.keterlambatan].sort((a, b) =>
      (a.tanggal || '').localeCompare(b.tanggal || '')
    );
    const firstDate = formatShortDate(sortedAsc[0]?.tanggal || '');
    const lastDate = formatShortDate(sortedAsc[sortedAsc.length - 1]?.tanggal || '');
    const recentDates = records.keterlambatan
      .slice(0, 5)
      .map(t => formatShortDate(t.tanggal))
      .join(', ');
    const rangeText =
      records.keterlambatan.length === 1
        ? `pada tanggal ${firstDate}`
        : `rentang ${firstDate} s.d. ${lastDate} (terbaru: ${recentDates})`;
    sections.push(
      `Rekap Keterlambatan (${records.keterlambatan.length}x): Tercatat hadir terlambat ${records.keterlambatan.length} kali ${rangeText}.`
    );
  }

  const catatan = sections.join('\n\n');

  // Rekomendasi / Tindak Lanjut aggregation
  const tindakLanjutSet = new Set<string>();
  const collectTL = (val?: string) => {
    const cleaned = (val || '').trim();
    if (cleaned && cleaned !== '-') {
      tindakLanjutSet.add(cleaned);
    }
  };

  if (sourceCounts.konseling > 0) records.konseling.forEach(k => collectTL(k.tindaklanjut));
  if (sourceCounts.bimbingankelompok > 0) records.bimbingankelompok.forEach(bk => collectTL(bk.tindaklanjut));
  if (sourceCounts.konsultasi > 0) records.konsultasi.forEach(ks => collectTL(ks.tindaklanjut));
  if (sourceCounts.koordinasiortu > 0) records.koordinasiortu.forEach(ko => collectTL(ko.tindaklanjut));
  if (sourceCounts.homevisit > 0) records.homevisit.forEach(hv => collectTL(hv.tindaklanjut));

  const recParts: string[] = Array.from(tindakLanjutSet).slice(0, 4);

  if (sourceCounts.keterlambatan >= 15 || sourceCounts.pelanggaran >= 2) {
    recParts.push(
      'Diperlukan pembinaan intensif kedisiplinan, pemantauan kehadiran harian, serta koordinasi/pemanggilan orang tua bersama wali kelas.'
    );
  } else if (sourceCounts.keterlambatan >= 3 || sourceCounts.pelanggaran === 1) {
    recParts.push(
      'Lakukan konseling pembinaan kedisiplinan dan pemantauan kehadiran serta kepatuhan tata tertib secara berkala.'
    );
  } else if (recParts.length === 0) {
    recParts.push(
      'Pertahankan perkembangan positif siswa dan lanjutkan pemantauan berkala oleh guru BK dan wali kelas.'
    );
  }

  return {
    siswaId: siswa.id,
    latestActivityDate,
    aspek: inferAspek(records, selectedSet),
    statusPerkembangan: inferStatus(records, selectedSet),
    kondisiAwal,
    catatan,
    rekomendasi: recParts.join(' '),
    sourceCounts,
    totalSelectedRecords
  };
}
