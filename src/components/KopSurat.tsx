import React, { useState } from 'react';

interface KopSuratProps {
  className?: string;
}

export default function KopSurat({ className = '' }: KopSuratProps) {
  const [imgError, setImgError] = useState(false);
  const kopUrl = `${import.meta.env.BASE_URL}assets/aistudio/image_c15793db.png`;

  if (imgError) {
    return (
      <div className={`border-b-4 border-double border-slate-900 pb-3 mb-4 text-center ${className}`}>
        <p className="text-xs font-bold uppercase tracking-wide text-slate-800">
          MAJELIS PENDIDIKAN DASAR DAN MENENGAH
        </p>
        <p className="text-xs font-bold uppercase tracking-wide text-slate-800">
          PIMPINAN WILAYAH MUHAMMADIYAH JAWA BARAT
        </p>
        <h2 className="text-xl font-black uppercase tracking-tight text-slate-900 mt-0.5">
          SMA MUHAMMADIYAH SINGAPARNA
        </h2>
        <p className="text-xs font-bold uppercase text-slate-800">TERAKREDITASI A</p>
        <p className="text-[10px] text-slate-700 mt-1">
          Email : info@smamudaspa.sch.id &nbsp;|&nbsp; Website : smamudaspa.sch.id
        </p>
        <p className="text-[10px] text-slate-700">
          Alamat : Jl. Muhammadiyah Cikedokan Singaparna Telepon (0265) 545331 Kabupaten Tasikmalaya 46411
        </p>
      </div>
    );
  }

  return (
    <div className={`w-full mb-4 ${className}`}>
      <img
        src={kopUrl}
        alt="Kop Surat SMA Muhammadiyah Singaparna"
        onError={() => setImgError(true)}
        className="w-full h-auto block object-contain select-none"
      />
    </div>
  );
}
