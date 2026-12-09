import React, { useMemo, useState } from 'react';
import {
  Users,
  BarChart3,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Printer,
  ShieldCheck,
  TrendingUp,
  BookOpenCheck,
  Handshake
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell
} from 'recharts';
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
  Settings,
  DAFTAR_KELAS_MUDASPA
} from '../types.ts';
import PrintReportModal from './PrintReportModal.tsx';

interface PimpinanDashboardViewProps {
  siswa: Siswa[];
  konseling: Konseling[];
  bimbinganKelompok: BimbinganKelompok[];
  konsultasi: Konsultasi[];
  koordinasiOrtu: KoordinasiOrtu[];
  homeVisit: HomeVisit[];
  pelanggaran: Pelanggaran[];
  keterlambatan: Keterlambatan[];
  catatanPerkembangan: CatatanPerkembangan[];
  settings: Settings;
  pimpinanNama: string;
}

export default function PimpinanDashboardView({
  siswa,
  konseling,
  bimbinganKelompok,
  konsultasi,
  koordinasiOrtu,
  homeVisit,
  pelanggaran,
  keterlambatan,
  catatanPerkembangan,
  settings,
  pimpinanNama
}: PimpinanDashboardViewProps) {
  const [showPrintModal, setShowPrintModal] = useState(false);
  const activeGuru = settings.guru_nama || settings.guru1_nama || 'Jundi Jundulloh, S.Pd';

  const siswaMap = useMemo(() => new Map(siswa.map((s) => [s.id, s])), [siswa]);

  const totalLayananBK =
    konseling.length +
    bimbinganKelompok.length +
    konsultasi.length +
    koordinasiOrtu.length +
    homeVisit.length;

  const siswaTertanganiCount = useMemo(() => {
    const ids = new Set<string>();
    konseling.forEach((k) => {
      (k.siswaIds && k.siswaIds.length > 0 ? k.siswaIds : k.siswaId ? [k.siswaId] : []).forEach((id) =>
        ids.add(id)
      );
    });
    bimbinganKelompok.forEach((b) => (b.siswaIds || []).forEach((id) => ids.add(id)));
    konsultasi.forEach((ks) => ids.add(ks.siswaId));
    koordinasiOrtu.forEach((ko) => ids.add(ko.siswaId));
    homeVisit.forEach((hv) => ids.add(hv.siswaId));
    catatanPerkembangan.forEach((cp) => ids.add(cp.siswaId));
    return ids.size;
  }, [
    konseling,
    bimbinganKelompok,
    konsultasi,
    koordinasiOrtu,
    homeVisit,
    catatanPerkembangan
  ]);

  const koordinasiTerlaksanaCount = useMemo(
    () => koordinasiOrtu.filter((k) => k.status === 'Terlaksana').length,
    [koordinasiOrtu]
  );

  const tindakLanjutCount = useMemo(
    () =>
      konseling.filter((k) => k.tindaklanjut).length +
      bimbinganKelompok.filter((b) => b.tindaklanjut).length +
      konsultasi.filter((ks) => ks.tindaklanjut).length +
      koordinasiOrtu.filter((ko) => ko.tindaklanjut).length +
      homeVisit.filter((hv) => hv.tindaklanjut).length,
    [konseling, bimbinganKelompok, konsultasi, koordinasiOrtu, homeVisit]
  );

  const classStats = useMemo(() => {
    const allClasses = Array.from(
      new Set([...DAFTAR_KELAS_MUDASPA, ...siswa.map((s) => s.kelas)])
    )
      .filter(Boolean)
      .sort();

    return allClasses.map((kelas) => {
      const kelasSiswa = siswa.filter((s) => s.kelas === kelas);
      const idSet = new Set(kelasSiswa.map((s) => s.id));

      const jmlKonseling = konseling.filter((k) => {
        const ids = k.siswaIds && k.siswaIds.length > 0 ? k.siswaIds : k.siswaId ? [k.siswaId] : [];
        return ids.some((id) => idSet.has(id));
      }).length;
      const jmlBimbKel = bimbinganKelompok.filter(
        (b) => b.kelas === kelas || (b.siswaIds || []).some((id) => idSet.has(id))
      ).length;
      const jmlKonsultasi = konsultasi.filter((k) => idSet.has(k.siswaId)).length;
      const jmlOrtu = koordinasiOrtu.filter((k) => idSet.has(k.siswaId)).length;
      const jmlHomeVisit = homeVisit.filter((k) => idSet.has(k.siswaId)).length;
      const jmlPelanggaran = pelanggaran.filter((p) => idSet.has(p.siswaId)).length;
      const jmlTerlambat = keterlambatan.filter((t) => idSet.has(t.siswaId)).length;
      const jmlPerkembangan = catatanPerkembangan.filter((c) => idSet.has(c.siswaId)).length;

      const totalLayananKelas =
        jmlKonseling + jmlBimbKel + jmlKonsultasi + jmlOrtu + jmlHomeVisit;

      return {
        kelas,
        siswa: kelasSiswa.length,
        konseling: jmlKonseling,
        bimbKel: jmlBimbKel,
        konsultasi: jmlKonsultasi,
        ortu: jmlOrtu,
        homeVisit: jmlHomeVisit,
        perkembangan: jmlPerkembangan,
        pelanggaran: jmlPelanggaran,
        terlambat: jmlTerlambat,
        totalLayanan: totalLayananKelas,
        totalKedisiplinan: jmlPelanggaran + jmlTerlambat
      };
    });
  }, [
    siswa,
    konseling,
    bimbinganKelompok,
    konsultasi,
    koordinasiOrtu,
    homeVisit,
    pelanggaran,
    keterlambatan,
    catatanPerkembangan
  ]);

  const bidangData = useMemo(() => {
    const counts: Record<string, number> = {
      Pribadi: 0,
      Sosial: 0,
      Akademik: 0,
      Karir: 0
    };
    konseling.forEach((k) => {
      if (k.layanan in counts) counts[k.layanan] += 1;
    });
    bimbinganKelompok.forEach((b) => {
      if (b.bidang in counts) counts[b.bidang] += 1;
    });
    konsultasi.forEach((ks) => {
      if (ks.layanan in counts) counts[ks.layanan] += 1;
    });
    homeVisit.forEach((hv) => {
      if (hv.layanan in counts) counts[hv.layanan] += 1;
    });

    const colors: Record<string, string> = {
      Pribadi: '#3b82f6',
      Sosial: '#10b981',
      Akademik: '#f59e0b',
      Karir: '#8b5cf6'
    };

    return Object.entries(counts)
      .map(([name, value]) => ({ name, value, color: colors[name] }))
      .filter((d) => d.value > 0);
  }, [konseling, bimbinganKelompok, konsultasi, homeVisit]);

  const perkembanganStatusSummary = useMemo(() => {
    const counts = {
      'Baik / Kondusif': 0,
      'Berkembang Positif': 0,
      'Perlu Pendampingan': 0,
      'Prioritas Khusus': 0
    };
    catatanPerkembangan.forEach((c) => {
      if (c.statusPerkembangan in counts) {
        counts[c.statusPerkembangan] += 1;
      }
    });
    return counts;
  }, [catatanPerkembangan]);

  const topAtRiskStudents = useMemo(() => {
    const scoreMap = new Map<
      string,
      { terlambat: number; pelanggaran: number; konseling: number }
    >();
    const ensure = (id: string) => {
      let row = scoreMap.get(id);
      if (!row) {
        row = { terlambat: 0, pelanggaran: 0, konseling: 0 };
        scoreMap.set(id, row);
      }
      return row;
    };
    keterlambatan.forEach((t) => {
      ensure(t.siswaId).terlambat += 1;
    });
    pelanggaran.forEach((p) => {
      ensure(p.siswaId).pelanggaran += 1;
    });
    konseling.forEach((k) => {
      (k.siswaIds && k.siswaIds.length > 0 ? k.siswaIds : k.siswaId ? [k.siswaId] : []).forEach(
        (id) => {
          ensure(id).konseling += 1;
        }
      );
    });

    return Array.from(scoreMap.entries())
      .map(([id, counts]) => ({
        siswa: siswaMap.get(id),
        ...counts,
        totalKasus: counts.terlambat + counts.pelanggaran * 2
      }))
      .filter((item) => item.siswa && (item.terlambat > 0 || item.pelanggaran > 0))
      .sort((a, b) => b.totalKasus - a.totalKasus)
      .slice(0, 6);
  }, [keterlambatan, pelanggaran, konseling, siswaMap]);

  const cakupanPersen =
    siswa.length > 0 ? Math.round((siswaTertanganiCount / siswa.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
              Dashboard Kinerja BK &amp; Kedisiplinan
            </h1>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold border border-amber-200">
              <ShieldCheck className="w-3.5 h-3.5" /> Pimpinan Sekolah (Hanya Lihat)
            </span>
          </div>
          <p className="text-slate-500 text-sm mt-1">
            Selamat datang, <span className="font-semibold text-slate-700">{pimpinanNama}</span> — Ringkasan statistik kinerja layanan Bimbingan Konseling dan kedisiplinan seluruh kelas.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowPrintModal(true)}
          className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 shadow-lg shadow-indigo-100 self-start md:self-auto"
        >
          <Printer className="w-4 h-4" /> Cetak Laporan Eksekutif
        </button>
      </div>

      {/* Executive KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-indigo-600">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Total Siswa
            </span>
            <Users className="w-4 h-4" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2 tabular-nums">
            {siswa.length}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            {classStats.length} rombel aktif
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-blue-600">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Total Layanan BK
            </span>
            <BarChart3 className="w-4 h-4" />
          </div>
          <p className="text-2xl font-black text-blue-700 mt-2 tabular-nums">
            {totalLayananBK}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            {tindakLanjutCount} memiliki tindak lanjut
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-emerald-600">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Siswa Terlayani
            </span>
            <TrendingUp className="w-4 h-4" />
          </div>
          <p className="text-2xl font-black text-emerald-700 mt-2 tabular-nums">
            {cakupanPersen}%
          </p>
          <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
            {siswaTertanganiCount} dari {siswa.length} siswa
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-teal-600">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Koordinasi Ortu
            </span>
            <Handshake className="w-4 h-4" />
          </div>
          <p className="text-2xl font-black text-teal-700 mt-2 tabular-nums">
            {koordinasiOrtu.length}
          </p>
          <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
            {koordinasiTerlaksanaCount} terlaksana
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-rose-600">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Pelanggaran
            </span>
            <AlertTriangle className="w-4 h-4" />
          </div>
          <p className="text-2xl font-black text-rose-700 mt-2 tabular-nums">
            {pelanggaran.length}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">Catatan tata tertib</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-amber-600">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Keterlambatan
            </span>
            <Clock className="w-4 h-4" />
          </div>
          <p className="text-2xl font-black text-amber-700 mt-2 tabular-nums">
            {keterlambatan.length}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">Akumulasi harian</p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
          <div className="mb-4">
            <h2 className="font-bold text-lg text-slate-900">
              Perbandingan Layanan BK &amp; Kedisiplinan per Kelas
            </h2>
            <p className="text-xs text-slate-500">
              Distribusi layanan bimbingan dibanding catatan pelanggaran dan keterlambatan setiap kelas.
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={classStats} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="kelas" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 12, fill: '#475569' }} allowDecimals={false} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="totalLayanan" name="Layanan BK" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                <Bar dataKey="pelanggaran" name="Pelanggaran" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                <Bar dataKey="terlambat" name="Terlambat" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col">
          <div className="mb-2">
            <h2 className="font-bold text-lg text-slate-900">
              Sebaran Bidang Layanan
            </h2>
            <p className="text-xs text-slate-500">
              Proporsi layanan Pribadi, Sosial, Akademik, dan Karir.
            </p>
          </div>
          <div className="h-56 w-full flex-1">
            {bidangData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={bidangData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={75}
                    paddingAngle={4}
                  >
                    {bidangData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400 italic">
                Belum ada data bidang layanan
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-100">
              <span className="text-emerald-700 font-bold block">Baik / Positif</span>
              <span className="text-lg font-black text-emerald-900 tabular-nums">
                {perkembanganStatusSummary['Baik / Kondusif'] +
                  perkembanganStatusSummary['Berkembang Positif']}
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-100">
              <span className="text-amber-700 font-bold block">Perlu Perhatian</span>
              <span className="text-lg font-black text-amber-900 tabular-nums">
                {perkembanganStatusSummary['Perlu Pendampingan'] +
                  perkembanganStatusSummary['Prioritas Khusus']}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Class Summary Table & Top Attention Students */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="font-bold text-lg text-slate-900 flex items-center gap-2">
                <BookOpenCheck className="w-5 h-5 text-indigo-600" />
                Rekapitulasi Kinerja Layanan &amp; Kedisiplinan per Kelas
              </h2>
              <p className="text-xs text-slate-500">
                Ikhtisar real-time aktivitas BK di setiap rombongan belajar.
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                <tr>
                  <th className="px-3 py-3">Kelas</th>
                  <th className="px-2 py-3 text-center">Siswa</th>
                  <th className="px-2 py-3 text-center">Konseling</th>
                  <th className="px-2 py-3 text-center">B. Kel</th>
                  <th className="px-2 py-3 text-center">Konsultasi</th>
                  <th className="px-2 py-3 text-center">Ortu</th>
                  <th className="px-2 py-3 text-center">HV</th>
                  <th className="px-2 py-3 text-center">Catatan</th>
                  <th className="px-2 py-3 text-center text-rose-600">Pelangg.</th>
                  <th className="px-2 py-3 text-center text-amber-600">Terlambat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {classStats.map((row) => (
                  <tr key={row.kelas} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-bold text-slate-900">{row.kelas}</td>
                    <td className="px-2 py-2.5 text-center tabular-nums">{row.siswa}</td>
                    <td className="px-2 py-2.5 text-center tabular-nums">{row.konseling}</td>
                    <td className="px-2 py-2.5 text-center tabular-nums">{row.bimbKel}</td>
                    <td className="px-2 py-2.5 text-center tabular-nums">{row.konsultasi}</td>
                    <td className="px-2 py-2.5 text-center tabular-nums">{row.ortu}</td>
                    <td className="px-2 py-2.5 text-center tabular-nums">{row.homeVisit}</td>
                    <td className="px-2 py-2.5 text-center tabular-nums">{row.perkembangan}</td>
                    <td className="px-2 py-2.5 text-center font-bold text-rose-600 tabular-nums">
                      {row.pelanggaran}
                    </td>
                    <td className="px-2 py-2.5 text-center font-bold text-amber-600 tabular-nums">
                      {row.terlambat}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
          <div>
            <h2 className="font-bold text-lg text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-amber-600" />
              Siswa Prioritas Pemantauan
            </h2>
            <p className="text-xs text-slate-500">
              Siswa dengan frekuensi keterlambatan atau pelanggaran tertinggi.
            </p>
          </div>
          <div className="space-y-2.5">
            {topAtRiskStudents.map((item) => (
              <div
                key={item.siswa!.id}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">
                    {item.siswa!.nama}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Kelas {item.siswa!.kelas} · Konseling: {item.konseling}x
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 text-[11px] font-bold">
                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 tabular-nums">
                    {item.terlambat}T
                  </span>
                  <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 tabular-nums">
                    {item.pelanggaran}P
                  </span>
                </div>
              </div>
            ))}
            {topAtRiskStudents.length === 0 && (
              <p className="text-xs text-slate-400 italic py-8 text-center">
                Belum ada catatan pelanggaran atau keterlambatan.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Print Executive Report */}
      {showPrintModal && (
        <PrintReportModal
          title="Cetak Laporan Eksekutif Pimpinan Sekolah"
          reportHeading="LAPORAN EKSEKUTIF KINERJA LAYANAN BK & KEDISIPLINAN SISWA"
          defaultNomor={`BK-PIM/${new Date().getFullYear()}/${String(new Date().getMonth() + 1).padStart(2, '0')}`}
          guruNama={activeGuru}
          leftSignature={{
            label: 'Mengetahui, Kepala Sekolah',
            isKepalaSekolah: true
          }}
          onClose={() => setShowPrintModal(false)}
        >
          <div className="grid grid-cols-3 gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs">
            <div>
              <strong>Total Siswa:</strong> {siswa.length} siswa
            </div>
            <div>
              <strong>Total Layanan BK:</strong> {totalLayananBK} kegiatan
            </div>
            <div>
              <strong>Siswa Terlayani:</strong> {siswaTertanganiCount} ({cakupanPersen}%)
            </div>
            <div>
              <strong>Koordinasi Ortu:</strong> {koordinasiOrtu.length} ({koordinasiTerlaksanaCount} selesai)
            </div>
            <div>
              <strong>Total Pelanggaran:</strong> {pelanggaran.length} catatan
            </div>
            <div>
              <strong>Total Keterlambatan:</strong> {keterlambatan.length} catatan
            </div>
          </div>

          <table className="w-full border-collapse border border-slate-300 text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-800">
                <th className="border border-slate-300 px-2 py-2 text-left">Kelas</th>
                <th className="border border-slate-300 px-2 py-2 text-center">Siswa</th>
                <th className="border border-slate-300 px-2 py-2 text-center">Konseling</th>
                <th className="border border-slate-300 px-2 py-2 text-center">B. Kel</th>
                <th className="border border-slate-300 px-2 py-2 text-center">Konsultasi</th>
                <th className="border border-slate-300 px-2 py-2 text-center">Ortu</th>
                <th className="border border-slate-300 px-2 py-2 text-center">Home Visit</th>
                <th className="border border-slate-300 px-2 py-2 text-center">Catatan</th>
                <th className="border border-slate-300 px-2 py-2 text-center">Pelanggaran</th>
                <th className="border border-slate-300 px-2 py-2 text-center">Terlambat</th>
              </tr>
            </thead>
            <tbody>
              {classStats.map((row) => (
                <tr key={row.kelas}>
                  <td className="border border-slate-300 px-2 py-1.5 font-bold">{row.kelas}</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center tabular-nums">{row.siswa}</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center tabular-nums">{row.konseling}</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center tabular-nums">{row.bimbKel}</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center tabular-nums">{row.konsultasi}</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center tabular-nums">{row.ortu}</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center tabular-nums">{row.homeVisit}</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center tabular-nums">{row.perkembangan}</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center tabular-nums">{row.pelanggaran}</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center tabular-nums">{row.terlambat}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </PrintReportModal>
      )}
    </div>
  );
}
