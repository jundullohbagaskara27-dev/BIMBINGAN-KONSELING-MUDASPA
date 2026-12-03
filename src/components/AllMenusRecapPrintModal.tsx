import React from 'react';
import PrintReportModal from './PrintReportModal.tsx';
import {
  AllMenuData,
  buildClassRecap
} from '../lib/reportExchange.ts';

interface AllMenusRecapPrintModalProps {
  data: AllMenuData;
  guruNama: string;
  periodeLabel: string;
  includeSiswaTable: boolean;
  onClose: () => void;
}

export default function AllMenusRecapPrintModal({
  data,
  guruNama,
  periodeLabel,
  includeSiswaTable,
  onClose
}: AllMenusRecapPrintModalProps) {
  const siswaMap = new Map(data.siswa.map(s => [s.id, s]));
  const classRecap = buildClassRecap(data);

  const totalCatatan =
    data.pelanggaran.length +
    data.keterlambatan.length +
    data.konseling.length +
    data.bimbinganKelompok.length +
    data.konsultasi.length +
    data.koordinasiOrtu.length +
    data.homeVisit.length +
    data.catatanPerkembangan.length;

  return (
    <PrintReportModal
      title="Cetak Rekap Semua Laporan (Setiap Menu)"
      reportHeading="LAPORAN REKAPITULASI TERPADU BIMBINGAN & KONSELING"
      defaultNomor=".../BK-SMAM/REKAP/2026"
      guruNama={guruNama}
      leftSignature={{
        label: 'Mengetahui, Kepala Sekolah',
        placeholderLine: true
      }}
      onClose={onClose}
    >
      {/* Ringkasan Filter & Total */}
      <div className="bg-slate-50 border border-slate-300 rounded-lg p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] border-b border-slate-200 pb-2">
          <span>
            <strong>Filter / Periode:</strong> {periodeLabel}
          </span>
          <span>
            <strong>Total Catatan Layanan:</strong> {totalCatatan} aktivitas ({data.siswa.length} siswa)
          </span>
        </div>
        <div className="grid grid-cols-4 gap-2 text-[10px]">
          <div className="bg-white border border-slate-200 rounded p-2">
            <div className="text-slate-500">Data Siswa</div>
            <div className="font-bold text-sm text-slate-900 tabular-nums">{data.siswa.length}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded p-2">
            <div className="text-slate-500">Pelanggaran</div>
            <div className="font-bold text-sm text-slate-900 tabular-nums">{data.pelanggaran.length}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded p-2">
            <div className="text-slate-500">Keterlambatan</div>
            <div className="font-bold text-sm text-slate-900 tabular-nums">{data.keterlambatan.length}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded p-2">
            <div className="text-slate-500">Konseling</div>
            <div className="font-bold text-sm text-slate-900 tabular-nums">{data.konseling.length}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded p-2">
            <div className="text-slate-500">Bimbingan Kelompok</div>
            <div className="font-bold text-sm text-slate-900 tabular-nums">{data.bimbinganKelompok.length}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded p-2">
            <div className="text-slate-500">Konsultasi</div>
            <div className="font-bold text-sm text-slate-900 tabular-nums">{data.konsultasi.length}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded p-2">
            <div className="text-slate-500">Koordinasi Ortu</div>
            <div className="font-bold text-sm text-slate-900 tabular-nums">{data.koordinasiOrtu.length}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded p-2">
            <div className="text-slate-500">Home Visit</div>
            <div className="font-bold text-sm text-slate-900 tabular-nums">{data.homeVisit.length}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded p-2">
            <div className="text-slate-500">Catatan Perkembangan</div>
            <div className="font-bold text-sm text-slate-900 tabular-nums">{data.catatanPerkembangan.length}</div>
          </div>
        </div>
      </div>

      {/* Bagian I: Rekapitulasi Per Kelas */}
      <div className="space-y-1.5">
        <h4 className="font-bold text-xs uppercase tracking-wide text-slate-800">
          I. Rekapitulasi Layanan BK per Kelas
        </h4>
        <table className="w-full border-collapse border border-slate-400 text-[10px]">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-400 px-2 py-1 text-left">Kelas</th>
              <th className="border border-slate-400 px-1.5 py-1 text-center">Siswa</th>
              <th className="border border-slate-400 px-1.5 py-1 text-center">Pelanggaran</th>
              <th className="border border-slate-400 px-1.5 py-1 text-center">Terlambat</th>
              <th className="border border-slate-400 px-1.5 py-1 text-center">Konseling</th>
              <th className="border border-slate-400 px-1.5 py-1 text-center">Bimb. Kel</th>
              <th className="border border-slate-400 px-1.5 py-1 text-center">Konsultasi</th>
              <th className="border border-slate-400 px-1.5 py-1 text-center">Koord. Ortu</th>
              <th className="border border-slate-400 px-1.5 py-1 text-center">Home Visit</th>
              <th className="border border-slate-400 px-1.5 py-1 text-center">Perkembangan</th>
              <th className="border border-slate-400 px-1.5 py-1 text-center">Total</th>
            </tr>
          </thead>
          <tbody>
            {classRecap.map(r => (
              <tr key={r.kelas}>
                <td className="border border-slate-400 px-2 py-1 font-semibold">{r.kelas}</td>
                <td className="border border-slate-400 px-1.5 py-1 text-center tabular-nums">{r.siswa}</td>
                <td className="border border-slate-400 px-1.5 py-1 text-center tabular-nums">{r.pelanggaran}</td>
                <td className="border border-slate-400 px-1.5 py-1 text-center tabular-nums">{r.keterlambatan}</td>
                <td className="border border-slate-400 px-1.5 py-1 text-center tabular-nums">{r.konseling}</td>
                <td className="border border-slate-400 px-1.5 py-1 text-center tabular-nums">{r.bimbinganKelompok}</td>
                <td className="border border-slate-400 px-1.5 py-1 text-center tabular-nums">{r.konsultasi}</td>
                <td className="border border-slate-400 px-1.5 py-1 text-center tabular-nums">{r.koordinasiOrtu}</td>
                <td className="border border-slate-400 px-1.5 py-1 text-center tabular-nums">{r.homeVisit}</td>
                <td className="border border-slate-400 px-1.5 py-1 text-center tabular-nums">{r.catatanPerkembangan}</td>
                <td className="border border-slate-400 px-1.5 py-1 text-center font-bold tabular-nums">{r.totalLayanan}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Bagian II: Pelanggaran */}
      {data.pelanggaran.length > 0 && (
        <div className="space-y-1.5 pt-2">
          <h4 className="font-bold text-xs uppercase tracking-wide text-slate-800">
            II. Laporan Pelanggaran Siswa ({data.pelanggaran.length})
          </h4>
          <table className="w-full border-collapse border border-slate-400 text-[10px]">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-400 px-1.5 py-1 w-8 text-center">No</th>
                <th className="border border-slate-400 px-2 py-1 w-20 text-left">Tanggal</th>
                <th className="border border-slate-400 px-2 py-1 text-left">Nama Siswa</th>
                <th className="border border-slate-400 px-1.5 py-1 w-14 text-center">Kelas</th>
                <th className="border border-slate-400 px-2 py-1 text-left">Jenis Pelanggaran</th>
                <th className="border border-slate-400 px-2 py-1 text-left">Keterangan</th>
              </tr>
            </thead>
            <tbody>
              {data.pelanggaran.map((p, idx) => {
                const s = siswaMap.get(p.siswaId);
                return (
                  <tr key={p.id}>
                    <td className="border border-slate-400 px-1.5 py-1 text-center">{idx + 1}</td>
                    <td className="border border-slate-400 px-2 py-1 tabular-nums">{p.tanggal}</td>
                    <td className="border border-slate-400 px-2 py-1 font-medium">{s?.nama || p.siswaId}</td>
                    <td className="border border-slate-400 px-1.5 py-1 text-center">{s?.kelas || '-'}</td>
                    <td className="border border-slate-400 px-2 py-1">{p.jenis}</td>
                    <td className="border border-slate-400 px-2 py-1">{p.keterangan || '-'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Bagian III: Keterlambatan */}
      {data.keterlambatan.length > 0 && (
        <div className="space-y-1.5 pt-2">
          <h4 className="font-bold text-xs uppercase tracking-wide text-slate-800">
            III. Laporan Keterlambatan ({data.keterlambatan.length})
          </h4>
          <table className="w-full border-collapse border border-slate-400 text-[10px]">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-400 px-1.5 py-1 w-8 text-center">No</th>
                <th className="border border-slate-400 px-2 py-1 w-24 text-left">Tanggal</th>
                <th className="border border-slate-400 px-2 py-1 text-left">Nama Siswa</th>
                <th className="border border-slate-400 px-2 py-1 w-20 text-center">Kelas</th>
              </tr>
            </thead>
            <tbody>
              {data.keterlambatan.map((k, idx) => {
                const s = siswaMap.get(k.siswaId);
                return (
                  <tr key={k.id}>
                    <td className="border border-slate-400 px-1.5 py-1 text-center">{idx + 1}</td>
                    <td className="border border-slate-400 px-2 py-1 tabular-nums">{k.tanggal}</td>
                    <td className="border border-slate-400 px-2 py-1 font-medium">{s?.nama || k.siswaId}</td>
                    <td className="border border-slate-400 px-2 py-1 text-center">{s?.kelas || '-'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Bagian IV: Konseling */}
      {data.konseling.length > 0 && (
        <div className="space-y-1.5 pt-2">
          <h4 className="font-bold text-xs uppercase tracking-wide text-slate-800">
            IV. Laporan Konseling Individu &amp; Kelompok ({data.konseling.length})
          </h4>
          <table className="w-full border-collapse border border-slate-400 text-[10px]">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-400 px-1.5 py-1 w-8 text-center">No</th>
                <th className="border border-slate-400 px-2 py-1 w-20 text-left">Tanggal</th>
                <th className="border border-slate-400 px-1.5 py-1 w-16 text-center">Jenis</th>
                <th className="border border-slate-400 px-2 py-1 text-left">Peserta Siswa</th>
                <th className="border border-slate-400 px-2 py-1 w-20 text-left">Bidang</th>
                <th className="border border-slate-400 px-2 py-1 text-left">Uraian &amp; Tindak Lanjut</th>
              </tr>
            </thead>
            <tbody>
              {data.konseling.map((k, idx) => {
                const ids = k.siswaIds && k.siswaIds.length > 0 ? k.siswaIds : k.siswaId ? [k.siswaId] : [];
                const names = ids
                  .map(id => {
                    const s = siswaMap.get(id);
                    return s ? `${s.nama} (${s.kelas})` : id;
                  })
                  .join(', ');
                const jenis = k.jenis || (ids.length > 1 ? 'Kelompok' : 'Individu');
                return (
                  <tr key={k.id}>
                    <td className="border border-slate-400 px-1.5 py-1 text-center">{idx + 1}</td>
                    <td className="border border-slate-400 px-2 py-1 tabular-nums">{k.tanggal}</td>
                    <td className="border border-slate-400 px-1.5 py-1 text-center">{jenis}</td>
                    <td className="border border-slate-400 px-2 py-1 font-medium">{names}</td>
                    <td className="border border-slate-400 px-2 py-1">{k.layanan}</td>
                    <td className="border border-slate-400 px-2 py-1">
                      <div>{k.keterangan}</div>
                      {k.tindaklanjut && (
                        <div className="text-slate-600 mt-0.5">TL: {k.tindaklanjut}</div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Bagian V: Bimbingan Kelompok */}
      {data.bimbinganKelompok.length > 0 && (
        <div className="space-y-1.5 pt-2">
          <h4 className="font-bold text-xs uppercase tracking-wide text-slate-800">
            V. Laporan Bimbingan Kelompok ({data.bimbinganKelompok.length})
          </h4>
          <table className="w-full border-collapse border border-slate-400 text-[10px]">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-400 px-1.5 py-1 w-8 text-center">No</th>
                <th className="border border-slate-400 px-2 py-1 w-20 text-left">Tanggal</th>
                <th className="border border-slate-400 px-2 py-1 text-left">Topik &amp; Bidang</th>
                <th className="border border-slate-400 px-2 py-1 text-left">Teknik / Sasaran</th>
                <th className="border border-slate-400 px-2 py-1 text-left">Peserta &amp; Hasil</th>
              </tr>
            </thead>
            <tbody>
              {data.bimbinganKelompok.map((bk, idx) => {
                const names = (bk.siswaIds || [])
                  .map(id => siswaMap.get(id)?.nama || id)
                  .join(', ');
                return (
                  <tr key={bk.id}>
                    <td className="border border-slate-400 px-1.5 py-1 text-center">{idx + 1}</td>
                    <td className="border border-slate-400 px-2 py-1 tabular-nums">{bk.tanggal}</td>
                    <td className="border border-slate-400 px-2 py-1">
                      <div className="font-semibold">{bk.topik}</div>
                      <div className="text-slate-600">Bidang: {bk.bidang}</div>
                    </td>
                    <td className="border border-slate-400 px-2 py-1">
                      <div>{bk.teknik}</div>
                      <div className="text-slate-600">{bk.kelas || 'Lintas Kelas'}</div>
                    </td>
                    <td className="border border-slate-400 px-2 py-1">
                      <div className="font-medium">Peserta ({bk.siswaIds?.length || 0}): {names || '-'}</div>
                      <div className="mt-0.5">{bk.keterangan}</div>
                      {bk.tindaklanjut && (
                        <div className="text-slate-600 mt-0.5">TL: {bk.tindaklanjut}</div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Bagian VI: Konsultasi */}
      {data.konsultasi.length > 0 && (
        <div className="space-y-1.5 pt-2">
          <h4 className="font-bold text-xs uppercase tracking-wide text-slate-800">
            VI. Laporan Konsultasi ({data.konsultasi.length})
          </h4>
          <table className="w-full border-collapse border border-slate-400 text-[10px]">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-400 px-1.5 py-1 w-8 text-center">No</th>
                <th className="border border-slate-400 px-2 py-1 w-20 text-left">Tanggal</th>
                <th className="border border-slate-400 px-2 py-1 text-left">Siswa &amp; Kelas</th>
                <th className="border border-slate-400 px-2 py-1 text-left">Konsulti (Peran)</th>
                <th className="border border-slate-400 px-2 py-1 text-left">Bidang &amp; Topik</th>
                <th className="border border-slate-400 px-2 py-1 text-left">Hasil &amp; Tindak Lanjut</th>
              </tr>
            </thead>
            <tbody>
              {data.konsultasi.map((ks, idx) => {
                const s = siswaMap.get(ks.siswaId);
                return (
                  <tr key={ks.id}>
                    <td className="border border-slate-400 px-1.5 py-1 text-center">{idx + 1}</td>
                    <td className="border border-slate-400 px-2 py-1 tabular-nums">{ks.tanggal}</td>
                    <td className="border border-slate-400 px-2 py-1">
                      <span className="font-medium">{s?.nama || ks.siswaId}</span>{' '}
                      <span className="text-slate-600">({s?.kelas || '-'})</span>
                    </td>
                    <td className="border border-slate-400 px-2 py-1">
                      {ks.konsultiNama} ({ks.peranKonsulti})
                    </td>
                    <td className="border border-slate-400 px-2 py-1">
                      <span className="font-semibold">[{ks.layanan}]</span> {ks.topik}
                    </td>
                    <td className="border border-slate-400 px-2 py-1">
                      <div>{ks.keterangan}</div>
                      {ks.tindaklanjut && (
                        <div className="text-slate-600 mt-0.5">TL: {ks.tindaklanjut}</div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Bagian VII: Koordinasi Orang Tua */}
      {data.koordinasiOrtu.length > 0 && (
        <div className="space-y-1.5 pt-2">
          <h4 className="font-bold text-xs uppercase tracking-wide text-slate-800">
            VII. Laporan Koordinasi Orang Tua / Wali ({data.koordinasiOrtu.length})
          </h4>
          <table className="w-full border-collapse border border-slate-400 text-[10px]">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-400 px-1.5 py-1 w-8 text-center">No</th>
                <th className="border border-slate-400 px-2 py-1 w-20 text-left">Tanggal</th>
                <th className="border border-slate-400 px-2 py-1 text-left">Siswa &amp; Ortu</th>
                <th className="border border-slate-400 px-2 py-1 text-left">Media &amp; Status</th>
                <th className="border border-slate-400 px-2 py-1 text-left">Perihal &amp; Hasil</th>
              </tr>
            </thead>
            <tbody>
              {data.koordinasiOrtu.map((ko, idx) => {
                const s = siswaMap.get(ko.siswaId);
                return (
                  <tr key={ko.id}>
                    <td className="border border-slate-400 px-1.5 py-1 text-center">{idx + 1}</td>
                    <td className="border border-slate-400 px-2 py-1 tabular-nums">{ko.tanggal}</td>
                    <td className="border border-slate-400 px-2 py-1">
                      <div className="font-medium">{s?.nama || ko.siswaId} ({s?.kelas || '-'})</div>
                      <div className="text-slate-600">{ko.namaOrtu} ({ko.hubungan})</div>
                    </td>
                    <td className="border border-slate-400 px-2 py-1">
                      <div>{ko.mediaKoordinasi}</div>
                      <div className="font-semibold">{ko.status}</div>
                    </td>
                    <td className="border border-slate-400 px-2 py-1">
                      <div className="font-semibold">{ko.perihal}</div>
                      <div>{ko.keterangan}</div>
                      {ko.tindaklanjut && (
                        <div className="text-slate-600 mt-0.5">TL: {ko.tindaklanjut}</div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Bagian VIII: Home Visit */}
      {data.homeVisit.length > 0 && (
        <div className="space-y-1.5 pt-2">
          <h4 className="font-bold text-xs uppercase tracking-wide text-slate-800">
            VIII. Laporan Kunjungan Rumah / Home Visit ({data.homeVisit.length})
          </h4>
          <table className="w-full border-collapse border border-slate-400 text-[10px]">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-400 px-1.5 py-1 w-8 text-center">No</th>
                <th className="border border-slate-400 px-2 py-1 w-20 text-left">Tanggal</th>
                <th className="border border-slate-400 px-2 py-1 text-left">Nama Siswa</th>
                <th className="border border-slate-400 px-1.5 py-1 w-14 text-center">Kelas</th>
                <th className="border border-slate-400 px-2 py-1 w-20 text-left">Bidang</th>
                <th className="border border-slate-400 px-2 py-1 text-left">Hasil &amp; Tindak Lanjut</th>
              </tr>
            </thead>
            <tbody>
              {data.homeVisit.map((hv, idx) => {
                const s = siswaMap.get(hv.siswaId);
                return (
                  <tr key={hv.id}>
                    <td className="border border-slate-400 px-1.5 py-1 text-center">{idx + 1}</td>
                    <td className="border border-slate-400 px-2 py-1 tabular-nums">{hv.tanggal}</td>
                    <td className="border border-slate-400 px-2 py-1 font-medium">{s?.nama || hv.siswaId}</td>
                    <td className="border border-slate-400 px-1.5 py-1 text-center">{s?.kelas || '-'}</td>
                    <td className="border border-slate-400 px-2 py-1">{hv.layanan}</td>
                    <td className="border border-slate-400 px-2 py-1">
                      <div>{hv.keterangan}</div>
                      {hv.tindaklanjut && (
                        <div className="text-slate-600 mt-0.5">TL: {hv.tindaklanjut}</div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Bagian IX: Catatan Perkembangan Siswa */}
      {data.catatanPerkembangan.length > 0 && (
        <div className="space-y-1.5 pt-2">
          <h4 className="font-bold text-xs uppercase tracking-wide text-slate-800">
            IX. Catatan Perkembangan Siswa ({data.catatanPerkembangan.length})
          </h4>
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
              {data.catatanPerkembangan.map((cp, idx) => {
                const s = siswaMap.get(cp.siswaId);
                return (
                  <tr key={cp.id}>
                    <td className="border border-slate-400 px-1.5 py-1 text-center">{idx + 1}</td>
                    <td className="border border-slate-400 px-2 py-1 tabular-nums">{cp.tanggal}</td>
                    <td className="border border-slate-400 px-2 py-1 font-medium">{s?.nama || cp.siswaId}</td>
                    <td className="border border-slate-400 px-1.5 py-1 text-center">{s?.kelas || '-'}</td>
                    <td className="border border-slate-400 px-2 py-1">{cp.aspek}</td>
                    <td className="border border-slate-400 px-2 py-1 font-semibold">{cp.statusPerkembangan}</td>
                    <td className="border border-slate-400 px-2 py-1">
                      <div>{cp.catatan}</div>
                      {cp.rekomendasi && (
                        <div className="text-slate-600 mt-0.5">Rekomendasi: {cp.rekomendasi}</div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Bagian X (Opsional): Daftar Siswa */}
      {includeSiswaTable && data.siswa.length > 0 && (
        <div className="space-y-1.5 pt-2">
          <h4 className="font-bold text-xs uppercase tracking-wide text-slate-800">
            X. Daftar Master Peserta Didik ({data.siswa.length})
          </h4>
          <table className="w-full border-collapse border border-slate-400 text-[10px]">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-400 px-1.5 py-1 w-8 text-center">No</th>
                <th className="border border-slate-400 px-2 py-1 text-left">Nama Siswa</th>
                <th className="border border-slate-400 px-2 py-1 w-20 text-center">Kelas</th>
                <th className="border border-slate-400 px-2 py-1 w-28 text-center">Jenis Kelamin</th>
              </tr>
            </thead>
            <tbody>
              {[...data.siswa]
                .sort((a, b) => a.kelas.localeCompare(b.kelas) || a.nama.localeCompare(b.nama))
                .map((s, idx) => (
                  <tr key={s.id}>
                    <td className="border border-slate-400 px-1.5 py-1 text-center">{idx + 1}</td>
                    <td className="border border-slate-400 px-2 py-1 font-medium">{s.nama}</td>
                    <td className="border border-slate-400 px-2 py-1 text-center">{s.kelas}</td>
                    <td className="border border-slate-400 px-2 py-1 text-center">{s.jk}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
    </PrintReportModal>
  );
}
