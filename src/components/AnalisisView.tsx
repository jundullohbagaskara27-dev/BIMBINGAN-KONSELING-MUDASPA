import React, { useState } from 'react';
import { 
  Users, 
  PieChart as PieChartIcon,
  Printer
} from 'lucide-react';
import { Siswa, Konseling, BimbinganKelompok, Konsultasi, KoordinasiOrtu, HomeVisit, Pelanggaran, Keterlambatan, Settings, RolePermissions } from '../types.ts';
import { 
  Tooltip, 
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
  Legend
} from 'recharts';
import PrintReportModal from './PrintReportModal.tsx';

interface AnalisisViewProps {
  siswa: Siswa[];
  konseling: Konseling[];
  bimbinganKelompok: BimbinganKelompok[];
  konsultasi: Konsultasi[];
  koordinasiOrtu: KoordinasiOrtu[];
  homeVisit: HomeVisit[];
  pelanggaran: Pelanggaran[];
  keterlambatan: Keterlambatan[];
  settings: Settings;
  permissions?: RolePermissions;
}

export default function AnalisisView({ siswa, konseling, bimbinganKelompok, konsultasi, koordinasiOrtu, homeVisit, pelanggaran, keterlambatan, settings, permissions }: AnalisisViewProps) {
  const canPrint = permissions ? permissions.canPrint : true;
  const assignedKelas = permissions?.assignedKelas;
  const [showPrintModal, setShowPrintModal] = useState(false);
  const activeGuru = settings.guru_nama || settings.guru1_nama || 'Jundi Jundulloh, S.Pd';

  // 1. Aktivitas Bimbingan Guru BK
  const aktivitasGuruData = [
    { name: 'Konseling', value: konseling.length, color: '#3b82f6' },
    { name: 'Bimb. Kelompok', value: bimbinganKelompok.length, color: '#6366f1' },
    { name: 'Konsultasi', value: konsultasi.length, color: '#0d9488' },
    { name: 'Koor. Ortu', value: koordinasiOrtu.length, color: '#d97706' },
    { name: 'Home Visit', value: homeVisit.length, color: '#10b981' },
  ].filter(d => d.value > 0);

  // 2. Analisis Bidang Layanan (Konseling + Bimbingan Kelompok + Konsultasi)
  const countBidang = (bidang: string) =>
    konseling.filter(k => k.layanan === bidang).length +
    bimbinganKelompok.filter(b => b.bidang === bidang).length +
    konsultasi.filter(ks => ks.layanan === bidang).length;

  const layananData = [
    { name: 'Pribadi', value: countBidang('Pribadi'), color: '#3b82f6' },
    { name: 'Sosial', value: countBidang('Sosial'), color: '#10b981' },
    { name: 'Akademik', value: countBidang('Akademik'), color: '#f59e0b' },
    { name: 'Karir', value: countBidang('Karir'), color: '#8b5cf6' },
  ].filter(d => d.value > 0);

  // 3. Jenis Pelanggaran Terbanyak
  const pelanggaranMap = new Map<string, number>();
  pelanggaran.forEach(p => {
    pelanggaranMap.set(p.jenis, (pelanggaranMap.get(p.jenis) || 0) + 1);
  });

  const topJenisPelanggaran = Array.from(pelanggaranMap.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  // 4. Siswa Teraktif (Aggregated)
  const activityMap = new Map<string, {
    pribadi: number,
    karir: number,
    akademik: number,
    sosial: number,
    homevisit: number,
    pelanggaran: number,
    terlambat: number,
    total: number
  }>();

  const getSiswaActivity = (id: string) => {
    if (!activityMap.has(id)) {
      activityMap.set(id, { pribadi: 0, karir: 0, akademik: 0, sosial: 0, homevisit: 0, pelanggaran: 0, terlambat: 0, total: 0 });
    }
    return activityMap.get(id)!;
  };

  konseling.forEach(k => {
    const ids = k.siswaIds && k.siswaIds.length > 0 ? k.siswaIds : (k.siswaId ? [k.siswaId] : []);
    ids.forEach(id => {
      const act = getSiswaActivity(id);
      if (k.layanan === 'Pribadi') act.pribadi++;
      else if (k.layanan === 'Karir') act.karir++;
      else if (k.layanan === 'Akademik') act.akademik++;
      else if (k.layanan === 'Sosial') act.sosial++;
      act.total++;
    });
  });

  bimbinganKelompok.forEach(bk => {
    (bk.siswaIds || []).forEach(id => {
      const act = getSiswaActivity(id);
      if (bk.bidang === 'Pribadi') act.pribadi++;
      else if (bk.bidang === 'Karir') act.karir++;
      else if (bk.bidang === 'Akademik') act.akademik++;
      else if (bk.bidang === 'Sosial') act.sosial++;
      act.total++;
    });
  });

  konsultasi.forEach(ks => {
    const act = getSiswaActivity(ks.siswaId);
    if (ks.layanan === 'Pribadi') act.pribadi++;
    else if (ks.layanan === 'Karir') act.karir++;
    else if (ks.layanan === 'Akademik') act.akademik++;
    else if (ks.layanan === 'Sosial') act.sosial++;
    act.total++;
  });

  koordinasiOrtu.forEach(ko => {
    const act = getSiswaActivity(ko.siswaId);
    act.total++;
  });

  homeVisit.forEach(hv => {
    const act = getSiswaActivity(hv.siswaId);
    act.homevisit++;
    act.total++;
  });

  pelanggaran.forEach(p => {
    const act = getSiswaActivity(p.siswaId);
    act.pelanggaran++;
    act.total++;
  });

  keterlambatan.forEach(k => {
    const act = getSiswaActivity(k.siswaId);
    act.terlambat++;
    act.total++;
  });

  const topSiswaActivity = siswa
    .filter(s => activityMap.has(s.id))
    .map(s => ({ ...s, stats: activityMap.get(s.id)! }))
    .sort((a, b) => b.stats.total - a.stats.total)
    .slice(0, 5);

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Analisis &amp; Statistik Internal</h1>
            {assignedKelas && (
              <span className="px-3 py-1 rounded-lg bg-teal-50 text-teal-700 border border-teal-200 text-xs font-bold">
                Kelas {assignedKelas}
              </span>
            )}
          </div>
          <p className="text-slate-500 text-sm mt-1">Laporan komprehensif efektivitas bimbingan dan peta kondisi siswa.</p>
        </div>
        {canPrint && (
          <button
            type="button"
            onClick={() => setShowPrintModal(true)}
            className="bg-white hover:bg-slate-100 text-slate-700 px-4 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 border border-slate-200 shadow-xs self-start md:self-auto"
          >
            <Printer className="w-4 h-4 text-indigo-600" /> Cetak Laporan
          </button>
        )}
      </div>

      <div className="grid lg:grid-cols-2 gap-8">
        {/* Aktivitas Guru BK */}
        <div className="bg-white p-8 rounded-2xl shadow-xs border border-slate-200">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="font-bold text-lg text-slate-800">Aktivitas Bimbingan</h2>
              <p className="text-xs text-indigo-600 font-bold">{activeGuru}</p>
            </div>
            <PieChartIcon className="w-5 h-5 text-indigo-400" />
          </div>
          <div className="h-64">
            {aktivitasGuruData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={aktivitasGuruData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    {aktivitasGuruData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend verticalAlign="bottom" height={36}/>
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-400 text-sm italic">
                Belum ada aktivitas bimbingan tercatat
              </div>
            )}
          </div>
        </div>

        {/* Distribusi Layanan */}
        <div className="bg-white p-8 rounded-2xl shadow-xs border border-slate-200">
          <div className="flex items-center justify-between mb-8">
            <h2 className="font-bold text-lg text-slate-800">Distribusi Bidang Layanan</h2>
            <PieChartIcon className="w-5 h-5 text-indigo-400" />
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={layananData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                  label
                >
                  {layananData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend verticalAlign="bottom" height={36}/>
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Ranking Pelanggaran */}
        <div className="bg-white p-8 rounded-2xl shadow-xs border border-slate-200">
          <h2 className="font-bold text-lg text-slate-800 mb-6">Peta Pelanggaran Tertinggi</h2>
          <div className="space-y-4">
            {topJenisPelanggaran.map((item, idx) => {
              const percentage = Math.round((item.value / pelanggaran.length) * 100);
              return (
                <div key={item.name} className="space-y-1.5">
                  <div className="flex justify-between text-xs font-bold uppercase tracking-wider">
                    <span className="text-slate-600 line-clamp-1">{idx + 1}. {item.name}</span>
                    <span className="text-rose-600">{item.value} Insiden</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                    <div className="bg-rose-500 h-full rounded-full transition-all duration-1000" style={{ width: `${percentage}%` }} />
                  </div>
                </div>
              );
            })}
            {topJenisPelanggaran.length === 0 && <p className="text-center py-10 text-slate-400 italic">Belum ada data</p>}
          </div>
        </div>

        {/* Siswa Teraktif Bimbingan */}
        <div className="bg-white p-8 rounded-2xl shadow-xs border border-slate-200">
          <h2 className="font-bold text-lg text-slate-800 mb-6">Siswa Teraktif Bimbingan</h2>
          <div className="space-y-4">
            {topSiswaActivity.map((s, idx) => (
              <div key={s.id} className="p-5 bg-slate-50/50 rounded-2xl border border-slate-100 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="bg-indigo-600 w-7 h-7 rounded-lg flex items-center justify-center font-bold text-white shadow-sm text-xs">
                      {idx + 1}
                    </div>
                    <div>
                      <p className="font-bold text-slate-800 text-sm leading-tight">{s.nama}</p>
                      <p className="text-slate-400 text-[10px] items-center flex gap-1 font-medium"><Users className="w-2.5 h-2.5" /> {s.kelas}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-indigo-600 font-black text-xl">{s.stats.total}</span>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Total</span>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  <div className="bg-white p-2 rounded-xl border border-slate-100 text-center">
                    <p className="text-[9px] font-bold text-slate-400 uppercase leading-none mb-1">Pribadi</p>
                    <p className="text-xs font-black text-blue-500">{s.stats.pribadi}</p>
                  </div>
                  <div className="bg-white p-2 rounded-xl border border-slate-100 text-center">
                    <p className="text-[9px] font-bold text-slate-400 uppercase leading-none mb-1">Karir</p>
                    <p className="text-xs font-black text-indigo-500">{s.stats.karir}</p>
                  </div>
                  <div className="bg-white p-2 rounded-xl border border-slate-100 text-center">
                    <p className="text-[9px] font-bold text-slate-400 uppercase leading-none mb-1">Akademik</p>
                    <p className="text-xs font-black text-amber-500">{s.stats.akademik}</p>
                  </div>
                  <div className="bg-white p-2 rounded-xl border border-slate-100 text-center">
                    <p className="text-[9px] font-bold text-slate-400 uppercase leading-none mb-1">Sosial</p>
                    <p className="text-xs font-black text-emerald-500">{s.stats.sosial}</p>
                  </div>
                  <div className="bg-white p-2 rounded-xl border border-slate-100 text-center">
                    <p className="text-[9px] font-bold text-slate-400 uppercase leading-none mb-1">Home Visit</p>
                    <p className="text-xs font-black text-pink-500">{s.stats.homevisit}</p>
                  </div>
                  <div className="bg-white p-2 rounded-xl border border-slate-100 text-center">
                    <p className="text-[9px] font-bold text-slate-400 uppercase leading-none mb-1">Pelanggaran</p>
                    <p className="text-xs font-black text-rose-500">{s.stats.pelanggaran}</p>
                  </div>
                  <div className="bg-white p-2 rounded-xl border border-slate-100 text-center">
                    <p className="text-[9px] font-bold text-slate-400 uppercase leading-none mb-1">Terlambat</p>
                    <p className="text-xs font-black text-orange-500">{s.stats.terlambat}</p>
                  </div>
                </div>
              </div>
            ))}
            {topSiswaActivity.length === 0 && <p className="text-center py-10 text-slate-400 italic">Belum ada data</p>}
          </div>
        </div>
      </div>

      {/* Printable Report Modal */}
      {showPrintModal && (
        <PrintReportModal
          title="Cetak Laporan Analisis & Statistik BK"
          reportHeading="LAPORAN ANALISIS & STATISTIK LAYANAN BIMBINGAN & KONSELING"
          defaultNomor={`BK-AN/${new Date().getFullYear()}/${String(new Date().getMonth() + 1).padStart(2, '0')}`}
          guruNama={activeGuru}
          onClose={() => setShowPrintModal(false)}
        >
          <div>
            <h4 className="font-bold text-slate-800 uppercase tracking-wide mb-2 border-b border-slate-200 pb-1">
              A. Ringkasan Data &amp; Aktivitas Layanan BK:
            </h4>
            <table className="w-full border-collapse border border-slate-300 text-xs">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-300 px-3 py-2 text-left">Jenis Data / Layanan</th>
                  <th className="border border-slate-300 px-3 py-2 text-center w-28">Jumlah</th>
                </tr>
              </thead>
              <tbody>
                <tr><td className="border border-slate-300 px-3 py-1.5">Total Siswa Terdaftar</td><td className="border border-slate-300 px-3 py-1.5 text-center font-bold tabular-nums">{siswa.length}</td></tr>
                <tr><td className="border border-slate-300 px-3 py-1.5">Sesi Konseling (Individu &amp; Kelompok)</td><td className="border border-slate-300 px-3 py-1.5 text-center font-bold tabular-nums">{konseling.length}</td></tr>
                <tr><td className="border border-slate-300 px-3 py-1.5">Layanan Bimbingan Kelompok</td><td className="border border-slate-300 px-3 py-1.5 text-center font-bold tabular-nums">{bimbinganKelompok.length}</td></tr>
                <tr><td className="border border-slate-300 px-3 py-1.5">Layanan Konsultasi</td><td className="border border-slate-300 px-3 py-1.5 text-center font-bold tabular-nums">{konsultasi.length}</td></tr>
                <tr><td className="border border-slate-300 px-3 py-1.5">Koordinasi dengan Orang Tua / Wali</td><td className="border border-slate-300 px-3 py-1.5 text-center font-bold tabular-nums">{koordinasiOrtu.length}</td></tr>
                <tr><td className="border border-slate-300 px-3 py-1.5">Pelaksanaan Home Visit</td><td className="border border-slate-300 px-3 py-1.5 text-center font-bold tabular-nums">{homeVisit.length}</td></tr>
                <tr><td className="border border-slate-300 px-3 py-1.5">Catatan Pelanggaran Siswa</td><td className="border border-slate-300 px-3 py-1.5 text-center font-bold tabular-nums">{pelanggaran.length}</td></tr>
                <tr><td className="border border-slate-300 px-3 py-1.5">Catatan Keterlambatan Siswa</td><td className="border border-slate-300 px-3 py-1.5 text-center font-bold tabular-nums">{keterlambatan.length}</td></tr>
              </tbody>
            </table>
          </div>

          <div className="print-avoid-break">
            <h4 className="font-bold text-slate-800 uppercase tracking-wide mb-2 border-b border-slate-200 pb-1">
              B. Distribusi Bidang Layanan (Pribadi, Sosial, Akademik, Karir):
            </h4>
            <table className="w-full border-collapse border border-slate-300 text-xs">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-300 px-3 py-2 text-left">Bidang Layanan</th>
                  <th className="border border-slate-300 px-3 py-2 text-center w-28">Total Sesi</th>
                </tr>
              </thead>
              <tbody>
                {['Pribadi', 'Sosial', 'Akademik', 'Karir'].map(bid => (
                  <tr key={bid}>
                    <td className="border border-slate-300 px-3 py-1.5">{bid}</td>
                    <td className="border border-slate-300 px-3 py-1.5 text-center font-bold tabular-nums">{countBidang(bid)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="print-avoid-break">
            <h4 className="font-bold text-slate-800 uppercase tracking-wide mb-2 border-b border-slate-200 pb-1">
              C. Peta Pelanggaran Tertinggi:
            </h4>
            <table className="w-full border-collapse border border-slate-300 text-xs">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-300 px-3 py-2 text-center w-12">No</th>
                  <th className="border border-slate-300 px-3 py-2 text-left">Jenis Pelanggaran</th>
                  <th className="border border-slate-300 px-3 py-2 text-center w-28">Jumlah Insiden</th>
                </tr>
              </thead>
              <tbody>
                {topJenisPelanggaran.map((item, idx) => (
                  <tr key={item.name}>
                    <td className="border border-slate-300 px-3 py-1.5 text-center tabular-nums">{idx + 1}</td>
                    <td className="border border-slate-300 px-3 py-1.5">{item.name}</td>
                    <td className="border border-slate-300 px-3 py-1.5 text-center font-bold tabular-nums">{item.value}</td>
                  </tr>
                ))}
                {topJenisPelanggaran.length === 0 && (
                  <tr>
                    <td colSpan={3} className="border border-slate-300 px-3 py-4 text-center text-slate-400 italic">Belum ada data pelanggaran</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </PrintReportModal>
      )}
    </div>
  );
}
