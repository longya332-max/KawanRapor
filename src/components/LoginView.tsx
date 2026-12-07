import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  GraduationCap,
  HelpCircle,
  Home,
  KeyRound,
  LogIn,
  MessageCircle,
  Send,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { NewSchoolRegistrationInput } from '../data/defaults';
import { LoginRolePortal } from '../types/rapor';
import { TutWuriLogo } from './TutWuriLogo';

const WA_ADMIN_CHANNEL_URL =
  'https://www.whatsapp.com/channel/0029Vb9PPK7AInPqBMzg9X2Y';

interface LoginViewProps {
  onLogin: (
    username: string,
    password: string,
    portal: LoginRolePortal
  ) => string | null;
  onPublicRegisterSchoolAdmin?: (
    input: NewSchoolRegistrationInput
  ) => string | null;
  onBackToHome: () => void;
}

interface RoleOption {
  id: LoginRolePortal;
  title: string;
  subtitle: string;
  description: string;
  usernamePlaceholder: string;
  icon: typeof ShieldCheck;
}

type ForgotIssueType = 'Lupa Password' | 'Lupa Username' | 'Keduanya';

type ActiveSubView = 'login' | 'register_school_admin' | 'register_wa_redirect';

interface RegistrationFormState {
  schoolName: string;
  npsn: string;
  city: string;
  address: string;
  schoolYear: string;
  adminName: string;
  adminNip: string;
  adminEmail: string;
  adminPhone: string;
  adminUsername: string;
  adminPassword: string;
}

const INITIAL_REG_FORM: RegistrationFormState = {
  schoolName: '',
  npsn: '',
  city: '',
  address: '',
  schoolYear: '2025/2026',
  adminName: '',
  adminNip: '',
  adminEmail: '',
  adminPhone: '',
  adminUsername: '',
  adminPassword: '',
};

const ROLE_OPTIONS: RoleOption[] = [
  {
    id: 'super_admin',
    title: 'Admin Utama / Pengembang',
    subtitle: 'Pemilik & Pengembang Aplikasi',
    description:
      'Mengelola pendaftaran satuan pendidikan, akun Admin Sekolah, verifikasi status aktif, dan pencadangan global.',
    usernamePlaceholder: 'Contoh: admin',
    icon: ShieldCheck,
  },
  {
    id: 'school_admin',
    title: 'Admin Sekolah',
    subtitle: 'Kepala Sekolah / Operator Sekolah',
    description:
      'Mengelola Data Master sekolah, menambah akun Guru Wali Kelas I–VI, serta memantau laporan input seluruh wali kelas.',
    usernamePlaceholder: 'Contoh: admin.sdnoelii',
    icon: Building2,
  },
  {
    id: 'teacher',
    title: 'Guru / Wali Kelas',
    subtitle: 'Wali Kelas I sampai VI',
    description:
      'Khusus guru wali kelas untuk mengisi data siswa, nilai akademik, presensi, dan mencetak rapor pada kelas yang diampu.',
    usernamePlaceholder: 'Contoh: wali.kelas5',
    icon: GraduationCap,
  },
];

