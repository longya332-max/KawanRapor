import {
  AcademicConfig,
  AppState,
  ArtBranch,
  ClassLevel,
  ClassProfile,
  GradePredicate,
  PhaseType,
  PromotionStatusType,
  SemesterNumber,
  Student,
  StudentSemesterReport,
  SubjectCode,
  SubjectDefinition,
  UserAccount,
} from '../types/rapor';

export const CLASS_LEVELS: ClassLevel[] = ['I', 'II', 'III', 'IV', 'V', 'VI'];

export const ART_BRANCHES: ArtBranch[] = [
  'Seni Musik',
  'Seni Rupa',
  'Seni Teater',
  'Seni Tari',
];

export interface PhaseSubjectItem {
  code: SubjectCode;
  category: 'wajib' | 'pilihan';
  hasReportCheckbox: boolean;
  note?: string;
}

export interface PhaseCurriculumStructure {
  phase: PhaseType;
  wajib: PhaseSubjectItem[];
  pilihan: PhaseSubjectItem[];
}

const CLASS_WORDS: Record<ClassLevel, string> = {
  I: '1 (Satu)',
  II: '2 (Dua)',
  III: '3 (Tiga)',
  IV: '4 (Empat)',
  V: '5 (Lima)',
  VI: '6 (Enam)',
};

const NEXT_CLASS_MAP: Record<ClassLevel, string> = {
  I: 'Kelas 2 (Dua)',
  II: 'Kelas 3 (Tiga)',
  III: 'Kelas 4 (Empat)',
  IV: 'Kelas 5 (Lima)',
  V: 'Kelas 6 (Enam)',
  VI: 'Lulus',
};

export function getPhaseForClass(classLevel: ClassLevel): PhaseType {
  if (classLevel === 'I' || classLevel === 'II') return 'Fase A';
  if (classLevel === 'III' || classLevel === 'IV') return 'Fase B';
  return 'Fase C';
}

export function getPhaseCurriculumStructure(
  classLevel: ClassLevel
): PhaseCurriculumStructure {
  const phase = getPhaseForClass(classLevel);
  if (phase === 'Fase A') {
    return {
      phase,
      wajib: [
        { code: 'agama', category: 'wajib', hasReportCheckbox: false },
        { code: 'pancasila', category: 'wajib', hasReportCheckbox: false },
        { code: 'bahasa_indonesia', category: 'wajib', hasReportCheckbox: false },
        { code: 'matematika', category: 'wajib', hasReportCheckbox: false },
        { code: 'pjok', category: 'wajib', hasReportCheckbox: false },
        {
          code: 'seni_budaya',
          category: 'wajib',
          hasReportCheckbox: false,
          note: 'Pilih minimal 1 bidang seni (Seni Musik, Seni Rupa, Seni Teater, atau Seni Tari)',
        },
      ],
      pilihan: [
        { code: 'bahasa_inggris', category: 'pilihan', hasReportCheckbox: true },
        { code: 'muatan_lokal', category: 'pilihan', hasReportCheckbox: true },
      ],
    };
  }
  if (phase === 'Fase B') {
    return {
      phase,
      wajib: [
        { code: 'agama', category: 'wajib', hasReportCheckbox: false },
        { code: 'pancasila', category: 'wajib', hasReportCheckbox: false },
        { code: 'bahasa_indonesia', category: 'wajib', hasReportCheckbox: false },
        { code: 'matematika', category: 'wajib', hasReportCheckbox: false },
        { code: 'ipas', category: 'wajib', hasReportCheckbox: false },
        { code: 'pjok', category: 'wajib', hasReportCheckbox: false },
        {
          code: 'seni_budaya',
          category: 'wajib',
          hasReportCheckbox: false,
          note: 'Pilih minimal 1 bidang seni (Seni Musik, Seni Rupa, Seni Teater, atau Seni Tari)',
        },
      ],
      pilihan: [
        { code: 'bahasa_inggris', category: 'pilihan', hasReportCheckbox: true },
        { code: 'muatan_lokal', category: 'pilihan', hasReportCheckbox: true },
      ],
    };
  }
  // Fase C (Kelas V dan VI)
  return {
    phase,
    wajib: [
      { code: 'agama', category: 'wajib', hasReportCheckbox: false },
      { code: 'pancasila', category: 'wajib', hasReportCheckbox: false },
      { code: 'bahasa_indonesia', category: 'wajib', hasReportCheckbox: false },
      { code: 'matematika', category: 'wajib', hasReportCheckbox: false },
      { code: 'ipas', category: 'wajib', hasReportCheckbox: false },
      { code: 'pjok', category: 'wajib', hasReportCheckbox: false },
      {
        code: 'seni_budaya',
        category: 'wajib',
        hasReportCheckbox: false,
        note: 'Pilih minimal 1 bidang seni (Seni Musik, Seni Rupa, Seni Teater, atau Seni Tari)',
      },
      { code: 'bahasa_inggris', category: 'wajib', hasReportCheckbox: true },
    ],
    pilihan: [
      {
        code: 'koding_ka',
        category: 'pilihan',
        hasReportCheckbox: true,
        note: 'Diselenggarakan secara bertahap sesuai kesiapan satuan pendidikan',
      },
      { code: 'muatan_lokal', category: 'pilihan', hasReportCheckbox: true },
    ],
  };
}

