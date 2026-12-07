/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import {
  CalendarRange,
  Check,
  HelpCircle,
  Home,
  Menu,
  Printer,
  RefreshCw,
  UserPlus,
  X,
} from 'lucide-react';
import { AccessControlView } from './components/AccessControlView';
import { AcademicGradesView } from './components/AcademicGradesView';
import { AttendanceNotesView } from './components/AttendanceNotesView';
import { DashboardView } from './components/DashboardView';
import { EkskulPrestasiView } from './components/EkskulPrestasiView';
import { HealthPhysicalView } from './components/HealthPhysicalView';
import { AppUpdateModal, HelpSupportModal } from './components/HelpAndUpdateModals';
import { HomeView } from './components/HomeView';
import { KokurikulerView } from './components/KokurikulerView';
import { LoginView } from './components/LoginView';
import { MasterDataView } from './components/MasterDataView';
import { PromotionView } from './components/PromotionView';
import { ReportPrintView } from './components/ReportPrintView';
import { SchoolUsersView } from './components/SchoolUsersView';
import { Sidebar } from './components/Sidebar';
import { StudentsView } from './components/StudentsView';
import { SuperAdminSidebar } from './components/SuperAdminSidebar';
import { SuperAdminView } from './components/SuperAdminView';
import { TeacherReportsView } from './components/TeacherReportsView';
import {
  DEFAULT_SUBJECTS,
  NewSchoolRegistrationInput,
  createDefaultClassProfiles,
  createEmptySemesterReport,
  createInitialPlatformState,
  createNewSchoolTenant,
} from './data/defaults';
import {
  AcademicConfig,
  AchievementEntry,
  AppReleaseManifest,
  AppState,
  AttendanceRecord,
  ClassLevel,
  ClassProfile,
  ExtracurricularEntry,
  HealthAssessment,
  LoginRolePortal,
  NavSection,
  PlatformState,
  PromotionDecision,
  ReportArchiveLink,
  SchoolProfile,
  SchoolTenant,
  SemesterNumber,
  Student,
  StudentSemesterReport,
  SubjectCode,
  SubjectDefinition,
  SubjectGrade,
  SuperAdminProfile,
  SuperAdminSection,
  TeacherActivityLog,
  UserAccount,
} from './types/rapor';
import {
  CLASS_LEVELS,
  canUserEditSubject,
  computeFinalScoreFromComponents,
  computeGradePredicate,
  evaluatePromotionRecommendation,
  generateCompetencyNarrative,
  getEffectiveTpText,
  getPhaseForClass,
  getPhaseSubjects,
  getReportSubjectsForClass,
  getRoleLabel,
} from './utils/raporHelpers';
import { ParsedNaGradeEntry } from './utils/naImportHelper';

const STORAGE_KEY = 'kawanrapor_platform_v4';
const LEGACY_STORAGE_KEY = 'kawanrapor_platform_v3';

const SCHOOL_SECTION_TITLES: Record<NavSection, string> = {
  dashboard: 'Ringkasan Kelas',
  master: 'Data Master (Kelas I – VI)',
  users: 'Data User',
  teacher_reports: 'Laporan Wali Kelas',
  students: 'Direktori Siswa',
  grades: 'Nilai Akademik',
  kokurikuler: 'Kokurikuler, Ekskul & Prestasi',
  ekskul: 'Kokurikuler, Ekskul & Prestasi',
  health: 'Aspek Fisik, Presensi & Catatan',
  attendance: 'Aspek Fisik, Presensi & Catatan',
  promotion: 'Kenaikan Kelas',
  print: 'Cetak Rapor A4',
  access: 'Hak Akses & Backup',
};

const SA_SECTION_TITLES: Record<SuperAdminSection, string> = {
  sa_dashboard: 'Dashboard Admin Utama',
  sa_tenants: 'Master Admin Sekolah',
  sa_register: 'Pendaftaran Admin Sekolah',
  sa_api_keys: 'Sistem API Keys',
  sa_blogspot: 'Domain Blogspot (.xml)',
  sa_system: 'Sistem, Profil & Backup',
};

const SEM2_ONLY_SECTIONS: NavSection[] = ['kokurikuler', 'health', 'promotion'];

function hydrateTenant(tenant: SchoolTenant): SchoolTenant {
  const defaultProfiles = createDefaultClassProfiles();
  const fallbackUsername =
    tenant.adminUsername ||
    (tenant.adminEmail ? tenant.adminEmail.split('@')[0] : 'admin.sekolah');
  const fallbackPassword = tenant.adminPassword || 'KawanRapor#2025';

  // Ensure all 10 Fase A/B/C subjects exist even for older saved localStorage tenants
  const existingMap = new Map((tenant.subjects ?? []).map((s) => [s.code, s]));
  const mergedSubjects = DEFAULT_SUBJECTS.map((def) => existingMap.get(def.code) ?? {
    ...def,
    tpSem1: [...def.tpSem1],
    tpSem2: [...def.tpSem2],
  });

  // Ensure each class profile has selectedArtBranches & enabledReportSubjects
  const hydratedProfiles = {} as Record<ClassLevel, ClassProfile>;
  for (const lvl of CLASS_LEVELS) {
    const base = defaultProfiles[lvl];
    const saved = tenant.classProfiles?.[lvl];
    const merged: ClassProfile = { ...base, ...(saved ?? {}) };
    merged.selectedArtBranches =
      merged.selectedArtBranches && merged.selectedArtBranches.length > 0
        ? merged.selectedArtBranches
        : [merged.artBranch || 'Seni Rupa'];
    merged.enabledReportSubjects = {
      ...(base.enabledReportSubjects ?? {}),
      ...(saved?.enabledReportSubjects ?? {}),
    };
    hydratedProfiles[lvl] = merged;
  }

  return {
    ...tenant,
    adminUsername: fallbackUsername,
    adminPassword: fallbackPassword,
    subjects: mergedSubjects,
    classProfiles: hydratedProfiles,
    activityLogs: Array.isArray(tenant.activityLogs) ? tenant.activityLogs : [],
  };
}

function hydrateSuperAdmin(profile: Partial<SuperAdminProfile>): SuperAdminProfile {
  return {
    name: profile.name || 'Admin Utama KawanRapor',
    email: profile.email || 'owner@kawanrapor.id',
    title: profile.title || 'Pemilik & Pengembang Aplikasi',
    username: profile.username || 'admin',
    password: profile.password || 'admin123',
  };
}

function loadSavedPlatform(): PlatformState {
  try {
    const rawV4 = localStorage.getItem(STORAGE_KEY);
    if (rawV4) {
      const parsed = JSON.parse(rawV4) as Partial<PlatformState>;
      if (
        parsed &&
        parsed.superAdmin &&
        Array.isArray(parsed.tenants) &&
        parsed.tenants.length > 0 &&
        parsed.session
      ) {
        const inferredAuthMode =
          parsed.session.authMode !== undefined
            ? parsed.session.authMode
            : parsed.session.mode === 'super_admin' ||
                parsed.session.mode === 'school_user'
              ? parsed.session.mode
              : null;
        return {
          superAdmin: hydrateSuperAdmin(parsed.superAdmin),
          tenants: parsed.tenants.map(hydrateTenant),
          session: {
            ...parsed.session,
            authMode: inferredAuthMode,
          },
        };
      }
    }

    // Migrate saved tenants & profile from v3 while starting cleanly on Home
    const rawV3 = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (rawV3) {
      const parsed = JSON.parse(rawV3) as Partial<PlatformState>;
      if (
        parsed &&
        parsed.superAdmin &&
        Array.isArray(parsed.tenants) &&
        parsed.tenants.length > 0
      ) {
        const hydratedTenants = parsed.tenants.map(hydrateTenant);
        return {
          superAdmin: hydrateSuperAdmin(parsed.superAdmin),
          tenants: hydratedTenants,
          session: {
            mode: 'home',
            authMode: null,
            tenantId: hydratedTenants[0].id,
            userId: hydratedTenants[0].users[0]?.id ?? '',
            enteredFromSuperAdmin: false,
          },
        };
      }
    }

    return createInitialPlatformState();
  } catch {
    return createInitialPlatformState();
  }
}

