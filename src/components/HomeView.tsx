import { useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  BookOpenCheck,
  Building2,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Cloud,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  HeartPulse,
  HelpCircle,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogIn,
  LogOut,
  Mail,
  Printer,
  RefreshCw,
  Scale,
  Settings2,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { TutWuriLogo } from './TutWuriLogo';

interface HomeViewProps {
  onGoToLogin: () => void;
  onOpenHelp: () => void;
  onTriggerUpdate: () => void;
  appVersion?: string;
  onResumeSystem?: () => void;
  onLogout?: () => void;
  activeSessionSummary?: {
    name: string;
    roleLabel: string;
  } | null;
  registeredSchoolsCount: number;
}

type CurriculumTab = 'regulasi' | 'dimensi' | 'fase';

const KEPKA_PDF_URL =
  '/assets/aistudio/Salinan_Kepka_BKPDM_No._020_Tahun_2026_tentang_Perubahan_atas_Keputusan_Kepala_BSKAP_Kemendikdasmen_No._046_H_KR_2025_59827874.pdf';

const EIGHT_GRADUATE_DIMENSIONS = [
  {
    number: '01',
    title: 'Keimanan & Ketakwaan',
    desc: 'Berakhlak mulia, moderat, dan mengamalkan ajaran agama sesuai keyakinan.',
  },
  {
    number: '02',
    title: 'Kewargaan',
    desc: 'Cinta tanah air, menghargai keberagaman, dan berperan aktif di lingkungan.',
  },
  {
    number: '03',
    title: 'Penalaran Kritis',
    desc: 'Menganalisis informasi secara objektif dan memecahkan masalah belajar.',
  },
  {
    number: '04',
    title: 'Kreativitas',
    desc: 'Menghasilkan gagasan dan karya orisinal dalam pembelajaran maupun proyek.',
  },
  {
    number: '05',
    title: 'Kolaborasi',
    desc: 'Bekerja sama secara santun, peduli, dan gotong royong bersama teman.',
  },
  {
    number: '06',
    title: 'Kemandirian',
    desc: 'Bertanggung jawab atas proses belajar, perlengkapan, dan tugas harian.',
  },
  {
    number: '07',
    title: 'Kesehatan',
    desc: 'Menjaga kebugaran jasmani, higienitas diri, dan keseimbangan jiwa-raga.',
  },
  {
    number: '08',
    title: 'Komunikasi',
    desc: 'Menyampaikan ide secara jelas, santun, dan mendengarkan dengan empati.',
  },
];

const RELIGIONS_COVERED = [
  'Pendidikan Agama Islam',
  'Pendidikan Agama Kristen',
  'Pendidikan Agama Katolik',
  'Pendidikan Agama Hindu',
  'Pendidikan Agama Buddha',
  'Pendidikan Agama Khonghucu',
];

const PHASE_MAPPINGS = [
  {
    phase: 'Fase A',
    classes: 'Kelas I & Kelas II',
    focus:
      'Penguatan fondasi literasi, numerasi dasar, pembiasaan akhlak mulia, dan pengenalan Kurikulum Berbasis Cinta (KBC) secara konkret serta menggembirakan.',
  },
  {
    phase: 'Fase B',
    classes: 'Kelas III & Kelas IV',
    focus:
      'Pengembangan penalaran, pemahaman IPAS awal, kolaborasi proyek kokurikuler P5 & KBC, serta penyusunan narasi capaian kompetensi berbasis TP.',
  },
  {
    phase: 'Fase C',
    classes: 'Kelas V & Kelas VI',
    focus:
      'Pembelajaran mendalam (berkesadaran, bermakna, menggembirakan), kemandirian belajar, evaluasi ketuntasan akhir, dan pengesahan kelulusan jenjang SD.',
  },
];

export function HomeView({
  onGoToLogin,
  onOpenHelp,
  onTriggerUpdate,
  appVersion = '2.6.0',
  onResumeSystem,
  onLogout,
  activeSessionSummary,
  registeredSchoolsCount,
}: HomeViewProps) {
  const [activeCurriculumTab, setActiveCurriculumTab] =
    useState<CurriculumTab>('regulasi');

  const isLoggedIn = Boolean(activeSessionSummary && onResumeSystem);

  const handlePrimaryAction = () => {
    if (isLoggedIn && onResumeSystem) {
      onResumeSystem();
    } else {
      onGoToLogin();
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F5] text-slate-900 flex flex-col">
      {/* Top Navigation Bar — Strict 3-Zone Contract */}
      <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#beranda"
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <span className="w-8 h-8 rounded-lg bg-[#0F4C4C] text-white flex items-center justify-center shrink-0">
              <ClipboardList className="w-4 h-4 text-amber-300" />
            </span>
            <span
              className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              KawanRapor
            </span>
          </a>

          {/* Zone 2: 4 Clean Single-Line Text Links */}
          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#kurikulum"
              className="hover:text-[#0F4C4C] transition-colors whitespace-nowrap shrink-0"
            >
              Kurikulum 2026
            </a>
            <a
              href="#fitur"
              className="hover:text-[#0F4C4C] transition-colors whitespace-nowrap shrink-0"
            >
              Fitur Terbaru
            </a>
            <a
              href="#peran"
              className="hover:text-[#0F4C4C] transition-colors whitespace-nowrap shrink-0"
            >
              Peran Pengguna
            </a>
            <a
              href="#alur"
              className="hover:text-[#0F4C4C] transition-colors whitespace-nowrap shrink-0"
            >
              Alur Kerja
            </a>
            <a
              href="#pengembang"
              className="hover:text-[#0F4C4C] transition-colors whitespace-nowrap shrink-0"
            >
              Pengembang
            </a>
          </nav>

          {/* Zone 3: Help, Update, and Primary CTA Action */}
          <div className="shrink-0 flex items-center gap-2">
            <button
              type="button"
              onClick={onTriggerUpdate}
              title={`Cek dan terapkan pembaruan terbaru dari Admin Utama (Versi saat ini v${appVersion})`}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F4C4C] bg-[#E9F3F2] hover:bg-[#d8ebe9] border border-[#0F4C4C]/20 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5 shrink-0" />
              <span>Update</span>
            </button>
            <button
              type="button"
              onClick={onOpenHelp}
              title="Bantuan & pertanyaan langsung ke email Admin (longya332@gmail.com)"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <HelpCircle className="w-3.5 h-3.5 shrink-0 text-[#0F4C4C]" />
              <span>Help</span>
            </button>
            {isLoggedIn && onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-red-700 bg-white border border-slate-200 hover:border-red-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            )}
            <button
              type="button"
              onClick={handlePrimaryAction}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C4C] rounded-lg hover:bg-[#0B3B3B] transition-colors whitespace-nowrap shrink-0"
            >
              {isLoggedIn ? (
                <>
                  <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
                  <span>Kembali ke Sistem</span>
                </>
              ) : (
                <>
                  <LogIn className="w-3.5 h-3.5 shrink-0" />
                  <span>Login</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Section 1: Vibrant Institutional Hero */}
        <section
          id="beranda"
          className="bg-gradient-to-br from-[#082D2E] via-[#0F4C4C] to-[#125B54] text-white border-b border-[#0B3939]"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-12 sm:pt-16 pb-14 sm:pb-18 space-y-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
              {/* Left Column: Primary Proposition */}
              <div className="lg:col-span-7 flex flex-col justify-between space-y-8">
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-teal-100/90">
                    <span className="text-amber-300 font-semibold">
                      Rapor Digital SD Kurikulum Merdeka
                    </span>
                    <span aria-hidden="true" className="text-teal-300/60">
                      ·
                    </span>
                    <span>Kepka BKPDM No. 020 Tahun 2026</span>
                    <span aria-hidden="true" className="text-teal-300/60">
                      ·
                    </span>
                    <span>Semester 1 &amp; 2</span>
                  </div>

                  <h1
                    className="font-bold tracking-tight text-white leading-[1.12] [text-wrap:balance]"
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: 'clamp(2.2rem, 4vw, 3.45rem)',
                    }}
                  >
                    Susun rapor SD lebih cepat, akurat, dan selaras regulasi 2026.
                  </h1>

                  <p className="text-base text-teal-50/90 leading-relaxed max-w-2xl">
                    KawanRapor menyatukan seluruh administrasi rapor Sekolah Dasar dalam satu
                    ruang kerja terpadu—mulai dari generate rekap nilai otomatis hingga 30
                    siswa, asesmen kokurikuler KBC &amp; P5 berbasis format Word resmi,
                    pemantauan aspek fisik, presensi &amp; catatan wali kelas, hingga cetak
                    rapor A4 ber-watermark logo sekolah dan arsip link Google Drive.
                  </p>
                </div>

                <div className="space-y-3.5 pt-2">
                  {isLoggedIn && activeSessionSummary && (
                    <div className="text-xs text-teal-100">
                      Sesi login aktif:{' '}
                      <strong className="text-white font-semibold">
                        {activeSessionSummary.name}
                      </strong>{' '}
                      <span className="text-teal-200/85">
                        ({activeSessionSummary.roleLabel})
                      </span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                    <button
                      type="button"
                      onClick={handlePrimaryAction}
                      className="inline-flex items-center gap-2.5 px-6 py-3.5 text-sm font-semibold text-[#082D2E] bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <span>
                        {isLoggedIn ? 'Kembali ke Sistem' : 'Login Masuk ke Sistem'}
                      </span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </button>

                    <a
                      href="#kurikulum"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-50 hover:text-amber-200 underline-offset-4 hover:underline whitespace-nowrap transition-colors"
                    >
                      <Scale className="w-4 h-4 shrink-0 text-amber-300" />
                      <span>Lihat Kesesuaian Kepka No. 020/2026</span>
                    </a>
                  </div>
                </div>
              </div>

              {/* Right Column: Crisp White Institutional Compliance Card */}
              <div className="lg:col-span-5">
                <div className="h-full bg-white text-slate-900 rounded-xl p-6 sm:p-7 flex flex-col justify-between border border-teal-900/20 shadow-xl">
                  <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-200">
                    <div>
                      <div className="text-xs font-semibold text-[#D97706]">
                        Pembaruan Terkini KawanRapor
                      </div>
                      <h2
                        className="text-lg font-bold text-slate-900 mt-1 tracking-tight"
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        Standar Rapor A4 &amp; Kurikulum 2026
                      </h2>
                    </div>
                    <div className="w-11 h-11 rounded-xl bg-teal-50 border border-teal-100 p-1.5 flex items-center justify-center shrink-0">
                      <TutWuriLogo className="w-8 h-8" />
                    </div>
                  </div>

                  <div className="py-5 space-y-3.5 text-xs">
                    <div className="flex items-start gap-3 pb-3 border-b border-slate-100">
                      <span className="w-7 h-7 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                        <Scale className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900">
                          Kepka BKPDM No. 020 Tahun 2026
                        </div>
                        <div className="text-slate-600 mt-0.5">
                          Perubahan atas Kepka BSKAP No. 046/H/KR/2025 (6 Agama &amp; 8 Dimensi)
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 pb-3 border-b border-slate-100">
                      <span className="w-7 h-7 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900">
                          Generate Massal Hingga 30 Siswa
                        </div>
                        <div className="text-slate-600 mt-0.5">
                          Formatif, PTS, PAS, NA, Predikat &amp; Deskripsi otomatis walau NIS/NISN kosong
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 pb-3 border-b border-slate-100">
                      <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                        <Award className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900">
                          Kokurikuler Word (.docx) &amp; Aspek Fisik
                        </div>
                        <div className="text-slate-600 mt-0.5">
                          Format resmi 9 kolom KBC/P5 &amp; tabel Kesehatan Fisik masuk langsung ke Rapor A4
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                        <Cloud className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900">
                          Watermark Logo &amp; Arsip Link Cloud
                        </div>
                        <div className="text-slate-600 mt-0.5">
                          Logo sekolah menjadi watermark di setiap halaman + Filter Link Unduh Rapor Admin
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
                    <span>Siap cetak satuan atau massal 1 kelas</span>
                    <span className="font-mono tabular-nums text-[#0F4C4C] font-semibold">
                      A4 · 2 Halaman
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Quantitative Proof Strip — Full Width Row Below Hero Split */}
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[#F6F7F5] border border-slate-200 rounded-xl p-5 flex items-start gap-3.5">
                <span className="w-10 h-10 rounded-lg bg-teal-100/80 text-[#0F4C4C] flex items-center justify-center shrink-0">
                  <GraduationCap className="w-5 h-5" />
                </span>
                <div>
                  <div className="text-xs font-medium text-slate-500">Cakupan Jenjang</div>
                  <div className="mt-1 text-xl font-bold text-slate-900 font-mono tabular-nums">
                    Kelas I – VI
                  </div>
                  <div className="mt-0.5 text-xs text-slate-600">
                    Fase A, B, C · Sem 1 &amp; 2
                  </div>
                </div>
              </div>

              <div className="bg-[#F6F7F5] border border-slate-200 rounded-xl p-5 flex items-start gap-3.5">
                <span className="w-10 h-10 rounded-lg bg-amber-100/80 text-amber-700 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </span>
                <div>
                  <div className="text-xs font-medium text-slate-500">Generate Massal</div>
                  <div className="mt-1 text-xl font-bold text-slate-900 font-mono tabular-nums">
                    30 Siswa
                  </div>
                  <div className="mt-0.5 text-xs text-slate-600">
                    Nilai, Kokurikuler &amp; Presensi
                  </div>
                </div>
              </div>

              <div className="bg-[#F6F7F5] border border-slate-200 rounded-xl p-5 flex items-start gap-3.5">
                <span className="w-10 h-10 rounded-lg bg-emerald-100/80 text-emerald-700 flex items-center justify-center shrink-0">
                  <BookOpen className="w-5 h-5" />
                </span>
                <div>
                  <div className="text-xs font-medium text-slate-500">Kurikulum 2026</div>
                  <div className="mt-1 text-xl font-bold text-slate-900 font-mono tabular-nums">
                    8 Dimensi
                  </div>
                  <div className="mt-0.5 text-xs text-slate-600">
                    6 Agama &amp; Profil Lulusan
                  </div>
                </div>
              </div>

              <div className="bg-[#F6F7F5] border border-slate-200 rounded-xl p-5 flex items-start gap-3.5">
                <span className="w-10 h-10 rounded-lg bg-blue-100/80 text-blue-700 flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5" />
                </span>
                <div>
                  <div className="text-xs font-medium text-slate-500">Sekolah Terdaftar</div>
                  <div className="mt-1 text-xl font-bold text-slate-900 font-mono tabular-nums">
                    {registeredSchoolsCount} Sekolah
                  </div>
                  <div className="mt-0.5 text-xs text-slate-600">
                    Multi-tenant · 3 Peran Akun
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Kesesuaian Kurikulum Merdeka Terbaru (Kepka BKPDM No. 020 Tahun 2026) */}
        <section id="kurikulum" className="py-16 sm:py-20 border-b border-slate-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-8 space-y-10">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-3xl space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#D97706]">
                  <Scale className="w-4 h-4 shrink-0" />
                  <span>Landasan Regulasi &amp; Kesesuaian Nilai Siswa</span>
                </div>
                <h2
                  className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Penilaian siswa telah disesuaikan dengan Kurikulum Merdeka terbaru tahun 2026.
                </h2>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                  Seluruh pengolahan nilai, predikat, deskripsi capaian kompetensi, serta
                  asesmen kokurikuler pada KawanRapor mengacu pada{' '}
                  <strong className="text-slate-900 font-semibold">
                    Salinan Keputusan Kepala BKPDM Kemendikdasmen Nomor 020 Tahun 2026
                  </strong>{' '}
                  tentang Perubahan atas{' '}
                  <strong className="text-slate-900 font-semibold">
                    Keputusan Kepala BSKAP Kemendikdasmen Nomor 046/H/KR/2025
                  </strong>{' '}
                  tentang Capaian Pembelajaran pada PAUD, Jenjang Pendidikan Dasar, dan
                  Jenjang Pendidikan Menengah.
                </p>
              </div>

              <div className="shrink-0">
                <a
                  href={KEPKA_PDF_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0F4C4C] hover:bg-[#0B3B3B] rounded-lg transition-colors whitespace-nowrap"
                >
                  <FileText className="w-4 h-4 shrink-0 text-amber-300" />
                  <span>Buka Salinan Kepka No. 020/2026 (PDF)</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-80" />
                </a>
              </div>
            </div>

            {/* Interactive Segmented Control for Curriculum Details */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 sm:px-7 py-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="text-xs text-slate-600">
                  <span className="font-semibold text-slate-900">
                    Kepka BKPDM No. 020 Tahun 2026
                  </span>
                  <span aria-hidden="true" className="mx-2 text-slate-300">
                    ·
                  </span>
                  <span>Ditetapkan di Jakarta, 11 Juni 2026</span>
                  <span aria-hidden="true" className="mx-2 text-slate-300">
                    ·
                  </span>
                  <span>Kepala BKPDM: Toni Toharudin</span>
                </div>

                <div
                  role="tablist"
                  aria-label="Rincian Kurikulum Merdeka 2026"
                  className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start sm:self-auto"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeCurriculumTab === 'regulasi'}
                    onClick={() => setActiveCurriculumTab('regulasi')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      activeCurriculumTab === 'regulasi'
                        ? 'bg-white text-[#0F4C4C] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Pokok Perubahan
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeCurriculumTab === 'dimensi'}
                    onClick={() => setActiveCurriculumTab('dimensi')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      activeCurriculumTab === 'dimensi'
                        ? 'bg-white text-[#0F4C4C] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    8 Dimensi Profil Lulusan
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeCurriculumTab === 'fase'}
                    onClick={() => setActiveCurriculumTab('fase')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      activeCurriculumTab === 'fase'
                        ? 'bg-white text-[#0F4C4C] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Fase A, B &amp; C (SD)
                  </button>
                </div>
              </div>

              <div className="p-6 sm:p-8">
                {activeCurriculumTab === 'regulasi' && (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    <div className="lg:col-span-7 space-y-4">
                      <h3 className="text-lg font-bold text-slate-900">
                        Pemutakhiran Capaian Pembelajaran &amp; Pendekatan Pembelajaran Mendalam
                      </h3>
                      <p className="text-sm text-slate-600 leading-relaxed">
                        Melalui koordinasi antara Kementerian Pendidikan Dasar dan Menengah
                        (Kemendikdasmen) dengan Kementerian Agama, Kepka BKPDM Nomor 020 Tahun
                        2026 memperbarui Lampiran Capaian Pembelajaran Pendidikan Agama dan
                        Budi Pekerti (serta Pendidikan Khusus) pada Kepka BSKAP No.
                        046/H/KR/2025.
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                        <div className="p-4 rounded-lg bg-[#F6F7F5] border border-slate-200 space-y-1.5">
                          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>Pembelajaran Mendalam</span>
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            Mendorong pengalaman belajar yang <strong>berkesadaran</strong>,{' '}
                            <strong>bermakna</strong>, dan <strong>menggembirakan</strong>{' '}
                            dalam setiap mata pelajaran serta asesmen kelas.
                          </p>
                        </div>
                        <div className="p-4 rounded-lg bg-[#F6F7F5] border border-slate-200 space-y-1.5">
                          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                            <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0" />
                            <span>Kurikulum Berbasis Cinta (KBC)</span>
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            Menanamkan nilai cinta Tuhan, ilmu, lingkungan, diri &amp; sesama,
                            tanah air, serta moderasi beragama yang tercermin pada rapor
                            kokurikuler.
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-5 space-y-4 border-t lg:border-t-0 lg:border-l border-slate-200 pt-6 lg:pt-0 lg:pl-8">
                      <div className="text-xs font-semibold text-[#0F4C4C]">
                        Cakupan Pendidikan Agama &amp; Budi Pekerti (6 Agama)
                      </div>
                      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5 text-sm text-slate-700">
                        {RELIGIONS_COVERED.map((religion) => (
                          <li key={religion} className="flex items-center gap-2.5">
                            <BookOpenCheck className="w-4 h-4 text-[#0F4C4C] shrink-0" />
                            <span>{religion}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="pt-3 border-t border-slate-200 text-xs text-slate-500 leading-relaxed">
                        Selaras dengan Permendikbudristek No. 12 Tahun 2024 jo. Permendikdasmen
                        No. 13 Tahun 2025, Permendikdasmen No. 10 Tahun 2025 (SKL), dan
                        Permendikdasmen No. 12 Tahun 2025 (Standar Isi).
                      </div>
                    </div>
                  </div>
                )}

                {activeCurriculumTab === 'dimensi' && (
                  <div className="space-y-5">
                    <div className="max-w-3xl">
                      <h3 className="text-lg font-bold text-slate-900">
                        8 Dimensi Profil Lulusan dalam Penilaian Akademik &amp; Kokurikuler
                      </h3>
                      <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                        Deskripsi capaian kompetensi dan Lembar Penilaian Capaian Kokurikuler
                        (KBC &amp; P5) di KawanRapor dirancang selaras dengan 8 Dimensi Profil
                        Lulusan sesuai Kepka BKPDM No. 020 Tahun 2026.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {EIGHT_GRADUATE_DIMENSIONS.map((dim) => (
                        <div
                          key={dim.number}
                          className="p-4 rounded-lg bg-[#F6F7F5] border border-slate-200 space-y-1.5"
                        >
                          <div className="text-xs font-mono font-semibold text-[#D97706]">
                            Dimensi {dim.number}
                          </div>
                          <div className="text-sm font-bold text-slate-900">{dim.title}</div>
                          <p className="text-xs text-slate-600 leading-relaxed">{dim.desc}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeCurriculumTab === 'fase' && (
                  <div className="space-y-5">
                    <div className="max-w-3xl">
                      <h3 className="text-lg font-bold text-slate-900">
                        Pemetaan Otomatis Fase A, Fase B, dan Fase C Jenjang SD/MI
                      </h3>
                      <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                        Setiap rombongan belajar Kelas I hingga VI dipetakan otomatis ke fase
                        capaian pembelajaran sesuai regulasi Kemendikdasmen sehingga format
                        rapor dan narasi kompetensi selalu tepat sasaran.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                      {PHASE_MAPPINGS.map((item) => (
                        <div
                          key={item.phase}
                          className="p-5 rounded-lg bg-[#F6F7F5] border border-slate-200 space-y-2"
                        >
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span className="text-[#0F4C4C]">{item.phase}</span>
                            <span className="font-mono tabular-nums text-slate-500">
                              {item.classes}
                            </span>
                          </div>
                          <p className="text-sm text-slate-600 leading-relaxed">{item.focus}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Fitur Unggulan & Pembaruan Terbaru (Asymmetric Bento Grid) */}
        <section id="fitur" className="py-16 sm:py-20 bg-white border-b border-slate-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-8 space-y-10">
            <div className="max-w-2xl space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0F4C4C]">
                <Layers className="w-4 h-4 shrink-0" />
                <span>Fitur Terbaru KawanRapor</span>
              </div>
              <h2
                className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Dirancang ulang agar pengisian rapor 1 kelas selesai dalam hitungan menit.
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Marquee Card 1 (2 cols): Nilai Akademik 30 Siswa */}
              <div className="lg:col-span-2 bg-[#F6F7F5] border border-slate-200 rounded-xl p-6 sm:p-7 flex flex-col justify-between space-y-6">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-4">
                    <span className="w-11 h-11 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
                      <FileSpreadsheet className="w-5 h-5" />
                    </span>
                    <span className="text-xs font-mono text-slate-500">
                      01 · Nilai Akademik
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">
                    Unggah &amp; Generate Rekap Nilai Massal Hingga 30 Siswa Sekaligus
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Cukup unggah berkas rekap nilai dari Excel/CSV/Word, sistem otomatis
                    menghitung dan men-generate <strong>Rata-rata Formatif</strong>,{' '}
                    <strong>Nilai PTS</strong>, <strong>Nilai PAS</strong>,{' '}
                    <strong>Nilai Akhir (NA)</strong>, <strong>Predikat</strong>, hingga{' '}
                    <strong>Deskripsi Capaian Kompetensi</strong> hingga batas 30 siswa per
                    proses—tetap berjalan lancar meski kolom NIS/NISN siswa belum diisi—lalu
                    simpan langsung ke daftar nilai akademik seluruh siswa.
                  </p>
                </div>
                <div className="pt-4 border-t border-slate-200 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                  <span>Generate maks. 30 siswa</span>
                  <span aria-hidden="true">·</span>
                  <span>Toleran NIS/NISN kosong</span>
                  <span aria-hidden="true">·</span>
                  <span>Simpan massal per kelas</span>
                </div>
              </div>

              {/* Card 2 (1 col): Kokurikuler Word (.docx), Ekskul & Prestasi */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-4">
                    <span className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                      <Award className="w-5 h-5" />
                    </span>
                    <span className="text-xs font-mono text-slate-500">
                      02 · Kokurikuler &amp; Ekskul
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">
                    Penilaian Kokurikuler (KBC &amp; P5) Format Word Resmi
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Tersedia tombol <strong>Unduh Format Penilaian Kokurikuler (.docx)</strong>{' '}
                    9 kolom Dimensi Profil Kelulusan, <strong>Upload</strong>,{' '}
                    <strong>Generate Rekapan</strong> otomatis untuk Predikat Akhir &amp;
                    Deskripsi Capaian, serta <strong>Simpan</strong> massal bersama data
                    Ekstrakurikuler dan Prestasi.
                  </p>
                </div>
                <div className="pt-4 border-t border-slate-200 text-xs text-slate-500">
                  Bisa diisi manual per siswa atau otomatis massal.
                </div>
              </div>

              {/* Card 3 (1 col): Aspek Fisik, Presensi & Catatan Wali Kelas */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-4">
                    <span className="w-11 h-11 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                      <HeartPulse className="w-5 h-5" />
                    </span>
                    <span className="text-xs font-mono text-slate-500">
                      03 · Fisik &amp; Presensi
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">
                    Aspek Fisik Terhubung ke Rapor A4 &amp; Rekap Presensi Otomatis
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Data kesehatan fisik (<strong>Pendengaran, Penglihatan, Gigi</strong>)
                    tersimpan dan tampil otomatis dalam tabel resmi tepat di bawah
                    Ekstrakurikuler pada Cetak Rapor A4. Dilengkapi pula{' '}
                    <strong>Unduh Format, Upload, Generate, dan Simpan</strong> rekap Presensi
                    (Sakit, Izin, Alpa) &amp; Catatan Wali Kelas.
                  </p>
                </div>
                <div className="pt-4 border-t border-slate-200 text-xs text-slate-500">
                  Sinkron penuh untuk Semester 1 &amp; Semester 2.
                </div>
              </div>

              {/* Marquee Card 4 (2 cols): Cetak Rapor A4 Watermark + Arsip Link Cloud */}
              <div className="lg:col-span-2 bg-[#F6F7F5] border border-slate-200 rounded-xl p-6 sm:p-7 flex flex-col justify-between space-y-6">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-4">
                    <span className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                      <Printer className="w-5 h-5" />
                    </span>
                    <span className="text-xs font-mono text-slate-500">
                      04 · Cetak Rapor A4 &amp; Cloud
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">
                    Cetak Rapor A4 Ber-Watermark Logo Resmi &amp; Arsip Link Google Drive
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Logo resmi satuan pendidikan kini tampil elegan sebagai{' '}
                    <strong>watermark di setiap halaman lembar rapor siswa</strong> (bukan di
                    kop), menjaga keaslian dokumen resmi. Guru kelas dapat menyimpan tautan
                    folder rapor via <strong>Google Drive, OneDrive, Dropbox, Mega, atau
                    MediaFire</strong>, yang dapat dicari kembali oleh Admin Sekolah melalui
                    fitur <strong>Filter Link Unduh Rapor</strong> per tahun pelajaran,
                    semester, dan kelas.
                  </p>
                </div>
                <div className="pt-4 border-t border-slate-200 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                  <span>Watermark logo semua halaman</span>
                  <span aria-hidden="true">·</span>
                  <span>Simpan Link Rapor Wali Kelas</span>
                  <span aria-hidden="true">·</span>
                  <span>Filter Link Unduh Rapor Admin</span>
                </div>
              </div>

              {/* Card 5 (2 cols): Pengaturan Sekolah & Daftar Mapel */}
              <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6 sm:p-7 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-4">
                    <span className="w-11 h-11 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0">
                      <Settings2 className="w-5 h-5" />
                    </span>
                    <span className="text-xs font-mono text-slate-500">
                      05 · Pengaturan Sekolah
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">
                    Ganti Tahun Pelajaran, Daftar Mata Pelajaran Fleksibel &amp; Data Guru
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Admin Sekolah dapat mengganti <strong>Tahun Pelajaran</strong> secara cepat,
                    mengatur <strong>Tempat</strong> dan <strong>Tanggal</strong> pengesahan
                    rapor, memilih mata pelajaran aktif lewat kotak centang atau menambahkan
                    muatan lokal di <strong>Daftar Mata Pelajaran</strong>, menyimpan Data Guru
                    Kelas &amp; Mapel, serta menghapus data massal via kotak centang di
                    Direktori Siswa dan Laporan Wali Kelas.
                  </p>
                </div>
                <div className="pt-4 border-t border-slate-200 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                  <span>Ganti Tahun Pelajaran cepat</span>
                  <span aria-hidden="true">·</span>
                  <span>Centang &amp; Tambah Mata Pelajaran</span>
                  <span aria-hidden="true">·</span>
                  <span>Kenaikan Kelas &amp; Kunci Rapor</span>
                </div>
              </div>

              {/* Card 6 (1 col): Sistem API Keys Admin Utama */}
              <div className="bg-[#F6F7F5] border border-slate-200 rounded-xl p-6 sm:p-7 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-4">
                    <span className="w-11 h-11 rounded-xl bg-violet-600 text-white flex items-center justify-center shrink-0">
                      <KeyRound className="w-5 h-5" />
                    </span>
                    <span className="text-xs font-mono text-slate-500">
                      06 · Admin Utama
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">
                    Panel Sistem API Keys Gemini &amp; OpenRouter AI
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Pemilik &amp; pengembang aplikasi memiliki panel khusus{' '}
                    <strong>Sistem API Keys</strong> untuk menyimpan serta menguji langsung
                    keaktifan koneksi <strong>API Keys Gemini</strong> (Google Cloud Console)
                    dan <strong>OpenRouter AI Keys</strong> melalui tombol{' '}
                    <strong>Test API Key</strong>.
                  </p>
                </div>
                <div className="pt-4 border-t border-slate-200 text-xs text-slate-500">
                  Penyimpanan aman sisi server + uji koneksi real-time.
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Peran Pengguna (3 Role Portals) */}
        <section id="peran" className="py-16 sm:py-20 border-b border-slate-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-8 space-y-10">
            <div className="max-w-2xl space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0F4C4C]">
                <Users className="w-4 h-4 shrink-0" />
                <span>Tata Kelola 3 Tingkat Peran</span>
              </div>
              <h2
                className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Hak akses terpisah dan aman dari pemilik aplikasi hingga guru kelas.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Role 1: Admin Utama */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-violet-50 border border-violet-200/70 text-violet-700 flex items-center justify-center">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-violet-700">
                      Pemilik &amp; Pengembang
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-0.5">
                      Admin Utama
                    </h3>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Mendaftarkan sekolah baru beserta akun Admin Sekolah, memantau status
                    aktivasi sekolah, mencadangkan basis data global, dan mengelola integrasi{' '}
                    <strong>Sistem API Keys</strong> (Gemini &amp; OpenRouter).
                  </p>
                </div>
                <div className="pt-4 border-t border-slate-100 text-xs text-slate-500">
                  Kontrol multi-sekolah · Test API Key langsung
                </div>
              </div>

              {/* Role 2: Admin Sekolah */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200/70 text-amber-700 flex items-center justify-center">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-amber-700">
                      Satuan Pendidikan
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-0.5">
                      Admin Sekolah / Kepala Sekolah
                    </h3>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Mengatur Profil Sekolah &amp; logo watermark, mengganti Tahun Pelajaran,
                    memilih Daftar Mata Pelajaran, mengelola Guru Kelas I–VI &amp; Guru Mapel,
                    mengesahkan kenaikan kelas, serta mencari arsip lewat{' '}
                    <strong>Filter Link Unduh Rapor</strong>.
                  </p>
                </div>
                <div className="pt-4 border-t border-slate-100 text-xs text-slate-500">
                  Pengesahan rapor · Kunci semester · Arsip link
                </div>
              </div>

              {/* Role 3: Guru Kelas & Guru Mapel */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-teal-50 border border-teal-200/70 text-[#0F4C4C] flex items-center justify-center">
                    <ClipboardCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-[#0F4C4C]">
                      Pendidik &amp; Wali Kelas
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-0.5">
                      Guru Kelas &amp; Guru Mata Pelajaran
                    </h3>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Mengisi atau generate rekap Nilai Akademik hingga 30 siswa, menilai
                    Kokurikuler (KBC &amp; P5), Ekskul, Aspek Fisik, Presensi &amp; Catatan
                    Wali Kelas, mencetak Rapor A4, dan menyimpan tautan arsip di{' '}
                    <strong>Simpan Link Rapor</strong>.
                  </p>
                </div>
                <div className="pt-4 border-t border-slate-100 text-xs text-slate-500">
                  Akses fokus per kelas/mapel · Cetak A4 instan
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 5: Alur Kerja Ringkas (4 Langkah) & CTA Konversi */}
        <section id="alur" className="py-16 sm:py-20 bg-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-8 space-y-14">
            <div className="space-y-8">
              <div className="max-w-2xl space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0F4C4C]">
                  <CalendarRange className="w-4 h-4 shrink-0" />
                  <span>Alur Kerja Terstruktur</span>
                </div>
                <h2
                  className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Empat langkah praktis menuju pembagian rapor semester.
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <div className="bg-[#F6F7F5] border border-slate-200 rounded-xl p-5 space-y-2.5">
                  <div className="text-xs font-mono font-bold text-[#0F4C4C]">Langkah 01</div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Siapkan Profil &amp; Tahun Pelajaran
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Admin Sekolah menentukan Tahun Pelajaran aktif, logo watermark rapor,
                    Tempat &amp; Tanggal, Daftar Mapel, serta akun Guru Kelas I–VI.
                  </p>
                </div>

                <div className="bg-[#F6F7F5] border border-slate-200 rounded-xl p-5 space-y-2.5">
                  <div className="text-xs font-mono font-bold text-amber-700">Langkah 02</div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Input / Generate Nilai Akademik
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Unggah rekap nilai atau isi langsung untuk menghasilkan Formatif, PTS, PAS,
                    Nilai Akhir, Predikat, dan Deskripsi Capaian hingga 30 siswa.
                  </p>
                </div>

                <div className="bg-[#F6F7F5] border border-slate-200 rounded-xl p-5 space-y-2.5">
                  <div className="text-xs font-mono font-bold text-emerald-700">Langkah 03</div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Lengkapi Kokurikuler, Fisik &amp; Presensi
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Gunakan template Word resmi Kokurikuler KBC &amp; P5, simpan Aspek Fisik
                    ke tabel rapor, lalu generate Presensi dan Catatan Wali Kelas.
                  </p>
                </div>

                <div className="bg-[#F6F7F5] border border-slate-200 rounded-xl p-5 space-y-2.5">
                  <div className="text-xs font-mono font-bold text-blue-700">Langkah 04</div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Cetak A4 &amp; Simpan Link Arsip
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Cetak rapor A4 ber-watermark logo sekolah, simpan link Google Drive/Cloud
                    oleh Wali Kelas, agar mudah diunduh kembali oleh Admin Sekolah.
                  </p>
                </div>
              </div>
            </div>

            {/* Section 5B: Pencipta, Pemilik & Pengembang Aplikasi KawanRapor */}
            <div
              id="pengembang"
              className="scroll-mt-24 bg-[#F6F7F5] border border-slate-200 rounded-xl p-6 sm:p-9"
            >
              <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
                {/* Portrait */}
                <div className="md:col-span-4 flex justify-center md:justify-start">
                  <div className="w-56 sm:w-64 bg-white p-2.5 rounded-2xl border border-slate-200 shadow-sm">
                    <div className="aspect-[3/4] w-full overflow-hidden rounded-xl bg-slate-100">
                      <img
                        src="/assets/aistudio/yakang_admin_apk_31ccb3ea.jpg"
                        alt="Yakob Lomang — Pencipta, Pemilik & Pengembang Aplikasi KawanRapor"
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                    <div className="pt-2.5 pb-0.5 text-center">
                      <div className="text-sm font-bold text-slate-900">Yakob Lomang</div>
                      <div className="text-[11px] font-medium text-[#0F4C4C]">
                        Kombel UPTD SDN Oelii
                      </div>
                    </div>
                  </div>
                </div>

                {/* Biography & Role */}
                <div className="md:col-span-8 space-y-4">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#D97706]">
                    <UserCheck className="w-4 h-4 shrink-0" />
                    <span>Pencipta, Pemilik &amp; Pengembang Aplikasi KawanRapor</span>
                  </div>

                  <div className="space-y-1.5">
                    <h2
                      className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      Yakob Lomang
                    </h2>
                    <div className="text-sm font-semibold text-[#0F4C4C]">
                      Aktivis &amp; Pemerhati Pendidikan · Fasilitator Penggerak AI Komunitas Belajar (Kombel) UPTD SDN Oelii
                    </div>
                  </div>

                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                    Aplikasi <strong className="text-slate-900">KawanRapor</strong> diciptakan,
                    dimiliki, dan dikembangkan oleh <strong className="text-slate-900">Yakob Lomang</strong>,
                    seorang aktivis dan pemerhati pendidikan sekaligus Fasilitator Penggerak AI
                    di <strong className="text-slate-900">Komunitas Belajar (Kombel) UPTD SDN Oelii</strong>.
                    Aplikasi ini lahir dari kepedulian nyata untuk membantu kepala sekolah,
                    operator, dan guru kelas menyusun administrasi rapor Sekolah Dasar secara
                    lebih cepat, akurat, tertib, dan selaras dengan perkembangan Kurikulum
                    Merdeka terbaru.
                  </p>

                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={onOpenHelp}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0F4C4C] hover:bg-[#0B3B3B] rounded-lg transition-colors"
                    >
                      <Mail className="w-3.5 h-3.5 shrink-0" />
                      <span>Hubungi Pengembang (Help)</span>
                    </button>
                    <button
                      type="button"
                      onClick={onTriggerUpdate}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0F4C4C] bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                      <span>Cek Update Terbaru (v{appVersion})</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Conversion Panel */}
            <div className="bg-gradient-to-r from-[#082D2E] via-[#0F4C4C] to-[#135A53] text-white rounded-xl p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
              <div className="space-y-2.5 max-w-2xl">
                <div className="text-xs font-semibold text-amber-300">
                  Kurikulum Merdeka Terbaru · Kepka BKPDM No. 020 Tahun 2026
                </div>
                <h2
                  className="text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Siap mengelola rapor sekolah dasar secara tertib dan modern?
                </h2>
                <p className="text-sm text-teal-100/90 leading-relaxed">
                  Masuk menggunakan akun Admin Utama, Admin Sekolah, atau Guru Kelas / Guru
                  Mata Pelajaran Anda untuk mulai menyusun rapor Semester 1 maupun Semester 2.
                </p>
              </div>

              <div className="shrink-0 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 text-sm font-semibold text-[#082D2E] bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap"
                >
                  {isLoggedIn ? (
                    <>
                      <LayoutDashboard className="w-4 h-4 shrink-0" />
                      <span>Kembali ke Sistem</span>
                    </>
                  ) : (
                    <>
                      <LogIn className="w-4 h-4 shrink-0" />
                      <span>Login Masuk ke Sistem</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-[#F6F7F5]">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-700 font-semibold">
            <ClipboardList className="w-4 h-4 text-[#0F4C4C] shrink-0" />
            <span>KawanRapor</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="font-normal text-slate-500">
              Dikembangkan oleh Yakob Lomang (Kombel UPTD SDN Oelii) · v{appVersion}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-5 shrink-0">
            <a href="#kurikulum" className="hover:text-slate-900">
              Kurikulum 2026
            </a>
            <a href="#fitur" className="hover:text-slate-900">
              Fitur Terbaru
            </a>
            <a href="#pengembang" className="hover:text-slate-900">
              Pengembang
            </a>
            <button
              type="button"
              onClick={onTriggerUpdate}
              className="hover:text-[#0F4C4C] font-medium"
            >
              Update
            </button>
            <button
              type="button"
              onClick={onOpenHelp}
              className="hover:text-[#0F4C4C] font-medium"
            >
              Help
            </button>
            <a
              href={KEPKA_PDF_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-900"
            >
              Dokumen Kepka (PDF)
            </a>
            <button
              type="button"
              onClick={handlePrimaryAction}
              className="font-semibold text-[#0F4C4C] hover:underline"
            >
              {isLoggedIn ? 'Kembali ke Sistem' : 'Login'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