export function getSelectedArtBranches(
  classProfile?: ClassProfile,
  fallbackBranch?: ArtBranch
): ArtBranch[] {
  if (classProfile?.selectedArtBranches && classProfile.selectedArtBranches.length > 0) {
    return classProfile.selectedArtBranches;
  }
  return [classProfile?.artBranch ?? fallbackBranch ?? 'Seni Rupa'];
}

export function formatArtBranches(
  classProfile?: ClassProfile,
  fallbackBranch?: string
): string {
  if (classProfile?.selectedArtBranches && classProfile.selectedArtBranches.length > 0) {
    return classProfile.selectedArtBranches.join(', ');
  }
  return classProfile?.artBranch ?? fallbackBranch ?? 'Seni Rupa';
}

export function isSubjectEnabledForReport(
  code: SubjectCode,
  classLevel: ClassLevel,
  classProfile?: ClassProfile,
  subjects?: SubjectDefinition[]
): boolean {
  const explicit = classProfile?.enabledReportSubjects?.[code];
  if (typeof explicit === 'boolean') return explicit;

  const structure = getPhaseCurriculumStructure(classLevel);
  const allItems = [...structure.wajib, ...structure.pilihan];
  const item = allItems.find((i) => i.code === code);
  if (item) {
    if (!item.hasReportCheckbox) return true;
    // Default: Bahasa Inggris aktif di Fase C, pilihan lainnya nonaktif sampai dicentang
    return code === 'bahasa_inggris' && structure.phase === 'Fase C';
  }

  // Mata pelajaran tambahan (custom) default aktif jika ada di daftar subjects
  if (subjects) {
    const custom = subjects.find((s) => s.code === code);
    return Boolean(custom?.isCustom);
  }
  return true;
}

export function getPhaseSubjects(
  subjects: SubjectDefinition[],
  classLevel: ClassLevel
): SubjectDefinition[] {
  const structure = getPhaseCurriculumStructure(classLevel);
  const orderedCodes = [...structure.wajib, ...structure.pilihan].map((i) => i.code);
  const byCode = new Map(subjects.map((s) => [s.code, s]));
  const phaseBuiltIn = orderedCodes
    .map((code) => byCode.get(code))
    .filter((s): s is SubjectDefinition => Boolean(s));

  const builtInSet = new Set<string>(orderedCodes);
  const customSubjects = subjects.filter(
    (s) => s.isCustom && !builtInSet.has(s.code)
  );
  return [...phaseBuiltIn, ...customSubjects];
}

