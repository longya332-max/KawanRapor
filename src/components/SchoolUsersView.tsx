import { FormEvent, useMemo, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Pencil,
  Save,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { ClassLevel, UserAccount } from '../types/rapor';
import { CLASS_LEVELS, getPhaseForClass } from '../utils/raporHelpers';

interface SchoolUsersViewProps {
  users: UserAccount[];
  schoolName: string;
  onAddUser: (user: Omit<UserAccount, 'id'>, syncClassProfile?: boolean) => void;
  onUpdateUser: (
    userId: string,
    patch: Partial<UserAccount>,
    syncClassProfile?: boolean
  ) => void;
  onDeleteUser: (userId: string) => void;
}

export function SchoolUsersView({
  users,
  schoolName,
  onAddUser,
  onUpdateUser,
  onDeleteUser,
}: SchoolUsersViewProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);

  // Form state: Wali Kelas (I–VI), Nama Lengkap + gelar, NIP, Username, Password
  const [assignedClassLevel, setAssignedClassLevel] = useState<ClassLevel>('I');
  const [fullName, setFullName] = useState('');
  const [nip, setNip] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showFormPassword, setShowFormPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);

  // Per-row password visibility toggle & delete confirmation
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Filter strictly Wali Kelas I - VI users, sorted by Class I -> VI
  const waliKelasUsers = useMemo(() => {
    const classOrder: Record<ClassLevel, number> = {
      I: 1,
      II: 2,
      III: 3,
      IV: 4,
      V: 5,
      VI: 6,
    };
    return users
      .filter((u) => u.role === 'wali_kelas')
      .sort((a, b) => {
        const orderA = a.assignedClassLevel ? classOrder[a.assignedClassLevel] : 99;
        const orderB = b.assignedClassLevel ? classOrder[b.assignedClassLevel] : 99;
        if (orderA !== orderB) return orderA - orderB;
        return a.name.localeCompare(b.name, 'id');
      });
  }, [users]);

  // Quick coverage lookup for Kelas I - VI
  const usersByClass = useMemo(() => {
    const map: Record<ClassLevel, UserAccount[]> = {
      I: [],
      II: [],
      III: [],
      IV: [],
      V: [],
      VI: [],
    };
    for (const u of waliKelasUsers) {
      if (u.assignedClassLevel) {
        map[u.assignedClassLevel].push(u);
      }
    }
    return map;
  }, [waliKelasUsers]);

  const openAddForm = (presetClass?: ClassLevel) => {
    const firstEmptyClass =
      CLASS_LEVELS.find((lvl) => usersByClass[lvl].length === 0) ?? 'I';
    setEditingUserId(null);
    setAssignedClassLevel(presetClass ?? firstEmptyClass);
    setFullName('');
    setNip('');
    setUsername('');
    setPassword('');
    setShowFormPassword(false);
    setFormError(null);
    setSavedFeedback(null);
    setFormOpen(true);
  };

  const openEditForm = (user: UserAccount) => {
    setEditingUserId(user.id);
    setAssignedClassLevel(user.assignedClassLevel ?? 'I');
    setFullName(user.name);
    setNip(user.nip === '-' ? '' : user.nip);
    setUsername(user.username ?? '');
    setPassword(user.password ?? '');
    setShowFormPassword(false);
    setFormError(null);
    setSavedFeedback(null);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingUserId(null);
    setFormError(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanName = fullName.trim();
    const cleanNip = nip.trim();
    const cleanUsername = username.trim();
    const cleanPassword = password.trim();

    if (!cleanName) {
      setFormError('Nama Lengkap beserta gelar wajib diisi.');
      return;
    }
    if (!cleanUsername) {
      setFormError('Username login wajib diisi.');
      return;
    }
    if (/\s/.test(cleanUsername)) {
      setFormError('Username tidak boleh mengandung spasi.');
      return;
    }
    if (!cleanPassword || cleanPassword.length < 4) {
      setFormError('Password login wajib diisi (minimal 4 karakter).');
      return;
    }

    const duplicateUsername = users.some(
      (u) =>
        u.id !== editingUserId &&
        u.username &&
        u.username.trim().toLowerCase() === cleanUsername.toLowerCase()
    );
    if (duplicateUsername) {
      setFormError(`Username "${cleanUsername}" sudah digunakan oleh akun lain.`);
      return;
    }

    if (editingUserId) {
      onUpdateUser(
        editingUserId,
        {
          name: cleanName,
          nip: cleanNip || '-',
          username: cleanUsername,
          password: cleanPassword,
          role: 'wali_kelas',
          assignedClassLevel,
          active: true,
        },
        true
      );
      setSavedFeedback(
        `Perubahan data Wali Kelas ${assignedClassLevel} (${cleanName}) berhasil disimpan.`
      );
    } else {
      onAddUser(
        {
          name: cleanName,
          nip: cleanNip || '-',
          username: cleanUsername,
          password: cleanPassword,
          role: 'wali_kelas',
          assignedClassLevel,
          active: true,
        },
        true
      );
      setSavedFeedback(
        `Akun Wali Kelas ${assignedClassLevel} (${cleanName}) berhasil ditambahkan dan siap digunakan untuk login.`
      );
    }

    setFormOpen(false);
    setEditingUserId(null);
  };

  const toggleRevealPassword = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Data User
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Kelola data dan akun login Guru Wali Kelas I sampai VI di {schoolName}.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openAddForm()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0F4C4C] rounded-lg hover:bg-[#0B3B3B] transition-colors whitespace-nowrap shrink-0"
        >
          <UserPlus className="w-4 h-4" />
          <span>Tambah Pengguna</span>
        </button>
      </div>

      {/* Feedback Banner */}
      {savedFeedback && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-[#0F4C4C] bg-[#E9F3F2] border border-[#0F4C4C]/25 rounded-lg">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{savedFeedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setSavedFeedback(null)}
            className="text-xs font-medium text-[#0F4C4C]/80 hover:text-[#0F4C4C]"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Class I - VI Coverage Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {CLASS_LEVELS.map((lvl) => {
          const list = usersByClass[lvl];
          const primaryTeacher = list[0];
          const isFilled = list.length > 0;
          return (
            <button
              key={lvl}
              type="button"
              onClick={() =>
                primaryTeacher ? openEditForm(primaryTeacher) : openAddForm(lvl)
              }
              className={`text-left p-3.5 rounded-lg border transition-colors ${
                isFilled
                  ? 'bg-white border-slate-200 hover:border-[#0F4C4C]/40'
                  : 'bg-slate-50/70 border-dashed border-slate-300 hover:border-[#0F4C4C]/50 hover:bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-semibold text-slate-900">
                  Kelas {lvl}
                </span>
                <span className="text-[11px] font-medium text-slate-500">
                  {getPhaseForClass(lvl)}
                </span>
              </div>
              <div className="mt-2 text-xs text-slate-700 font-medium truncate">
                {primaryTeacher ? primaryTeacher.name : 'Belum ada wali kelas'}
              </div>
              <div className="mt-0.5 text-[11px] font-mono text-slate-500 truncate">
                {primaryTeacher?.username
                  ? `@${primaryTeacher.username}`
                  : 'Klik untuk tambah'}
              </div>
            </button>
          );
        })}
      </div>

      {/* Add / Edit Form Card */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden"
        >
          <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {editingUserId
                  ? 'Ubah Data Guru Wali Kelas'
                  : 'Tambah Pengguna Guru Wali Kelas'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Lengkapi identitas Guru Wali Kelas (Kelas I–VI) dan data login untuk masuk ke sistem.
              </p>
            </div>
            <button
              type="button"
              onClick={closeForm}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
              aria-label="Tutup form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6 space-y-6">
            {formError && (
              <div className="px-4 py-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg">
                {formError}
              </div>
            )}

            {/* Pilih Kelas I - VI */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-2">
                Wali Kelas (Kelas I – VI)
              </label>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {CLASS_LEVELS.map((lvl) => {
                  const selected = assignedClassLevel === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setAssignedClassLevel(lvl)}
                      className={`px-3 py-2 text-xs font-semibold rounded-md border transition-colors ${
                        selected
                          ? 'bg-[#0F4C4C] text-white border-[#0F4C4C]'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      Kelas {lvl}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section 1: Data Guru (hanya Nama Lengkap + gelar dan NIP) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="user-full-name"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Nama Lengkap + Gelar <span className="text-red-500">*</span>
                </label>
                <input
                  id="user-full-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Contoh: Agrip Sugianto Sulla, S.Pd., Gr"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                />
              </div>

              <div>
                <label
                  htmlFor="user-nip"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  NIP
                </label>
                <input
                  id="user-nip"
                  type="text"
                  value={nip}
                  onChange={(e) => setNip(e.target.value)}
                  placeholder="Contoh: 19890821 201903 1 004"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                />
              </div>
            </div>

            {/* Section 2: Data Login (Username dan Password) */}
            <div className="pt-5 border-t border-slate-200">
              <div className="flex items-center gap-2 mb-3">
                <KeyRound className="w-4 h-4 text-[#0F4C4C]" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Data Login Pengguna
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="user-login-username"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Username <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="user-login-username"
                    type="text"
                    required
                    autoComplete="off"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={`Contoh: wali.kelas${assignedClassLevel.toLowerCase()}`}
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="user-login-password"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Password <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="user-login-password"
                      type={showFormPassword ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan password login"
                      className="w-full pl-3 pr-10 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowFormPassword((v) => !v)}
                      className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-700"
                      aria-label={
                        showFormPassword ? 'Sembunyikan password' : 'Lihat password'
                      }
                    >
                      {showFormPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={closeForm}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-[#0F4C4C] rounded-lg hover:bg-[#0B3B3B] transition-colors"
            >
              <Save className="w-4 h-4" />
              <span>Simpan</span>
            </button>
          </div>
        </form>
      )}

      {/* Users Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Daftar Guru Wali Kelas (Kelas I – VI)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Total {waliKelasUsers.length} pengguna guru wali kelas terdaftar di sekolah ini.
            </p>
          </div>
        </div>

        {waliKelasUsers.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-700">
              Belum ada akun Guru Wali Kelas yang terdaftar.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Klik tombol &ldquo;Tambah Pengguna&rdquo; untuk mendaftarkan guru wali kelas I sampai VI.
            </p>
            <button
              type="button"
              onClick={() => openAddForm()}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0F4C4C] rounded-lg hover:bg-[#0B3B3B] transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Tambah Pengguna</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                  <th className="py-3 px-4 w-28">Wali Kelas</th>
                  <th className="py-3 px-4">Nama Lengkap + Gelar</th>
                  <th className="py-3 px-4">NIP</th>
                  <th className="py-3 px-4">Username</th>
                  <th className="py-3 px-4">Password</th>
                  <th className="py-3 px-4 text-right w-36">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {waliKelasUsers.map((user) => {
                  const isRevealed = Boolean(revealedIds[user.id]);
                  const isConfirmingDelete = confirmDeleteId === user.id;

                  return (
                    <tr
                      key={user.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                        Kelas {user.assignedClassLevel ?? '-'}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-900">
                        {user.name}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                        {user.nip || '-'}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-800 whitespace-nowrap">
                        {user.username ? (
                          user.username
                        ) : (
                          <span className="text-slate-400 italic font-sans">
                            Belum diatur
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {user.password ? (
                          <div className="inline-flex items-center gap-2">
                            <span>
                              {isRevealed ? user.password : '••••••••'}
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleRevealPassword(user.id)}
                              className="text-slate-400 hover:text-slate-700"
                              aria-label={
                                isRevealed
                                  ? 'Sembunyikan password'
                                  : 'Tampilkan password'
                              }
                            >
                              {isRevealed ? (
                                <EyeOff className="w-3.5 h-3.5" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic font-sans">
                            Belum diatur
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {isConfirmingDelete ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteUser(user.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md"
                            >
                              Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 py-1 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditForm(user)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-[#0F4C4C] hover:bg-slate-100 rounded-md transition-colors"
                              title="Ubah data pengguna"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Ubah</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(user.id)}
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                              title="Hapus pengguna"
                              aria-label={`Hapus ${user.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
