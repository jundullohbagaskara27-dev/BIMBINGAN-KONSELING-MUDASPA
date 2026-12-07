import { AppUser, RolePermissions, UserRole } from '../types.ts';

export type AppPage =
  | 'dashboard'
  | 'siswa'
  | 'pelanggaran'
  | 'konseling'
  | 'bimbingankelompok'
  | 'konsultasi'
  | 'koordinasiortu'
  | 'homevisit'
  | 'catatanperkembangan'
  | 'laporanwalikelas'
  | 'keterlambatan'
  | 'pengaturan'
  | 'analisis'
  | 'tindaklanjut';

export const ROLE_LABELS: Record<UserRole, string> = {
  guru_bk: 'Guru BK (Admin)',
  wali_kelas: 'Wali Kelas',
  pimpinan: 'Pimpinan Sekolah',
  guru_piket: 'Guru Piket'
};

export const ROLE_BADGE_CLASSES: Record<UserRole, string> = {
  guru_bk: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  wali_kelas: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  pimpinan: 'bg-amber-100 text-amber-800 border-amber-200',
  guru_piket: 'bg-rose-100 text-rose-800 border-rose-200'
};

const ALL_PAGES: AppPage[] = [
  'dashboard',
  'siswa',
  'pelanggaran',
  'konseling',
  'bimbingankelompok',
  'konsultasi',
  'koordinasiortu',
  'homevisit',
  'catatanperkembangan',
  'laporanwalikelas',
  'tindaklanjut',
  'keterlambatan',
  'analisis',
  'pengaturan'
];

const WALI_KELAS_PAGES: AppPage[] = [
  'dashboard',
  'siswa',
  'laporanwalikelas',
  'pelanggaran',
  'konseling',
  'bimbingankelompok',
  'konsultasi',
  'koordinasiortu',
  'homevisit',
  'catatanperkembangan',
  'tindaklanjut',
  'keterlambatan',
  'analisis'
];

const PIMPINAN_PAGES: AppPage[] = [
  'dashboard',
  'siswa',
  'laporanwalikelas',
  'pelanggaran',
  'konseling',
  'bimbingankelompok',
  'konsultasi',
  'koordinasiortu',
  'homevisit',
  'catatanperkembangan',
  'tindaklanjut',
  'keterlambatan',
  'analisis'
];

const GURU_PIKET_PAGES: AppPage[] = ['keterlambatan', 'pelanggaran'];

export function getAllowedPagesForRole(role: UserRole): AppPage[] {
  switch (role) {
    case 'guru_bk':
      return ALL_PAGES;
    case 'wali_kelas':
      return WALI_KELAS_PAGES;
    case 'pimpinan':
      return PIMPINAN_PAGES;
    case 'guru_piket':
      return GURU_PIKET_PAGES;
    default:
      return ['dashboard'];
  }
}

export function getDefaultPageForRole(role: UserRole): AppPage {
  switch (role) {
    case 'guru_piket':
      return 'keterlambatan';
    default:
      return 'dashboard';
  }
}

export function getRolePermissions(user: AppUser): RolePermissions {
  switch (user.role) {
    case 'guru_bk':
      return {
        role: user.role,
        userName: user.nama,
        canCreate: true,
        canEdit: true,
        canDelete: true,
        canPrint: true,
        canManageMasterSiswa: true,
        canQuickAddSiswa: true,
        isReadOnly: false
      };
    case 'wali_kelas':
      return {
        role: user.role,
        userName: user.nama,
        assignedKelas: user.kelas,
        canCreate: true,
        canEdit: false,
        canDelete: false,
        canPrint: true,
        canManageMasterSiswa: false,
        canQuickAddSiswa: false,
        isReadOnly: false
      };
    case 'pimpinan':
      return {
        role: user.role,
        userName: user.nama,
        canCreate: false,
        canEdit: false,
        canDelete: false,
        canPrint: true,
        canManageMasterSiswa: false,
        canQuickAddSiswa: false,
        isReadOnly: true
      };
    case 'guru_piket':
      return {
        role: user.role,
        userName: user.nama,
        canCreate: true,
        canEdit: false,
        canDelete: false,
        canPrint: false,
        canManageMasterSiswa: false,
        canQuickAddSiswa: false,
        isReadOnly: false
      };
  }
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function sha256Hex(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return bytesToHex(new Uint8Array(digest));
}

export async function hashPassword(password: string): Promise<string> {
  const saltBytes = new Uint8Array(12);
  crypto.getRandomValues(saltBytes);
  const salt = bytesToHex(saltBytes);
  const hash = await sha256Hex(`${salt}:${password}`);
  return `${salt}$${hash}`;
}

export async function verifyPassword(
  password: string,
  storedHash: string
): Promise<boolean> {
  if (!storedHash || !storedHash.includes('$')) return false;
  const [salt, expectedHash] = storedHash.split('$');
  if (!salt || !expectedHash) return false;
  const actualHash = await sha256Hex(`${salt}:${password}`);
  return actualHash === expectedHash;
}