export function getReportSubjectsForClass(
  subjects: SubjectDefinition[],
  classLevel: ClassLevel,
  classProfile?: ClassProfile
): SubjectDefinition[] {
  return getPhaseSubjects(subjects, classLevel).filter((s) =>
    isSubjectEnabledForReport(s.code, classLevel, classProfile, subjects)
  );
}

export function getClassNumberText(classLevel: ClassLevel): string {
  return CLASS_WORDS[classLevel];
}

export function getPromotionLabel(
  status: PromotionStatusType,
  classLevel: ClassLevel
): string {
  if (classLevel === 'VI') {
    if (status === 'lulus' || status === 'naik') return 'LULUS';
    return 'TIDAK LULUS';
  }
  if (status === 'naik' || status === 'lulus') {
    return `Naik ke ${NEXT_CLASS_MAP[classLevel]}`;
  }
  return `Tinggal di Kelas ${CLASS_WORDS[classLevel]}`;
}

export function getSubjectDisplayName(
  subject: SubjectDefinition,
  student: Student | null,
  artBranchLabel: string
): string {
  if (subject.code === 'agama') {
    const religion = student?.religion ?? 'Kristen';
    return `Pendidikan Agama ${religion} dan Budi Pekerti`;
  }
  if (subject.code === 'seni_budaya') {
    return `Seni dan Budaya (${artBranchLabel})`;
  }
  return subject.name;
}

export function getPredicateLabel(predicate: GradePredicate): string {
  switch (predicate) {
    case 'A':
      return 'A — Sangat Baik';
    case 'B':
      return 'B — Baik';
    case 'C':
      return 'C — Cukup';
    case 'D':
      return 'D — Perlu Bimbingan';
  }
}

export function formatHealthReportNote(
  status: string | undefined,
  notes?: string
): string {
  let label = 'B (Baik)';
  if (status === 'Baik (B)') {
    label = 'B (Baik)';
  } else if (status === 'Cukup (C)') {
    label = 'C (Cukup)';
  } else if (status === 'Perlu Perhatian / Rujukan Medis') {
    label = 'Perlu Perhatian / Rujukan Medis';
  } else if (status && status.trim()) {
    label = status.trim();
  }

  const trimmedNote = notes?.trim();
  return trimmedNote ? `${label} — ${trimmedNote}` : label;
}

/**
 * Hitung Nilai Akhir (NA) otomatis dari komponen:
 * Rumus standar: (2 × Nilai Rata-rata Formatif + Nilai PTS + Nilai PAS) / 4.
 * Jika baru sebagian komponen terisi, hitung rata-rata tertimbang sementara agar responsif.
 */
export function computeFinalScoreFromComponents(
  formative: number | null | undefined,
  pts: number | null | undefined,
  pas: number | null | undefined
): number | null {
  let weightedSum = 0;
  let totalWeight = 0;

  if (typeof formative === 'number' && !Number.isNaN(formative)) {
    weightedSum += 2 * formative;
    totalWeight += 2;
  }
  if (typeof pts === 'number' && !Number.isNaN(pts)) {
    weightedSum += pts;
    totalWeight += 1;
  }
  if (typeof pas === 'number' && !Number.isNaN(pas)) {
    weightedSum += pas;
    totalWeight += 1;
  }

  if (totalWeight === 0) return null;
  return Math.max(0, Math.min(100, Math.round(weightedSum / totalWeight)));
}

/**
 * Rentang Predikat Nilai sesuai Format Daftar Nilai Akhir Kurikulum Merdeka:
 * 88–100: A (Sangat Baik) | 76–87: B (Baik) | 61–75: C (Cukup) | 0–60: D (Perlu Bimbingan)
 */
export function computeGradePredicate(score: number | null | undefined): string {
  if (score === null || score === undefined || Number.isNaN(score)) return '';
  if (score >= 88) return 'A (Sangat Baik)';
  if (score >= 76) return 'B (Baik)';
  if (score >= 61) return 'C (Cukup)';
  return 'D (Perlu Bimbingan)';
}