function openExternalLinkSafely(url: string) {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

export function LoginView({
  onLogin,
  onPublicRegisterSchoolAdmin,
  onBackToHome,
}: LoginViewProps) {
  const [selectedPortal, setSelectedPortal] = useState<LoginRolePortal | null>(null);
  const [subView, setSubView] = useState<ActiveSubView>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Registration form state (Admin Sekolah)
  const [regForm, setRegForm] = useState<RegistrationFormState>(INITIAL_REG_FORM);
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [regSummaryText, setRegSummaryText] = useState('');
  const [copiedRegSummary, setCopiedRegSummary] = useState(false);

  // Forgot Username / Password modal state (Admin Sekolah & Guru Wali Kelas)
  const [forgotModalOpen, setForgotModalOpen] = useState(false);
  const [forgotIssue, setForgotIssue] = useState<ForgotIssueType>('Lupa Password');
  const [forgotFullName, setForgotFullName] = useState('');
  const [forgotIdentity, setForgotIdentity] = useState('');
  const [forgotNotes, setForgotNotes] = useState('');
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [forgotSubmittedSummary, setForgotSubmittedSummary] = useState<string | null>(null);
  const [copiedForgotSummary, setCopiedForgotSummary] = useState(false);

  const activeRole = ROLE_OPTIONS.find((r) => r.id === selectedPortal) ?? null;

  const handleSelectPortal = (portal: LoginRolePortal) => {
    setSelectedPortal(portal);
    setSubView('login');
    setUsername('');
    setPassword('');
    setShowPassword(false);
    setErrorMessage(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPortal) return;
    const cleanUser = username.trim();
    if (!cleanUser || !password) {
      setErrorMessage('Masukkan username dan password Anda terlebih dahulu.');
      return;
    }
    const err = onLogin(cleanUser, password, selectedPortal);
    if (err) {
      setErrorMessage(err);
    } else {
      setErrorMessage(null);
    }
  };

  const handleOpenRegistration = () => {
    setRegForm(INITIAL_REG_FORM);
    setShowRegPassword(false);
    setRegError(null);
    setCopiedRegSummary(false);
    setSubView('register_school_admin');
  };

  const handleRegistrationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const schoolName = regForm.schoolName.trim();
    const npsn = regForm.npsn.trim();
    const city = regForm.city.trim();
    const address = regForm.address.trim();
    const adminName = regForm.adminName.trim();
    const adminEmail = regForm.adminEmail.trim();
    const adminPhone = regForm.adminPhone.trim();
    const cleanUsername = regForm.adminUsername.trim();

    if (!schoolName || !npsn) {
      setRegError('Nama satuan pendidikan dan NPSN wajib diisi.');
      return;
    }
    if (!city || !address) {
      setRegError('Kota/Kabupaten dan alamat sekolah wajib diisi.');
      return;
    }
    if (!adminName || !adminEmail || !adminPhone) {
      setRegError('Nama lengkap Admin Sekolah, email, dan nomor WhatsApp wajib diisi.');
      return;
    }
    if (cleanUsername.length < 4 || /\s/.test(cleanUsername)) {
      setRegError('Username login minimal 4 karakter dan tidak boleh mengandung spasi.');
      return;
    }
    if (regForm.adminPassword.length < 6) {
      setRegError('Password login minimal 6 karakter.');
      return;
    }

    if (onPublicRegisterSchoolAdmin) {
      const registrationError = onPublicRegisterSchoolAdmin({
        schoolName,
        npsn,
        address,
        city,
        schoolYear: regForm.schoolYear.trim() || '2025/2026',
        adminName,
        adminEmail,
        adminUsername: cleanUsername,
        adminPassword: regForm.adminPassword,
        adminPhone,
        adminNip: regForm.adminNip.trim(),
        status: 'Menunggu Verifikasi',
      });
      if (registrationError) {
        setRegError(registrationError);
        return;
      }
    }

    const summary = [
      'PENDAFTARAN ADMIN SEKOLAH - KAWANRAPOR',
      `Sekolah: ${schoolName} (NPSN: ${npsn})`,
      `Alamat: ${address}, ${city}`,
      `Tahun Pelajaran: ${regForm.schoolYear.trim() || '2025/2026'}`,
      `Nama Admin Sekolah: ${adminName}`,
      ...(regForm.adminNip.trim() ? [`NIP/NUPTK: ${regForm.adminNip.trim()}`] : []),
      `Email: ${adminEmail}`,
      `No. WhatsApp: ${adminPhone}`,
      `Username Login: ${cleanUsername}`,
    ].join('\n');

    setRegError(null);
    setRegSummaryText(summary);
    setCopiedRegSummary(false);
    setSubView('register_wa_redirect');
    openExternalLinkSafely(WA_ADMIN_CHANNEL_URL);
  };

  const handleOpenForgotModal = () => {
    setForgotIssue('Lupa Password');
    setForgotFullName('');
    setForgotIdentity('');
    setForgotNotes('');
    setForgotError(null);
    setForgotSubmittedSummary(null);
    setCopiedForgotSummary(false);
    setForgotModalOpen(true);
  };

  const handleCloseForgotModal = () => {
    setForgotModalOpen(false);
    setForgotError(null);
    setForgotSubmittedSummary(null);
  };

  const handleForgotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = forgotFullName.trim();
    if (!cleanName) {
      setForgotError('Nama Lengkap Anda wajib diisi.');
      return;
    }

    const portalLabel =
      selectedPortal === 'school_admin'
        ? 'Admin Sekolah'
        : selectedPortal === 'teacher'
          ? 'Guru / Wali Kelas'
          : 'Pengguna KawanRapor';

    const summaryLines = [
      'KONFIRMASI LUPA USERNAME / PASSWORD - KAWANRAPOR',
      `Peran Akun: ${portalLabel}`,
      `Jenis Kendala: ${forgotIssue}`,
      `Nama Lengkap: ${cleanName}`,
    ];
    if (forgotIdentity.trim()) {
      summaryLines.push(`NIP / Jabatan / Username: ${forgotIdentity.trim()}`);
    }
    if (forgotNotes.trim()) {
      summaryLines.push(`Catatan Tambahan: ${forgotNotes.trim()}`);
    }

    setForgotError(null);
    setForgotSubmittedSummary(summaryLines.join('\n'));
    setCopiedForgotSummary(false);
    openExternalLinkSafely(WA_ADMIN_CHANNEL_URL);
  };

  const handleCopyText = async (
    text: string,
    onCopied: (value: boolean) => void
  ) => {
    try {
      await navigator.clipboard.writeText(text);
      onCopied(true);
      window.setTimeout(() => onCopied(false), 2500);
    } catch {
      onCopied(false);
    }
  };

  const leftHeadline =
    subView === 'register_school_admin'
      ? 'Daftar sebagai Admin Sekolah KawanRapor.'
      : subView === 'register_wa_redirect'
        ? 'Lanjutkan konfirmasi pendaftaran ke WA Admin.'
        : activeRole
          ? `Masuk sebagai ${activeRole.title}.`
          : 'Pilih peran akses sebelum masuk ke sistem.';

  const leftDescription =
    subView === 'register_school_admin'
      ? 'Lengkapi identitas satuan pendidikan dan penanggung jawab Admin Sekolah. Setelah menekan Kirim, Anda akan diarahkan ke tautan WA Admin untuk aktivasi akun.'
      : subView === 'register_wa_redirect'
        ? 'Data pendaftaran Anda telah dicatat. Silakan buka saluran WA Admin KawanRapor untuk menyelesaikan verifikasi dan pengaktifan akun Admin Sekolah.'
        : activeRole
          ? activeRole.description
          : 'KawanRapor memisahkan ruang kerja secara tertib untuk Admin Utama / Pengembang, Admin Sekolah, serta Guru Wali Kelas I sampai VI sesuai kelas yang diampu.';

  return (
    <div className="min-h-screen bg-[#F6F7F5] text-slate-900 grid grid-cols-1 lg:grid-cols-12">
      {/* Left Brand Column (Deep Academic Pine) */}
      <div className="hidden lg:flex lg:col-span-5 bg-[#0C3838] text-teal-50 p-10 xl:p-14 flex-col justify-between border-r border-[#082929]">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-2.5 text-left"
          >
            <span className="w-9 h-9 rounded-lg bg-[#D97706] text-white flex items-center justify-center shrink-0">
              <ClipboardList className="w-5 h-5" />
            </span>
            <span
              className="text-xl font-bold tracking-tight text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              KawanRapor
            </span>
          </button>

          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-200 hover:text-white transition-colors whitespace-nowrap"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Home</span>
          </button>
        </div>

        <div className="space-y-6 my-auto py-12">
          <div className="w-14 h-14 rounded-xl bg-white p-2 flex items-center justify-center">
            <TutWuriLogo className="w-10 h-10" />
          </div>

          <div className="space-y-3">
            <div className="text-xs font-medium text-amber-300">
              Portal Masuk Terpadu · Kurikulum Merdeka SD
            </div>
            <h1
              className="text-3xl font-bold tracking-tight text-white leading-tight [text-wrap:balance]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {leftHeadline}
            </h1>
            <p className="text-sm text-teal-100/80 leading-relaxed max-w-md">
              {leftDescription}
            </p>
          </div>
        </div>

        <div className="pt-6 border-t border-white/10 text-xs text-teal-200/70">
          KawanRapor · Sistem Pengelolaan Rapor SD Semester 1 &amp; Semester 2
        </div>
      </div>

      {/* Right Column */}
      <div className="lg:col-span-7 flex flex-col justify-between p-6 sm:p-10">
        {/* Top Bar */}
        <div className="flex items-center justify-between lg:justify-end">
          <button
            type="button"
            onClick={onBackToHome}
            className="lg:hidden inline-flex items-center gap-2 text-left"
          >
            <span className="w-8 h-8 rounded-lg bg-[#0C3838] text-white flex items-center justify-center">
              <ClipboardList className="w-4 h-4 text-[#F59E0B]" />
            </span>
            <span
              className="text-base font-bold text-slate-900"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              KawanRapor
            </span>
          </button>

          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:border-[#0F4C4C]/40 hover:text-[#0F4C4C] transition-colors whitespace-nowrap"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Kembali ke Home</span>
          </button>
        </div>

        {/* Center Content */}
        <div className="w-full max-w-xl mx-auto my-auto py-8">
          {!activeRole ? (
            /* STEP 1: PILIH 3 ROLE MASUK */
            <div className="space-y-6">
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-[#0F4C4C]">
                  Langkah 1 dari 2 · Pilih Role Pengguna
                </div>
                <h2
                  className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Masuk ke Sistem Sebagai
                </h2>
                <p className="text-sm text-slate-600">
                  Pilih salah satu peran akun di bawah ini untuk melanjutkan ke halaman login.
                </p>
              </div>

              <div className="space-y-3">
                {ROLE_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => handleSelectPortal(option.id)}
                      className="w-full text-left bg-white border border-slate-200 hover:border-[#0F4C4C] rounded-xl p-5 transition-colors group flex items-start gap-4"
                    >
                      <div className="w-11 h-11 rounded-lg bg-[#E9F3F2] text-[#0F4C4C] group-hover:bg-[#0F4C4C] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-base font-bold text-slate-900 group-hover:text-[#0F4C4C] transition-colors">
                            {option.title}
                          </div>
                          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#0F4C4C] group-hover:translate-x-0.5 transition-all shrink-0" />
                        </div>
                        <div className="text-xs font-medium text-slate-500 mt-0.5">
                          {option.subtitle}
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed mt-2">
                          {option.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : subView === 'register_school_admin' ? (
            /* HALAMAN DAFTAR SEBAGAI ADMIN SEKOLAH */
            <div className="w-full max-w-xl mx-auto">
              <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSubView('login');
                      setRegError(null);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#0F4C4C] transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Kembali ke Login Admin Sekolah</span>
                  </button>

                  <div className="flex items-center gap-3 pt-1">
                    <div className="w-10 h-10 rounded-lg bg-[#E9F3F2] text-[#0F4C4C] flex items-center justify-center shrink-0">
                      <UserPlus className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-[#0F4C4C]">
                        Registrasi Akun Baru
                      </div>
                      <h2
                        className="text-xl font-bold tracking-tight text-slate-900"
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        Daftar sebagai Admin Sekolah
                      </h2>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Silakan lengkapi formulir pendaftaran satuan pendidikan dan akun Admin Sekolah
                    di bawah ini, lalu tekan tombol <strong className="text-slate-800">Kirim</strong>{' '}
                    untuk melanjutkan konfirmasi ke WA Admin.
                  </p>
                </div>

                {regError && (
                  <div
                    role="alert"
                    className="px-4 py-3 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg"
                  >
                    {regError}
                  </div>
                )}

                <form onSubmit={handleRegistrationSubmit} className="space-y-5">
                  {/* Bagian 1: Identitas Sekolah */}
                  <div className="space-y-3">
                    <div className="text-xs font-semibold text-[#0F4C4C] border-b border-slate-200 pb-1.5">
                      01. Identitas Satuan Pendidikan
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="sm:col-span-2">
                        <label
                          htmlFor="reg-school-name"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Nama Satuan Pendidikan <span className="text-rose-600">*</span>
                        </label>
                        <input
                          id="reg-school-name"
                          type="text"
                          required
                          value={regForm.schoolName}
                          onChange={(e) =>
                            setRegForm({ ...regForm, schoolName: e.target.value })
                          }
                          placeholder="Contoh: UPTD SD Negeri 2 Baumata"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="reg-npsn"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          NPSN <span className="text-rose-600">*</span>
                        </label>
                        <input
                          id="reg-npsn"
                          type="text"
                          required
                          value={regForm.npsn}
                          onChange={(e) =>
                            setRegForm({
                              ...regForm,
                              npsn: e.target.value.replace(/\D/g, '').slice(0, 10),
                            })
                          }
                          placeholder="Contoh: 50300891"
                          className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="reg-city"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Kota / Kabupaten <span className="text-rose-600">*</span>
                        </label>
                        <input
                          id="reg-city"
                          type="text"
                          required
                          value={regForm.city}
                          onChange={(e) =>
                            setRegForm({ ...regForm, city: e.target.value })
                          }
                          placeholder="Contoh: Kupang"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label
                          htmlFor="reg-address"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Alamat Lengkap Sekolah <span className="text-rose-600">*</span>
                        </label>
                        <input
                          id="reg-address"
                          type="text"
                          required
                          value={regForm.address}
                          onChange={(e) =>
                            setRegForm({ ...regForm, address: e.target.value })
                          }
                          placeholder="Jl. Raya Pendidikan No. 12"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Bagian 2: Data Admin Sekolah */}
                  <div className="space-y-3">
                    <div className="text-xs font-semibold text-[#0F4C4C] border-b border-slate-200 pb-1.5">
                      02. Data Penanggung Jawab &amp; Akun Login Admin Sekolah
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label
                          htmlFor="reg-admin-name"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Nama Lengkap Admin &amp; Gelar <span className="text-rose-600">*</span>
                        </label>
                        <input
                          id="reg-admin-name"
                          type="text"
                          required
                          value={regForm.adminName}
                          onChange={(e) =>
                            setRegForm({ ...regForm, adminName: e.target.value })
                          }
                          placeholder="Contoh: Drs. Andreas Kolo"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="reg-admin-nip"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          NIP / NUPTK (Opsional)
                        </label>
                        <input
                          id="reg-admin-nip"
                          type="text"
                          value={regForm.adminNip}
                          onChange={(e) =>
                            setRegForm({ ...regForm, adminNip: e.target.value })
                          }
                          placeholder="19760812 200312 1 002"
                          className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="reg-admin-email"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Email Aktif <span className="text-rose-600">*</span>
                        </label>
                        <input
                          id="reg-admin-email"
                          type="email"
                          required
                          value={regForm.adminEmail}
                          onChange={(e) =>
                            setRegForm({ ...regForm, adminEmail: e.target.value })
                          }
                          placeholder="admin@sekolah.sch.id"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="reg-admin-phone"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Nomor WhatsApp <span className="text-rose-600">*</span>
                        </label>
                        <input
                          id="reg-admin-phone"
                          type="text"
                          required
                          value={regForm.adminPhone}
                          onChange={(e) =>
                            setRegForm({ ...regForm, adminPhone: e.target.value })
                          }
                          placeholder="0812-xxxx-xxxx"
                          className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="reg-admin-username"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Username Login Diinginkan <span className="text-rose-600">*</span>
                        </label>
                        <input
                          id="reg-admin-username"
                          type="text"
                          required
                          autoComplete="off"
                          value={regForm.adminUsername}
                          onChange={(e) =>
                            setRegForm({
                              ...regForm,
                              adminUsername: e.target.value.replace(/\s+/g, ''),
                            })
                          }
                          placeholder="admin.sdn2baumata"
                          className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="reg-admin-password"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Password Login <span className="text-rose-600">*</span>
                        </label>
                        <div className="relative">
                          <input
                            id="reg-admin-password"
                            type={showRegPassword ? 'text' : 'password'}
                            required
                            autoComplete="new-password"
                            value={regForm.adminPassword}
                            onChange={(e) =>
                              setRegForm({ ...regForm, adminPassword: e.target.value })
                            }
                            placeholder="Minimal 6 karakter"
                            className="w-full pl-3 pr-10 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowRegPassword((prev) => !prev)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                            title={showRegPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                            aria-label={showRegPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                          >
                            {showRegPassword ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-200 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setSubView('login')}
                      className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-[#0F4C4C] rounded-lg hover:bg-[#0B3B3B] transition-colors"
                    >
                      <Send className="w-4 h-4 shrink-0" />
                      <span>Kirim</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          ) : subView === 'register_wa_redirect' ? (
            /* HALAMAN LINK WA ADMIN SETELAH KIRIM PENDAFTARAN */
            <div className="w-full max-w-lg mx-auto">
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-6 py-5 bg-[#0C3838] text-white flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold tracking-tight">
                      Pendaftaran Admin Sekolah Terkirim
                    </h2>
                    <p className="text-xs text-teal-100/85 mt-0.5">
                      Lanjutkan ke Link WA Admin KawanRapor untuk verifikasi &amp; aktivasi akun.
                    </p>
                  </div>
                </div>

                <div className="p-6 space-y-5">
                  <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900">
                      <MessageCircle className="w-4 h-4 text-emerald-700 shrink-0" />
                      <span>Link WA Admin KawanRapor</span>
                    </div>
                    <div className="text-xs font-mono text-emerald-800 break-all bg-white/80 border border-emerald-200 rounded-md px-3 py-2">
                      {WA_ADMIN_CHANNEL_URL}
                    </div>
                    <a
                      href={WA_ADMIN_CHANNEL_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors"
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      <span>Buka Link WA Admin</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  </div>

                  {regSummaryText && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-700">
                          Ringkasan Data Pendaftaran
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyText(regSummaryText, setCopiedRegSummary)
                          }
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F4C4C] hover:underline"
                        >
                          {copiedRegSummary ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                              <span className="text-emerald-700">Tersalin</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Salin Ringkasan</span>
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="text-xs font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3.5 whitespace-pre-wrap leading-relaxed">
                        {regSummaryText}
                      </pre>
                    </div>
                  )}

                  <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setSubView('login')}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0F4C4C]"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Kembali ke Login Admin Sekolah</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* STEP 2: FORM LOGIN SESUAI ROLE TERPILIH */
            <div className="w-full max-w-md mx-auto">
              <div className="bg-white border border-slate-200 rounded-xl p-7 sm:p-8 space-y-6">
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPortal(null);
                      setSubView('login');
                      setErrorMessage(null);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#0F4C4C] transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Ganti Role Masuk</span>
                  </button>

                  <div className="flex items-center gap-3 pt-1">
                    <div className="w-10 h-10 rounded-lg bg-[#E9F3F2] text-[#0F4C4C] flex items-center justify-center shrink-0">
                      <activeRole.icon className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-[#0F4C4C]">
                        Langkah 2 dari 2 · Login {activeRole.title}
                      </div>
                      <h2
                        className="text-xl font-bold tracking-tight text-slate-900"
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        {activeRole.title}
                      </h2>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    Masukkan Username dan Password akun{' '}
                    <strong className="text-slate-800">{activeRole.title}</strong> Anda.
                  </p>
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="px-4 py-3 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg"
                  >
                    {errorMessage}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="login-username"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Username
                    </label>
                    <input
                      id="login-username"
                      type="text"
                      required
                      autoFocus
                      autoComplete="username"
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder={activeRole.usernamePlaceholder}
                      className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label
                        htmlFor="login-password"
                        className="block text-xs font-medium text-slate-700"
                      >
                        Password
                      </label>
                      {(selectedPortal === 'school_admin' ||
                        selectedPortal === 'teacher') && (
                        <button
                          type="button"
                          onClick={handleOpenForgotModal}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#4338CA] hover:text-[#312E81] hover:underline"
                        >
                          <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>Lupa Username / Password?</span>
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (errorMessage) setErrorMessage(null);
                        }}
                        placeholder="Masukkan password"
                        className="w-full pl-3.5 pr-10 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700"
                        title={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                        aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F4C4C] rounded-lg hover:bg-[#0B3B3B] transition-colors mt-2"
                  >
                    <LogIn className="w-4 h-4 shrink-0" />
                    <span>Login sebagai {activeRole.title}</span>
                  </button>
                </form>

                {/* Tombol Registrasi Khusus Admin Sekolah */}
                {selectedPortal === 'school_admin' && (
                  <div className="p-4 rounded-lg bg-[#F6F7F5] border border-slate-200 space-y-2.5">
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Belum punya akun Admin Sekolah? Silakan daftarkan sekolah Anda terlebih
                      dahulu.
                    </p>
                    <button
                      type="button"
                      onClick={handleOpenRegistration}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0F4C4C] bg-white border border-[#0F4C4C]/35 hover:border-[#0F4C4C] hover:bg-[#E9F3F2] rounded-lg transition-colors"
                    >
                      <UserPlus className="w-4 h-4 shrink-0" />
                      <span>Belum punya akun? Silahkan daftar sebagai Admin Sekolah</span>
                    </button>
                  </div>
                )}

                <div className="pt-4 border-t border-slate-200 text-xs text-slate-500 leading-relaxed space-y-2">
                  {selectedPortal === 'super_admin' && (
                    <span>
                      Khusus pemilik &amp; pengembang aplikasi KawanRapor.
                    </span>
                  )}
                  {selectedPortal === 'school_admin' && (
                    <span>
                      Gunakan akun Admin Sekolah yang didaftarkan oleh Admin Utama. Jika lupa
                      username atau password, klik{' '}
                      <button
                        type="button"
                        onClick={handleOpenForgotModal}
                        className="font-semibold text-[#4338CA] hover:underline"
                      >
                        Lupa Username / Password
                      </button>
                      .
                    </span>
                  )}
                  {selectedPortal === 'teacher' && (
                    <span>
                      Gunakan akun Guru Wali Kelas yang dibuat oleh Admin Sekolah pada menu{' '}
                      <strong className="text-slate-700">Data User</strong>. Jika lupa
                      username atau password, klik{' '}
                      <button
                        type="button"
                        onClick={handleOpenForgotModal}
                        className="font-semibold text-[#4338CA] hover:underline"
                      >
                        Lupa Username / Password
                      </button>
                      .
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="text-center lg:text-right text-xs text-slate-400">
          KawanRapor · Portal Administrasi Rapor SD
        </div>
      </div>

      {/* MODAL LUPA USERNAME / PASSWORD (BERLAKU UNTUK ADMIN SEKOLAH & GURU WALI KELAS) */}
      {forgotModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="forgot-modal-title"
        >
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200/80">
            {/* Indigo Header matching uploaded design */}
            <div className="bg-gradient-to-r from-[#312E81] via-[#3730A3] to-[#4338CA] px-6 py-5 flex items-center justify-between gap-4 text-white">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-full bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                  <KeyRound className="w-5 h-5 text-white" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="forgot-modal-title"
                    className="text-base sm:text-lg font-extrabold tracking-wide uppercase leading-tight"
                  >
                    LUPA USERNAME / PASSWORD
                  </h2>
                  <p className="text-xs text-indigo-100/90 mt-0.5">
                    Konfirmasi pemberitahuan ke Admin
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCloseForgotModal}
                className="p-1.5 text-indigo-100/80 hover:text-white hover:bg-white/10 rounded-lg transition-colors shrink-0"
                aria-label="Tutup jendela"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            {forgotSubmittedSummary ? (
              <div className="p-6 space-y-5">
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-bold text-emerald-900">
                        Konfirmasi Siap Dikirim ke WA Admin
                      </div>
                      <p className="text-xs text-emerald-800/90 mt-0.5 leading-relaxed">
                        Silakan lanjutkan ke saluran WA Admin melalui tautan resmi di bawah ini
                        agar Admin dapat membantu mengecek atau mereset akun Anda.
                      </p>
                    </div>
                  </div>

                  <div className="text-xs font-mono text-emerald-900 break-all bg-white border border-emerald-200 rounded-lg px-3 py-2">
                    {WA_ADMIN_CHANNEL_URL}
                  </div>

                  <a
                    href={WA_ADMIN_CHANNEL_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>BUKA WA ADMIN SEKARANG</span>
                    <ExternalLink className="w-4 h-4 shrink-0" />
                  </a>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700">
                      Ringkasan Konfirmasi Anda
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyText(
                          forgotSubmittedSummary,
                          setCopiedForgotSummary
                        )
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4338CA] hover:underline"
                    >
                      {copiedForgotSummary ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-700">Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Salin Pesan</span>
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="text-xs font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded-xl p-3.5 whitespace-pre-wrap leading-relaxed">
                    {forgotSubmittedSummary}
                  </pre>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={handleCloseForgotModal}
                    className="px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
                  >
                    Tutup &amp; Kembali ke Login
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleForgotSubmit} className="p-6 space-y-5">
                <p className="text-sm text-slate-600 leading-relaxed">
                  Kirim pemberitahuan konfirmasi ke Admin agar Username atau Password Anda dapat
                  dibantu cek/reset.
                </p>

                {forgotError && (
                  <div
                    role="alert"
                    className="px-4 py-2.5 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-xl"
                  >
                    {forgotError}
                  </div>
                )}

                {/* Jenis Kendala */}
                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-800">Jenis Kendala</div>
                  <div className="grid grid-cols-3 gap-2.5">
                    {(['Lupa Password', 'Lupa Username', 'Keduanya'] as ForgotIssueType[]).map(
                      (issue) => {
                        const isActive = forgotIssue === issue;
                        return (
                          <button
                            key={issue}
                            type="button"
                            onClick={() => setForgotIssue(issue)}
                            className={`px-3 py-2.5 text-xs sm:text-sm font-semibold rounded-xl border transition-all text-center ${
                              isActive
                                ? 'bg-[#4F46E5] border-[#4F46E5] text-white shadow-sm'
                                : 'bg-slate-50/70 border-slate-200 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40'
                            }`}
                          >
                            {issue}
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>

                {/* Nama Lengkap Anda * */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="forgot-fullname"
                    className="block text-xs font-bold text-slate-800"
                  >
                    Nama Lengkap Anda <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="forgot-fullname"
                    type="text"
                    required
                    autoFocus
                    value={forgotFullName}
                    onChange={(e) => {
                      setForgotFullName(e.target.value);
                      if (forgotError) setForgotError(null);
                    }}
                    placeholder="Masukkan nama lengkap sesuai akun"
                    className="w-full px-4 py-3 text-sm bg-white border border-slate-300 rounded-xl placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/25 focus:border-[#4F46E5]"
                  />
                </div>

                {/* NIP / Jabatan / Username yang Diingat (Opsional) */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="forgot-identity"
                    className="block text-xs font-bold text-slate-800"
                  >
                    NIP / Jabatan / Username yang Diingat (Opsional)
                  </label>
                  <input
                    id="forgot-identity"
                    type="text"
                    value={forgotIdentity}
                    onChange={(e) => setForgotIdentity(e.target.value)}
                    placeholder={
                      selectedPortal === 'school_admin'
                        ? 'Contoh: 19760812... atau Admin SD Negeri Oelii'
                        : 'Contoh: 19820805... atau Guru PJOK'
                    }
                    className="w-full px-4 py-3 text-sm bg-white border border-slate-300 rounded-xl placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/25 focus:border-[#4F46E5]"
                  />
                </div>

                {/* Catatan Tambahan (Opsional) */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="forgot-notes"
                    className="block text-xs font-bold text-slate-800"
                  >
                    Catatan Tambahan (Opsional)
                  </label>
                  <input
                    id="forgot-notes"
                    type="text"
                    value={forgotNotes}
                    onChange={(e) => setForgotNotes(e.target.value)}
                    placeholder="Contoh: Mohon bantu reset password saya"
                    className="w-full px-4 py-3 text-sm bg-white border border-slate-300 rounded-xl placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/25 focus:border-[#4F46E5]"
                  />
                </div>

                {/* Action Footer */}
                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleCloseForgotModal}
                    className="px-5 py-3 text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors shrink-0"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold tracking-wide uppercase text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl shadow-sm transition-colors"
                  >
                    <Send className="w-4 h-4 shrink-0" />
                    <span>KIRIM KONFIRMASI KE ADMIN</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
