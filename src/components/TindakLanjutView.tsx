import React, { useState } from 'react';
import { 
  Search, 
  User, 
  Calendar,
  MessageSquare,
  UsersRound,
  UserCheck,
  Handshake,
  Home,
  ArrowRight,
  Printer
} from 'lucide-react';
import { Siswa, Konseling, BimbinganKelompok, Konsultasi, KoordinasiOrtu, HomeVisit, Settings, RolePermissions } from '../types.ts';
import { format } from 'date-fns';
import { id as idID } from 'date-fns/locale';
import PrintReportModal from './PrintReportModal.tsx';

interface TindakLanjutViewProps {
  konseling: Konseling[];
  bimbinganKelompok: BimbinganKelompok[];
  konsultasi: Konsultasi[];
  koordinasiOrtu: KoordinasiOrtu[];
  homeVisit: HomeVisit[];
  siswa: Siswa[];
  settings: Settings;
  permissions?: RolePermissions;
}

export default function TindakLanjutView({ konseling, bimbinganKelompok, konsultasi, koordinasiOrtu, homeVisit, siswa, settings, permissions }: TindakLanjutViewProps) {
  const canPrint = permissions ? permissions.canPrint : true;
  const assignedKelas = permissions?.assignedKelas;
  const [searchTerm, setSearchTerm] = useState('');
  const [showPrintModal, setShowPrintModal] = useState(false);

  const activeGuru = settings.guru_nama || settings.guru1_nama || 'Jundi Jundulloh, S.Pd';

  const getNamaList = (ids: string[]) => {
    const names = ids
      .map(id => siswa.find(s => s.id === id))
      .filter((s): s is Siswa => Boolean(s));
    if (names.length === 0) return { title: 'Siswa tidak ditemukan', subtitle: '' };
    if (names.length === 1) return { title: names[0].nama, subtitle: names[0].kelas };
    return {
      title: `Kelompok (${names.length} Siswa)`,
      subtitle: names.map(n => `${n.nama} (${n.kelas})`).join(', ')
    };
  };

  // Combine and filter follow-ups
  const allFollowUps = [
    ...konseling.filter(k => k.tindaklanjut).map(k => {
      const ids = k.siswaIds && k.siswaIds.length > 0 ? k.siswaIds : (k.siswaId ? [k.siswaId] : []);
      const info = getNamaList(ids);
      const isKelompok = k.jenis === 'Kelompok' || ids.length > 1;
      return {
        id: k.id,
        title: info.title,
        subtitle: info.subtitle,
        tanggal: k.tanggal,
        layanan: k.layanan,
        tipe: (isKelompok ? 'Konseling Kelompok' : 'Konseling') as 'Konseling' | 'Konseling Kelompok' | 'Bimbingan Kelompok' | 'Konsultasi' | 'Koordinasi Ortu' | 'Home Visit',
        catatan: k.keterangan,
        tindaklanjut: k.tindaklanjut,
        guru: k.guru
      };
    }),
    ...bimbinganKelompok.filter(bk => bk.tindaklanjut).map(bk => {
      const info = getNamaList(bk.siswaIds || []);
      return {
        id: bk.id,
        title: bk.topik,
        subtitle: `${bk.kelas || 'Lintas Kelas'} · ${info.subtitle || `${(bk.siswaIds || []).length} siswa`}`,
        tanggal: bk.tanggal,
        layanan: bk.bidang,
        tipe: 'Bimbingan Kelompok' as const,
        catatan: bk.keterangan,
        tindaklanjut: bk.tindaklanjut,
        guru: bk.guru
      };
    }),
    ...konsultasi.filter(ks => ks.tindaklanjut).map(ks => {
      const s = siswa.find(item => item.id === ks.siswaId);
      return {
        id: ks.id,
        title: s ? `${s.nama} (${s.kelas})` : 'Siswa tidak ditemukan',
        subtitle: `Konsulti: ${ks.konsultiNama} (${ks.peranKonsulti}) · Topik: ${ks.topik}`,
        tanggal: ks.tanggal,
        layanan: ks.layanan,
        tipe: 'Konsultasi' as const,
        catatan: ks.keterangan,
        tindaklanjut: ks.tindaklanjut,
        guru: ks.guru
      };
    }),
    ...koordinasiOrtu.filter(ko => ko.tindaklanjut).map(ko => {
      const s = siswa.find(item => item.id === ko.siswaId);
      return {
        id: ko.id,
        title: s ? `${s.nama} (${s.kelas})` : 'Siswa tidak ditemukan',
        subtitle: `Ortu/Wali: ${ko.namaOrtu} (${ko.hubungan}) · Perihal: ${ko.perihal}`,
        tanggal: ko.tanggal,
        layanan: ko.mediaKoordinasi,
        tipe: 'Koordinasi Ortu' as const,
        catatan: ko.keterangan,
        tindaklanjut: ko.tindaklanjut,
        guru: ko.guru
      };
    }),
    ...homeVisit.filter(hv => hv.tindaklanjut).map(hv => {
      const s = siswa.find(item => item.id === hv.siswaId);
      return {
        id: hv.id,
        title: s ? s.nama : 'Siswa tidak ditemukan',
        subtitle: s ? s.kelas : '',
        tanggal: hv.tanggal,
        layanan: hv.layanan,
        tipe: 'Home Visit' as const,
        catatan: hv.keterangan,
        tindaklanjut: hv.tindaklanjut,
        guru: hv.guru
      };
    })
  ].sort((a, b) => new Date(b.tanggal).getTime() - new Date(a.tanggal).getTime());

  const filteredFollowUps = allFollowUps.filter(f => {
    const q = searchTerm.toLowerCase();
    return (
      f.title.toLowerCase().includes(q) ||
      f.subtitle.toLowerCase().includes(q) ||
      f.tindaklanjut.toLowerCase().includes(q) ||
      f.tipe.toLowerCase().includes(q)
    );
  });

  const getIconConfig = (tipe: string) => {
    switch (tipe) {
      case 'Home Visit':
        return { bg: 'bg-emerald-50 text-emerald-600', Icon: Home };
      case 'Bimbingan Kelompok':
        return { bg: 'bg-indigo-50 text-indigo-600', Icon: UsersRound };
      case 'Konsultasi':
        return { bg: 'bg-teal-50 text-teal-600', Icon: UserCheck };
      case 'Koordinasi Ortu':
        return { bg: 'bg-amber-50 text-amber-600', Icon: Handshake };
      default:
        return { bg: 'bg-blue-50 text-blue-600', Icon: MessageSquare };
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Rencana Tindak Lanjut</h1>
            {assignedKelas && (
              <span className="px-3 py-1 rounded-lg bg-teal-50 text-teal-700 border border-teal-200 text-xs font-bold">
                Kelas {assignedKelas}
              </span>
            )}
          </div>
          <p className="text-slate-500 text-sm mt-1">Daftar seluruh rencana aksi hasil konseling, bimbingan kelompok, konsultasi, dan kunjungan.</p>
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

      <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden">
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="relative w-full md:w-96">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari siswa, layanan, atau isi tindak lanjut..." 
              className="w-full pl-11 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-sm font-medium"
            />
          </div>
          <div className="text-xs font-bold text-slate-400 uppercase tracking-widest tabular-nums">{filteredFollowUps.length} Rencana Terpantau</div>
        </div>

        <div className="p-6 space-y-4">
          {filteredFollowUps.map((f) => {
            const { bg, Icon } = getIconConfig(f.tipe);

            return (
              <div key={`${f.tipe}-${f.id}`} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs hover:shadow-md transition-all">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex-1 space-y-3 min-w-0">
                    <div className="flex items-start gap-3">
                      <div className={`${bg} p-2.5 rounded-xl shrink-0`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-slate-900">
                          {f.title}
                        </h3>
                        {f.subtitle && (
                          <p className="text-slate-500 text-xs mt-0.5 line-clamp-2">{f.subtitle}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-slate-500">
                          <span className="font-bold text-indigo-700">{f.tipe}</span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Calendar className="w-3.5 h-3.5" /> {format(new Date(f.tanggal), 'dd MMM yyyy', { locale: idID })}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="inline-flex items-center gap-1">
                            <User className="w-3.5 h-3.5" /> {f.guru}
                          </span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="bg-slate-50 p-3 rounded-xl">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Hasil Bimbingan</p>
                      <p className="text-slate-600 text-sm italic">"{f.catatan}"</p>
                    </div>
                  </div>

                  <div className="hidden lg:block shrink-0">
                    <ArrowRight className="w-6 h-6 text-slate-300" />
                  </div>

                  <div className="flex-1">
                    <div className="bg-indigo-50/70 p-4 rounded-xl border border-indigo-100 h-full">
                      <p className="text-[10px] font-black text-indigo-700 uppercase tracking-widest mb-1.5">Rencana Tindak Lanjut</p>
                      <p className="text-indigo-950 font-bold text-sm leading-relaxed">{f.tindaklanjut}</p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
          {filteredFollowUps.length === 0 && (
            <div className="py-20 text-center text-slate-400 italic">
              Tidak ada rencana tindak lanjut yang ditemukan
            </div>
          )}
        </div>
      </div>

      {/* Printable Report Modal */}
      {showPrintModal && (
        <PrintReportModal
          title="Cetak Laporan Rencana Tindak Lanjut BK"
          reportHeading="LAPORAN RENCANA TINDAK LANJUT LAYANAN BIMBINGAN & KONSELING"
          defaultNomor={`BK-TL/${new Date().getFullYear()}/${String(new Date().getMonth() + 1).padStart(2, '0')}`}
          guruNama={activeGuru}
          onClose={() => setShowPrintModal(false)}
        >
          <div className="flex flex-wrap justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs">
            <span><strong>Cakupan:</strong> Konseling, Bimbingan Kelompok, Konsultasi, Koordinasi Ortu &amp; Home Visit</span>
            <span><strong>Total Rencana:</strong> {filteredFollowUps.length} Catatan</span>
          </div>

          <table className="w-full border-collapse border border-slate-300 text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-800">
                <th className="border border-slate-300 px-2 py-2 text-center w-9">No</th>
                <th className="border border-slate-300 px-2 py-2 text-center w-24">Tanggal</th>
                <th className="border border-slate-300 px-2 py-2 text-left w-28">Jenis Layanan</th>
                <th className="border border-slate-300 px-2 py-2 text-left">Siswa / Subjek</th>
                <th className="border border-slate-300 px-2 py-2 text-left">Rencana Tindak Lanjut</th>
              </tr>
            </thead>
            <tbody>
              {filteredFollowUps.map((f, idx) => (
                <tr key={`${f.tipe}-${f.id}`}>
                  <td className="border border-slate-300 px-2 py-1.5 text-center tabular-nums">{idx + 1}</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center tabular-nums">{format(new Date(f.tanggal), 'dd/MM/yyyy')}</td>
                  <td className="border border-slate-300 px-2 py-1.5 font-semibold">{f.tipe}</td>
                  <td className="border border-slate-300 px-2 py-1.5">
                    <div className="font-semibold">{f.title}</div>
                    {f.subtitle && <div className="text-[10px] text-slate-500">{f.subtitle}</div>}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 font-medium">{f.tindaklanjut}</td>
                </tr>
              ))}
              {filteredFollowUps.length === 0 && (
                <tr>
                  <td colSpan={5} className="border border-slate-300 px-3 py-6 text-center text-slate-400 italic">
                    Tidak ada rencana tindak lanjut untuk dicetak.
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
