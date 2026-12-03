import React, { useState, useEffect } from 'react';
import { 
  collection, 
  onSnapshot, 
  query, 
  orderBy, 
  doc, 
  getDocFromServer 
} from 'firebase/firestore';
import { db, OperationType, handleFirestoreError } from './lib/firebase.ts';
import { Siswa, Konseling, BimbinganKelompok, Konsultasi, KoordinasiOrtu, HomeVisit, Pelanggaran, Keterlambatan, CatatanPerkembangan, Settings } from './types.ts';
import Login from './components/Login.tsx';
import Sidebar from './components/Sidebar.tsx';
import Dashboard from './components/Dashboard.tsx';
import SiswaView from './components/SiswaView.tsx';
import KonselingView from './components/KonselingView.tsx';
import BimbinganKelompokView from './components/BimbinganKelompokView.tsx';
import KonsultasiView from './components/KonsultasiView.tsx';
import KoordinasiOrtuView from './components/KoordinasiOrtuView.tsx';
import HomeVisitView from './components/HomeVisitView.tsx';
import PelanggaranView from './components/PelanggaranView.tsx';
import KeterlambatanView from './components/KeterlambatanView.tsx';
import CatatanPerkembanganView from './components/CatatanPerkembanganView.tsx';
import SettingsView from './components/SettingsView.tsx';
import AnalisisView from './components/AnalisisView.tsx';
import TindakLanjutView from './components/TindakLanjutView.tsx';
import { motion, AnimatePresence } from 'motion/react';

