export type SemesterNumber = 1 | 2;

export type ClassLevel = 'I' | 'II' | 'III' | 'IV' | 'V' | 'VI';

export type PhaseType = 'Fase A' | 'Fase B' | 'Fase C';

export type ReligionType =
  | 'Kristen'
  | 'Katolik'
  | 'Islam'
  | 'Hindu'
  | 'Buddha'
  | 'Konghucu';

export type ArtBranch = 'Seni Rupa' | 'Seni Musik' | 'Seni Tari' | 'Seni Teater';

export type UserRole = 'admin_kepsek' | 'wali_kelas' | 'guru_mapel';

export type LoginRolePortal = 'super_admin' | 'school_admin' | 'teacher';

export interface TeacherActivityLog {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  classLevel: ClassLevel;
  semester: SemesterNumber;
  module: string;
  summary: string;
}

export type BuiltInSubjectCode =
  | 'agama'
  | 'pancasila'
  | 'bahasa_indonesia'
  | 'matematika'
  | 'ipas'
  | 'pjok'
  | 'seni_budaya'
  | 'bahasa_inggris'
  | 'koding_ka'
  | 'muatan_lokal';

export type SubjectCode = BuiltInSubjectCode | (string & {});

export type GradePredicate = 'A' | 'B' | 'C' | 'D';

export type AchievementCategory = 'Kesenian' | 'Olahraga' | 'Kerohanian' | 'Akademik';

export type HealthStatus = 'Baik (B)' | 'Cukup (C)' | 'Perlu Perhatian / Rujukan Medis';

export type PlacementStatus = 'Aktif' | 'Mutasi Masuk' | 'Mutasi Keluar';

export type PromotionStatusType = 'naik' | 'tinggal' | 'lulus' | 'tidak_lulus';

export interface SchoolProfile {
  name: string;
  address: string;
  npsn: string;
  city: string;
  logoDataUrl: string | null;
  principalName: string;
  principalNip: string;
  homeroomTeacherName: string;
  homeroomTeacherNip: string;
}

export interface ClassProfile {
  classLevel: ClassLevel;
  rombelName: string;
  homeroomTeacherName: string;
  homeroomTeacherNip: string;
  religionTeacherName: string;
  religionTeacherNip: string;
  pjokTeacherName: string;
  pjokTeacherNip: string;
  artBranch: ArtBranch;
  selectedArtBranches?: ArtBranch[]; // Minimal 1 pilihan: Seni Musik, Seni Rupa, Seni Teater, Seni Tari
  enabledReportSubjects?: Partial<Record<SubjectCode, boolean>>; // Kotak centang pilihan mata pelajaran yang aktif di Rapor
}

export interface AcademicConfig {
  schoolYear: string;
  activeSemester: SemesterNumber;
  classLevel: ClassLevel;
  rombelName: string;
  artBranch: ArtBranch;
  dateSem1: string;
  dateSem2: string;
  kktp: number; // Kriteria Ketercapaian Tujuan Pembelajaran (default 70)
  maxAlpaForPromotion: number; // Batas maksimal alpa untuk rekomendasi naik kelas
  maxBelowKktpForPromotion: number; // Batas maksimal mapel belum tuntas
  lockedSemesters: {
    1: boolean;
    2: boolean;
  };
  googleDriveReportUrl?: string;
}

export interface SubjectDefinition {
  code: SubjectCode;
  name: string;
  shortName: string;
  tpSem1: string[];
  tpSem2: string[];
  isCustom?: boolean;
}

export interface Student {
  id: string;
  name: string;
  nisn: string; // 10 digit
  nis: string;
  gender: 'L' | 'P';
  religion: ReligionType;
  parentName: string;
  classLevel: ClassLevel;
  placementStatus: PlacementStatus;
  sem2PlacementValidated: boolean;
}

export interface SubjectGrade {
  formativeScore?: number | null;
  ptsScore?: number | null;
  pasScore?: number | null;
  score: number | null;
  predicate?: string;
  masteredTpIndex: number;
  guidanceTpIndex: number;
  masteredTpText?: string;
  guidanceTpText?: string;
  description: string;
}

export interface ExtracurricularEntry {
  id: string;
  activity: string;
  predicate: GradePredicate;
  notes: string;
}

export interface AchievementEntry {
  id: string;
  category: AchievementCategory;
  predicate: GradePredicate;
  description: string;
}

export interface HealthAssessment {
  hearing: HealthStatus;
  hearingNotes: string;
  vision: HealthStatus;
  visionNotes: string;
  dental: HealthStatus;
  dentalNotes: string;
  other?: HealthStatus | '';
  otherNotes?: string;
  savedToReport?: boolean;
  savedAt?: string | null;
}