export function getEffectiveTpText(
  explicitText: string | undefined,
  tpList: string[],
  fallbackIndex: number
): string {
  if (explicitText !== undefined) {
    return explicitText;
  }
  return tpList[fallbackIndex] ?? tpList[0] ?? '';
}

export function generateCompetencyNarrative(
  score: number | null,
  subject: SubjectDefinition,
  semester: SemesterNumber,
  masteredIdx: number,
  guidanceIdx: number,
  masteredTpText?: string,
  guidanceTpText?: string
): string {
  if (score === null || Number.isNaN(score)) return '';
  const tps = semester === 1 ? subject.tpSem1 : subject.tpSem2;
  const customMastered = masteredTpText?.trim();
  const customGuidance = guidanceTpText?.trim();

  const masteredTp =
    customMastered || tps[masteredIdx] || tps[0] || 'kompetensi inti mata pelajaran';
  const guidanceTp =
    customGuidance ||
    tps[guidanceIdx] ||
    tps[(masteredIdx + 1) % Math.max(tps.length, 1)] ||
    'kompetensi lanjutan mata pelajaran';

  if (score >= 88) {
    return `Ananda menunjukkan penguasaan yang sangat baik dalam ${masteredTp}. Pertahankan konsistensi serta tingkatkan pendalaman pada ${guidanceTp}.`;
  }
  if (score >= 75) {
    return `Ananda menunjukkan pemahaman yang baik dalam ${masteredTp}. Ananda perlu bimbingan lebih lanjut dalam ${guidanceTp}.`;
  }
  if (score >= 65) {
    return `Ananda cukup memahami ${masteredTp}, namun masih memerlukan pendampingan dan latihan rutin dalam ${guidanceTp}.`;
  }
  return `Ananda memerlukan bimbingan intensif dan pendampingan khusus dalam ${masteredTp} serta ${guidanceTp}.`;
}

export function calculateStudentAverage(
  report: StudentSemesterReport | undefined,
  subjects: SubjectDefinition[]
): number | null {
  if (!report) return null;
  const scores = subjects
    .map((s) => report.grades[s.code]?.score)
    .filter((v): v is number => typeof v === 'number' && !Number.isNaN(v));
  if (scores.length === 0) return null;
  const sum = scores.reduce((acc, cur) => acc + cur, 0);
  return Math.round((sum / scores.length) * 10) / 10;
}

export function calculateReportCompletion(
  report: StudentSemesterReport | undefined,
  subjects: SubjectDefinition[],
  semester: SemesterNumber
): { completed: number; total: number; percent: number } {
  if (!report) return { completed: 0, total: 10, percent: 0 };
  let completed = 0;
  let total = subjects.length + 2; // 7 mapel + ekskul + catatan wali kelas

  for (const s of subjects) {
    const g = report.grades[s.code];
    if (g && g.score !== null && g.description.trim().length > 0) {
      completed += 1;
    }
  }
  if (report.extracurriculars.length > 0) completed += 1;
  if (report.homeroomNote.trim().length > 0) completed += 1;

  if (semester === 2) {
    total += 3; // kokurikuler + kesehatan fisik + keputusan kenaikan
    if (report.kokurikulerDescription.trim().length > 0) completed += 1;
    if (report.health.hearing && report.health.vision && report.health.dental) completed += 1;
    if (report.promotion.status) completed += 1;
  }

  return {
    completed,
    total,
    percent: Math.round((completed / total) * 100),
  };
}

export interface PromotionEvaluation {
  recommendedStatus: PromotionStatusType;
  reasons: string[];
  belowKktpCount: number;
  alphaDays: number;
  average: number | null;
  meetsCriteria: boolean;
}

