import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Eye, EyeOff, Lock, User as UserIcon, AlertCircle } from 'lucide-react';
import BkLogo from './BkLogo.tsx';
import { AppUser, UserAccount } from '../types.ts';
import { ROLE_LABELS, verifyPassword } from '../lib/auth.ts';

interface LoginProps {
  accounts: UserAccount[];
  accountsLoaded: boolean;
  onLogin: (user: AppUser) => void;
}

export default function Login({ accounts, accountsLoaded, onLogin }: LoginProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  const sortedActiveAccounts = useMemo(() => {
    const order = { guru_bk: 0, pimpinan: 1, guru_piket: 2, wali_kelas: 3 };
    return [...accounts]
      .filter((a) => a.isActive)
      .sort((a, b) => {
        const diff = (order[a.role] ?? 9) - (order[b.role] ?? 9);
        if (diff !== 0) return diff;
        return (a.kelas || a.username).localeCompare(b.kelas || b.username);
      });
  }, [accounts]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const normalizedUsername = username.trim().toLowerCase();
    if (!normalizedUsername || !password) {
      setErrorMsg('Username dan password wajib diisi.');
      return;
    }

    if (!accountsLoaded) {
      setErrorMsg('Data akun sedang dimuat, silakan tunggu sebentar.');
      return;
    }

    setIsVerifying(true);
    try {
      const matched = accounts.find(
        (acc) => acc.username.trim().toLowerCase() === normalizedUsername
      );

      if (!matched) {
        setErrorMsg('Username tidak ditemukan.');
        return;
      }

      if (!matched.isActive) {
        setErrorMsg('Akun ini sedang dinonaktifkan. Hubungi Guru BK.');
        return;
      }

      const valid = await verifyPassword(password, matched.passwordHash);
      if (!valid) {
        setErrorMsg('Password yang Anda masukkan salah.');
        return;
      }

      onLogin({
        id: matched.id,
        username: matched.username,
        nama: matched.nama,
        role: matched.role,
        kelas: matched.kelas || undefined
      });
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-linear-to-br from-indigo-600 via-purple-600 to-indigo-800 p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md"
      >
        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden border border-white/20">
          <div className="p-8">
            <div className="text-center mb-7">
              <div className="w-20 h-20 mx-auto mb-3 flex items-center justify-center">
                <BkLogo className="w-20 h-20 drop-shadow-lg" />
              </div>
              <h1 className="text-3xl font-black text-slate-900 tracking-tight mb-1">
                BK MUDASPA
              </h1>
              <p className="text-indigo-600 font-bold text-sm tracking-wide">
                BIMBINGAN &amp; KONSELING
              </p>
              <p className="text-slate-500 text-xs font-medium mt-0.5">
                SMA MUHAMMADIYAH SINGAPARNA
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              {sortedActiveAccounts.length > 0 && (
                <div>
                  <label className="block text-slate-600 font-bold mb-1.5 text-xs uppercase tracking-wider">
                    Pilih Peran / Akun (Opsional)
                  </label>
                  <select
                    value={
                      sortedActiveAccounts.some(
                        (a) => a.username.toLowerCase() === username.trim().toLowerCase()
                      )
                        ? username.trim().toLowerCase()
                        : ''
                    }
                    onChange={(e) => {
                      if (e.target.value) {
                        setUsername(e.target.value);
                        setErrorMsg(null);
                      }
                    }}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">-- Pilih cepat akun atau ketik username --</option>
                    {sortedActiveAccounts.map((acc) => (
                      <option key={acc.id} value={acc.username}>
                        {ROLE_LABELS[acc.role]}
                        {acc.kelas ? ` ${acc.kelas}` : ''} — {acc.nama} ({acc.username})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-slate-700 font-semibold mb-1.5 text-sm">
                  Username
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      setErrorMsg(null);
                    }}
                    placeholder="Contoh: gurubk, walas.x1, pimpinan, gurupiket"
                    autoComplete="username"
                    className="w-full pl-10 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-sm font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1.5 text-sm">
                  Password Akses
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setErrorMsg(null);
                    }}
                    placeholder="Masukkan password..."
                    autoComplete="current-password"
                    className={`w-full pl-10 pr-11 py-3.5 bg-slate-50 border ${
                      errorMsg ? 'border-red-500' : 'border-slate-200'
                    } rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-sm font-medium`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                    tabIndex={-1}
                    title={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isVerifying || !accountsLoaded}
                className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white py-3.5 rounded-xl font-bold shadow-lg shadow-indigo-200 transition-all active:scale-95"
              >
                {!accountsLoaded
                  ? 'Memuat Akun...'
                  : isVerifying
                    ? 'Memverifikasi...'
                    : 'Masuk ke Aplikasi'}
              </button>
            </form>
          </div>

          <div className="bg-slate-50 p-4 text-center border-t border-slate-100">
            <p className="text-slate-400 text-[10px] uppercase tracking-widest font-bold">
              © BK SMA Muhammadiyah Singaparna {new Date().getFullYear()}
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
