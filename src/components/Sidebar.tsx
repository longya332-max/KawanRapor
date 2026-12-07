import {
  ArrowLeft,
  Award,
  BookOpen,
  Building2,
  CalendarCheck,
  CalendarRange,
  ClipboardList,
  FileSpreadsheet,
  GraduationCap,
  Home,
  LayoutDashboard,
  Lock,
  LogOut,
  Printer,
  ShieldCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import {
  AcademicConfig,
  ClassLevel,
  NavSection,
  SemesterNumber,
  UserAccount,
} from '../types/rapor';
import {
  CLASS_LEVELS,
  getPhaseForClass,
  getRoleLabel,
} from '../utils/raporHelpers';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  config: AcademicConfig;
  onChangeSemester: (semester: SemesterNumber) => void;
  onChangeClassLevel: (level: ClassLevel) => void;
  onOpenChangeSchoolYear?: () => void;
  canReturnToSuperAdmin: boolean;
  onReturnToSuperAdmin: () => void;
  onGoToHome: () => void;
  onLogout: () => void;
  activeUser: UserAccount;
  schoolName: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItemDef {
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
  sem2Only?: boolean;
  group: 'utama' | 'penilaian' | 'akhir' | 'sistem';
  allowedRoles?: UserAccount['role'][];
}

const NAV_ITEMS: NavItemDef[] = [
  { id: 'dashboard', label: 'Ringkasan Kelas', icon: LayoutDashboard, group: 'utama' },
  {
    id: 'master',
    label: 'Data Master (Kls I–VI)',
    icon: Building2,
    group: 'utama',
    allowedRoles: ['admin_kepsek', 'wali_kelas'],
  },
  {
    id: 'users',
    label: 'Data User',
    icon: UserCog,
    group: 'utama',
    allowedRoles: ['admin_kepsek'],
  },
  {
    id: 'teacher_reports',
    label: 'Laporan Wali Kelas',
    icon: FileSpreadsheet,
    group: 'utama',
    allowedRoles: ['admin_kepsek'],
  },
  {
    id: 'students',
    label: 'Direktori Siswa',
    icon: Users,
    group: 'utama',
    allowedRoles: ['admin_kepsek', 'wali_kelas'],
  },
  { id: 'grades', label: 'Nilai Akademik', icon: BookOpen, group: 'penilaian' },
  {
    id: 'ekskul',
    label: 'Kokurikuler, Ekskul & Prestasi',
    icon: Award,
    group: 'penilaian',
    allowedRoles: ['admin_kepsek', 'wali_kelas'],
  },
  {
    id: 'attendance',
    label: 'Aspek Fisik, Presensi & Catatan',
    icon: CalendarCheck,
    group: 'penilaian',
    allowedRoles: ['admin_kepsek', 'wali_kelas'],
  },
  {
    id: 'promotion',
    label: 'Kenaikan Kelas',
    icon: GraduationCap,
    sem2Only: true,
    group: 'akhir',
    allowedRoles: ['admin_kepsek', 'wali_kelas'],
  },
  { id: 'print', label: 'Cetak Rapor A4', icon: Printer, group: 'akhir' },
  {
    id: 'access',
    label: 'Hak Akses & Backup',
    icon: ShieldCheck,
    group: 'sistem',
    allowedRoles: ['admin_kepsek'],
  },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  config,
  onChangeSemester,
  onChangeClassLevel,
  onOpenChangeSchoolYear,
  canReturnToSuperAdmin,
  onReturnToSuperAdmin,
  onGoToHome,
  onLogout,
  activeUser,
  schoolName,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const isLocked = config.lockedSemesters[config.activeSemester];
  const isWaliKelasLocked =
    activeUser.role === 'wali_kelas' && Boolean(activeUser.assignedClassLevel);
  const lockedClassLevel = isWaliKelasLocked
    ? activeUser.assignedClassLevel!
    : config.classLevel;
  const phase = getPhaseForClass(lockedClassLevel);

  const visibleItems = NAV_ITEMS.filter((item) => {
    if (item.sem2Only && config.activeSemester !== 2) return false;
    if (item.allowedRoles && !item.allowedRoles.includes(activeUser.role)) return false;
    return true;
  });

  const groups: { key: NavItemDef['group']; title: string }[] = [
    { key: 'utama', title: 'Data Master' },
    {
      key: 'penilaian',
      title: config.activeSemester === 2 ? 'Penilaian Semester 2' : 'Penilaian Semester 1',
    },
    { key: 'akhir', title: 'Pengesahan & Cetak' },
    { key: 'sistem', title: 'Administrasi' },
  ];

  const handleNavClick = (section: NavSection) => {
    onSelectSection(section);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0C3838] text-teal-50 w-64 border-r border-[#082929]">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-5 h-16 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#D97706] text-white flex items-center justify-center shrink-0">
            <ClipboardList className="w-4 h-4" />
          </div>
          <span
            className="text-base font-bold tracking-tight text-white whitespace-nowrap"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            KawanRapor
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 text-teal-200 hover:text-white rounded-md"
          aria-label="Tutup menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Active Workspace Context: Semester & Class I-VI Switcher */}
      <div className="px-4 py-3.5 border-b border-white/10 space-y-3 shrink-0">
        <div className="text-xs font-medium text-teal-100/80 truncate" title={schoolName}>
          {schoolName}
        </div>

        {/* Semester Segmented Toggle */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#082828] rounded-lg">
          <button
            type="button"
            onClick={() => onChangeSemester(1)}
            className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              config.activeSemester === 1
                ? 'bg-white text-[#0C3838]'
                : 'text-teal-100/75 hover:text-white'
            }`}
          >
            Semester 1
          </button>
          <button
            type="button"
            onClick={() => onChangeSemester(2)}
            className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              config.activeSemester === 2
                ? 'bg-white text-[#0C3838]'
                : 'text-teal-100/75 hover:text-white'
            }`}
          >
            Semester 2
          </button>
        </div>

        {/* Tombol Ganti Tahun Pelajaran khusus Admin Sekolah */}
        {activeUser.role === 'admin_kepsek' && onOpenChangeSchoolYear && (
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onOpenChangeSchoolYear();
            }}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 bg-[#082828] hover:bg-white/10 border border-white/15 rounded-lg text-left transition-colors"
            title="Klik untuk mengganti Tahun Pelajaran aktif"
          >
            <div className="flex items-center gap-2 min-w-0">
              <CalendarRange className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] text-teal-200/70 leading-tight">
                  Tahun Pelajaran
                </div>
                <div className="text-xs font-bold font-mono tabular-nums text-white truncate">
                  {config.schoolYear}
                </div>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-amber-300 whitespace-nowrap shrink-0">
              Ganti
            </span>
          </button>
        )}

        {/* Class Context: Locked to Assigned Class for Wali Kelas, Switchable I-VI for Admin Sekolah */}
        {isWaliKelasLocked ? (
          <div className="bg-[#082828] border border-white/10 rounded-lg px-3 py-2.5 space-y-1">
            <div className="flex items-center justify-between text-[11px] text-teal-200/75">
              <span>Kelas Diampu</span>
              <span className="font-mono tabular-nums">{config.schoolYear}</span>
            </div>
            <div className="text-sm font-bold text-white">
              Kelas {lockedClassLevel}{' '}
              <span className="text-xs font-medium text-amber-300">({phase})</span>
            </div>
            <div className="text-[11px] text-teal-200/70">
              Akses khusus wali kelas {lockedClassLevel}
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-teal-200/75">
              <span>Kelas Aktif ({phase})</span>
              <span className="font-mono tabular-nums">{config.schoolYear}</span>
            </div>
            <div className="grid grid-cols-6 gap-1">
              {CLASS_LEVELS.map((lvl) => {
                const isSelected = config.classLevel === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => onChangeClassLevel(lvl)}
                    title={`Beralih ke Kelas ${lvl} (${getPhaseForClass(lvl)})`}
                    className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                      isSelected
                        ? 'bg-[#D97706] text-white'
                        : 'bg-[#082828] text-teal-100/80 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {lvl}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {isLocked && (
          <div className="flex items-center gap-1.5 text-xs font-medium text-amber-200 bg-amber-950/60 border border-amber-400/30 rounded-md px-2.5 py-1.5">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>Rapor Semester {config.activeSemester} dikunci</span>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
        {groups.map((group) => {
          const items = visibleItems.filter((i) => i.group === group.key);
          if (items.length === 0) return null;
          return (
            <div key={group.key}>
              <div className="px-2.5 mb-1.5 text-[11px] font-medium text-teal-200/55">
                {group.title}
              </div>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-sm rounded-md transition-colors text-left whitespace-nowrap ${
                        active
                          ? 'bg-white text-[#0C3838] font-semibold'
                          : 'text-teal-50/85 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          active ? 'text-[#0C3838]' : 'text-teal-200/70'
                        }`}
                      />
                      <span className="truncate">
                        {item.id === 'master' && isWaliKelasLocked
                          ? `Data Master Kelas ${lockedClassLevel}`
                          : item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Active User Footer & Session Actions */}
      <div className="px-4 py-3 border-t border-white/10 bg-[#082828]/60 shrink-0 space-y-2">
        {activeUser.role === 'admin_kepsek' ? (
          <button
            type="button"
            onClick={() => handleNavClick('access')}
            className="w-full text-left group"
          >
            <div className="text-xs font-medium text-white truncate group-hover:text-amber-300 transition-colors">
              {activeUser.name}
            </div>
            <div className="text-xs text-teal-200/75 truncate mt-0.5">
              {getRoleLabel(activeUser.role)} · Kelola akses
            </div>
          </button>
        ) : (
          <div className="w-full text-left">
            <div className="text-xs font-medium text-white truncate">
              {activeUser.name}
            </div>
            <div className="text-xs text-teal-200/75 truncate mt-0.5">
              {isWaliKelasLocked
                ? `Wali Kelas ${lockedClassLevel}`
                : getRoleLabel(activeUser.role)}
            </div>
          </div>
        )}

        {canReturnToSuperAdmin && (
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onReturnToSuperAdmin();
            }}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-100 bg-white/10 hover:bg-white/15 rounded-md transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span>Kembali ke Admin Utama</span>
          </button>
        )}

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onGoToHome();
            }}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-teal-100 bg-white/10 hover:bg-white/15 rounded-md transition-colors whitespace-nowrap"
          >
            <Home className="w-3.5 h-3.5 shrink-0" />
            <span>Home</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onLogout();
            }}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-rose-200 bg-rose-950/50 hover:bg-rose-900/60 border border-rose-400/20 rounded-md transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 no-print">{sidebarContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
