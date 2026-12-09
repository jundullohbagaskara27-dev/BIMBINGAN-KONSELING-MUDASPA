import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { FileText, Printer, X } from 'lucide-react';
import { format } from 'date-fns';
import { id as idID } from 'date-fns/locale';
import KopSurat from './KopSurat.tsx';

interface SignatureBlock {
  label: string;
  name?: string;
  placeholderLine?: boolean;
  isKepalaSekolah?: boolean;
}

interface PrintReportModalProps {
  title: string;
  reportHeading: string;
  defaultNomor?: string;
  defaultTanggal?: string;
  guruNama: string;
  leftSignature?: SignatureBlock;
  onClose: () => void;
  children: React.ReactNode;
}

const KEPALA_SEKOLAH_TTD_SRC = `${import.meta.env.BASE_URL}assets/aistudio/image_cc65fc4a.png`;
const GURU_BK_TTD_SRC = `${import.meta.env.BASE_URL}assets/aistudio/ttd-jundi-pro.png`;

export default function PrintReportModal({
  title,
  reportHeading,
  defaultNomor = '',
  defaultTanggal,
  guruNama,
  leftSignature,
  onClose,
  children
}: PrintReportModalProps) {
  const [nomorSurat, setNomorSurat] = useState(defaultNomor);
  const [tanggalCetak, setTanggalCetak] = useState(
    defaultTanggal || format(new Date(), 'yyyy-MM-dd')
  );
  const [kepalaImgError, setKepalaImgError] = useState(false);
  const [guruImgError, setGuruImgError] = useState(false);

  useEffect(() => {
    document.body.classList.add('printing-modal');
    return () => {
      document.body.classList.remove('printing-modal');
    };
  }, []);

  const formattedTanggal = (() => {
    try {
      return format(new Date(tanggalCetak), 'dd MMMM yyyy', { locale: idID });
    } catch {
      return tanggalCetak;
    }
  })();

  const resolvedLeftSignature: SignatureBlock = leftSignature ?? {
    label: 'Mengetahui, Kepala Sekolah',
    isKepalaSekolah: true
  };

  const isKepalaSekolahLeft = Boolean(
    resolvedLeftSignature.isKepalaSekolah ||
      resolvedLeftSignature.label.toLowerCase().includes('kepala sekolah')
  );

  const modalContent = (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm print:static print:inset-auto print:block print:p-0 print:bg-white">
      <div className="relative bg-white w-full max-w-4xl rounded-3xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden print:max-w-none print:max-h-none print:rounded-none print:shadow-none print:overflow-visible print:block">
        {/* Toolbar (hidden on print) */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-indigo-600 shrink-0" />
            <span className="font-bold text-sm text-slate-800">{title}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={nomorSurat}
              onChange={(e) => setNomorSurat(e.target.value)}
              placeholder="Nomor Surat..."
              aria-label="Nomor Surat"
              className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 w-44 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <input
              type="date"
              value={tanggalCetak}
              onChange={(e) => setTanggalCetak(e.target.value)}
              aria-label="Tanggal Cetak"
              className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="button"
              onClick={() => window.print()}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-2 shadow-sm transition-all"
            >
              <Printer className="w-4 h-4" /> Cetak / Simpan PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-200 transition-all"
              title="Tutup"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Document Sheet */}
        <div className="p-6 md:p-10 overflow-y-auto space-y-5 text-slate-900 font-sans print:p-0 print:overflow-visible">
          <KopSurat />

          {/* Report Heading */}
          <div className="text-center space-y-1 pb-2">
            <h3 className="text-base font-black uppercase tracking-wider text-slate-900 underline underline-offset-4">
              {reportHeading}
            </h3>
            {nomorSurat.trim() && (
              <p className="text-xs text-slate-600 font-medium tabular-nums">
                Nomor: {nomorSurat}
              </p>
            )}
          </div>

          {/* Report Body */}
          <div className="space-y-4 text-xs">{children}</div>

          {/* Official Signature Block */}
          <div className="pt-8 text-xs print-avoid-break grid grid-cols-2 gap-10 text-center">
            <div className="flex flex-col items-center text-center">
              {isKepalaSekolahLeft ? (
                kepalaImgError ? (
                  <>
                    <p className="text-slate-700 font-medium leading-4">Mengetahui,</p>
                    <div className="w-56 h-[118px] flex flex-col justify-between items-center">
                      <p className="text-slate-700 font-medium leading-4">Kepala Sekolah</p>
                      <div className="text-center">
                        <p className="font-bold text-slate-900 underline underline-offset-2 leading-4">
                          Asri Sani Meylani, M.Pd
                        </p>
                        <p className="text-[11px] text-slate-700 font-medium leading-4">
                          NBM. 109 6605
                        </p>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center">
                    <p className="text-slate-700 font-medium leading-4">Mengetahui,</p>
                    <img
                      src={KEPALA_SEKOLAH_TTD_SRC}
                      alt="TTD dan Stempel Kepala Sekolah Asri Sani Meylani, M.Pd"
                      onError={() => setKepalaImgError(true)}
                      className="h-[118px] w-auto mx-auto object-contain mix-blend-multiply select-none"
                    />
                  </div>
                )
              ) : (
                <>
                  <p className="text-slate-700 font-medium leading-4">&nbsp;</p>
                  <div className="w-56 h-[118px] flex flex-col justify-between items-center">
                    <p className="text-slate-700 font-medium leading-4">
                      {resolvedLeftSignature.label}
                    </p>
                    <div className="text-center">
                      {resolvedLeftSignature.placeholderLine ? (
                        <p className="font-bold border-b border-slate-500 pb-0.5 w-48 mx-auto text-slate-900 leading-4">
                          ( ............................................ )
                        </p>
                      ) : (
                        <p className="font-bold text-slate-900 underline underline-offset-2 leading-4">
                          {resolvedLeftSignature.name || '............................................'}
                        </p>
                      )}
                      <p className="text-[11px] font-medium leading-4">&nbsp;</p>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="flex flex-col items-center text-center min-w-56">
              <p className="text-slate-700 font-medium leading-4">
                Singaparna, {formattedTanggal}
              </p>
              <div className="relative w-56 h-[118px] flex flex-col justify-between items-center">
                <p className="relative z-10 text-slate-700 font-medium leading-4">
                  Guru Bimbingan &amp; Konseling
                </p>
                {!guruImgError && (
                  <img
                    src={GURU_BK_TTD_SRC}
                    alt={`Tanda Tangan ${guruNama}`}
                    onError={() => setGuruImgError(true)}
                    className="absolute inset-x-0 top-1.5 mx-auto h-[94px] w-auto object-contain pointer-events-none select-none z-20"
                  />
                )}
                <div className="relative z-10 text-center">
                  <p className="font-bold text-slate-900 underline underline-offset-2 leading-4">
                    {guruNama}
                  </p>
                  <p className="text-[11px] font-medium leading-4">&nbsp;</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
