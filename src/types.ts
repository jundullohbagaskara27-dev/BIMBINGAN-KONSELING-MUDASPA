export interface Siswa {
  id: string;
  nama: string;
  nisn?: string;
  kelas: string;
  jk: 'Laki-laki' | 'Perempuan';
  createdAt: string;
}

export interface Konseling {
  id: string;
  siswaId: string;
  siswaIds?: string[];
  jenis?: 'Individu' | 'Kelompok';
  tanggal: string;
  layanan: string;
  guru: string;
  keterangan: string;
  tindaklanjut: string;
  createdAt: string;
}

export interface BimbinganKelompok {
  id: string;
  tanggal: string;
  topik: string;
  bidang: string;
  teknik: string;
  kelas?: string;
  siswaIds: string[];
  guru: string;
  keterangan: string;
  tindaklanjut: string;
  createdAt: string;
}

export interface Konsultasi {
  id: string;
  siswaId: string;
  tanggal: string;
  konsultiNama: string;
  peranKonsulti: 'Siswa' | 'Orang Tua / Wali' | 'Wali Kelas' | 'Guru Mata Pelajaran' | 'Pimpinan Sekolah' | 'Lainnya';
  kontakKonsulti?: string;
  layanan: string;
  topik: string;
  guru: string;
  keterangan: string;
  tindaklanjut: string;
  createdAt: string;
}

export interface KoordinasiOrtu {
  id: string;
  siswaId: string;
  tanggal: string;
  namaOrtu: string;
  hubungan: 'Ayah' | 'Ibu' | 'Wali';
  kontakOrtu?: string;
  mediaKoordinasi: 'Tatap Muka di Sekolah' | 'WhatsApp / Pesan' | 'Telepon' | 'Surat Panggilan' | 'Video Call';
  perihal: string;
  status: 'Direncanakan' | 'Menunggu Respon' | 'Terlaksana';
  guru: string;
  keterangan: string;
  tindaklanjut: string;
  createdAt: string;
}

export interface HomeVisit {
  id: string;
  siswaId: string;
  tanggal: string;
  layanan: string;
  guru: string;
  keterangan: string;
  tindaklanjut: string;
  foto?: string[];
  createdAt: string;
}

export interface Pelanggaran {
  id: string;
  siswaId: string;
  tanggal: string;
  jenis: string;
  keterangan: string;
  createdAt: string;
}

export interface Keterlambatan {
  id: string;
  siswaId: string;
  tanggal: string;
  createdAt: string;
}

export interface CatatanPerkembangan {
  id: string;
  siswaId: string;
  tanggal: string;
  semester: string;
  aspek: string;
  statusPerkembangan:
    | 'Baik / Kondusif'
    | 'Berkembang Positif'
    | 'Perlu Pendampingan'
    | 'Prioritas Khusus';
  kondisiAwal?: string;
  catatan: string;
  rekomendasi?: string;
  guru: string;
  createdAt: string;
}

export interface Settings {
  guru_nama: string;
  guru1_nama?: string;
  guru2_nama?: string;
}

export const DAFTAR_KELAS_MUDASPA = [
  'X-1',
  'X-2',
  'X-3',
  'XI-1',
  'XI-2',
  'XII-1',
  'XII-2',
  'XII-3'
];

export type UserRole = 'guru_bk' | 'wali_kelas' | 'pimpinan' | 'guru_piket';

export interface UserAccount {
  id: string;
  username: string;
  passwordHash: string;
  nama: string;
  role: UserRole;
  kelas?: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AppUser {
  id: string;
  username: string;
  nama: string;
  role: UserRole;
  kelas?: string;
}

export interface RolePermissions {
  role: UserRole;
  userName: string;
  assignedKelas?: string;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canPrint: boolean;
  canManageMasterSiswa: boolean;
  canQuickAddSiswa: boolean;
  isReadOnly: boolean;
}

export type LaporanWaliKelasKategori =
  | 'Konseling'
  | 'Akademik & Belajar'
  | 'Kedisiplinan & Perilaku'
  | 'Sosial & Emosional'
  | 'Keluarga & Ekonomi'
  | 'Kehadiran / Absensi'
  | 'Lainnya';

export type LaporanWaliKelasPrioritas = 'Normal' | 'Perlu Perhatian' | 'Mendesak';

export type LaporanWaliKelasStatus =
  | 'Menunggu Guru BK'
  | 'Sedang Ditindaklanjuti'
  | 'Selesai Ditindaklanjuti';

export interface LaporanWaliKelas {
  id: string;
  siswaId: string;
  siswaNama: string;
  kelas: string;
  tanggal: string;
  kategori: LaporanWaliKelasKategori;
  prioritas: LaporanWaliKelasPrioritas;
  judul: string;
  uraianLaporan: string;
  rekomendasiWaliKelas?: string;
  pelaporNama: string;
  pelaporUsername?: string;
  status: LaporanWaliKelasStatus;
  tindakanGuruBk?: string;
  jenisTindakan?: string;
  ditindakOleh?: string;
  tanggalTindakan?: string;
  dibacaGuruBk: boolean;
  notifikasiWaliKelas: boolean;
  createdAt: string;
  updatedAt?: string;
}
