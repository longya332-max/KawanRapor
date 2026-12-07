import { ChangeEvent, useState } from 'react';
import {
  Check,
  Download,
  Lock,
  Plus,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import {
  AppState,
  ClassLevel,
  SemesterNumber,
  SubjectCode,
  UserAccount,
  UserRole,
} from '../types/rapor';
import {
  CLASS_LEVELS,
  exportAppStateToJson,
  getRoleLabel,
} from '../utils/raporHelpers';

interface AccessControlViewProps {
  state: AppState;
  activeUser: UserAccount;
  onSwitchUser: (userId: string) => void;
  onAddUser: (user: Omit<UserAccount, 'id'>, syncClassProfile?: boolean) => void;
  onDeleteUser: (userId: string) => void;
  onToggleSemesterLock: (semester: SemesterNumber) => void;
  onImportState: (nextState: AppState) => void;
}

export function AccessControlView({
  state,
  activeUser,
  onSwitchUser,
  onAddUser,
  onDeleteUser,
  onToggleSemesterLock,
  onImportState,
}: AccessControlViewProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [nip, setNip] = useState('');
  const [role, setRole] = useState<UserRole>('wali_kelas');
  const [assignedClassLevel, setAssignedClassLevel] = useState<ClassLevel>('I');
  const [assignedSubjects, setAssignedSubjects] = useState<SubjectCode[]>(['agama']);
  const [syncToClassMaster, setSyncToClassMaster] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  const isAdminSekolah = activeUser.role === 'admin_kepsek';

  const toggleSubjectSelection = (code: SubjectCode) => {
    setAssignedSubjects((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAddUser(
      {
        name: name.trim(),
        email: email.trim() || undefined,
        nip: nip.trim() || '-',
        role,
        assignedClassLevel: role === 'wali_kelas' ? assignedClassLevel : undefined,
        assignedSubjects: role === 'guru_mapel' ? assignedSubjects : undefined,
        active: true,
      },
      role === 'wali_kelas' && syncToClassMaster
    );
    setName('');
    setEmail('');
    setNip('');
    setFeedback(
      role === 'wali_kelas'
        ? `Akun Wali Kelas ${assignedClassLevel} berhasil ditambahkan oleh Admin Sekolah.`
        : 'Akun pengguna sekolah berhasil ditambahkan.'
    );
  };

  const handleRestoreFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const candidate: AppState = parsed?.data ?? parsed;
        if (
          !candidate ||
          !candidate.school ||
          !candidate.config ||
          !Array.isArray(candidate.students)
        ) {
          setFeedback('Format berkas backup JSON sekolah tidak valid.');
          return;
        }
        onImportState(candidate);
        setFeedback('Data sekolah berhasil dipulihkan dari berkas cadangan.');
      } catch {
        setFeedback('Gagal membaca berkas JSON. Pastikan berkas berasal dari KawanRapor.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Manajemen Pengguna Sekolah, Kunci Rapor & Backup
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Admin Sekolah berwenang menambah akun baru untuk Guru Kelas / Wali Kelas (Kelas I–VI)
          serta Guru Mata Pelajaran Khusus di {state.school.name}.
        </p>
      </div>

      {feedback && (
        <div className="flex items-center justify-between px-4 py-3 text-xs font-medium text-slate-900 bg-slate-100 border border-slate-300 rounded-lg">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-slate-500 hover:text-slate-900"
          >
            Tutup
          </button>
        </div>
      )}

      {/* User Directory & Add New Teacher/Wali Kelas Form */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Daftar Akun Pengguna {state.school.name} ({state.users.length} Akun)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Pendaftaran publik hanya untuk Admin Sekolah; akun Guru & Wali Kelas I–VI dikelola di
            sini oleh Admin Sekolah.
          </p>
        </div>

        <div className="divide-y divide-slate-200">
          {state.users.map((user) => {
            const isCurrent = user.id === state.activeUserId;
            return (
              <div
                key={user.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">{user.name}</span>
                    {isCurrent && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                        <Check className="w-3.5 h-3.5" /> Aktif
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {getRoleLabel(user.role)}
                    {user.role === 'wali_kelas' && user.assignedClassLevel
                      ? ` (Kelas ${user.assignedClassLevel})`
                      : ''}
                    {user.role === 'guru_mapel' && user.assignedSubjects?.length
                      ? ` · Mapel: ${user.assignedSubjects
                          .map(
                            (code) =>
                              state.subjects.find((s) => s.code === code)?.shortName ?? code
                          )
                          .join(', ')}`
                      : ''}
                    {' · '}NIP {user.nip}
                    {user.email ? ` · ${user.email}` : ''}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {!isCurrent && (
                    <button
                      type="button"
                      onClick={() => onSwitchUser(user.id)}
                      className="px-3.5 py-1.5 text-xs font-medium text-[#0F4C4C] bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
                    >
                      Gunakan Akun Ini
                    </button>
                  )}
                  {isAdminSekolah && !isCurrent && state.users.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteUser(user.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded-md"
                      title="Hapus akun pengguna"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Add Teacher / Wali Kelas I-VI (Admin Sekolah Only) */}
        {isAdminSekolah ? (
          <form
            onSubmit={handleCreateUser}
            className="p-6 bg-[#F6F7F5]/80 border-t border-slate-200 space-y-4"
          >
            <div>
              <div className="text-xs font-semibold text-[#0F4C4C]">
                Tambah Pengguna Baru Sekolah (Wewenang Admin Sekolah)
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Tambahkan akun Guru Kelas / Wali Kelas (Kelas I–VI) atau Guru Mata Pelajaran
                Khusus.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nama lengkap & gelar"
                className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email login guru (opsional)"
                className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
              />
              <input
                type="text"
                value={nip}
                onChange={(e) => setNip(e.target.value)}
                placeholder="NIP / NUPTK"
                className="px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md"
              />
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
              >
                <option value="wali_kelas">Guru Kelas / Wali Kelas (I–VI)</option>
                <option value="guru_mapel">Guru Mata Pelajaran Khusus</option>
                <option value="admin_kepsek">Admin Sekolah / Kepala Sekolah</option>
              </select>
            </div>

            {role === 'wali_kelas' && (
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-1">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-medium text-slate-700 whitespace-nowrap">
                    Tugas Kelas:
                  </label>
                  <select
                    value={assignedClassLevel}
                    onChange={(e) =>
                      setAssignedClassLevel(e.target.value as ClassLevel)
                    }
                    className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-md"
                  >
                    {CLASS_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        Kelas {lvl}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncToClassMaster}
                    onChange={(e) => setSyncToClassMaster(e.target.checked)}
                    className="rounded border-slate-300 text-[#0F4C4C]"
                  />
                  <span>
                    Otomatis perbarui Nama & NIP Wali Kelas {assignedClassLevel} di Data Master
                  </span>
                </label>
              </div>
            )}

            {role === 'guru_mapel' && (
              <div className="space-y-1.5">
                <div className="text-xs text-slate-600">
                  Pilih Mata Pelajaran yang Diampu:
                </div>
                <div className="flex flex-wrap gap-3">
                  {state.subjects.map((subj) => (
                    <label
                      key={subj.code}
                      className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={assignedSubjects.includes(subj.code)}
                        onChange={() => toggleSubjectSelection(subj.code)}
                        className="rounded border-slate-300 text-[#0F4C4C]"
                      />
                      <span>{subj.shortName}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F4C4C] rounded-md hover:bg-[#0B3B3B]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Akun Pengguna Sekolah</span>
            </button>
          </form>
        ) : (
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 text-xs text-slate-600">
            Hanya <strong>Admin Sekolah</strong> yang dapat menambahkan atau menghapus akun Guru
            Kelas (Wali Kelas I–VI) dan Guru Mata Pelajaran di sekolah ini.
          </div>
        )}
      </div>

      {/* Lock Report & School Backup Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Penguncian Data Rapor (Lock Report)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Khusus Admin Sekolah / Kepala Sekolah. Mengunci semester mencegah perubahan nilai
              setelah rapor dibagikan kepada orang tua.
            </p>
          </div>

          <div className="divide-y divide-slate-200 border border-slate-200 rounded-md">
            {([1, 2] as SemesterNumber[]).map((sem) => {
              const locked = state.config.lockedSemesters[sem];
              return (
                <div
                  key={sem}
                  className="px-4 py-3.5 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-medium text-slate-900">
                      Semester {sem} ({sem === 1 ? 'Ganjil' : 'Genap'})
                    </div>
                    <div
                      className={`text-xs ${
                        locked ? 'text-amber-700 font-medium' : 'text-emerald-700'
                      }`}
                    >
                      {locked ? 'Terkunci (Baca-saja & Cetak)' : 'Terbuka untuk pengisian'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!isAdminSekolah}
                    onClick={() => onToggleSemesterLock(sem)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border whitespace-nowrap disabled:opacity-50 ${
                      locked
                        ? 'text-amber-900 bg-amber-50 border-amber-300 hover:bg-amber-100'
                        : 'text-slate-700 bg-white border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {locked ? (
                      <>
                        <Unlock className="w-3.5 h-3.5" />
                        <span>Buka Kunci</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        <span>Kunci Rapor</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Pencadangan Data Sekolah ({state.school.name})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Unduh cadangan JSON khusus sekolah ini untuk arsip Semester 1 & Semester 2 seluruh
              Kelas I–VI.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                exportAppStateToJson(state);
                setFeedback('Berkas cadangan JSON sekolah berhasil diunduh.');
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0F4C4C] rounded-md hover:bg-[#0B3B3B]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh Cadangan Sekolah (JSON)</span>
            </button>

            {isAdminSekolah && (
              <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Pulihkan dari JSON</span>
                <input
                  type="file"
                  accept="application/json"
                  onChange={handleRestoreFile}
                  className="hidden"
                />
              </label>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