export function evaluatePromotionRecommendation(
  student: Student,
  sem2Report: StudentSemesterReport | undefined,
  subjects: SubjectDefinition[],
  config: AcademicConfig
): PromotionEvaluation {
  const isGraduatingClass = config.classLevel === 'VI';
  const alphaDays = sem2Report?.attendance.alpha ?? 0;
  const average = calculateStudentAverage(sem2Report, subjects);

  let belowKktpCount = 0;
  let missingScores = 0;

  for (const subj of subjects) {
    const sc = sem2Report?.grades[subj.code]?.score;
    if (sc === null || sc === undefined) {
      missingScores += 1;
    } else if (sc < config.kktp) {
      belowKktpCount += 1;
    }
  }

  const reasons: string[] = [];
  if (alphaDays > config.maxAlpaForPromotion) {
    reasons.push(`Alpa (${alphaDays} hari) melebihi batas maksimal ${config.maxAlpaForPromotion} hari.`);
  }
  if (belowKktpCount > config.maxBelowKktpForPromotion) {
    reasons.push(
      `${belowKktpCount} mata pelajaran di bawah KKTP (${config.kktp}), batas maksimal ${config.maxBelowKktpForPromotion} mapel.`
    );
  }
  if (missingScores > 0) {
    reasons.push(`${missingScores} mata pelajaran belum terisi nilai akhirnya.`);
  }
  if (!student.sem2PlacementValidated) {
    reasons.push('Penempatan rombel Semester 2 belum divalidasi.');
  }

  const meetsCriteria =
    alphaDays <= config.maxAlpaForPromotion &&
    belowKktpCount <= config.maxBelowKktpForPromotion;

  const recommendedStatus: PromotionStatusType = isGraduatingClass
    ? meetsCriteria
      ? 'lulus'
      : 'tidak_lulus'
    : meetsCriteria
      ? 'naik'
      : 'tinggal';

  if (reasons.length === 0) {
    reasons.push(
      `Memenuhi syarat kehadiran (Alpa ${alphaDays}/${config.maxAlpaForPromotion} hari) dan ketuntasan kompetensi.`
    );
  }

  return {
    recommendedStatus,
    reasons,
    belowKktpCount,
    alphaDays,
    average,
    meetsCriteria,
  };
}

export function canUserEditSubject(
  user: UserAccount,
  subjectCode: SubjectCode,
  isSemesterLocked: boolean
): boolean {
  if (isSemesterLocked) return false;
  if (user.role === 'admin_kepsek' || user.role === 'wali_kelas') return true;
  if (user.role === 'guru_mapel') {
    return (user.assignedSubjects ?? []).includes(subjectCode);
  }
  return false;
}

export function canUserEditHomeroomModules(
  user: UserAccount,
  isSemesterLocked: boolean
): boolean {
  if (isSemesterLocked) return false;
  return user.role === 'admin_kepsek' || user.role === 'wali_kelas';
}

export function getRoleLabel(role: UserAccount['role']): string {
  switch (role) {
    case 'admin_kepsek':
      return 'Admin Sekolah';
    case 'wali_kelas':
      return 'Wali Kelas';
    case 'guru_mapel':
      return 'Guru Mapel Khusus';
  }
}

export function isValidNisn(nisn: string): boolean {
  return /^\d{10}$/.test(nisn.trim());
}

export function exportAppStateToJson(state: AppState): void {
  const payload = {
    app: 'KawanRapor',
    scope: 'school',
    version: '2.0',
    exportedAt: new Date().toISOString(),
    data: state,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeYear = state.config.schoolYear.replace(/\//g, '-');
  const safeSchool = state.school.name.replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 28);
  a.href = url;
  a.download = `KawanRapor_${safeSchool}_${safeYear}_Sem${state.config.activeSemester}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportPlatformStateToJson(platform: import('../types/rapor').PlatformState): void {
  const payload = {
    app: 'KawanRapor',
    scope: 'platform_super_admin',
    version: '3.0',
    exportedAt: new Date().toISOString(),
    data: platform,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `KawanRapor_AdminUtama_Backup_${dateStamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
