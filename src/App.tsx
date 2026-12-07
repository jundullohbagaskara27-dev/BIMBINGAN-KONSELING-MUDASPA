import React, { useState, useEffect, useMemo } from 'react';
import { 
  collection, 
  onSnapshot, 
  query, 
  orderBy, 
  doc, 
  getDocFromServer 
} from 'firebase/firestore';
import { db, OperationType, handleFirestoreError } from './lib/firebase.ts';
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
  AppUser,
  UserAccount
} from './types.ts';
import {
  AppPage,
  getAllowedPagesForRole,
  getDefaultPageForRole,
  getRolePermissions
} from './lib/auth.ts';
import Login from './components/Login.tsx';
import Sidebar from './components/Sidebar.tsx';
import Dashboard from './components/Dashboard.tsx';
import PimpinanDashboardView from './components/PimpinanDashboardView.tsx';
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

export default function App() {
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [currentPage, setCurrentPage] = useState<AppPage>('dashboard');
  const [accounts, setAccounts] = useState<UserAccount[]>([]);
  const [accountsLoaded, setAccountsLoaded] = useState(false);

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
    const unsubAccounts = onSnapshot(
      collection(db, 'accounts'),
      (snapshot) => {
        setAccounts(
          snapshot.docs.map(d => ({ id: d.id, ...d.data() } as UserAccount))
        );
        setAccountsLoaded(true);
      },
      (error) => {
        setAccountsLoaded(true);
        handleFirestoreError(error, OperationType.GET, 'accounts');
      }
    );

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
      unsubAccounts();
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

  const scoped = useMemo(() => {
    if (currentUser?.role === 'wali_kelas' && currentUser.kelas) {
      const assignedKelas = currentUser.kelas;
      const scopedSiswa = siswa.filter(s => s.kelas === assignedKelas);
      const siswaIdSet = new Set(scopedSiswa.map(s => s.id));

      return {
        siswa: scopedSiswa,
        pelanggaran: pelanggaran.filter(p => siswaIdSet.has(p.siswaId)),
        keterlambatan: keterlambatan.filter(k => siswaIdSet.has(k.siswaId)),
        konseling: konseling.filter(k => {
          const ids =
            k.siswaIds && k.siswaIds.length > 0
              ? k.siswaIds
              : k.siswaId
                ? [k.siswaId]
                : [];
          return ids.some(id => siswaIdSet.has(id));
        }),
        bimbinganKelompok: bimbinganKelompok.filter(
          bk =>
            bk.kelas === assignedKelas ||
            (bk.siswaIds || []).some(id => siswaIdSet.has(id))
        ),
        konsultasi: konsultasi.filter(ks => siswaIdSet.has(ks.siswaId)),
        koordinasiOrtu: koordinasiOrtu.filter(ko => siswaIdSet.has(ko.siswaId)),
        homeVisit: homeVisit.filter(hv => siswaIdSet.has(hv.siswaId)),
        catatanPerkembangan: catatanPerkembangan.filter(cp => siswaIdSet.has(cp.siswaId))
      };
    }

    return {
      siswa,
      pelanggaran,
      keterlambatan,
      konseling,
      bimbinganKelompok,
      konsultasi,
      koordinasiOrtu,
      homeVisit,
      catatanPerkembangan
    };
  }, [
    currentUser,
    siswa,
    pelanggaran,
    keterlambatan,
    konseling,
    bimbinganKelompok,
    konsultasi,
    koordinasiOrtu,
    homeVisit,
    catatanPerkembangan
  ]);

  const permissions = useMemo(
    () => (currentUser ? getRolePermissions(currentUser) : undefined),
    [currentUser]
  );

  const handleLogin = (user: AppUser) => {
    setCurrentUser(user);
    setCurrentPage(getDefaultPageForRole(user.role));
  };

  if (!currentUser) {
    return (
      <Login
        accounts={accounts}
        accountsLoaded={accountsLoaded}
        onLogin={handleLogin}
      />
    );
  }

  const effectivePage: AppPage = getAllowedPagesForRole(currentUser.role).includes(currentPage)
    ? currentPage
    : getDefaultPageForRole(currentUser.role);

  const renderContent = () => {
    switch (effectivePage) {
      case 'dashboard':
        if (currentUser.role === 'pimpinan') {
          return (
            <PimpinanDashboardView
              siswa={scoped.siswa}
              konseling={scoped.konseling}
              bimbinganKelompok={scoped.bimbinganKelompok}
              konsultasi={scoped.konsultasi}
              koordinasiOrtu={scoped.koordinasiOrtu}
              homeVisit={scoped.homeVisit}
              pelanggaran={scoped.pelanggaran}
              keterlambatan={scoped.keterlambatan}
              catatanPerkembangan={scoped.catatanPerkembangan}
              settings={settings}
              pimpinanNama={currentUser.nama}
            />
          );
        }
        return (
          <Dashboard
            siswa={scoped.siswa}
            konseling={scoped.konseling}
            bimbinganKelompok={scoped.bimbinganKelompok}
            konsultasi={scoped.konsultasi}
            koordinasiOrtu={scoped.koordinasiOrtu}
            homeVisit={scoped.homeVisit}
            pelanggaran={scoped.pelanggaran}
            keterlambatan={scoped.keterlambatan}
            kelasLabel={permissions?.assignedKelas}
          />
        );
      case 'siswa':
        return (
          <SiswaView
            siswa={scoped.siswa}
            settings={settings}
            permissions={permissions}
          />
        );
      case 'konseling':
        return (
          <KonselingView
            konseling={scoped.konseling}
            siswa={scoped.siswa}
            settings={settings}
            permissions={permissions}
          />
        );
      case 'bimbingankelompok':
        return (
          <BimbinganKelompokView
            bimbinganKelompok={scoped.bimbinganKelompok}
            siswa={scoped.siswa}
            settings={settings}
            permissions={permissions}
          />
        );
      case 'konsultasi':
        return (
          <KonsultasiView
            konsultasi={scoped.konsultasi}
            siswa={scoped.siswa}
            settings={settings}
            permissions={permissions}
          />
        );
      case 'koordinasiortu':
        return (
          <KoordinasiOrtuView
            koordinasiOrtu={scoped.koordinasiOrtu}
            siswa={scoped.siswa}
            settings={settings}
            permissions={permissions}
          />
        );
      case 'homevisit':
        return (
          <HomeVisitView
            homeVisit={scoped.homeVisit}
            siswa={scoped.siswa}
            settings={settings}
            permissions={permissions}
          />
        );
      case 'catatanperkembangan':
        return (
          <CatatanPerkembanganView
            catatanPerkembangan={scoped.catatanPerkembangan}
            siswa={scoped.siswa}
            konseling={scoped.konseling}
            bimbinganKelompok={scoped.bimbinganKelompok}
            konsultasi={scoped.konsultasi}
            koordinasiOrtu={scoped.koordinasiOrtu}
            homeVisit={scoped.homeVisit}
            pelanggaran={scoped.pelanggaran}
            keterlambatan={scoped.keterlambatan}
            settings={settings}
            permissions={permissions}
          />
        );
      case 'pelanggaran':
        return (
          <PelanggaranView
            pelanggaran={scoped.pelanggaran}
            siswa={scoped.siswa}
            settings={settings}
            permissions={permissions}
          />
        );
      case 'keterlambatan':
        return (
          <KeterlambatanView
            keterlambatan={scoped.keterlambatan}
            siswa={scoped.siswa}
            settings={settings}
            permissions={permissions}
          />
        );
      case 'tindaklanjut':
        return (
          <TindakLanjutView
            konseling={scoped.konseling}
            bimbinganKelompok={scoped.bimbinganKelompok}
            konsultasi={scoped.konsultasi}
            koordinasiOrtu={scoped.koordinasiOrtu}
            homeVisit={scoped.homeVisit}
            siswa={scoped.siswa}
            settings={settings}
            permissions={permissions}
          />
        );
      case 'pengaturan':
        return (
          <SettingsView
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
            accounts={accounts}
            allDataCount={
              siswa.length +
              konseling.length +
              bimbinganKelompok.length +
              konsultasi.length +
              koordinasiOrtu.length +
              homeVisit.length +
              pelanggaran.length +
              keterlambatan.length +
              catatanPerkembangan.length
            }
          />
        );
      case 'analisis':
        return (
          <AnalisisView
            siswa={scoped.siswa}
            konseling={scoped.konseling}
            bimbinganKelompok={scoped.bimbinganKelompok}
            konsultasi={scoped.konsultasi}
            koordinasiOrtu={scoped.koordinasiOrtu}
            homeVisit={scoped.homeVisit}
            pelanggaran={scoped.pelanggaran}
            keterlambatan={scoped.keterlambatan}
            settings={settings}
            permissions={permissions}
          />
        );
      default:
        return (
          <Dashboard
            siswa={scoped.siswa}
            konseling={scoped.konseling}
            bimbinganKelompok={scoped.bimbinganKelompok}
            konsultasi={scoped.konsultasi}
            koordinasiOrtu={scoped.koordinasiOrtu}
            homeVisit={scoped.homeVisit}
            pelanggaran={scoped.pelanggaran}
            keterlambatan={scoped.keterlambatan}
            kelasLabel={permissions?.assignedKelas}
          />
        );
    }
  };

  return (
    <div id="app-shell" className="flex h-screen bg-slate-50 overflow-hidden font-sans print:block print:h-auto print:overflow-visible print:bg-white">
      <Sidebar
        currentUser={currentUser}
        currentPage={effectivePage}
        onNavigate={setCurrentPage}
        onLogout={() => setCurrentUser(null)}
      />
      
      <main className="flex-1 flex flex-col relative overflow-y-auto print:block print:h-auto print:overflow-visible">
        <div className="flex-1 p-4 md:p-8 print:p-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={effectivePage}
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