export interface AttendanceRecord {
  sick: number;
  permission: number;
  alpha: number;
}

export interface PromotionDecision {
  status: PromotionStatusType;
  customNote: string;
  validatedByPrincipal: boolean;
  validatedAt: string | null;
}

export interface StudentSemesterReport {
  grades: Record<SubjectCode, SubjectGrade>;
  kokurikulerPredicate?: string; // Predikat Akhir Penilaian Kokurikuler
  kokurikulerDescription: string; // Deskripsi Capaian Kokurikuler
  kokurikulerTheme: string;
  extracurriculars: ExtracurricularEntry[];
  achievements: AchievementEntry[];
  health: HealthAssessment; // Semester 2
  attendance: AttendanceRecord;
  homeroomNote: string;
  promotion: PromotionDecision; // Semester 2
}

export interface UserAccount {
  id: string;
  name: string;
  email?: string;
  username?: string;
  password?: string;
  nip: string;
  role: UserRole;
  assignedClassLevel?: ClassLevel; // Khusus untuk wali_kelas (Kelas I - VI)
  assignedSubjects?: SubjectCode[]; // Khusus untuk guru_mapel
  active?: boolean;
}

export interface KokurikulerTemplate {
  id: string;
  theme: string;
  level: 'Sangat Baik' | 'Baik' | 'Berkembang';
  text: string;
}

export type CloudStorageProvider =
  | 'Google Drive'
  | 'OneDrive'
  | 'Dropbox'
  | 'Mega'
  | 'MediaFire'
  | 'Penyimpanan Lainnya';

export interface ReportArchiveLink {
  id: string;
  schoolYear: string;
  semester: SemesterNumber;
  classLevel: ClassLevel;
  rombelName: string;
  provider: CloudStorageProvider;
  url: string;
  label?: string;
  savedByUserId: string;
  savedByName: string;
  savedAt: string;
}

export type TenantStatus = 'Aktif' | 'Menunggu Verifikasi' | 'Nonaktif';

export type SubscriptionPackage = '1_semester' | '2_semester';

export interface AppReleaseManifest {
  version: string;
  title: string;
  releasedAt: string;
  author: string;
  notes: string[];
}

export interface SchoolTenant {
  id: string;
  registeredAt: string;
  status: TenantStatus;
  subscriptionPackage?: SubscriptionPackage;
  upgradeNoticeSentAt?: string | null;
  adminName: string;
  adminEmail: string;
  adminUsername: string;
  adminPassword: string;
  adminPhone: string;
  adminNip: string;
  school: SchoolProfile;
  classProfiles: Record<ClassLevel, ClassProfile>;
  config: AcademicConfig;
  subjects: SubjectDefinition[];
  students: Student[];
  reports: Record<SemesterNumber, Record<string, StudentSemesterReport>>;
  users: UserAccount[];
  activityLogs?: TeacherActivityLog[];
  reportArchiveLinks?: ReportArchiveLink[];
}

export interface AppState {
  school: SchoolProfile;
  classProfiles: Record<ClassLevel, ClassProfile>;
  config: AcademicConfig;
  subjects: SubjectDefinition[];
  students: Student[];
  reports: Record<SemesterNumber, Record<string, StudentSemesterReport>>;
  users: UserAccount[];
  activeUserId: string;
  activityLogs?: TeacherActivityLog[];
  reportArchiveLinks?: ReportArchiveLink[];
}

export interface SuperAdminProfile {
  name: string;
  email: string;
  title: string;
  username: string;
  password: string;
}

export type SuperAdminSection =
  | 'sa_dashboard'
  | 'sa_tenants'
  | 'sa_register'
  | 'sa_api_keys'
  | 'sa_blogspot'
  | 'sa_system';

export interface PlatformState {
  superAdmin: SuperAdminProfile;
  tenants: SchoolTenant[];
  session: {
    mode: 'home' | 'login' | 'super_admin' | 'school_user';
    authMode?: 'super_admin' | 'school_user' | null;
    tenantId: string;
    userId: string;
    enteredFromSuperAdmin?: boolean;
  };
}

export type NavSection =
  | 'dashboard'
  | 'master'
  | 'users'
  | 'teacher_reports'
  | 'students'
  | 'grades'
  | 'kokurikuler'
  | 'ekskul'
  | 'health'
  | 'attendance'
  | 'promotion'
  | 'print'
  | 'access';