type Page = 'dashboard' | 'siswa' | 'pelanggaran' | 'konseling' | 'bimbingankelompok' | 'konsultasi' | 'koordinasiortu' | 'homevisit' | 'catatanperkembangan' | 'keterlambatan' | 'pengaturan' | 'analisis' | 'tindaklanjut';

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [currentPage, setCurrentPage] = useState<Page>('dashboard');
  
  const [siswa, setSiswa] = useState<Siswa[]>([]);
  const [konseling, setKonseling] = useState<Konseling[]>([]);
  const [bimbinganKelompok, setBimbinganKelompok] = useState<BimbinganKelompok[]>([]);
  const [konsultasi, setKonsultasi] = useState<Konsultasi[]>([]);
  const [koordinasiOrtu, setKoordinasiOrtu] = useState<KoordinasiOrtu[]>([]);
  const [homeVisit, setHomeVisit] = useState<HomeVisit[]>([]);
  const [pelanggaran, setPelanggaran] = useState<Pelanggaran[]>([]);
  const [keterlambatan, setKeterlambatan] = useState<Keterlambatan[]>([]);
  const [catatanPerkembangan, setCatatanPerkembangan] = useState<CatatanPerkembangan[]>([]);
  const [settings, setSettings] = useState<Settings>({
    guru_nama: 'Jundi Jundulloh, S.Pd'
  });

  useEffect(() => {
    async function testConnection() {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error) {
        if (error instanceof Error && error.message.includes('the client is offline')) {
          console.error("Please check your Firebase configuration.");
        }
      }
    }
    testConnection();
  }, []);

  useEffect(() => {
    const unsubSiswa = onSnapshot(query(collection(db, 'siswa'), orderBy('createdAt', 'desc')), 
      (snapshot) => {
        setSiswa(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Siswa)));
      }, 
      (error) => handleFirestoreError(error, OperationType.GET, 'siswa')
    );

    const unsubKonseling = onSnapshot(query(collection(db, 'konseling'), orderBy('tanggal', 'desc')), 
      (snapshot) => {
        setKonseling(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Konseling)));
      }, 
      (error) => handleFirestoreError(error, OperationType.GET, 'konseling')
    );

    const unsubBimbinganKelompok = onSnapshot(query(collection(db, 'bimbingankelompok'), orderBy('tanggal', 'desc')), 
      (snapshot) => {
        setBimbinganKelompok(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as BimbinganKelompok)));
      }, 
      (error) => handleFirestoreError(error, OperationType.GET, 'bimbingankelompok')
    );

    const unsubKonsultasi = onSnapshot(query(collection(db, 'konsultasi'), orderBy('tanggal', 'desc')), 
      (snapshot) => {
        setKonsultasi(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Konsultasi)));
      }, 
      (error) => handleFirestoreError(error, OperationType.GET, 'konsultasi')
    );

    const unsubKoordinasiOrtu = onSnapshot(query(collection(db, 'koordinasiortu'), orderBy('tanggal', 'desc')), 
      (snapshot) => {
        setKoordinasiOrtu(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as KoordinasiOrtu)));
      }, 
      (error) => handleFirestoreError(error, OperationType.GET, 'koordinasiortu')
    );

    const unsubHomeVisit = onSnapshot(query(collection(db, 'homevisit'), orderBy('tanggal', 'desc')), 
      (snapshot) => {
        setHomeVisit(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as HomeVisit)));
      }, 
      (error) => handleFirestoreError(error, OperationType.GET, 'homevisit')
    );

    const unsubPelanggaran = onSnapshot(query(collection(db, 'pelanggaran'), orderBy('tanggal', 'desc')), 
      (snapshot) => {
        setPelanggaran(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Pelanggaran)));
      }, 
      (error) => handleFirestoreError(error, OperationType.GET, 'pelanggaran')
    );

    const unsubKeterlambatan = onSnapshot(query(collection(db, 'keterlambatan'), orderBy('tanggal', 'desc')), 
      (snapshot) => {
        setKeterlambatan(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Keterlambatan)));
      }, 
      (error) => handleFirestoreError(error, OperationType.GET, 'keterlambatan')
    );

    const unsubCatatanPerkembangan = onSnapshot(query(collection(db, 'catatanperkembangan'), orderBy('tanggal', 'desc')), 
      (snapshot) => {
        setCatatanPerkembangan(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as CatatanPerkembangan)));
      }, 
      (error) => handleFirestoreError(error, OperationType.GET, 'catatanperkembangan')
    );

    const unsubSettings = onSnapshot(doc(db, 'settings', 'config'), 
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();
          setSettings({
            guru_nama: data.guru_nama || data.guru1_nama || 'Jundi Jundulloh, S.Pd',
            guru1_nama: data.guru1_nama,
            guru2_nama: data.guru2_nama
          });
        }
      }, 
      (error) => handleFirestoreError(error, OperationType.GET, 'settings/config')
    );

    return () => {
      unsubSiswa();
      unsubKonseling();
      unsubBimbinganKelompok();
      unsubKonsultasi();
      unsubKoordinasiOrtu();
      unsubHomeVisit();
      unsubPelanggaran();
      unsubKeterlambatan();
      unsubCatatanPerkembangan();
      unsubSettings();
    };
  }, []);

  if (!isLoggedIn) {
    return <Login onLogin={() => setIsLoggedIn(true)} />;
  }

  const renderContent = () => {
    switch (currentPage) {
      case 'dashboard':
        return <Dashboard siswa={siswa} konseling={konseling} bimbinganKelompok={bimbinganKelompok} konsultasi={konsultasi} koordinasiOrtu={koordinasiOrtu} homeVisit={homeVisit} pelanggaran={pelanggaran} keterlambatan={keterlambatan} />;
      case 'siswa':
        return <SiswaView siswa={siswa} settings={settings} />;
      case 'konseling':
        return <KonselingView konseling={konseling} siswa={siswa} settings={settings} />;
      case 'bimbingankelompok':
        return <BimbinganKelompokView bimbinganKelompok={bimbinganKelompok} siswa={siswa} settings={settings} />;
      case 'konsultasi':
        return <KonsultasiView konsultasi={konsultasi} siswa={siswa} settings={settings} />;
      case 'koordinasiortu':
        return <KoordinasiOrtuView koordinasiOrtu={koordinasiOrtu} siswa={siswa} settings={settings} />;
      case 'homevisit':
        return <HomeVisitView homeVisit={homeVisit} siswa={siswa} settings={settings} />;
      case 'catatanperkembangan':
        return <CatatanPerkembanganView catatanPerkembangan={catatanPerkembangan} siswa={siswa} konseling={konseling} bimbinganKelompok={bimbinganKelompok} konsultasi={konsultasi} koordinasiOrtu={koordinasiOrtu} homeVisit={homeVisit} pelanggaran={pelanggaran} keterlambatan={keterlambatan} settings={settings} />;
      case 'pelanggaran':
        return <PelanggaranView pelanggaran={pelanggaran} siswa={siswa} settings={settings} />;
      case 'keterlambatan':
        return <KeterlambatanView keterlambatan={keterlambatan} siswa={siswa} settings={settings} />;
      case 'tindaklanjut':
        return <TindakLanjutView konseling={konseling} bimbinganKelompok={bimbinganKelompok} konsultasi={konsultasi} koordinasiOrtu={koordinasiOrtu} homeVisit={homeVisit} siswa={siswa} settings={settings} />;
      case 'pengaturan':
        return <SettingsView 
          settings={settings} 
          siswa={siswa}
          konseling={konseling}
          bimbinganKelompok={bimbinganKelompok}
          konsultasi={konsultasi}
          koordinasiOrtu={koordinasiOrtu}
          homeVisit={homeVisit}
          pelanggaran={pelanggaran}
          keterlambatan={keterlambatan}
          catatanPerkembangan={catatanPerkembangan}
          allDataCount={siswa.length + konseling.length + bimbinganKelompok.length + konsultasi.length + koordinasiOrtu.length + homeVisit.length + pelanggaran.length + keterlambatan.length + catatanPerkembangan.length} 
        />;
      case 'analisis':
        return <AnalisisView siswa={siswa} konseling={konseling} bimbinganKelompok={bimbinganKelompok} konsultasi={konsultasi} koordinasiOrtu={koordinasiOrtu} homeVisit={homeVisit} pelanggaran={pelanggaran} keterlambatan={keterlambatan} settings={settings} />;
      default:
        return <Dashboard siswa={siswa} konseling={konseling} bimbinganKelompok={bimbinganKelompok} konsultasi={konsultasi} koordinasiOrtu={koordinasiOrtu} homeVisit={homeVisit} pelanggaran={pelanggaran} keterlambatan={keterlambatan} />;
    }
  };

  return (
    <div id="app-shell" className="flex h-screen bg-slate-50 overflow-hidden font-sans print:block print:h-auto print:overflow-visible print:bg-white">
      <Sidebar currentPage={currentPage} onNavigate={setCurrentPage} onLogout={() => setIsLoggedIn(false)} />
      
      <main className="flex-1 flex flex-col relative overflow-y-auto print:block print:h-auto print:overflow-visible">
        <div className="flex-1 p-4 md:p-8 print:p-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentPage}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {renderContent()}
            </motion.div>
          </AnimatePresence>
        </div>
        
        <footer className="bg-slate-800 text-slate-400 py-4 text-center text-xs print:hidden">
          © {new Date().getFullYear()} Jundi Jundulloh, S.Pd - BK SMA MUDASPA
        </footer>
      </main>
    </div>
  );
}