export default function App() {
  const [platform, setPlatform] = useState<PlatformState>(() => loadSavedPlatform());
  const [superAdminSection, setSuperAdminSection] =
    useState<SuperAdminSection>('sa_dashboard');
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showSchoolYearModal, setShowSchoolYearModal] = useState(false);
  const [schoolYearDraft, setSchoolYearDraft] = useState('');
  const [schoolYearError, setSchoolYearError] = useState('');

  // Help & Non-Destructive App Update modal state (Home + Dashboard)
  const [helpModalOpen, setHelpModalOpen] = useState(false);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [isSyncingUpdate, setIsSyncingUpdate] = useState(false);
  const [latestRelease, setLatestRelease] = useState<AppReleaseManifest | null>(null);
  const [appliedAppVersion, setAppliedAppVersion] = useState<string>(() => {
    try {
      return localStorage.getItem('kawanrapor_app_version_v1') || '2.6.0';
    } catch {
      return '2.6.0';
    }
  });
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(() => {
    try {
      return localStorage.getItem('kawanrapor_last_updated_v1');
    } catch {
      return null;
    }
  });
  const [updateSyncError, setUpdateSyncError] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(platform));
    } catch {
      // Ignore storage quota errors silently
    }
  }, [platform]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const showToast = (msg: string) => setToastMessage(msg);

  const handleTriggerAppUpdate = async () => {
    setUpdateModalOpen(true);
    setIsSyncingUpdate(true);
    setUpdateSyncError(null);

    const fallbackRelease: AppReleaseManifest = {
      version: appliedAppVersion || '2.6.0',
      title: 'Pembaruan KawanRapor Kurikulum Merdeka 2026',
      releasedAt: new Date().toISOString(),
      author: 'Yakob Lomang (Pemilik & Pengembang Aplikasi)',
      notes: [
        'Penyelarasan regulasi Kepka BKPDM No. 020 Tahun 2026 (6 Agama & 8 Dimensi Profil Lulusan).',
        'Format Word (.docx) Penilaian Kokurikuler KBC & P5 resmi beserta generator otomatis.',
        'Aspek Fisik terhubung ke Cetak Rapor A4, arsip link Google Drive, dan kontrol Upgrade Paket 1/2 Semester.',
      ],
    };

    try {
      const response = await fetch('/api/system/app-update', {
        method: 'GET',
        cache: 'no-store',
      });
      const data = await response.json();
      const release: AppReleaseManifest =
        response.ok && data?.ok && data?.release ? data.release : fallbackRelease;

      // Non-destructive update: hydrate schema/defaults while strictly preserving 100% of user-entered data
      setPlatform((prev) => ({
        ...prev,
        superAdmin: hydrateSuperAdmin(prev.superAdmin),
        tenants: prev.tenants.map((t) => hydrateTenant(t)),
      }));

      const syncedAt = new Date().toISOString();
      setLatestRelease(release);
      setAppliedAppVersion(release.version);
      setLastUpdatedAt(syncedAt);
      try {
        localStorage.setItem('kawanrapor_app_version_v1', release.version);
        localStorage.setItem('kawanrapor_last_updated_v1', syncedAt);
      } catch {
        // Ignore storage errors
      }
      showToast(
        `Aplikasi berhasil diperbarui ke v${release.version} tanpa mengubah data yang Anda input.`
      );
    } catch {
      setPlatform((prev) => ({
        ...prev,
        superAdmin: hydrateSuperAdmin(prev.superAdmin),
        tenants: prev.tenants.map((t) => hydrateTenant(t)),
      }));
      const syncedAt = new Date().toISOString();
      setLatestRelease(fallbackRelease);
      setLastUpdatedAt(syncedAt);
      setUpdateSyncError(
        'Sinkronisasi lokal selesai tanpa mengubah data Anda. Koneksi ke server rilis tidak terjangkau saat ini.'
      );
    } finally {
      setIsSyncingUpdate(false);
    }
  };

  // Active school tenant (used when session.mode === 'school_user')
  const activeTenant: SchoolTenant = useMemo(() => {
    return (
      platform.tenants.find((t) => t.id === platform.session.tenantId) ??
      platform.tenants[0]
    );
  }, [platform.tenants, platform.session.tenantId]);

  const activeUser: UserAccount = useMemo(() => {
    return (
      activeTenant.users.find((u) => u.id === platform.session.userId) ??
      activeTenant.users.find((u) => u.role === 'admin_kepsek') ??
      activeTenant.users[0]
    );
  }, [activeTenant.users, platform.session.userId]);

  // Keep selectedStudentId valid whenever active tenant or class changes
  useEffect(() => {
    if (platform.session.mode !== 'school_user') return;
    const scopedClass =
      activeUser.role === 'wali_kelas' && activeUser.assignedClassLevel
        ? activeUser.assignedClassLevel
        : activeTenant.config.classLevel;
    const classStudents = activeTenant.students.filter(
      (s) => s.classLevel === scopedClass
    );
    const stillValid = classStudents.some((s) => s.id === selectedStudentId);
    if (!stillValid) {
      setSelectedStudentId(classStudents[0]?.id ?? '');
    }
  }, [
    platform.session.mode,
    activeTenant.id,
    activeTenant.config.classLevel,
    activeTenant.students,
    activeUser.role,
    activeUser.assignedClassLevel,
    selectedStudentId,
  ]);

  // =========================================================================
  // SUPER ADMIN (OWNER & DEVELOPER) HANDLERS
  // =========================================================================

  const handleRegisterSchoolAdmin = (input: NewSchoolRegistrationInput) => {
    const newTenant = createNewSchoolTenant(input);
    setPlatform((prev) => ({
      ...prev,
      tenants: [newTenant, ...prev.tenants],
    }));
    setSuperAdminSection('sa_tenants');
    showToast(
      `Admin Sekolah "${newTenant.adminName}" (${newTenant.school.name}) berhasil didaftarkan.`
    );
  };

  const handlePublicRegisterSchoolAdmin = (
    input: NewSchoolRegistrationInput
  ): string | null => {
    const cleanUsername = input.adminUsername.trim().toLowerCase();
    const duplicate = platform.tenants.some(
      (t) => t.adminUsername.trim().toLowerCase() === cleanUsername
    );
    if (duplicate) {
      return `Username "${input.adminUsername.trim()}" sudah terdaftar. Silakan gunakan username lain.`;
    }
    const newTenant = createNewSchoolTenant({
      ...input,
      status: 'Menunggu Verifikasi',
    });
    setPlatform((prev) => ({
      ...prev,
      tenants: [newTenant, ...prev.tenants],
    }));
    showToast(
      `Pendaftaran "${newTenant.school.name}" tercatat. Silakan konfirmasi melalui WA Admin.`
    );
    return null;
  };

  const handleUpdateTenantMeta = (
    tenantId: string,
    patch: Partial<
      Pick<
        SchoolTenant,
        | 'status'
        | 'subscriptionPackage'
        | 'upgradeNoticeSentAt'
        | 'adminName'
        | 'adminEmail'
        | 'adminUsername'
        | 'adminPassword'
        | 'adminPhone'
        | 'adminNip'
      >
    > & { schoolName?: string; npsn?: string; city?: string; address?: string }
  ) => {
    setPlatform((prev) => ({
      ...prev,
      tenants: prev.tenants.map((t) => {
        if (t.id !== tenantId) return t;
        const nextAdminName = patch.adminName ?? t.adminName;
        const nextAdminEmail = patch.adminEmail ?? t.adminEmail;
        const nextAdminUsername = patch.adminUsername ?? t.adminUsername;
        const nextAdminPassword = patch.adminPassword ?? t.adminPassword;
        const nextAdminNip = patch.adminNip ?? t.adminNip;

        return {
          ...t,
          status: patch.status ?? t.status,
          subscriptionPackage: patch.subscriptionPackage ?? t.subscriptionPackage ?? '2_semester',
          upgradeNoticeSentAt:
            patch.upgradeNoticeSentAt !== undefined
              ? patch.upgradeNoticeSentAt
              : t.upgradeNoticeSentAt,
          adminName: nextAdminName,
          adminEmail: nextAdminEmail,
          adminUsername: nextAdminUsername,
          adminPassword: nextAdminPassword,
          adminPhone: patch.adminPhone ?? t.adminPhone,
          adminNip: nextAdminNip,
          school: {
            ...t.school,
            name: patch.schoolName ?? t.school.name,
            npsn: patch.npsn ?? t.school.npsn,
            city: patch.city ?? t.school.city,
            address: patch.address ?? t.school.address,
            principalName:
              patch.adminName !== undefined ? nextAdminName : t.school.principalName,
            principalNip:
              patch.adminNip !== undefined ? nextAdminNip : t.school.principalNip,
          },
          users: t.users.map((u, idx) =>
            u.role === 'admin_kepsek' && idx === 0
              ? {
                  ...u,
                  name: nextAdminName,
                  email: nextAdminEmail,
                  username: nextAdminUsername,
                  password: nextAdminPassword,
                  nip: nextAdminNip,
                }
              : u
          ),
        };
      }),
    }));
    showToast('Data sekolah dan akun login Admin Sekolah berhasil diperbarui.');
  };

  const handleDeleteTenant = (tenantId: string) => {
    setPlatform((prev) => {
      if (prev.tenants.length <= 1) return prev;
      const nextTenants = prev.tenants.filter((t) => t.id !== tenantId);
      const fallback = nextTenants[0];
      return {
        ...prev,
        tenants: nextTenants,
        session:
          prev.session.tenantId === tenantId
            ? {
                mode: 'super_admin',
                tenantId: fallback.id,
                userId: fallback.users[0]?.id ?? '',
              }
            : prev.session,
      };
    });
    showToast('Sekolah dan akun Admin Sekolah terkait berhasil dihapus.');
  };

  const handleEnterSchoolSession = (
    tenantId: string,
    userId?: string,
    fromSuperAdmin = true
  ) => {
    const targetTenant = platform.tenants.find((t) => t.id === tenantId);
    if (!targetTenant) return;

    const targetUser =
      (userId && targetTenant.users.find((u) => u.id === userId)) ||
      targetTenant.users.find((u) => u.role === 'admin_kepsek') ||
      targetTenant.users[0];

    const assignedLvl =
      targetUser.role === 'wali_kelas' ? targetUser.assignedClassLevel : undefined;
    const nextClassLevel = assignedLvl ?? targetTenant.config.classLevel;
    const nextProfile = targetTenant.classProfiles[nextClassLevel];

    setPlatform((prev) => ({
      ...prev,
      tenants: assignedLvl
        ? prev.tenants.map((t) =>
            t.id === tenantId
              ? {
                  ...t,
                  school: {
                    ...t.school,
                    homeroomTeacherName: nextProfile.homeroomTeacherName,
                    homeroomTeacherNip: nextProfile.homeroomTeacherNip,
                  },
                  config: {
                    ...t.config,
                    classLevel: nextClassLevel,
                    rombelName: nextProfile.rombelName,
                    artBranch: nextProfile.artBranch,
                  },
                }
              : t
          )
        : prev.tenants,
      session: {
        mode: 'school_user',
        authMode: 'school_user',
        tenantId: targetTenant.id,
        userId: targetUser.id,
        enteredFromSuperAdmin: fromSuperAdmin,
      },
    }));

    const firstStudent = targetTenant.students.find(
      (s) => s.classLevel === nextClassLevel && s.placementStatus !== 'Mutasi Keluar'
    );
    setSelectedStudentId(firstStudent?.id ?? targetTenant.students[0]?.id ?? '');
    setActiveSection(targetUser.role === 'guru_mapel' ? 'grades' : 'dashboard');
    setMobileMenuOpen(false);
    showToast(
      `Masuk ke ${targetTenant.school.name} sebagai ${targetUser.name} (${getRoleLabel(targetUser.role)}).`
    );
  };

  const handleLogin = (
    username: string,
    password: string,
    portal: LoginRolePortal
  ): string | null => {
    const normalized = username.trim().toLowerCase();

    // 1. Portal Admin Utama / Pengembang
    if (portal === 'super_admin') {
      if (
        normalized === platform.superAdmin.username.trim().toLowerCase() &&
        password === platform.superAdmin.password
      ) {
        setPlatform((prev) => ({
          ...prev,
          session: {
            ...prev.session,
            mode: 'super_admin',
            authMode: 'super_admin',
            enteredFromSuperAdmin: false,
          },
        }));
        setSuperAdminSection('sa_dashboard');
        setMobileMenuOpen(false);
        showToast(`Selamat datang, ${platform.superAdmin.name}.`);
        return null;
      }
      return 'Username atau password Admin Utama tidak sesuai.';
    }

    // 2. Portal Admin Sekolah
    if (portal === 'school_admin') {
      for (const tenant of platform.tenants) {
        const isSchoolAdminMatch =
          normalized === tenant.adminUsername.trim().toLowerCase() &&
          password === tenant.adminPassword;

        const matchedAdminUser = tenant.users.find(
          (u) =>
            u.role === 'admin_kepsek' &&
            u.username &&
            u.password &&
            u.username.trim().toLowerCase() === normalized &&
            u.password === password
        );

        if (isSchoolAdminMatch || matchedAdminUser) {
          if (tenant.status === 'Menunggu Verifikasi') {
            return `Akun ${tenant.school.name} masih menunggu verifikasi dari Admin Utama.`;
          }
          if (tenant.status === 'Nonaktif') {
            return `Akun ${tenant.school.name} sedang dikunci/dinonaktifkan untuk proses upgrade paket. Silakan hubungi Admin Utama.`;
          }
          const targetUserId =
            matchedAdminUser?.id ??
            tenant.users.find((u) => u.role === 'admin_kepsek')?.id;
          handleEnterSchoolSession(tenant.id, targetUserId, false);
          return null;
        }
      }
      return 'Username atau password Admin Sekolah tidak sesuai. Pastikan Anda memilih role yang tepat.';
    }

    // 3. Portal Guru / Wali Kelas
    for (const tenant of platform.tenants) {
      const matchedTeacher = tenant.users.find(
        (u) =>
          (u.role === 'wali_kelas' || u.role === 'guru_mapel') &&
          u.active !== false &&
          u.username &&
          u.password &&
          u.username.trim().toLowerCase() === normalized &&
          u.password === password
      );

      if (matchedTeacher) {
        if (tenant.status === 'Menunggu Verifikasi') {
          return `Akun sekolah ${tenant.school.name} masih menunggu verifikasi dari Admin Utama.`;
        }
        if (tenant.status === 'Nonaktif') {
          return `Akun sekolah ${tenant.school.name} sedang dinonaktifkan.`;
        }
        handleEnterSchoolSession(tenant.id, matchedTeacher.id, false);
        return null;
      }
    }

    return 'Username atau password Guru / Wali Kelas tidak ditemukan. Periksa kembali akun yang dibuat di Data User Admin Sekolah.';
  };

  const handleGoToHome = () => {
    setPlatform((prev) => ({
      ...prev,
      session: {
        ...prev.session,
        mode: 'home',
      },
    }));
    setMobileMenuOpen(false);
  };

  const handleResumeSystem = () => {
    setPlatform((prev) => {
      if (prev.session.authMode === 'super_admin') {
        return {
          ...prev,
          session: { ...prev.session, mode: 'super_admin' },
        };
      }
      if (prev.session.authMode === 'school_user') {
        return {
          ...prev,
          session: { ...prev.session, mode: 'school_user' },
        };
      }
      return {
        ...prev,
        session: { ...prev.session, mode: 'login' },
      };
    });
    setMobileMenuOpen(false);
  };

  const handleLogout = () => {
    setPlatform((prev) => ({
      ...prev,
      session: {
        ...prev.session,
        mode: 'home',
        authMode: null,
        enteredFromSuperAdmin: false,
      },
    }));
    setMobileMenuOpen(false);
    showToast('Anda telah Logout dari sistem.');
  };

  const handleReturnToSuperAdmin = () => {
    setPlatform((prev) => ({
      ...prev,
      session: {
        ...prev.session,
        mode: 'super_admin',
        authMode: 'super_admin',
        enteredFromSuperAdmin: false,
      },
    }));
    setSuperAdminSection('sa_dashboard');
    setMobileMenuOpen(false);
    showToast('Kembali ke Dashboard Admin Utama KawanRapor.');
  };

  const handleUpdateSuperAdmin = (patch: Partial<SuperAdminProfile>) => {
    setPlatform((prev) => ({
      ...prev,
      superAdmin: { ...prev.superAdmin, ...patch },
    }));
    showToast('Profil dan data login Admin Utama berhasil disimpan.');
  };

  const handleImportPlatform = (nextPlatform: PlatformState) => {
    setPlatform({
      superAdmin: hydrateSuperAdmin(nextPlatform.superAdmin),
      tenants: nextPlatform.tenants.map(hydrateTenant),
      session: {
        mode: 'super_admin',
        authMode: 'super_admin',
        tenantId: nextPlatform.tenants[0]?.id ?? '',
        userId: nextPlatform.tenants[0]?.users[0]?.id ?? '',
        enteredFromSuperAdmin: false,
      },
    });
    setSuperAdminSection('sa_dashboard');
    showToast('Backup seluruh platform KawanRapor berhasil dipulihkan.');
  };

  const handleResetPlatform = () => {
    const fresh = createInitialPlatformState();
    setPlatform({
      ...fresh,
      session: {
        ...fresh.session,
        mode: 'super_admin',
        authMode: 'super_admin',
      },
    });
    setSuperAdminSection('sa_dashboard');
    setActiveSection('dashboard');
    showToast('Seluruh data platform berhasil dikembalikan ke data contoh awal.');
  };

  // =========================================================================
  // SCHOOL WORKSPACE MUTATION HELPER
  // =========================================================================

  const updateActiveTenant = (updater: (tenant: SchoolTenant) => SchoolTenant) => {
    setPlatform((prev) => {
      const targetId = prev.session.tenantId;
      return {
        ...prev,
        tenants: prev.tenants.map((t) => (t.id === targetId ? updater(t) : t)),
      };
    });
  };

  const appendActivityLog = (
    tenant: SchoolTenant,
    module: string,
    summary: string,
    classLevelOverride?: ClassLevel,
    semesterOverride?: SemesterNumber
  ): TeacherActivityLog[] => {
    const nowIso = new Date().toISOString();
    const targetClass =
      classLevelOverride ??
      (activeUser.role === 'wali_kelas' && activeUser.assignedClassLevel
        ? activeUser.assignedClassLevel
        : tenant.config.classLevel);
    const targetSem = semesterOverride ?? tenant.config.activeSemester;
    const existing = tenant.activityLogs ?? [];

    // Coalesce rapid consecutive keystroke updates on the same user + module + class within 8s
    const latest = existing[0];
    if (
      latest &&
      latest.userId === activeUser.id &&
      latest.module === module &&
      latest.classLevel === targetClass &&
      latest.semester === targetSem &&
      Date.now() - new Date(latest.timestamp).getTime() < 8000
    ) {
      return [
        { ...latest, timestamp: nowIso, summary },
        ...existing.slice(1),
      ];
    }

    const entry: TeacherActivityLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: nowIso,
      userId: activeUser.id,
      userName: activeUser.name,
      userRole: activeUser.role,
      classLevel: targetClass,
      semester: targetSem,
      module,
      summary,
    };
    return [entry, ...existing].slice(0, 200);
  };

  // Strict class isolation for Wali Kelas accounts
  const effectiveClassLevel: ClassLevel =
    activeUser.role === 'wali_kelas' && activeUser.assignedClassLevel
      ? activeUser.assignedClassLevel
      : activeTenant.config.classLevel;

  const activeSem = activeTenant.config.activeSemester;
  const activeReports = activeTenant.reports[activeSem] ?? {};
  const activeClassProfile = activeTenant.classProfiles[effectiveClassLevel];

  const activeClassStudents = useMemo(
    () =>
      activeTenant.students.filter((s) => s.classLevel === effectiveClassLevel),
    [activeTenant.students, effectiveClassLevel]
  );

  const effectiveConfig: AcademicConfig = useMemo(
    () => ({
      ...activeTenant.config,
      classLevel: effectiveClassLevel,
      rombelName: activeClassProfile.rombelName,
      artBranch: activeClassProfile.artBranch,
    }),
    [activeTenant.config, effectiveClassLevel, activeClassProfile]
  );

  // Virtual single-school AppState for existing school components
  const activeSchoolAppState: AppState = useMemo(
    () => ({
      school: {
        ...activeTenant.school,
        homeroomTeacherName: activeClassProfile.homeroomTeacherName,
        homeroomTeacherNip: activeClassProfile.homeroomTeacherNip,
      },
      classProfiles: activeTenant.classProfiles,
      config: effectiveConfig,
      subjects: activeTenant.subjects,
      students: activeTenant.students,
      reports: activeTenant.reports,
      users: activeTenant.users,
      activeUserId: activeUser.id,
      activityLogs: activeTenant.activityLogs ?? [],
      reportArchiveLinks: activeTenant.reportArchiveLinks ?? [],
    }),
    [activeTenant, activeClassProfile, effectiveConfig, activeUser.id]
  );

  // =========================================================================
  // SCHOOL WORKSPACE HANDLERS
  // =========================================================================

  const handleNavigate = (section: NavSection, studentId?: string) => {
    if (studentId) {
      setSelectedStudentId(studentId);
    }
    if (section === 'kokurikuler') {
      setActiveSection('ekskul');
      return;
    }
    if (section === 'health') {
      setActiveSection('attendance');
      return;
    }
    setActiveSection(section);
  };

  const handleChangeSemester = (semester: SemesterNumber) => {
    updateActiveTenant((prev) => ({
      ...prev,
      config: { ...prev.config, activeSemester: semester },
    }));
    if (semester === 1 && SEM2_ONLY_SECTIONS.includes(activeSection)) {
      setActiveSection('dashboard');
    }
  };

  const handleChangeClassLevel = (level: ClassLevel) => {
    // Wali Kelas hanya diizinkan mengakses kelas yang diampu saja
    if (
      activeUser.role === 'wali_kelas' &&
      activeUser.assignedClassLevel &&
      level !== activeUser.assignedClassLevel
    ) {
      return;
    }

    const targetProfile = activeTenant.classProfiles[level];
    const firstStudent = activeTenant.students.find(
      (s) => s.classLevel === level && s.placementStatus !== 'Mutasi Keluar'
    );
    updateActiveTenant((prev) => ({
      ...prev,
      school: {
        ...prev.school,
        homeroomTeacherName: targetProfile.homeroomTeacherName,
        homeroomTeacherNip: targetProfile.homeroomTeacherNip,
      },
      config: {
        ...prev.config,
        classLevel: level,
        rombelName: targetProfile.rombelName,
        artBranch: targetProfile.artBranch,
      },
    }));
    setSelectedStudentId(firstStudent?.id ?? '');
    showToast(
      `Beralih ke ${targetProfile.rombelName} (${getPhaseForClass(level)}).`
    );
  };

  const handleInspectClassFromReport = (
    level: ClassLevel,
    targetSection: NavSection
  ) => {
    handleChangeClassLevel(level);
    setActiveSection(targetSection);
  };

  const handleClearActivityLogs = () => {
    updateActiveTenant((prev) => ({
      ...prev,
      activityLogs: [],
    }));
    showToast('Riwayat aktivitas input sementara berhasil dibersihkan.');
  };

  const handleDeleteActivityLogs = (ids: string[]) => {
    if (ids.length === 0) return;
    const removeSet = new Set(ids);
    updateActiveTenant((prev) => ({
      ...prev,
      activityLogs: (prev.activityLogs ?? []).filter(
        (log) => !removeSet.has(log.id)
      ),
    }));
    showToast(`${ids.length} catatan riwayat laporan berhasil dihapus.`);
  };

  const handleUpdateClassProfile = (
    level: ClassLevel,
    patch: Partial<ClassProfile>
  ) => {
    const targetLevel =
      activeUser.role === 'wali_kelas' && activeUser.assignedClassLevel
        ? activeUser.assignedClassLevel
        : level;
    updateActiveTenant((prev) => {
      const updated: ClassProfile = { ...prev.classProfiles[targetLevel], ...patch };
      const isCurrent = prev.config.classLevel === targetLevel;
      return {
        ...prev,
        classProfiles: {
          ...prev.classProfiles,
          [targetLevel]: updated,
        },
        school: isCurrent
          ? {
              ...prev.school,
              homeroomTeacherName: updated.homeroomTeacherName,
              homeroomTeacherNip: updated.homeroomTeacherNip,
            }
          : prev.school,
        config: isCurrent
          ? {
              ...prev.config,
              rombelName: updated.rombelName,
              artBranch: updated.artBranch,
            }
          : prev.config,
        activityLogs: appendActivityLog(
          prev,
          'Data Master',
          `Memperbarui profil dan pengaturan mata pelajaran Kelas ${targetLevel}.`,
          targetLevel
        ),
      };
    });
  };

  const handleUpdateSchool = (patch: Partial<SchoolProfile>) => {
    updateActiveTenant((prev) => ({
      ...prev,
      school: { ...prev.school, ...patch },
    }));
  };

  const handleUpdateConfig = (patch: Partial<AcademicConfig>) => {
    updateActiveTenant((prev) => {
      const nextSem = patch.activeSemester ?? prev.config.activeSemester;
      if (nextSem === 1 && SEM2_ONLY_SECTIONS.includes(activeSection)) {
        setActiveSection('dashboard');
      }
      return {
        ...prev,
        config: { ...prev.config, ...patch },
      };
    });
  };

  const handleOpenSchoolYearModal = () => {
    setSchoolYearDraft(activeTenant.config.schoolYear);
    setSchoolYearError('');
    setShowSchoolYearModal(true);
  };

  const handleSaveSchoolYear = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = schoolYearDraft.trim();
    if (!cleaned) {
      setSchoolYearError('Tahun Pelajaran tidak boleh kosong.');
      return;
    }
    updateActiveTenant((prev) => ({
      ...prev,
      config: {
        ...prev.config,
        schoolYear: cleaned,
      },
      activityLogs: appendActivityLog(
        prev,
        'Tahun Pelajaran',
        `Mengganti Tahun Pelajaran aktif dari ${prev.config.schoolYear} menjadi ${cleaned}.`,
        prev.config.classLevel
      ),
    }));
    setSchoolYearError('');
    setShowSchoolYearModal(false);
    showToast(`Tahun Pelajaran berhasil diganti menjadi ${cleaned}.`);
  };

  const handleUpdateSubjectTps = (
    code: SubjectCode,
    semester: SemesterNumber,
    tps: string[]
  ) => {
    updateActiveTenant((prev) => ({
      ...prev,
      subjects: prev.subjects.map((subj) =>
        subj.code === code
          ? {
              ...subj,
              tpSem1: semester === 1 ? tps : subj.tpSem1,
              tpSem2: semester === 2 ? tps : subj.tpSem2,
            }
          : subj
      ),
    }));
  };

  const handleAddSubject = (name: string, shortName?: string): SubjectCode | null => {
    const cleanName = name.trim();
    if (!cleanName) return null;
    const cleanShort = (shortName?.trim() || cleanName).slice(0, 32);
    const slug = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 28);
    const code: SubjectCode = `mapel_${slug || 'tambahan'}_${Date.now().toString(36)}`;

    const newSubject: SubjectDefinition = {
      code,
      name: cleanName,
      shortName: cleanShort,
      tpSem1: [`memahami dan menerapkan kompetensi dasar pada mata pelajaran ${cleanName} semester 1`],
      tpSem2: [`memahami dan menerapkan kompetensi dasar pada mata pelajaran ${cleanName} semester 2`],
      isCustom: true,
    };

    const emptyGrade = {
      formativeScore: null,
      ptsScore: null,
      pasScore: null,
      score: null,
      predicate: '',
      masteredTpIndex: 0,
      guidanceTpIndex: 0,
      description: '',
    };

    updateActiveTenant((prev) => {
      const nextSem1: Record<string, StudentSemesterReport> = {};
      for (const [sid, rep] of Object.entries(prev.reports[1])) {
        nextSem1[sid] = {
          ...rep,
          grades: { ...rep.grades, [code]: { ...emptyGrade } },
        };
      }
      const nextSem2: Record<string, StudentSemesterReport> = {};
      for (const [sid, rep] of Object.entries(prev.reports[2])) {
        nextSem2[sid] = {
          ...rep,
          grades: { ...rep.grades, [code]: { ...emptyGrade } },
        };
      }

      const nextClassProfiles = { ...prev.classProfiles };
      for (const lvl of Object.keys(nextClassProfiles) as ClassLevel[]) {
        nextClassProfiles[lvl] = {
          ...nextClassProfiles[lvl],
          enabledReportSubjects: {
            ...(nextClassProfiles[lvl].enabledReportSubjects ?? {}),
            [code]: true,
          },
        };
      }

      return {
        ...prev,
        subjects: [...prev.subjects, newSubject],
        classProfiles: nextClassProfiles,
        reports: {
          1: nextSem1,
          2: nextSem2,
        },
        activityLogs: appendActivityLog(
          prev,
          'Daftar Mata Pelajaran',
          `Menambahkan mata pelajaran baru: ${cleanName}.`,
          prev.config.classLevel
        ),
      };
    });
    showToast(`Mata pelajaran "${cleanName}" berhasil ditambahkan.`);
    return code;
  };

  const handleDeleteSubject = (code: SubjectCode) => {
    const target = activeTenant.subjects.find((s) => s.code === code);
    if (!target || !target.isCustom) return;

    updateActiveTenant((prev) => {
      const nextClassProfiles = { ...prev.classProfiles };
      for (const lvl of Object.keys(nextClassProfiles) as ClassLevel[]) {
        const currentMap = { ...(nextClassProfiles[lvl].enabledReportSubjects ?? {}) };
        delete currentMap[code];
        nextClassProfiles[lvl] = {
          ...nextClassProfiles[lvl],
          enabledReportSubjects: currentMap,
        };
      }

      return {
        ...prev,
        subjects: prev.subjects.filter((s) => s.code !== code),
        classProfiles: nextClassProfiles,
        activityLogs: appendActivityLog(
          prev,
          'Daftar Mata Pelajaran',
          `Menghapus mata pelajaran tambahan: ${target.name}.`,
          prev.config.classLevel
        ),
      };
    });
    showToast(`Mata pelajaran "${target.name}" berhasil dihapus.`);
  };

  const handleAddStudent = (studentData: Omit<Student, 'id'>) => {
    const newId = `stu-${Date.now()}`;
    const enforcedClass =
      activeUser.role === 'wali_kelas' && activeUser.assignedClassLevel
        ? activeUser.assignedClassLevel
        : studentData.classLevel;
    const newStudent: Student = {
      ...studentData,
      classLevel: enforcedClass,
      id: newId,
    };
    updateActiveTenant((prev) => ({
      ...prev,
      students: [...prev.students, newStudent],
      reports: {
        1: {
          ...prev.reports[1],
          [newId]: createEmptySemesterReport(prev.subjects),
        },
        2: {
          ...prev.reports[2],
          [newId]: createEmptySemesterReport(prev.subjects),
        },
      },
      activityLogs: appendActivityLog(
        prev,
        'Direktori Siswa',
        `Menambahkan peserta didik baru: ${newStudent.name} (NISN ${newStudent.nisn}).`,
        newStudent.classLevel
      ),
    }));
    setSelectedStudentId(newId);
    showToast(`Siswa "${newStudent.name}" berhasil ditambahkan.`);
  };

  const handleBatchImportStudents = (
    rows: Omit<Student, 'id'>[],
    fileName: string
  ): { added: number; updated: number } => {
    if (rows.length === 0) return { added: 0, updated: 0 };

    const enforcedClass =
      activeUser.role === 'wali_kelas' && activeUser.assignedClassLevel
        ? activeUser.assignedClassLevel
        : null;

    let addedCount = 0;
    let updatedCount = 0;
    let firstAffectedId = '';

    // Pre-compute counts against current activeTenant for deterministic return value
    const currentByNisn = new Map(activeTenant.students.map((s) => [s.nisn, s]));
    for (const row of rows) {
      if (currentByNisn.has(row.nisn)) {
        updatedCount++;
      } else {
        addedCount++;
      }
    }

    const baseTimestamp = Date.now();

    updateActiveTenant((prev) => {
      const nextStudents = [...prev.students];
      const nextSem1 = { ...prev.reports[1] };
      const nextSem2 = { ...prev.reports[2] };

      rows.forEach((row, idx) => {
        const resolvedClass = enforcedClass ?? row.classLevel;
        const existingIndex = nextStudents.findIndex(
          (s) => s.nisn === row.nisn
        );

        if (existingIndex >= 0) {
          const existing = nextStudents[existingIndex];
          nextStudents[existingIndex] = {
            ...existing,
            ...row,
            classLevel: resolvedClass,
            sem2PlacementValidated: true,
          };
          if (!firstAffectedId) firstAffectedId = existing.id;
        } else {
          const newId = `stu-${baseTimestamp}-${idx}`;
          nextStudents.push({
            ...row,
            id: newId,
            classLevel: resolvedClass,
            sem2PlacementValidated: true,
          });
          nextSem1[newId] = createEmptySemesterReport(prev.subjects);
          nextSem2[newId] = createEmptySemesterReport(prev.subjects);
          if (!firstAffectedId) firstAffectedId = newId;
        }
      });

      const targetLogClass =
        enforcedClass ?? rows[0]?.classLevel ?? effectiveClassLevel;

      return {
        ...prev,
        students: nextStudents,
        reports: {
          1: nextSem1,
          2: nextSem2,
        },
        activityLogs: appendActivityLog(
          prev,
          'Direktori Siswa',
          `Generate Data Siswa otomatis dari "${fileName}": ${addedCount} siswa baru ditambahkan, ${updatedCount} siswa diperbarui.`,
          targetLogClass
        ),
      };
    });

    if (!selectedStudentId && firstAffectedId) {
      setSelectedStudentId(firstAffectedId);
    }

    showToast(
      `Generate Data Siswa berhasil: ${addedCount} baru, ${updatedCount} diperbarui.`
    );
    return { added: addedCount, updated: updatedCount };
  };

  const handleUpdateStudent = (id: string, patch: Partial<Student>) => {
    updateActiveTenant((prev) => {
      const target = prev.students.find((s) => s.id === id);
      const nextName = patch.name ?? target?.name ?? 'Siswa';
      const nextClass =
        activeUser.role === 'wali_kelas' && activeUser.assignedClassLevel
          ? activeUser.assignedClassLevel
          : (patch.classLevel ?? target?.classLevel ?? effectiveClassLevel);
      return {
        ...prev,
        students: prev.students.map((s) =>
          s.id === id ? { ...s, ...patch, classLevel: nextClass } : s
        ),
        activityLogs: appendActivityLog(
          prev,
          'Direktori Siswa',
          `Memperbarui data peserta didik: ${nextName}.`,
          nextClass
        ),
      };
    });
  };

  const handleDeleteStudent = (id: string) => {
    updateActiveTenant((prev) => {
      const removed = prev.students.find((s) => s.id === id);
      const nextStudents = prev.students.filter((s) => s.id !== id);
      const nextSem1 = { ...prev.reports[1] };
      const nextSem2 = { ...prev.reports[2] };
      delete nextSem1[id];
      delete nextSem2[id];
      if (selectedStudentId === id) {
        setSelectedStudentId(nextStudents[0]?.id ?? '');
      }
      return {
        ...prev,
        students: nextStudents,
        reports: { 1: nextSem1, 2: nextSem2 },
        activityLogs: appendActivityLog(
          prev,
          'Direktori Siswa',
          `Menghapus data peserta didik: ${removed?.name ?? id}.`,
          removed?.classLevel ?? effectiveClassLevel
        ),
      };
    });
    showToast('Data siswa berhasil dihapus.');
  };

  const handleBatchDeleteStudents = (ids: string[]) => {
    if (ids.length === 0) return;
    const removeSet = new Set(ids);
    updateActiveTenant((prev) => {
      const removedStudents = prev.students.filter((s) => removeSet.has(s.id));
      const nextStudents = prev.students.filter((s) => !removeSet.has(s.id));
      const nextSem1 = { ...prev.reports[1] };
      const nextSem2 = { ...prev.reports[2] };
      for (const id of ids) {
        delete nextSem1[id];
        delete nextSem2[id];
      }
      if (removeSet.has(selectedStudentId)) {
        setSelectedStudentId(nextStudents[0]?.id ?? '');
      }
      return {
        ...prev,
        students: nextStudents,
        reports: { 1: nextSem1, 2: nextSem2 },
        activityLogs: appendActivityLog(
          prev,
          'Direktori Siswa',
          `Menghapus sekaligus ${removedStudents.length} data peserta didik.`,
          removedStudents[0]?.classLevel ?? effectiveClassLevel
        ),
      };
    });
    showToast(`${ids.length} data siswa berhasil dihapus.`);
  };

  const handleValidateAllSem2Placement = (targetClass?: ClassLevel) => {
    const scopedClass =
      activeUser.role === 'wali_kelas' && activeUser.assignedClassLevel
        ? activeUser.assignedClassLevel
        : targetClass;
    updateActiveTenant((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.placementStatus !== 'Mutasi Keluar' &&
        (!scopedClass || s.classLevel === scopedClass)
          ? { ...s, sem2PlacementValidated: true }
          : s
      ),
      activityLogs: appendActivityLog(
        prev,
        'Direktori Siswa',
        `Memvalidasi penempatan Semester 2${scopedClass ? ` untuk Kelas ${scopedClass}` : ''}.`,
        scopedClass ?? effectiveClassLevel,
        2
      ),
    }));
    showToast(
      scopedClass
        ? `Penempatan seluruh siswa Kelas ${scopedClass} Semester 2 telah divalidasi.`
        : 'Penempatan seluruh siswa aktif Semester 2 telah divalidasi.'
    );
  };

  const updateStudentReport = (
    semester: SemesterNumber,
    studentId: string,
    updater: (current: StudentSemesterReport) => StudentSemesterReport,
    logMeta?: { module: string; summary: string }
  ) => {
    updateActiveTenant((prev) => {
      const current =
        prev.reports[semester]?.[studentId] ??
        createEmptySemesterReport(prev.subjects);
      const targetStudent = prev.students.find((s) => s.id === studentId);
      const targetClass = targetStudent?.classLevel ?? effectiveClassLevel;
      return {
        ...prev,
        reports: {
          ...prev.reports,
          [semester]: {
            ...prev.reports[semester],
            [studentId]: updater(current),
          },
        },
        activityLogs: logMeta
          ? appendActivityLog(
              prev,
              logMeta.module,
              logMeta.summary,
              targetClass,
              semester
            )
          : prev.activityLogs,
      };
    });
  };

  const handleUpdateGrade = (
    studentId: string,
    subjectCode: SubjectCode,
    patch: Partial<SubjectGrade>
  ) => {
    const stuName =
      activeTenant.students.find((s) => s.id === studentId)?.name ?? 'Siswa';
    const subjName =
      activeTenant.subjects.find((s) => s.code === subjectCode)?.shortName ??
      subjectCode;
    const summary =
      patch.score !== undefined
        ? `Menginput nilai ${subjName} (${patch.score ?? 'kosong'}) untuk ${stuName}.`
        : `Memperbarui deskripsi capaian ${subjName} untuk ${stuName}.`;

    updateStudentReport(
      activeSem,
      studentId,
      (rep) => {
        const existingGrade = rep.grades?.[subjectCode] ?? {
          score: null,
          masteredTpIndex: 0,
          guidanceTpIndex: 1,
          description: '',
        };
        return {
          ...rep,
          grades: {
            ...rep.grades,
            [subjectCode]: {
              ...existingGrade,
              ...patch,
            },
          },
        };
      },
      { module: 'Nilai Akademik', summary }
    );
  };

  const handleBulkGenerateNarratives = (subjectCode?: SubjectCode) => {
    const isLocked = activeTenant.config.lockedSemesters[activeSem];
    if (isLocked) return;

    updateActiveTenant((prev) => {
      const nextSemReports = { ...prev.reports[activeSem] };
      const phaseSubjects = getPhaseSubjects(prev.subjects, effectiveClassLevel);
      const targetSubjects = subjectCode
        ? phaseSubjects.filter((s) => s.code === subjectCode)
        : phaseSubjects;

      for (const student of prev.students) {
        if (
          student.classLevel !== effectiveClassLevel ||
          student.placementStatus === 'Mutasi Keluar'
        ) {
          continue;
        }
        const rep =
          nextSemReports[student.id] ?? createEmptySemesterReport(prev.subjects);
        const nextGrades = { ...rep.grades };

        for (const subj of targetSubjects) {
          if (!canUserEditSubject(activeUser, subj.code, isLocked)) continue;
          const existing = nextGrades[subj.code];
          if (existing && existing.score !== null) {
            nextGrades[subj.code] = {
              ...existing,
              predicate: existing.predicate || computeGradePredicate(existing.score),
              description: generateCompetencyNarrative(
                existing.score,
                subj,
                activeSem,
                existing.masteredTpIndex,
                existing.guidanceTpIndex,
                existing.masteredTpText,
                existing.guidanceTpText
              ),
            };
          }
        }

        nextSemReports[student.id] = {
          ...rep,
          grades: nextGrades,
        };
      }

      return {
        ...prev,
        reports: {
          ...prev.reports,
          [activeSem]: nextSemReports,
        },
        activityLogs: appendActivityLog(
          prev,
          'Nilai Akademik',
          `Menyusun narasi capaian kompetensi otomatis untuk Kelas ${effectiveClassLevel}.`,
          effectiveClassLevel,
          activeSem
        ),
      };
    });

    showToast('Narasi capaian kompetensi berhasil disusun otomatis.');
  };

  const handleBatchApplyGrades = (
    entries: ParsedNaGradeEntry[],
    summaryLabel: string
  ): number => {
    const isLocked = activeTenant.config.lockedSemesters[activeSem];
    if (isLocked || entries.length === 0) return 0;

    const editableEntries = entries.filter((entry) =>
      canUserEditSubject(activeUser, entry.subjectCode, isLocked)
    );
    if (editableEntries.length === 0) return 0;

    updateActiveTenant((prev) => {
      const nextSemReports = { ...prev.reports[activeSem] };
      const subjectLookup = new Map(prev.subjects.map((s) => [s.code, s]));

      for (const entry of editableEntries) {
        const subject = subjectLookup.get(entry.subjectCode);
        if (!subject) continue;

        const rep =
          nextSemReports[entry.studentId] ??
          createEmptySemesterReport(prev.subjects);
        const existingGrade: SubjectGrade = rep.grades?.[entry.subjectCode] ?? {
          score: null,
          masteredTpIndex: 0,
          guidanceTpIndex: 1,
          description: '',
        };

        const tps = activeSem === 1 ? subject.tpSem1 : subject.tpSem2;
        const resolvedMasteredTp =
          entry.masteredTpText?.trim() ||
          getEffectiveTpText(
            existingGrade.masteredTpText,
            tps,
            existingGrade.masteredTpIndex
          );
        const resolvedGuidanceTp =
          entry.guidanceTpText?.trim() ||
          getEffectiveTpText(
            existingGrade.guidanceTpText,
            tps,
            existingGrade.guidanceTpIndex
          );

        const nextFormative =
          entry.formativeScore !== undefined
            ? entry.formativeScore
            : existingGrade.formativeScore;
        const nextPts =
          entry.ptsScore !== undefined ? entry.ptsScore : existingGrade.ptsScore;
        const nextPas =
          entry.pasScore !== undefined ? entry.pasScore : existingGrade.pasScore;

        const resolvedScore =
          entry.score !== null && entry.score !== undefined
            ? entry.score
            : (computeFinalScoreFromComponents(nextFormative, nextPts, nextPas) ??
              existingGrade.score);

        const resolvedDescription =
          entry.description?.trim() ||
          (resolvedScore !== null
            ? generateCompetencyNarrative(
                resolvedScore,
                subject,
                activeSem,
                existingGrade.masteredTpIndex,
                existingGrade.guidanceTpIndex,
                resolvedMasteredTp,
                resolvedGuidanceTp
              )
            : existingGrade.description);

        const resolvedPredicate =
          entry.predicate?.trim() || computeGradePredicate(resolvedScore);

        nextSemReports[entry.studentId] = {
          ...rep,
          grades: {
            ...rep.grades,
            [entry.subjectCode]: {
              ...existingGrade,
              formativeScore: nextFormative,
              ptsScore: nextPts,
              pasScore: nextPas,
              score: resolvedScore,
              predicate: resolvedPredicate,
              masteredTpText: resolvedMasteredTp,
              guidanceTpText: resolvedGuidanceTp,
              description: resolvedDescription,
            },
          },
        };
      }

      const studentCount = new Set(editableEntries.map((e) => e.studentId)).size;

      return {
        ...prev,
        reports: {
          ...prev.reports,
          [activeSem]: nextSemReports,
        },
        activityLogs: appendActivityLog(
          prev,
          'Nilai Akademik',
          `Generate NA otomatis (${summaryLabel}): ${editableEntries.length} nilai untuk ${studentCount} siswa Kelas ${effectiveClassLevel}.`,
          effectiveClassLevel,
          activeSem
        ),
      };
    });

    showToast(
      `Generate NA berhasil: ${editableEntries.length} nilai (${summaryLabel}) terisi otomatis.`
    );
    return editableEntries.length;
  };

  const handleUpdateKokurikuler = (
    studentId: string,
    theme: string,
    description: string,
    predicate?: string
  ) => {
    const stuName =
      activeTenant.students.find((s) => s.id === studentId)?.name ?? 'Siswa';
    updateStudentReport(
      activeSem,
      studentId,
      (rep) => ({
        ...rep,
        kokurikulerTheme: theme,
        kokurikulerDescription: description,
        ...(predicate !== undefined ? { kokurikulerPredicate: predicate } : {}),
      }),
      {
        module: 'Kokurikuler, Ekskul & Prestasi',
        summary: `Memperbarui penilaian kokurikuler untuk ${stuName}.`,
      }
    );
  };

  const handleSaveAllKokurikuler = (
    entriesByStudent: Record<string, { predicate: string; description: string }>
  ) => {
    const isLocked = activeTenant.config.lockedSemesters[activeSem];
    if (isLocked) return;

    const studentIds = Object.keys(entriesByStudent);
    if (studentIds.length === 0) return;

    const filledCount = studentIds.filter((id) => {
      const entry = entriesByStudent[id];
      return Boolean(entry?.predicate.trim() || entry?.description.trim());
    }).length;

    updateActiveTenant((prev) => {
      const nextSemReports = { ...prev.reports[activeSem] };
      for (const studentId of studentIds) {
        const entry = entriesByStudent[studentId];
        if (!entry) continue;
        const rep =
          nextSemReports[studentId] ?? createEmptySemesterReport(prev.subjects);
        nextSemReports[studentId] = {
          ...rep,
          kokurikulerPredicate: entry.predicate.trim(),
          kokurikulerDescription: entry.description.trim(),
        };
      }
      return {
        ...prev,
        reports: { ...prev.reports, [activeSem]: nextSemReports },
        activityLogs: appendActivityLog(
          prev,
          'Kokurikuler, Ekskul & Prestasi',
          `Menyimpan Penilaian Kokurikuler (${filledCount}/${studentIds.length} siswa terisi) untuk Kelas ${effectiveClassLevel}.`,
          effectiveClassLevel,
          activeSem
        ),
      };
    });

    showToast(
      `Penilaian Kokurikuler untuk ${studentIds.length} siswa berhasil disimpan (${filledCount} terisi).`
    );
  };

  const handleUpdateExtracurriculars = (
    studentId: string,
    entries: ExtracurricularEntry[]
  ) => {
    const stuName =
      activeTenant.students.find((s) => s.id === studentId)?.name ?? 'Siswa';
    updateStudentReport(
      activeSem,
      studentId,
      (rep) => ({
        ...rep,
        extracurriculars: entries,
      }),
      {
        module: 'Kokurikuler, Ekskul & Prestasi',
        summary: `Memperbarui kegiatan ekstrakurikuler (${entries.length} item) untuk ${stuName}.`,
      }
    );
  };

  const handleUpdateAchievements = (
    studentId: string,
    entries: AchievementEntry[]
  ) => {
    const stuName =
      activeTenant.students.find((s) => s.id === studentId)?.name ?? 'Siswa';
    updateStudentReport(
      activeSem,
      studentId,
      (rep) => ({
        ...rep,
        achievements: entries,
      }),
      {
        module: 'Kokurikuler, Ekskul & Prestasi',
        summary: `Memperbarui catatan prestasi (${entries.length} item) untuk ${stuName}.`,
      }
    );
  };

  const handleUpdateHealth = (
    studentId: string,
    patch: Partial<HealthAssessment>
  ) => {
    const stuName =
      activeTenant.students.find((s) => s.id === studentId)?.name ?? 'Siswa';
    updateStudentReport(
      activeSem,
      studentId,
      (rep) => ({
        ...rep,
        health: {
          ...rep.health,
          ...patch,
        },
      }),
      {
        module: 'Aspek Fisik, Presensi & Catatan',
        summary: `Memperbarui penilaian aspek fisik untuk ${stuName}.`,
      }
    );
  };

  const handleSetAllHealthNormal = () => {
    updateActiveTenant((prev) => {
      const nextSemReports = { ...prev.reports[activeSem] };
      for (const student of prev.students) {
        if (
          student.classLevel !== effectiveClassLevel ||
          student.placementStatus === 'Mutasi Keluar'
        ) {
          continue;
        }
        const rep =
          nextSemReports[student.id] ?? createEmptySemesterReport(prev.subjects);
        nextSemReports[student.id] = {
          ...rep,
          health: {
            ...rep.health,
            hearing: 'Baik (B)',
            hearingNotes: rep.health?.hearingNotes ?? '',
            vision: 'Baik (B)',
            visionNotes: rep.health?.visionNotes ?? '',
            dental: 'Baik (B)',
            dentalNotes: rep.health?.dentalNotes ?? '',
            other: rep.health?.other ?? '',
            otherNotes: rep.health?.otherNotes ?? '',
          },
        };
      }
      return {
        ...prev,
        reports: { ...prev.reports, [activeSem]: nextSemReports },
        activityLogs: appendActivityLog(
          prev,
          'Aspek Fisik, Presensi & Catatan',
          `Mengatur seluruh penilaian aspek fisik siswa Kelas ${effectiveClassLevel} menjadi Baik (B).`,
          effectiveClassLevel,
          activeSem
        ),
      };
    });
    showToast('Seluruh kondisi aspek fisik siswa telah diatur ke Baik (B).');
  };

  const handleSaveAllHealth = (
    healthByStudent: Record<string, HealthAssessment>
  ) => {
    const isLocked = activeTenant.config.lockedSemesters[activeSem];
    if (isLocked) return;

    const studentIds = Object.keys(healthByStudent);
    if (studentIds.length === 0) return;

    const nowIso = new Date().toISOString();

    updateActiveTenant((prev) => {
      const nextSemReports = { ...prev.reports[activeSem] };
      for (const studentId of studentIds) {
        const entry = healthByStudent[studentId];
        if (!entry) continue;
        const rep =
          nextSemReports[studentId] ?? createEmptySemesterReport(prev.subjects);
        nextSemReports[studentId] = {
          ...rep,
          health: {
            ...rep.health,
            ...entry,
            savedToReport: true,
            savedAt: nowIso,
          },
        };
      }
      return {
        ...prev,
        reports: { ...prev.reports, [activeSem]: nextSemReports },
        activityLogs: appendActivityLog(
          prev,
          'Aspek Fisik, Presensi & Catatan',
          `Menyimpan data Pemantauan Aspek Fisik & Kesehatan untuk ${studentIds.length} siswa ke lembar Cetak Rapor A4.`,
          effectiveClassLevel,
          activeSem
        ),
      };
    });
    showToast(
      `Data Pemantauan Aspek Fisik & Kesehatan untuk ${studentIds.length} siswa berhasil disimpan ke Cetak Rapor A4.`
    );
  };

  const handleUpdateAttendance = (
    studentId: string,
    patch: Partial<AttendanceRecord>
  ) => {
    const stuName =
      activeTenant.students.find((s) => s.id === studentId)?.name ?? 'Siswa';
    updateStudentReport(
      activeSem,
      studentId,
      (rep) => ({
        ...rep,
        attendance: {
          ...rep.attendance,
          ...patch,
        },
      }),
      {
        module: 'Presensi & Catatan',
        summary: `Memperbarui rekap ketidakhadiran (S/I/A) untuk ${stuName}.`,
      }
    );
  };

  const handleUpdateHomeroomNote = (studentId: string, note: string) => {
    const stuName =
      activeTenant.students.find((s) => s.id === studentId)?.name ?? 'Siswa';
    updateStudentReport(
      activeSem,
      studentId,
      (rep) => ({
        ...rep,
        homeroomNote: note,
      }),
      {
        module: 'Presensi & Catatan',
        summary: `Memperbarui catatan wali kelas untuk ${stuName}.`,
      }
    );
  };

  const handleSaveAllAttendanceNotes = (
    entriesByStudent: Record<
      string,
      { attendance: AttendanceRecord; homeroomNote: string }
    >
  ) => {
    const isLocked = activeTenant.config.lockedSemesters[activeSem];
    if (isLocked) return;

    const studentIds = Object.keys(entriesByStudent);
    if (studentIds.length === 0) return;

    const notesCount = studentIds.filter((id) =>
      Boolean(entriesByStudent[id]?.homeroomNote.trim())
    ).length;

    updateActiveTenant((prev) => {
      const nextSemReports = { ...prev.reports[activeSem] };
      for (const studentId of studentIds) {
        const entry = entriesByStudent[studentId];
        if (!entry) continue;
        const rep =
          nextSemReports[studentId] ?? createEmptySemesterReport(prev.subjects);
        nextSemReports[studentId] = {
          ...rep,
          attendance: {
            sick: Math.max(0, Math.round(Number(entry.attendance.sick) || 0)),
            permission: Math.max(
              0,
              Math.round(Number(entry.attendance.permission) || 0)
            ),
            alpha: Math.max(0, Math.round(Number(entry.attendance.alpha) || 0)),
          },
          homeroomNote: entry.homeroomNote.trim(),
        };
      }
      return {
        ...prev,
        reports: { ...prev.reports, [activeSem]: nextSemReports },
        activityLogs: appendActivityLog(
          prev,
          'Aspek Fisik, Presensi & Catatan',
          `Menyimpan Rekap Presensi & Catatan Wali Kelas untuk ${studentIds.length} siswa (${notesCount} catatan terisi) di Kelas ${effectiveClassLevel}.`,
          effectiveClassLevel,
          activeSem
        ),
      };
    });

    showToast(
      `Rekap Presensi & Catatan Wali Kelas untuk ${studentIds.length} siswa berhasil disimpan.`
    );
  };

  const handleSaveReportArchiveLink = (
    entry: Omit<ReportArchiveLink, 'id' | 'savedByUserId' | 'savedByName' | 'savedAt'>
  ) => {
    const nowIso = new Date().toISOString();
    const newRecord: ReportArchiveLink = {
      ...entry,
      id: `rlink-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      savedByUserId: activeUser.id,
      savedByName: activeUser.name,
      savedAt: nowIso,
    };

    updateActiveTenant((prev) => {
      const existing = prev.reportArchiveLinks ?? [];
      // Update jika URL identik untuk konteks (tahun, semester, kelas) yang sama, jika tidak tambahkan sebagai link baru (mendukung Google Drive + penyimpanan lain)
      const duplicateIdx = existing.findIndex(
        (item) =>
          item.schoolYear === entry.schoolYear &&
          item.semester === entry.semester &&
          item.classLevel === entry.classLevel &&
          item.url.trim().toLowerCase() === entry.url.trim().toLowerCase()
      );
      const nextLinks =
        duplicateIdx >= 0
          ? existing.map((item, idx) =>
              idx === duplicateIdx ? { ...newRecord, id: item.id } : item
            )
          : [newRecord, ...existing];

      return {
        ...prev,
        config:
          entry.provider === 'Google Drive'
            ? { ...prev.config, googleDriveReportUrl: entry.url }
            : prev.config,
        reportArchiveLinks: nextLinks,
        activityLogs: appendActivityLog(
          prev,
          'Cetak Rapor A4',
          `Menyimpan Link Rapor (${entry.provider}) untuk ${entry.rombelName} Semester ${entry.semester} Tahun Pelajaran ${entry.schoolYear}.`,
          entry.classLevel,
          entry.semester
        ),
      };
    });

    showToast(
      `Link Rapor (${entry.provider}) berhasil disimpan dan siap diakses Admin Sekolah.`
    );
  };

  const handleDeleteReportArchiveLink = (linkId: string) => {
    updateActiveTenant((prev) => {
      const target = (prev.reportArchiveLinks ?? []).find((l) => l.id === linkId);
      const nextLinks = (prev.reportArchiveLinks ?? []).filter(
        (l) => l.id !== linkId
      );
      return {
        ...prev,
        reportArchiveLinks: nextLinks,
        activityLogs: target
          ? appendActivityLog(
              prev,
              'Cetak Rapor A4',
              `Menghapus Link Rapor (${target.provider}) untuk ${target.rombelName} Semester ${target.semester} (${target.schoolYear}).`,
              target.classLevel,
              target.semester
            )
          : prev.activityLogs,
      };
    });
    showToast('Link rapor berhasil dihapus.');
  };

  const handleUpdatePromotion = (
    studentId: string,
    patch: Partial<PromotionDecision>
  ) => {
    const stuName =
      activeTenant.students.find((s) => s.id === studentId)?.name ?? 'Siswa';
    updateStudentReport(
      2,
      studentId,
      (rep) => ({
        ...rep,
        promotion: {
          ...rep.promotion,
          ...patch,
        },
      }),
      {
        module: 'Kenaikan Kelas',
        summary: `Memperbarui keputusan kenaikan/kelulusan untuk ${stuName}.`,
      }
    );
  };

  const handleApplyAllPromotionRecommendations = () => {
    updateActiveTenant((prev) => {
      const nextSem2 = { ...prev.reports[2] };
      const reportSubjects = getReportSubjectsForClass(
        prev.subjects,
        effectiveClassLevel,
        prev.classProfiles[effectiveClassLevel]
      );
      for (const student of prev.students) {
        if (
          student.classLevel !== effectiveClassLevel ||
          student.placementStatus === 'Mutasi Keluar'
        ) {
          continue;
        }
        const rep =
          nextSem2[student.id] ?? createEmptySemesterReport(prev.subjects);
        const evalRes = evaluatePromotionRecommendation(
          student,
          rep,
          reportSubjects,
          prev.config
        );
        nextSem2[student.id] = {
          ...rep,
          promotion: {
            ...rep.promotion,
            status: evalRes.recommendedStatus,
          },
        };
      }
      return {
        ...prev,
        reports: { ...prev.reports, 2: nextSem2 },
        activityLogs: appendActivityLog(
          prev,
          'Kenaikan Kelas',
          `Menerapkan rekomendasi kenaikan kelas otomatis untuk Kelas ${effectiveClassLevel}.`,
          effectiveClassLevel,
          2
        ),
      };
    });
    showToast('Rekomendasi kenaikan kelas otomatis telah diterapkan ke kelas aktif.');
  };

  const handleValidateAllPromotionByPrincipal = () => {
    const today = new Date().toISOString().slice(0, 10);
    updateActiveTenant((prev) => {
      const nextSem2 = { ...prev.reports[2] };
      for (const student of prev.students) {
        if (
          student.classLevel !== prev.config.classLevel ||
          student.placementStatus === 'Mutasi Keluar'
        ) {
          continue;
        }
        const rep =
          nextSem2[student.id] ?? createEmptySemesterReport(prev.subjects);
        nextSem2[student.id] = {
          ...rep,
          promotion: {
            ...rep.promotion,
            validatedByPrincipal: true,
            validatedAt: today,
          },
        };
      }
      return {
        ...prev,
        reports: { ...prev.reports, 2: nextSem2 },
      };
    });
    showToast('Seluruh keputusan kenaikan kelas telah disahkan oleh Kepala Sekolah.');
  };

  const handleSwitchUser = (userId: string) => {
    const target = activeTenant.users.find((u) => u.id === userId);
    if (!target) return;

    const assignedLvl =
      target.role === 'wali_kelas' ? target.assignedClassLevel : undefined;

    setPlatform((prev) => {
      const nextTenants = assignedLvl
        ? prev.tenants.map((t) => {
            if (t.id !== activeTenant.id) return t;
            const profile = t.classProfiles[assignedLvl];
            return {
              ...t,
              school: {
                ...t.school,
                homeroomTeacherName: profile.homeroomTeacherName,
                homeroomTeacherNip: profile.homeroomTeacherNip,
              },
              config: {
                ...t.config,
                classLevel: assignedLvl,
                rombelName: profile.rombelName,
                artBranch: profile.artBranch,
              },
            };
          })
        : prev.tenants;

      return {
        ...prev,
        tenants: nextTenants,
        session: {
          ...prev.session,
          userId,
        },
      };
    });

    if (
      target.role === 'guru_mapel' &&
      !['dashboard', 'grades', 'print'].includes(activeSection)
    ) {
      setActiveSection('grades');
    } else if (
      target.role !== 'admin_kepsek' &&
      ['users', 'teacher_reports', 'access'].includes(activeSection)
    ) {
      setActiveSection('dashboard');
    }
    showToast(
      `Beralih akun ke ${target.name} (${getRoleLabel(target.role)}${
        assignedLvl ? ` · Kelas ${assignedLvl}` : ''
      }).`
    );
  };

  const handleAddUser = (
    user: Omit<UserAccount, 'id'>,
    syncClassProfile?: boolean
  ) => {
    const newUser: UserAccount = { ...user, id: `usr-${Date.now()}` };
    updateActiveTenant((prev) => {
      let nextClassProfiles = prev.classProfiles;
      let nextSchool = prev.school;

      if (
        syncClassProfile &&
        newUser.role === 'wali_kelas' &&
        newUser.assignedClassLevel
      ) {
        const lvl = newUser.assignedClassLevel;
        nextClassProfiles = {
          ...prev.classProfiles,
          [lvl]: {
            ...prev.classProfiles[lvl],
            homeroomTeacherName: newUser.name,
            homeroomTeacherNip: newUser.nip,
          },
        };
        if (prev.config.classLevel === lvl) {
          nextSchool = {
            ...prev.school,
            homeroomTeacherName: newUser.name,
            homeroomTeacherNip: newUser.nip,
          };
        }
      }

      return {
        ...prev,
        users: [...prev.users, newUser],
        classProfiles: nextClassProfiles,
        school: nextSchool,
      };
    });
    showToast(
      `Akun ${getRoleLabel(newUser.role)} "${newUser.name}" berhasil ditambahkan.`
    );
  };

  const handleUpdateUser = (
    userId: string,
    patch: Partial<UserAccount>,
    syncClassProfile?: boolean
  ) => {
    updateActiveTenant((prev) => {
      const nextUsers = prev.users.map((u) =>
        u.id === userId ? { ...u, ...patch } : u
      );
      const updatedUser = nextUsers.find((u) => u.id === userId);
      let nextClassProfiles = prev.classProfiles;
      let nextSchool = prev.school;

      if (
        syncClassProfile &&
        updatedUser &&
        updatedUser.role === 'wali_kelas' &&
        updatedUser.assignedClassLevel
      ) {
        const lvl = updatedUser.assignedClassLevel;
        nextClassProfiles = {
          ...prev.classProfiles,
          [lvl]: {
            ...prev.classProfiles[lvl],
            homeroomTeacherName: updatedUser.name,
            homeroomTeacherNip: updatedUser.nip,
          },
        };
        if (prev.config.classLevel === lvl) {
          nextSchool = {
            ...prev.school,
            homeroomTeacherName: updatedUser.name,
            homeroomTeacherNip: updatedUser.nip,
          };
        }
      }

      return {
        ...prev,
        users: nextUsers,
        classProfiles: nextClassProfiles,
        school: nextSchool,
      };
    });
    showToast('Perubahan data pengguna berhasil disimpan.');
  };

  const handleDeleteUser = (userId: string) => {
    updateActiveTenant((prev) => ({
      ...prev,
      users: prev.users.filter((u) => u.id !== userId),
    }));
    showToast('Akun pengguna sekolah berhasil dihapus.');
  };

  const handleToggleSemesterLock = (semester: SemesterNumber) => {
    updateActiveTenant((prev) => {
      const nextLocked = !prev.config.lockedSemesters[semester];
      return {
        ...prev,
        config: {
          ...prev.config,
          lockedSemesters: {
            ...prev.config.lockedSemesters,
            [semester]: nextLocked,
          },
        },
      };
    });
  };

  const handleImportSchoolState = (nextState: AppState) => {
    updateActiveTenant((prev) => ({
      ...prev,
      school: nextState.school,
      classProfiles: {
        ...createDefaultClassProfiles(),
        ...(nextState.classProfiles ?? {}),
      },
      config: nextState.config,
      subjects: nextState.subjects,
      students: nextState.students,
      reports: nextState.reports,
      users: nextState.users,
      reportArchiveLinks: nextState.reportArchiveLinks ?? prev.reportArchiveLinks ?? [],
    }));
    const first = nextState.students.find(
      (s) => s.classLevel === nextState.config.classLevel
    );
    setSelectedStudentId(first?.id ?? nextState.students[0]?.id ?? '');
    setActiveSection('dashboard');
    showToast('Backup data sekolah berhasil dipulihkan.');
  };

  // =========================================================================
  // RENDER MODE 0A: HALAMAN HOME (PUBLIC LANDING PAGE)
  // =========================================================================
  if (platform.session.mode === 'home') {
    const activeSessionSummary =
      platform.session.authMode === 'super_admin'
        ? {
            name: platform.superAdmin.name,
            roleLabel: 'Admin Utama / Pengembang',
          }
        : platform.session.authMode === 'school_user'
          ? {
              name: activeUser.name,
              roleLabel:
                activeUser.role === 'wali_kelas' && activeUser.assignedClassLevel
                  ? `Wali Kelas ${activeUser.assignedClassLevel} · ${activeTenant.school.name}`
                  : `${getRoleLabel(activeUser.role)} · ${activeTenant.school.name}`,
            }
          : null;

    return (
      <>
        <HomeView
          onGoToLogin={() =>
            setPlatform((prev) => ({
              ...prev,
              session: { ...prev.session, mode: 'login' },
            }))
          }
          onOpenHelp={() => setHelpModalOpen(true)}
          onTriggerUpdate={() => void handleTriggerAppUpdate()}
          appVersion={appliedAppVersion}
          onResumeSystem={handleResumeSystem}
          onLogout={handleLogout}
          activeSessionSummary={activeSessionSummary}
          registeredSchoolsCount={platform.tenants.length}
        />
        <HelpSupportModal
          open={helpModalOpen}
          onClose={() => setHelpModalOpen(false)}
          defaultSenderName={activeSessionSummary?.name ?? ''}
          defaultSchoolOrRole={activeSessionSummary?.roleLabel ?? ''}
        />
        <AppUpdateModal
          open={updateModalOpen}
          onClose={() => setUpdateModalOpen(false)}
          isSyncing={isSyncingUpdate}
          release={latestRelease}
          appliedVersion={appliedAppVersion}
          lastSyncedAt={lastUpdatedAt}
          syncError={updateSyncError}
          onRetrySync={() => void handleTriggerAppUpdate()}
        />
        {toastMessage && (
          <div className="no-print fixed bottom-5 right-5 z-50 bg-[#0C3838] text-white text-xs font-medium px-4 py-3 rounded-lg shadow-lg max-w-sm">
            {toastMessage}
          </div>
        )}
      </>
    );
  }

  // =========================================================================
  // RENDER MODE 0B: HALAMAN LOGIN MASUK KE SISTEM
  // =========================================================================
  if (platform.session.mode === 'login') {
    return (
      <>
        <LoginView
          onLogin={handleLogin}
          onPublicRegisterSchoolAdmin={handlePublicRegisterSchoolAdmin}
          onBackToHome={handleGoToHome}
        />
        {toastMessage && (
          <div className="no-print fixed bottom-5 right-5 z-50 bg-[#0C3838] text-white text-xs font-medium px-4 py-3 rounded-lg shadow-lg max-w-sm">
            {toastMessage}
          </div>
        )}
      </>
    );
  }

  // =========================================================================
  // RENDER MODE 1: ADMIN UTAMA (OWNER & DEVELOPER)
  // =========================================================================
  if (platform.session.mode === 'super_admin') {
    const pendingCount = platform.tenants.filter(
      (t) => t.status === 'Menunggu Verifikasi'
    ).length;

    return (
      <div className="min-h-screen flex bg-[#F6F7F5] text-slate-900">
        <SuperAdminSidebar
          activeSection={superAdminSection}
          onSelectSection={setSuperAdminSection}
          superAdmin={platform.superAdmin}
          totalTenants={platform.tenants.length}
          pendingCount={pendingCount}
          onGoToHome={handleGoToHome}
          onLogout={handleLogout}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Bar (Breadcrumb + Owner Context + Home + 1 Primary CTA) */}
          <header className="no-print sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-6">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md"
                aria-label="Buka menu navigasi"
              >
                <Menu className="w-5 h-5" />
              </button>
              <nav
                aria-label="Breadcrumb"
                className="flex items-center gap-2 text-sm min-w-0"
              >
                <span className="text-slate-400 whitespace-nowrap hidden sm:inline">
                  KawanRapor Admin Utama
                </span>
                <span className="text-slate-300 hidden sm:inline">/</span>
                <span className="font-semibold text-slate-900 truncate">
                  {SA_SECTION_TITLES[superAdminSection]}
                </span>
              </nav>
            </div>

            <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 whitespace-nowrap">
              <span className="font-medium text-slate-700">
                Pemilik & Pengembang
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {platform.tenants.length} Sekolah Terdaftar
              </span>
            </div>

            <div className="shrink-0 flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleTriggerAppUpdate()}
                title={`Update aplikasi terbaru (v${appliedAppVersion}) tanpa mengubah data`}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F4C4C] bg-[#E9F3F2] border border-[#0F4C4C]/25 rounded-lg hover:bg-[#d8ebe9] transition-colors whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Update</span>
              </button>
              <button
                type="button"
                onClick={() => setHelpModalOpen(true)}
                title="Bantuan & kirim pertanyaan ke longya332@gmail.com"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <HelpCircle className="w-3.5 h-3.5 text-[#0F4C4C]" />
                <span className="hidden sm:inline">Help</span>
              </button>
              <button
                type="button"
                onClick={handleGoToHome}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <Home className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Home</span>
              </button>
              <button
                type="button"
                onClick={() => setSuperAdminSection('sa_register')}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-[#0F4C4C] rounded-lg hover:bg-[#0B3B3B] transition-colors whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Daftarkan Admin Sekolah</span>
              </button>
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-8">
            <div className="max-w-6xl mx-auto">
              <SuperAdminView
                platform={platform}
                activeSection={superAdminSection}
                onSelectSection={setSuperAdminSection}
                onRegisterSchoolAdmin={handleRegisterSchoolAdmin}
                onUpdateTenantMeta={handleUpdateTenantMeta}
                onDeleteTenant={handleDeleteTenant}
                onEnterSchoolSession={handleEnterSchoolSession}
                onUpdateSuperAdmin={handleUpdateSuperAdmin}
                onImportPlatform={handleImportPlatform}
                onResetPlatform={handleResetPlatform}
              />
            </div>
          </main>
        </div>

        <HelpSupportModal
          open={helpModalOpen}
          onClose={() => setHelpModalOpen(false)}
          defaultSenderName={platform.superAdmin.name}
          defaultSchoolOrRole="Admin Utama / Pemilik & Pengembang Aplikasi"
        />
        <AppUpdateModal
          open={updateModalOpen}
          onClose={() => setUpdateModalOpen(false)}
          isSyncing={isSyncingUpdate}
          release={latestRelease}
          appliedVersion={appliedAppVersion}
          lastSyncedAt={lastUpdatedAt}
          syncError={updateSyncError}
          onRetrySync={() => void handleTriggerAppUpdate()}
        />

        {toastMessage && (
          <div className="no-print fixed bottom-5 right-5 z-50 bg-[#0C3838] text-white text-xs font-medium px-4 py-3 rounded-lg shadow-lg max-w-sm">
            {toastMessage}
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // RENDER MODE 2: RUANG KERJA SEKOLAH (ADMIN SEKOLAH / WALI KELAS / GURU MAPEL)
  // =========================================================================
  return (
    <div className="min-h-screen flex bg-[#F6F7F5] text-slate-900">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        config={effectiveConfig}
        onChangeSemester={handleChangeSemester}
        onChangeClassLevel={handleChangeClassLevel}
        onOpenChangeSchoolYear={
          activeUser.role === 'admin_kepsek' ? handleOpenSchoolYearModal : undefined
        }
        canReturnToSuperAdmin={Boolean(platform.session.enteredFromSuperAdmin)}
        onReturnToSuperAdmin={handleReturnToSuperAdmin}
        onGoToHome={handleGoToHome}
        onLogout={handleLogout}
        activeUser={activeUser}
        schoolName={activeTenant.school.name}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header Bar (Breadcrumb + Context + Home + 1 Primary Action) */}
        <header className="no-print sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-2 text-sm min-w-0"
            >
              <span className="text-slate-400 whitespace-nowrap hidden sm:inline truncate max-w-[180px]">
                {activeTenant.school.name}
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-900 truncate">
                {SCHOOL_SECTION_TITLES[activeSection]}
              </span>
            </nav>
          </div>

          <div className="hidden xl:flex items-center gap-2 text-xs text-slate-500 whitespace-nowrap">
            <span className="font-mono tabular-nums font-medium text-slate-700">
              TP {effectiveConfig.schoolYear}
            </span>
            <span aria-hidden="true">·</span>
            <span>Semester {activeSem}</span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-slate-700">
              {activeClassProfile.rombelName} ({getPhaseForClass(effectiveClassLevel)})
            </span>
            <span aria-hidden="true">·</span>
            <span>{getRoleLabel(activeUser.role)}</span>
          </div>

          <div className="shrink-0 flex items-center gap-2">
            {activeUser.role === 'admin_kepsek' && (
              <button
                type="button"
                onClick={handleOpenSchoolYearModal}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F4C4C] bg-[#E9F3F2] border border-[#0F4C4C]/25 rounded-lg hover:bg-[#d8ebe9] transition-colors whitespace-nowrap"
                title={`Tahun Pelajaran aktif: ${effectiveConfig.schoolYear}. Klik untuk mengganti.`}
              >
                <CalendarRange className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Ganti Tahun Pelajaran</span>
                <span className="sm:hidden font-mono tabular-nums">
                  {effectiveConfig.schoolYear}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleTriggerAppUpdate()}
              title={`Cek dan terapkan update terbaru (v${appliedAppVersion}) tanpa mengubah data Anda`}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-[#0F4C4C] bg-[#E9F3F2] border border-[#0F4C4C]/25 rounded-lg hover:bg-[#d8ebe9] transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">Update</span>
            </button>
            <button
              type="button"
              onClick={() => setHelpModalOpen(true)}
              title="Bantuan & kirim pertanyaan ke email Admin (longya332@gmail.com)"
              className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <HelpCircle className="w-3.5 h-3.5 shrink-0 text-[#0F4C4C]" />
              <span className="hidden md:inline">Help</span>
            </button>
            <button
              type="button"
              onClick={handleGoToHome}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Home className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Home</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('print')}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-[#0F4C4C] rounded-lg hover:bg-[#0B3B3B] transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cetak Rapor A4</span>
              <span className="sm:hidden">Rapor</span>
            </button>
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="flex-1 p-4 sm:p-8 print:p-0">
          <div className="max-w-6xl mx-auto print:max-w-none">
            {activeSection === 'dashboard' && (
              <DashboardView
                state={activeSchoolAppState}
                activeUser={activeUser}
                onNavigate={handleNavigate}
                onChangeClassLevel={handleChangeClassLevel}
                onUpdateConfig={handleUpdateConfig}
              />
            )}

            {activeSection === 'master' && (
              <MasterDataView
                school={activeTenant.school}
                classProfiles={activeTenant.classProfiles}
                config={effectiveConfig}
                subjects={activeTenant.subjects}
                students={activeTenant.students}
                activeUser={activeUser}
                onUpdateSchool={handleUpdateSchool}
                onUpdateClassProfile={handleUpdateClassProfile}
                onUpdateConfig={handleUpdateConfig}
                onSelectActiveClass={handleChangeClassLevel}
                onUpdateSubjectTps={handleUpdateSubjectTps}
                onAddSubject={handleAddSubject}
                onDeleteSubject={handleDeleteSubject}
                onAddStudent={handleAddStudent}
                onUpdateStudent={handleUpdateStudent}
                onDeleteStudent={handleDeleteStudent}
              />
            )}

            {activeSection === 'users' && activeUser.role === 'admin_kepsek' && (
              <SchoolUsersView
                users={activeTenant.users}
                schoolName={activeTenant.school.name}
                onAddUser={handleAddUser}
                onUpdateUser={handleUpdateUser}
                onDeleteUser={handleDeleteUser}
              />
            )}

            {activeSection === 'teacher_reports' && activeUser.role === 'admin_kepsek' && (
              <TeacherReportsView
                state={activeSchoolAppState}
                activityLogs={activeTenant.activityLogs ?? []}
                onInspectClass={handleInspectClassFromReport}
                onClearActivityLogs={handleClearActivityLogs}
                onDeleteActivityLogs={handleDeleteActivityLogs}
                onDeleteReportArchiveLink={handleDeleteReportArchiveLink}
              />
            )}

            {activeSection === 'students' && (
              <StudentsView
                students={activeTenant.students}
                config={effectiveConfig}
                activeUser={activeUser}
                onAddStudent={handleAddStudent}
                onBatchImportStudents={handleBatchImportStudents}
                onUpdateStudent={handleUpdateStudent}
                onDeleteStudent={handleDeleteStudent}
                onBatchDeleteStudents={handleBatchDeleteStudents}
                onValidateAllSem2Placement={handleValidateAllSem2Placement}
              />
            )}

            {activeSection === 'grades' && (
              <AcademicGradesView
                students={activeClassStudents}
                subjects={activeTenant.subjects}
                reports={activeReports}
                school={activeTenant.school}
                config={effectiveConfig}
                classProfile={activeClassProfile}
                activeUser={activeUser}
                selectedStudentId={selectedStudentId}
                onSelectStudentId={setSelectedStudentId}
                onUpdateGrade={handleUpdateGrade}
                onUpdateClassProfile={handleUpdateClassProfile}
                onBulkGenerateNarratives={handleBulkGenerateNarratives}
                onBatchApplyGrades={handleBatchApplyGrades}
              />
            )}

            {(activeSection === 'ekskul' || activeSection === 'kokurikuler') && (
              <EkskulPrestasiView
                students={activeClassStudents}
                reports={activeReports}
                config={effectiveConfig}
                school={activeTenant.school}
                classProfile={activeClassProfile}
                activeUser={activeUser}
                selectedStudentId={selectedStudentId}
                onSelectStudentId={setSelectedStudentId}
                onUpdateKokurikuler={handleUpdateKokurikuler}
                onSaveAllKokurikuler={handleSaveAllKokurikuler}
                onUpdateExtracurriculars={handleUpdateExtracurriculars}
                onUpdateAchievements={handleUpdateAchievements}
              />
            )}

            {(activeSection === 'attendance' || activeSection === 'health') && (
              <AttendanceNotesView
                students={activeClassStudents}
                reports={activeReports}
                config={effectiveConfig}
                school={activeTenant.school}
                activeUser={activeUser}
                onUpdateHealth={handleUpdateHealth}
                onSetAllHealthNormal={handleSetAllHealthNormal}
                onSaveAllHealth={handleSaveAllHealth}
                onNavigateToPrint={() => setActiveSection('print')}
                onUpdateAttendance={handleUpdateAttendance}
                onUpdateHomeroomNote={handleUpdateHomeroomNote}
                onSaveAllAttendanceNotes={handleSaveAllAttendanceNotes}
              />
            )}

            {activeSection === 'promotion' && activeSem === 2 && (
              <PromotionView
                students={activeClassStudents}
                subjects={getReportSubjectsForClass(
                  activeTenant.subjects,
                  effectiveClassLevel,
                  activeClassProfile
                )}
                sem2Reports={activeTenant.reports[2]}
                config={effectiveConfig}
                activeUser={activeUser}
                onUpdateConfig={handleUpdateConfig}
                onUpdatePromotion={handleUpdatePromotion}
                onApplyAllRecommendations={handleApplyAllPromotionRecommendations}
                onValidateAllByPrincipal={handleValidateAllPromotionByPrincipal}
              />
            )}

            {activeSection === 'print' && (
              <ReportPrintView
                state={activeSchoolAppState}
                activeUser={activeUser}
                selectedStudentId={selectedStudentId}
                onSelectStudentId={setSelectedStudentId}
                onUpdateConfig={handleUpdateConfig}
                onSaveReportArchiveLink={handleSaveReportArchiveLink}
                onDeleteReportArchiveLink={handleDeleteReportArchiveLink}
              />
            )}

            {activeSection === 'access' && activeUser.role === 'admin_kepsek' && (
              <AccessControlView
                state={activeSchoolAppState}
                activeUser={activeUser}
                onSwitchUser={handleSwitchUser}
                onAddUser={handleAddUser}
                onDeleteUser={handleDeleteUser}
                onToggleSemesterLock={handleToggleSemesterLock}
                onImportState={handleImportSchoolState}
              />
            )}
          </div>
        </main>
      </div>

      {/* Modal Ganti Tahun Pelajaran (Khusus Admin Sekolah) */}
      {showSchoolYearModal && activeUser.role === 'admin_kepsek' && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <CalendarRange className="w-5 h-5 text-[#0F4C4C]" />
                <h2 className="text-base font-semibold text-slate-900">
                  Ganti Tahun Pelajaran
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowSchoolYearModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-md"
                aria-label="Tutup jendela ganti tahun pelajaran"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSchoolYear} className="p-6 space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Pilih atau ketik Tahun Pelajaran aktif untuk{' '}
                <strong className="text-slate-800">{activeTenant.school.name}</strong>.
                Perubahan otomatis diterapkan ke Dashboard, Data Master, Laporan Wali Kelas, dan
                dokumen Rapor A4.
              </p>

              {schoolYearError && (
                <div className="px-3.5 py-2.5 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-md">
                  {schoolYearError}
                </div>
              )}

              <div>
                <div className="text-xs font-semibold text-slate-700 mb-2">
                  Pilihan Cepat Tahun Pelajaran
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    '2023/2024',
                    '2024/2025',
                    '2025/2026',
                    '2026/2027',
                    '2027/2028',
                    '2028/2029',
                  ].map((yr) => {
                    const selected = schoolYearDraft.trim() === yr;
                    return (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => {
                          setSchoolYearDraft(yr);
                          if (schoolYearError) setSchoolYearError('');
                        }}
                        className={`px-3 py-2 text-xs font-mono tabular-nums font-semibold rounded-lg border transition-colors ${
                          selected
                            ? 'bg-[#0F4C4C] text-white border-[#0F4C4C]'
                            : 'bg-white text-slate-700 border-slate-300 hover:border-[#0F4C4C] hover:text-[#0F4C4C]'
                        }`}
                      >
                        {yr}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-school-year-input"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Atau Ketik Tahun Pelajaran Manual
                </label>
                <input
                  id="admin-school-year-input"
                  type="text"
                  value={schoolYearDraft}
                  onChange={(e) => {
                    setSchoolYearDraft(e.target.value);
                    if (schoolYearError) setSchoolYearError('');
                  }}
                  placeholder="Contoh: 2026/2027"
                  className="w-full px-3 py-2.5 text-sm font-mono tabular-nums font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowSchoolYearModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C4C] rounded-lg hover:bg-[#0B3B3B]"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Simpan Tahun Pelajaran</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <HelpSupportModal
        open={helpModalOpen}
        onClose={() => setHelpModalOpen(false)}
        defaultSenderName={activeUser.name}
        defaultSchoolOrRole={`${getRoleLabel(activeUser.role)} · ${activeTenant.school.name}`}
      />
      <AppUpdateModal
        open={updateModalOpen}
        onClose={() => setUpdateModalOpen(false)}
        isSyncing={isSyncingUpdate}
        release={latestRelease}
        appliedVersion={appliedAppVersion}
        lastSyncedAt={lastUpdatedAt}
        syncError={updateSyncError}
        onRetrySync={() => void handleTriggerAppUpdate()}
      />

      {/* Subtle Action Toast */}
      {toastMessage && (
        <div className="no-print fixed bottom-5 right-5 z-50 bg-[#0C3838] text-white text-xs font-medium px-4 py-3 rounded-lg shadow-lg max-w-sm">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
