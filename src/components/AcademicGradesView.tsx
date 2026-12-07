import { ChangeEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Lock,
  RefreshCw,
  Save,
  Upload,
  X,
} from 'lucide-react';
import {
  AcademicConfig,
  ArtBranch,
  ClassLevel,
  ClassProfile,
  SchoolProfile,
  Student,
  StudentSemesterReport,
  SubjectCode,
  SubjectDefinition,
  SubjectGrade,
  UserAccount,
} from '../types/rapor';
import {
  MAX_GENERATE_STUDENTS,
  ParsedNaGradeEntry,
  ParsedNaUpload,
  downloadRekapNilaiWord,
  parseNaDataFile,
} from '../utils/naImportHelper';
import {
  ART_BRANCHES,
  PhaseSubjectItem,
  calculateStudentAverage,
  canUserEditHomeroomModules,
  canUserEditSubject,
  computeFinalScoreFromComponents,
  computeGradePredicate,
  formatArtBranches,
  generateCompetencyNarrative,
  getPhaseCurriculumStructure,
  getPhaseSubjects,
  getReportSubjectsForClass,
  getSelectedArtBranches,
  getSubjectDisplayName,
  isSubjectEnabledForReport,
} from '../utils/raporHelpers';

interface AcademicGradesViewProps {
  students: Student[];
  subjects: SubjectDefinition[];
  reports: Record<string, StudentSemesterReport>;
  school: SchoolProfile;
  config: AcademicConfig;
  classProfile: ClassProfile;
  activeUser: UserAccount;
  selectedStudentId: string;
  onSelectStudentId: (id: string) => void;
  onUpdateGrade: (
    studentId: string,
    subjectCode: SubjectCode,
    patch: Partial<SubjectGrade>
  ) => void;
  onUpdateClassProfile: (level: ClassLevel, patch: Partial<ClassProfile>) => void;
  onBulkGenerateNarratives: (subjectCode?: SubjectCode) => void;
  onBatchApplyGrades: (
    entries: ParsedNaGradeEntry[],
    summaryLabel: string
  ) => number;
}

type UploadScopeKey = SubjectCode | 'all';

function parseBoundedScore(rawVal: string): number | null | undefined {
  if (rawVal === '') return null;
  const parsed = Math.max(0, Math.min(100, Math.round(Number(rawVal))));
  if (Number.isNaN(parsed)) return undefined;
  return parsed;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function AcademicGradesView({
  students,
  subjects,
  reports,
  school,
  config,
  classProfile,
  activeUser,
  selectedStudentId,
  onSelectStudentId,
  onUpdateGrade,
  onUpdateClassProfile,
  onBulkGenerateNarratives,
  onBatchApplyGrades,
}: AcademicGradesViewProps) {
  const activeStudents = useMemo(
    () => students.filter((s) => s.placementStatus !== 'Mutasi Keluar'),
    [students]
  );

  const [viewMode, setViewMode] = useState<'per_siswa' | 'per_mapel'>(
    activeUser.role === 'guru_mapel' ? 'per_mapel' : 'per_siswa'
  );

  // Kotak Upload Sementara per Mata Pelajaran (atau 'all' untuk Leger Kelas)
  const [stagedUploads, setStagedUploads] = useState<
    Partial<Record<UploadScopeKey, ParsedNaUpload>>
  >({});
  // Hasil Generate Rekapan Nilai (maks. 30 siswa) sebelum disimpan ke daftar nilai akademik siswa
  const [generatedResults, setGeneratedResults] = useState<
    Partial<
      Record<
        UploadScopeKey,
        {
          entries: ParsedNaGradeEntry[];
          studentCount: number;
          truncatedStudentCount: number;
          saved: boolean;
        }
      >
    >
  >({});
  const [uploadingScope, setUploadingScope] = useState<UploadScopeKey | null>(null);
  const [uploadErrors, setUploadErrors] = useState<
    Partial<Record<UploadScopeKey, string>>
  >({});
  const [generatedNotice, setGeneratedNotice] = useState<
    Partial<Record<UploadScopeKey, string>>
  >({});

  const isLocked = config.lockedSemesters[config.activeSemester];
  const sem = config.activeSemester;
  const canConfigureCurriculum = canUserEditHomeroomModules(activeUser, isLocked);

  useEffect(() => {
    setStagedUploads({});
    setGeneratedResults({});
    setUploadErrors({});
    setGeneratedNotice({});
  }, [config.classLevel, config.activeSemester]);

  const phaseStructure = useMemo(
    () => getPhaseCurriculumStructure(config.classLevel),
    [config.classLevel]
  );

  const phaseSubjects = useMemo(
    () => getPhaseSubjects(subjects, config.classLevel),
    [subjects, config.classLevel]
  );

  const reportSubjects = useMemo(
    () => getReportSubjectsForClass(subjects, config.classLevel, classProfile),
    [subjects, config.classLevel, classProfile]
  );

  const subjectMap = useMemo(
    () => new Map(subjects.map((s) => [s.code, s])),
    [subjects]
  );

  const studentById = useMemo(
    () => new Map(activeStudents.map((s) => [s.id, s])),
    [activeStudents]
  );

  const visibleSubjects = useMemo(
    () =>
      activeUser.role === 'guru_mapel'
        ? phaseSubjects.filter((s) => (activeUser.assignedSubjects ?? []).includes(s.code))
        : phaseSubjects,
    [activeUser, phaseSubjects]
  );

  const [selectedSubjectCode, setSelectedSubjectCode] = useState<SubjectCode>(
    visibleSubjects[0]?.code ?? 'agama'
  );

  useEffect(() => {
    if (
      visibleSubjects.length > 0 &&
      !visibleSubjects.some((s) => s.code === selectedSubjectCode)
    ) {
      setSelectedSubjectCode(visibleSubjects[0].code);
    }
  }, [visibleSubjects, selectedSubjectCode]);

  const currentStudent =
    activeStudents.find((s) => s.id === selectedStudentId) ?? activeStudents[0];
  const currentSubject =
    visibleSubjects.find((s) => s.code === selectedSubjectCode) ?? visibleSubjects[0];

  const selectedArtBranches = getSelectedArtBranches(classProfile, config.artBranch);
  const artBranchLabel = formatArtBranches(classProfile, config.artBranch);

  const handleToggleReportSubject = (code: SubjectCode, checked: boolean) => {
    if (!canConfigureCurriculum) return;
    onUpdateClassProfile(config.classLevel, {
      enabledReportSubjects: {
        ...(classProfile.enabledReportSubjects ?? {}),
        [code]: checked,
      },
    });
  };

  const handleToggleArtBranch = (branch: ArtBranch) => {
    if (!canConfigureCurriculum) return;
    const isSelected = selectedArtBranches.includes(branch);
    let nextBranches: ArtBranch[];
    if (isSelected) {
      if (selectedArtBranches.length <= 1) return;
      nextBranches = selectedArtBranches.filter((b) => b !== branch);
    } else {
      nextBranches = [...selectedArtBranches, branch];
    }
    onUpdateClassProfile(config.classLevel, {
      selectedArtBranches: nextBranches,
      artBranch: nextBranches[0],
    });
  };

  const handleComponentScoreChange = (
    studentId: string,
    subject: SubjectDefinition,
    field: 'formativeScore' | 'ptsScore' | 'pasScore',
    rawVal: string,
    existing: SubjectGrade
  ) => {
    const parsed = parseBoundedScore(rawVal);
    if (parsed === undefined) return;

    const nextFormative =
      field === 'formativeScore' ? parsed : (existing.formativeScore ?? null);
    const nextPts = field === 'ptsScore' ? parsed : (existing.ptsScore ?? null);
    const nextPas = field === 'pasScore' ? parsed : (existing.pasScore ?? null);

    const computedFinal = computeFinalScoreFromComponents(
      nextFormative,
      nextPts,
      nextPas
    );

    const patch: Partial<SubjectGrade> = {
      [field]: parsed,
    };

    if (computedFinal !== null) {
      patch.score = computedFinal;
      patch.predicate = computeGradePredicate(computedFinal);
      if (!existing.description.trim()) {
        patch.description = generateCompetencyNarrative(
          computedFinal,
          subject,
          sem,
          existing.masteredTpIndex,
          existing.guidanceTpIndex,
          existing.masteredTpText,
          existing.guidanceTpText
        );
      }
    } else if (
      nextFormative === null &&
      nextPts === null &&
      nextPas === null
    ) {
      patch.score = null;
      patch.predicate = '';
    }

    onUpdateGrade(studentId, subject.code, patch);
  };

  const handleFinalScoreChange = (
    studentId: string,
    subject: SubjectDefinition,
    rawVal: string,
    existing: SubjectGrade
  ) => {
    const parsed = parseBoundedScore(rawVal);
    if (parsed === undefined) return;

    if (parsed === null) {
      onUpdateGrade(studentId, subject.code, {
        score: null,
        predicate: '',
      });
      return;
    }

    const patch: Partial<SubjectGrade> = {
      score: parsed,
      predicate: computeGradePredicate(parsed),
    };
    if (!existing.description.trim()) {
      patch.description = generateCompetencyNarrative(
        parsed,
        subject,
        sem,
        existing.masteredTpIndex,
        existing.guidanceTpIndex,
        existing.masteredTpText,
        existing.guidanceTpText
      );
    }
    onUpdateGrade(studentId, subject.code, patch);
  };

  const handleUploadNaFile = async (
    scope: UploadScopeKey,
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingScope(scope);
    setUploadErrors((prev) => ({ ...prev, [scope]: undefined }));
    setGeneratedNotice((prev) => ({ ...prev, [scope]: undefined }));
    setGeneratedResults((prev) => {
      const next = { ...prev };
      delete next[scope];
      return next;
    });

    try {
      const parsed = await parseNaDataFile(
        file,
        activeStudents,
        phaseSubjects,
        scope === 'all' ? undefined : scope
      );
      setStagedUploads((prev) => ({
        ...prev,
        [scope]: parsed,
      }));
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal membaca berkas daftar nilai. Pastikan berkas berformat Word (.docx/.doc), PDF (.pdf), atau Excel (.xlsx/.xls/.csv).';
      setStagedUploads((prev) => {
        const next = { ...prev };
        delete next[scope];
        return next;
      });
      setUploadErrors((prev) => ({ ...prev, [scope]: msg }));
    } finally {
      setUploadingScope(null);
    }
  };

  const handleMapStagedRowToStudent = (
    scope: UploadScopeKey,
    rowId: string,
    studentId: string
  ) => {
    setGeneratedResults((prev) => {
      const next = { ...prev };
      delete next[scope];
      return next;
    });
    setGeneratedNotice((prev) => ({ ...prev, [scope]: undefined }));
    setStagedUploads((prev) => {
      const current = prev[scope];
      if (!current) return prev;
      return {
        ...prev,
        [scope]: {
          ...current,
          hasBeenGenerated: false,
          rows: current.rows.map((r) =>
            r.rowId === rowId ? { ...r, mappedStudentId: studentId } : r
          ),
        },
      };
    });
  };

  const handleAutoMapByOrder = (scope: UploadScopeKey) => {
    setGeneratedResults((prev) => {
      const next = { ...prev };
      delete next[scope];
      return next;
    });
    setGeneratedNotice((prev) => ({ ...prev, [scope]: undefined }));
    setStagedUploads((prev) => {
      const current = prev[scope];
      if (!current) return prev;

      // Map distinct file student names sequentially to activeStudents order (1..N)
      const uniqueNames = Array.from(
        new Set(current.rows.map((r) => r.fileStudentName))
      );
      const nameToStudent = new Map<string, string>();
      uniqueNames.forEach((name, idx) => {
        const stu = activeStudents[idx];
        if (stu) nameToStudent.set(name, stu.id);
      });

      return {
        ...prev,
        [scope]: {
          ...current,
          hasBeenGenerated: false,
          rows: current.rows.map((r) => ({
            ...r,
            mappedStudentId:
              r.mappedStudentId || nameToStudent.get(r.fileStudentName) || '',
          })),
        },
      };
    });
  };

  const handleGenerateNaFromUpload = (scope: UploadScopeKey) => {
    const staged = stagedUploads[scope];
    if (!staged) return;

    const allMappedRows = staged.rows.filter(
      (r) =>
        Boolean(r.mappedStudentId) &&
        canUserEditSubject(activeUser, r.subjectCode, isLocked)
    );

    if (allMappedRows.length === 0) {
      setUploadErrors((prev) => ({
        ...prev,
        [scope]:
          'Belum ada baris yang dicocokkan ke siswa di kelas ini. Pilih siswa tujuan pada kolom "Siswa Tujuan di Kelas" atau klik tombol "Cocokkan Sesuai Urutan Kelas", lalu klik Generate NA.',
      }));
      return;
    }

    // Batasi maksimal 30 siswa unik per proses generate
    const distinctMappedStudentIds: string[] = [];
    for (const row of allMappedRows) {
      if (!distinctMappedStudentIds.includes(row.mappedStudentId)) {
        distinctMappedStudentIds.push(row.mappedStudentId);
      }
    }

    const allowedStudentIds = new Set(
      distinctMappedStudentIds.slice(0, MAX_GENERATE_STUDENTS)
    );
    const truncatedStudentCount = Math.max(
      0,
      distinctMappedStudentIds.length - MAX_GENERATE_STUDENTS
    );

    const limitedRows = allMappedRows.filter((r) =>
      allowedStudentIds.has(r.mappedStudentId)
    );

    const resolvedByRowId = new Map<
      string,
      { score: number | null; predicate: string; description: string }
    >();

    const entries: ParsedNaGradeEntry[] = limitedRows.map((row) => {
      const subject = subjectMap.get(row.subjectCode);
      const existingGrade = reports[row.mappedStudentId]?.grades?.[row.subjectCode];
      const computedScore =
        row.score !== null && row.score !== undefined
          ? row.score
          : (computeFinalScoreFromComponents(
              row.formativeScore,
              row.ptsScore,
              row.pasScore
            ) ?? null);
      const computedPredicate =
        row.predicate?.trim() || computeGradePredicate(computedScore);
      const computedDescription =
        row.description?.trim() ||
        (computedScore !== null && subject
          ? generateCompetencyNarrative(
              computedScore,
              subject,
              sem,
              existingGrade?.masteredTpIndex ?? 0,
              existingGrade?.guidanceTpIndex ?? 1,
              row.masteredTpText ?? existingGrade?.masteredTpText,
              row.guidanceTpText ?? existingGrade?.guidanceTpText
            )
          : '');

      resolvedByRowId.set(row.rowId, {
        score: computedScore,
        predicate: computedPredicate,
        description: computedDescription,
      });

      return {
        studentId: row.mappedStudentId,
        studentName:
          studentById.get(row.mappedStudentId)?.name ?? row.fileStudentName,
        subjectCode: row.subjectCode,
        subjectName: row.subjectName,
        formativeScore: row.formativeScore,
        ptsScore: row.ptsScore,
        pasScore: row.pasScore,
        score: computedScore,
        predicate: computedPredicate,
        masteredTpText: row.masteredTpText,
        guidanceTpText: row.guidanceTpText,
        description: computedDescription || undefined,
        sourceDetail: row.sourceDetail,
      };
    });

    const studentCount = allowedStudentIds.size;

    // Perbarui pratinjau hasil generate (NA, Predikat, Deskripsi) agar dapat diperiksa sebelum disimpan
    setStagedUploads((prev) => {
      const current = prev[scope];
      if (!current) return prev;
      return {
        ...prev,
        [scope]: {
          ...current,
          hasBeenGenerated: true,
          rows: current.rows.map((r) => {
            const gen = resolvedByRowId.get(r.rowId);
            if (!gen) return r;
            return {
              ...r,
              score: gen.score,
              predicate: gen.predicate,
              description: gen.description,
            };
          }),
        },
      };
    });

    setGeneratedResults((prev) => ({
      ...prev,
      [scope]: {
        entries,
        studentCount,
        truncatedStudentCount,
        saved: false,
      },
    }));

    setUploadErrors((prev) => ({ ...prev, [scope]: undefined }));
    const capNote =
      truncatedStudentCount > 0
        ? ` (batas maksimal ${MAX_GENERATE_STUDENTS} siswa diterapkan; ${truncatedStudentCount} siswa berikutnya tidak ikut digenerate)`
        : '';
    setGeneratedNotice((prev) => ({
      ...prev,
      [scope]: `Generate Rekapan Nilai selesai untuk ${studentCount} siswa (${entries.length} data nilai)${capNote}. Klik tombol "Simpan ke Daftar Nilai" untuk menyimpan hasil generate ke daftar nilai akademik masing-masing siswa.`,
    }));
  };

  const handleSaveGeneratedGrades = (
    scope: UploadScopeKey,
    summaryLabel: string
  ) => {
    const generated = generatedResults[scope];
    const staged = stagedUploads[scope];
    if (!generated || generated.entries.length === 0) return;

    const appliedCount = onBatchApplyGrades(generated.entries, summaryLabel);

    setGeneratedResults((prev) => {
      const current = prev[scope];
      if (!current) return prev;
      return {
        ...prev,
        [scope]: {
          ...current,
          saved: true,
        },
      };
    });
    setUploadErrors((prev) => ({ ...prev, [scope]: undefined }));
    setGeneratedNotice((prev) => ({
      ...prev,
      [scope]: `Tersimpan! ${appliedCount} data nilai untuk ${generated.studentCount} siswa (Nilai Rata-rata Formatif, PTS, PAS, Nilai Akhir, Predikat, dan Deskripsi Capaian Kompetensi) dari "${staged?.fileName ?? 'berkas rekap'}" berhasil disimpan ke daftar nilai akademik masing-masing siswa.`,
    }));
  };

  const handleClearStagedUpload = (scope: UploadScopeKey) => {
    setStagedUploads((prev) => {
      const next = { ...prev };
      delete next[scope];
      return next;
    });
    setGeneratedResults((prev) => {
      const next = { ...prev };
      delete next[scope];
      return next;
    });
    setUploadErrors((prev) => ({ ...prev, [scope]: undefined }));
    setGeneratedNotice((prev) => ({ ...prev, [scope]: undefined }));
  };

  const renderUploadBox = (
    scope: UploadScopeKey,
    editable: boolean,
    labelTarget: string,
    targetSubject?: SubjectDefinition
  ) => {
    const staged = stagedUploads[scope];
    const generated = generatedResults[scope];
    const isUploading = uploadingScope === scope;
    const errorText = uploadErrors[scope];
    const successText = generatedNotice[scope];

    const matchedRowCount = staged
      ? staged.rows.filter((r) => Boolean(r.mappedStudentId)).length
      : 0;
    const unmatchedRowCount = staged
      ? staged.rows.length - matchedRowCount
      : 0;
    const distinctMatchedStudentCount = staged
      ? new Set(
          staged.rows
            .filter((r) => Boolean(r.mappedStudentId))
            .map((r) => r.mappedStudentId)
        ).size
      : 0;
    const generatableStudentCount = Math.min(
      distinctMatchedStudentCount,
      MAX_GENERATE_STUDENTS
    );

    return (
      <div
        className={`rounded-lg border p-3.5 space-y-3 transition-colors ${
          staged
            ? 'border-emerald-300 bg-emerald-50/35'
            : 'border-dashed border-slate-300 bg-slate-50/70'
        }`}
      >
        {/* Header Bar Kotak Upload Sementara */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-800">
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#0F4C4C] shrink-0" />
              <span>Kotak Upload Rekap Nilai Akhir (Maks. {MAX_GENERATE_STUDENTS} Siswa)</span>
              {staged && (
                <span className="font-mono text-[11px] font-medium text-emerald-800">
                  · {staged.fileFormat} · {formatFileSize(staged.fileSizeBytes)} ·{' '}
                  {generated
                    ? generated.saved
                      ? `Tersimpan (${generated.studentCount} Siswa)`
                      : `Hasil Generate Siap Disimpan (${generated.studentCount} Siswa)`
                    : 'Sinkron & Tersimpan Sementara'}
                </span>
              )}
            </div>
            {!staged ? (
              <p className="text-[11px] text-slate-500">
                Unggah file Rekap Nilai Akhir (Word .docx, PDF, atau Excel) hingga{' '}
                <strong>{MAX_GENERATE_STUDENTS} siswa</strong>. Setelah terbaca, klik{' '}
                <strong>Generate NA</strong> lalu klik <strong>Simpan ke Daftar Nilai</strong>.
              </p>
            ) : (
              <p className="text-xs text-emerald-900">
                Berkas tersimpan:{' '}
                <strong className="font-mono">{staged.fileName}</strong> (
                <strong className="font-mono tabular-nums">{staged.rows.length}</strong> baris
                terbaca,{' '}
                <strong className="font-mono tabular-nums text-emerald-700">
                  {distinctMatchedStudentCount} siswa sinkron
                </strong>{' '}
                · kapasitas generate maks.{' '}
                <strong className="font-mono tabular-nums">
                  {MAX_GENERATE_STUDENTS} siswa
                </strong>
                ).
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {editable && (
              <label
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                  isUploading
                    ? 'bg-slate-100 border-slate-300 text-slate-500 cursor-wait'
                    : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50 hover:border-slate-400 cursor-pointer'
                }`}
              >
                <Upload className="w-3.5 h-3.5 text-[#0F4C4C]" />
                <span>
                  {isUploading
                    ? 'Membaca Berkas...'
                    : staged
                      ? 'Ganti File Rekap'
                      : 'Upload Rekap Nilai Akhir'}
                </span>
                <input
                  type="file"
                  accept=".docx,.doc,.pdf,.xlsx,.xls,.csv,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                  disabled={isUploading}
                  onChange={(e) => handleUploadNaFile(scope, e)}
                  className="sr-only"
                />
              </label>
            )}

            {/* Tombol Generate NA (maks. 30 siswa) */}
            {editable && staged && (
              <button
                type="button"
                onClick={() => handleGenerateNaFromUpload(scope)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  generated && !generated.saved
                    ? 'text-[#0F4C4C] bg-white border border-[#0F4C4C] hover:bg-[#0F4C4C]/5'
                    : 'text-white bg-emerald-700 hover:bg-emerald-800'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>
                  {generated
                    ? `Generate Ulang (${generatableStudentCount} Siswa)`
                    : `Generate NA (${generatableStudentCount}/${MAX_GENERATE_STUDENTS} Siswa)`}
                </span>
              </button>
            )}

            {/* Tombol Simpan Hasil Generate ke Daftar Nilai Akademik Masing-Masing Siswa */}
            {editable && staged && generated && (
              <button
                type="button"
                onClick={() => handleSaveGeneratedGrades(scope, labelTarget)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white rounded-md transition-colors whitespace-nowrap ${
                  generated.saved
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-[#0F4C4C] hover:bg-[#0B3B3B] ring-2 ring-[#0F4C4C]/25'
                }`}
                title="Simpan seluruh hasil generate rekapan nilai ke dalam daftar nilai akademik masing-masing siswa"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {generated.saved
                    ? `Tersimpan (${generated.studentCount} Siswa)`
                    : `Simpan ke Daftar Nilai (${generated.studentCount} Siswa)`}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                void downloadRekapNilaiWord({
                  students: activeStudents,
                  reports,
                  school,
                  config,
                  classProfile,
                  phaseSubjects,
                  targetSubject,
                });
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap"
              title="Unduh Rekap Nilai Akhir Peserta Didik dalam berkas Microsoft Word (.docx)"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh Rekap Nilai Akhir</span>
            </button>

            {staged && (
              <button
                type="button"
                onClick={() => handleClearStagedUpload(scope)}
                className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-slate-600 hover:text-red-700 rounded-md"
                title="Hapus file sementara dari kotak upload"
              >
                <X className="w-3.5 h-3.5" />
                <span>Hapus</span>
              </button>
            )}
          </div>
        </div>

        {/* Pesan error upload */}
        {errorText && (
          <div className="px-3 py-2 bg-red-50 border border-red-200 rounded-md text-xs text-red-800 flex items-start justify-between gap-2">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{errorText}</span>
            </div>
            <button
              type="button"
              onClick={() =>
                setUploadErrors((prev) => ({ ...prev, [scope]: undefined }))
              }
              className="text-red-700 hover:text-red-900 shrink-0"
              aria-label="Tutup pesan kesalahan"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Konfirmasi sukses Generate / Simpan */}
        {successText && (
          <div
            className={`px-3 py-2 rounded-md text-xs flex items-start justify-between gap-2 border ${
              generated?.saved
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-[#0F4C4C]/10 border-[#0F4C4C]/25 text-[#0F4C4C]'
            }`}
          >
            <div className="flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{successText}</span>
            </div>
            <button
              type="button"
              onClick={() =>
                setGeneratedNotice((prev) => ({ ...prev, [scope]: undefined }))
              }
              className="hover:opacity-75 shrink-0"
              aria-label="Tutup notifikasi"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Pratinjau Isi File & Hasil Generate di Kotak Upload Sementara (Maks. 30 Siswa) */}
        {staged && (
          <div className="space-y-2">
            {unmatchedRowCount > 0 && (
              <div className="px-3 py-2 bg-amber-50 border border-amber-200 rounded-md text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span>
                  Ada <strong className="font-mono">{unmatchedRowCount}</strong> baris yang
                  nama/NIS-nya belum cocok otomatis dengan daftar siswa kelas ini. Pilih siswa
                  di tabel pratinjau atau cocokkan sesuai urutan.
                </span>
                <button
                  type="button"
                  onClick={() => handleAutoMapByOrder(scope)}
                  className="px-2.5 py-1 text-xs font-semibold text-amber-950 bg-white border border-amber-300 rounded hover:bg-amber-100 whitespace-nowrap shrink-0"
                >
                  Cocokkan Sesuai Urutan Kelas (1–{activeStudents.length})
                </button>
              </div>
            )}

            <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="max-h-[420px] overflow-auto">
                <table className="w-full text-left border-collapse text-xs min-w-[780px]">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-medium sticky top-0 z-10">
                      <th className="py-2 px-2.5 w-8 text-center">No</th>
                      <th className="py-2 px-2.5">Nama di File</th>
                      <th className="py-2 px-2.5 w-48">Siswa Tujuan di Kelas</th>
                      {scope === 'all' && <th className="py-2 px-2.5">Mapel</th>}
                      <th className="py-2 px-2 text-right">Formatif</th>
                      <th className="py-2 px-2 text-right">PTS</th>
                      <th className="py-2 px-2 text-right">PAS</th>
                      <th className="py-2 px-2 text-right text-[#0F4C4C]">NA</th>
                      <th className="py-2 px-2.5">Predikat</th>
                      <th className="py-2 px-2.5">Deskripsi Capaian</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {staged.rows.map((row, idx) => (
                      <tr
                        key={row.rowId}
                        className={
                          row.mappedStudentId ? 'bg-emerald-50/35' : 'bg-amber-50/40'
                        }
                      >
                        <td className="py-1.5 px-2.5 text-center font-mono tabular-nums text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-1.5 px-2.5">
                          <div className="flex items-center gap-1.5 font-medium text-slate-900">
                            <span>{row.fileStudentName}</span>
                            {row.mappedStudentId && (
                              <span className="text-[10px] font-semibold text-emerald-700">
                                ✓ Sinkron
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-mono text-slate-400">
                            {row.fileNis
                              ? `NISN/NIS: ${row.fileNis}`
                              : 'NIS belum diisi (cocok via Nama)'}
                          </div>
                        </td>
                        <td className="py-1.5 px-2.5">
                          <select
                            value={row.mappedStudentId}
                            onChange={(e) =>
                              handleMapStagedRowToStudent(
                                scope,
                                row.rowId,
                                e.target.value
                              )
                            }
                            className={`w-full px-2 py-1 text-xs border rounded ${
                              row.mappedStudentId
                                ? 'border-emerald-400 bg-emerald-50/60 text-emerald-950 font-medium'
                                : 'border-amber-400 bg-white text-amber-900'
                            }`}
                          >
                            <option value="">-- Belum cocok (Pilih siswa) --</option>
                            {activeStudents.map((stu, sIdx) => (
                              <option key={stu.id} value={stu.id}>
                                {sIdx + 1}. {stu.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        {scope === 'all' && (
                          <td className="py-1.5 px-2.5 text-slate-700 whitespace-nowrap">
                            {row.subjectName}
                          </td>
                        )}
                        <td className="py-1.5 px-2 text-right font-mono tabular-nums text-slate-700">
                          {row.formativeScore ?? '—'}
                        </td>
                        <td className="py-1.5 px-2 text-right font-mono tabular-nums text-slate-700">
                          {row.ptsScore ?? '—'}
                        </td>
                        <td className="py-1.5 px-2 text-right font-mono tabular-nums text-slate-700">
                          {row.pasScore ?? '—'}
                        </td>
                        <td className="py-1.5 px-2 text-right font-mono tabular-nums font-bold text-[#0F4C4C]">
                          {row.score ?? '—'}
                        </td>
                        <td className="py-1.5 px-2.5 text-slate-800 whitespace-nowrap">
                          {row.predicate || '—'}
                        </td>
                        <td
                          className="py-1.5 px-2.5 text-slate-600 max-w-[260px] truncate"
                          title={row.description}
                        >
                          {row.description || (
                            <span className="italic text-slate-400">
                              Otomatis disusun saat Generate
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Footer Aksi Simpan di Bawah Tabel Pratinjau */}
              {editable && generated && (
                <div className="px-3.5 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-xs text-slate-600">
                    {generated.saved ? (
                      <>
                        <strong className="text-emerald-700">Sudah tersimpan</strong> untuk{' '}
                        <strong className="font-mono tabular-nums">
                          {generated.studentCount}
                        </strong>{' '}
                        siswa ke daftar nilai akademik masing-masing siswa.
                      </>
                    ) : (
                      <>
                        Hasil generate siap untuk{' '}
                        <strong className="font-mono tabular-nums text-slate-900">
                          {generated.studentCount} siswa
                        </strong>{' '}
                        (batas maks. {MAX_GENERATE_STUDENTS} siswa). Klik simpan untuk
                        memasukkan ke daftar nilai akademik masing-masing siswa.
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSaveGeneratedGrades(scope, labelTarget)}
                    className={`inline-flex items-center justify-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      generated.saved
                        ? 'bg-emerald-600 hover:bg-emerald-700'
                        : 'bg-[#0F4C4C] hover:bg-[#0B3B3B]'
                    }`}
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>
                      {generated.saved
                        ? 'Simpan Ulang ke Daftar Nilai'
                        : `Simpan Hasil Generate (${generated.studentCount} Siswa)`}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  const getPhaseItemMeta = (code: SubjectCode): PhaseSubjectItem | undefined => {
    const builtIn = [...phaseStructure.wajib, ...phaseStructure.pilihan].find(
      (i) => i.code === code
    );
    if (builtIn) return builtIn;
    const custom = subjects.find((s) => s.code === code && s.isCustom);
    if (custom) {
      return {
        code: custom.code,
        category: 'pilihan',
        hasReportCheckbox: true,
        note: 'Mata pelajaran tambahan dari Daftar Mata Pelajaran',
      };
    }
    return undefined;
  };

  if (activeStudents.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-12 text-center text-sm text-slate-600">
        Tambahkan data peserta didik terlebih dahulu di menu Data Master atau Direktori Siswa
        untuk mulai mengisi nilai akademik.
      </div>
    );
  }

  const renderSubjectCard = (item: PhaseSubjectItem, indexNumber: number) => {
    const subject = subjectMap.get(item.code);
    if (!subject || !currentStudent) return null;
    if (
      activeUser.role === 'guru_mapel' &&
      !(activeUser.assignedSubjects ?? []).includes(subject.code)
    ) {
      return null;
    }

    const report = reports[currentStudent.id];
    const grade: SubjectGrade = report?.grades?.[subject.code] ?? {
      formativeScore: null,
      ptsScore: null,
      pasScore: null,
      score: null,
      predicate: '',
      masteredTpIndex: 0,
      guidanceTpIndex: 1,
      description: '',
    };
    const editable = canUserEditSubject(activeUser, subject.code, isLocked);
    const displayName = getSubjectDisplayName(subject, currentStudent, artBranchLabel);
    const enabledOnReport = isSubjectEnabledForReport(
      subject.code,
      config.classLevel,
      classProfile
    );
    const resolvedPredicate =
      grade.predicate !== undefined && grade.predicate !== ''
        ? grade.predicate
        : computeGradePredicate(grade.score);

    return (
      <div
        key={subject.code}
        className={`p-5 space-y-4 transition-colors ${
          item.hasReportCheckbox && !enabledOnReport ? 'bg-slate-50/70' : 'bg-white'
        }`}
      >
        {/* Header Mata Pelajaran + Checkbox Rapor / Seni Budaya */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {String(indexNumber).padStart(2, '0')}.
                </span>
                <h3 className="text-sm font-semibold text-slate-900">{displayName}</h3>
              </div>

              {item.hasReportCheckbox && (
                <label
                  className={`inline-flex items-center gap-2 text-xs font-medium px-2.5 py-1 rounded-md border select-none ${
                    enabledOnReport
                      ? 'bg-[#0F4C4C]/10 border-[#0F4C4C]/30 text-[#0F4C4C]'
                      : 'bg-white border-slate-300 text-slate-600'
                  } ${
                    canConfigureCurriculum
                      ? 'cursor-pointer'
                      : 'opacity-75 cursor-not-allowed'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={enabledOnReport}
                    disabled={!canConfigureCurriculum}
                    onChange={(e) =>
                      handleToggleReportSubject(subject.code, e.target.checked)
                    }
                    className="w-3.5 h-3.5 accent-[#0F4C4C] rounded"
                  />
                  <span>Tampil di Cetak Rapor</span>
                </label>
              )}

              {!editable && (
                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <Lock className="w-3 h-3" /> Baca-saja
                </span>
              )}
            </div>

            <div className="text-xs text-slate-500">
              {item.hasReportCheckbox && !enabledOnReport ? (
                <span>Belum dicentang — tidak tampil di Cetak Rapor A4</span>
              ) : grade.score === null ? (
                <span>Nilai belum diisi</span>
              ) : grade.score >= config.kktp ? (
                <span className="font-medium text-emerald-700">
                  Tuntas KKTP (≥ {config.kktp})
                </span>
              ) : (
                <span className="font-medium text-amber-700">
                  Perlu Bimbingan (&lt; KKTP {config.kktp})
                </span>
              )}
            </div>
          </div>

          {item.note && <div className="text-xs text-slate-500">{item.note}</div>}

          {subject.code === 'seni_budaya' && (
            <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="text-xs font-medium text-slate-600">
                Bidang Materi Pilihan (min. 1):
              </span>
              {ART_BRANCHES.map((branch) => {
                const checked = selectedArtBranches.includes(branch);
                const isLastRemaining = checked && selectedArtBranches.length <= 1;
                return (
                  <label
                    key={branch}
                    className={`inline-flex items-center gap-1.5 text-xs select-none ${
                      checked ? 'font-semibold text-[#0F4C4C]' : 'text-slate-600'
                    } ${
                      canConfigureCurriculum && !isLastRemaining
                        ? 'cursor-pointer'
                        : 'cursor-not-allowed opacity-75'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!canConfigureCurriculum || isLastRemaining}
                      onChange={() => handleToggleArtBranch(branch)}
                      className="w-3.5 h-3.5 accent-[#0F4C4C] rounded"
                    />
                    <span>{branch}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        {/* Kotak Upload Sementara + Tombol Generate NA + Unduh Format */}
        {renderUploadBox(subject.code, editable, subject.shortName, subject)}

        {/* 6 Kotak Isian Nilai: Rata-rata Formatif, PTS, PAS, Nilai Akhir, Predikat, Deskripsi */}
        <div className="space-y-2">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nilai Rata-rata Formatif
              </label>
              <input
                type="number"
                min={0}
                max={100}
                disabled={!editable}
                value={grade.formativeScore ?? ''}
                onChange={(e) =>
                  handleComponentScoreChange(
                    currentStudent.id,
                    subject,
                    'formativeScore',
                    e.target.value,
                    grade
                  )
                }
                placeholder="0 – 100"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums font-medium text-right bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C] disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nilai PTS
              </label>
              <input
                type="number"
                min={0}
                max={100}
                disabled={!editable}
                value={grade.ptsScore ?? ''}
                onChange={(e) =>
                  handleComponentScoreChange(
                    currentStudent.id,
                    subject,
                    'ptsScore',
                    e.target.value,
                    grade
                  )
                }
                placeholder="0 – 100"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums font-medium text-right bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C] disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nilai PAS
              </label>
              <input
                type="number"
                min={0}
                max={100}
                disabled={!editable}
                value={grade.pasScore ?? ''}
                onChange={(e) =>
                  handleComponentScoreChange(
                    currentStudent.id,
                    subject,
                    'pasScore',
                    e.target.value,
                    grade
                  )
                }
                placeholder="0 – 100"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums font-medium text-right bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C] disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F4C4C] mb-1">
                Nilai Akhir (NA)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                disabled={!editable}
                value={grade.score ?? ''}
                onChange={(e) =>
                  handleFinalScoreChange(currentStudent.id, subject, e.target.value, grade)
                }
                placeholder="Otomatis / Manual"
                className={`w-full px-3 py-2 text-sm font-mono tabular-nums font-bold text-right border rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C] disabled:bg-slate-50 ${
                  grade.score !== null && grade.score < config.kktp
                    ? 'border-amber-400 text-amber-900 bg-amber-50/40'
                    : 'border-[#0F4C4C]/40 text-[#0F4C4C] bg-[#0F4C4C]/[0.03]'
                }`}
              />
            </div>

            <div className="col-span-2 sm:col-span-2 lg:col-span-1">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Predikat
              </label>
              <input
                type="text"
                disabled={!editable}
                value={resolvedPredicate}
                onChange={(e) =>
                  onUpdateGrade(currentStudent.id, subject.code, {
                    predicate: e.target.value,
                  })
                }
                placeholder="A / B / C / D"
                className="w-full px-3 py-2 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C] disabled:bg-slate-50"
              />
            </div>
          </div>

          <p className="text-[11px] text-slate-500">
            Rumus otomatis Nilai Akhir: <span className="font-mono">(2 × Rata-rata Formatif + PTS + PAS) / 4</span> ·
            Predikat: A (88–100), B (76–87), C (61–75), D (0–60).
          </p>
        </div>

        {/* Deskripsi Capaian Kompetensi */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-medium text-slate-700">
              Deskripsi Capaian Kompetensi
            </label>
            {editable && (
              <button
                type="button"
                onClick={() => {
                  const text = generateCompetencyNarrative(
                    grade.score ?? 80,
                    subject,
                    sem,
                    grade.masteredTpIndex,
                    grade.guidanceTpIndex,
                    grade.masteredTpText,
                    grade.guidanceTpText
                  );
                  onUpdateGrade(currentStudent.id, subject.code, {
                    description: text,
                  });
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F4C4C] hover:underline"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Susun Narasi Otomatis</span>
              </button>
            )}
          </div>
          <textarea
            rows={2}
            disabled={!editable}
            value={grade.description}
            onChange={(e) =>
              onUpdateGrade(currentStudent.id, subject.code, {
                description: e.target.value,
              })
            }
            placeholder="Isi manual deskripsi capaian kompetensi peserta didik, klik 'Susun Narasi Otomatis', atau unggah file di Kotak Upload lalu klik Generate NA..."
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C] disabled:bg-slate-50"
          />
        </div>
      </div>
    );
  };

  const customPhaseItems: PhaseSubjectItem[] = subjects
    .filter(
      (s) =>
        s.isCustom &&
        !phaseStructure.wajib.some((i) => i.code === s.code) &&
        !phaseStructure.pilihan.some((i) => i.code === s.code)
    )
    .map((s) => ({
      code: s.code,
      category: 'pilihan',
      hasReportCheckbox: true,
      note: 'Mata pelajaran tambahan dari Daftar Mata Pelajaran',
    }));

  const wajibVisibleItems = phaseStructure.wajib.filter(
    (item) =>
      activeUser.role !== 'guru_mapel' ||
      (activeUser.assignedSubjects ?? []).includes(item.code)
  );
  const pilihanVisibleItems = [...phaseStructure.pilihan, ...customPhaseItems].filter(
    (item) =>
      activeUser.role !== 'guru_mapel' ||
      (activeUser.assignedSubjects ?? []).includes(item.code)
  );

  const currentSubjectMeta = currentSubject
    ? getPhaseItemMeta(currentSubject.code)
    : undefined;
  const currentSubjectEnabledOnReport = currentSubject
    ? isSubjectEnabledForReport(
        currentSubject.code,
        config.classLevel,
        classProfile,
        subjects
      )
    : true;
  const canEditCurrentSubject = currentSubject
    ? canUserEditSubject(activeUser, currentSubject.code, isLocked)
    : false;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="text-xs font-medium text-slate-500">
            {phaseStructure.phase} · {classProfile.rombelName} ·{' '}
            <span className="font-mono tabular-nums">
              {reportSubjects.length} mapel aktif di Rapor
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
            Penilaian Akademik Semester {sem} ({sem === 1 ? 'Ganjil' : 'Genap'})
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Isi Nilai Rata-rata Formatif, PTS, PAS, Nilai Akhir, Predikat, dan Deskripsi secara
            manual, atau unggah Rekap Nilai Akhir (maks. {MAX_GENERATE_STUDENTS} siswa), klik{' '}
            <strong>Generate NA</strong>, lalu klik <strong>Simpan ke Daftar Nilai</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('per_siswa')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                viewMode === 'per_siswa'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mode Per Siswa
            </button>
            <button
              type="button"
              onClick={() => setViewMode('per_mapel')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                viewMode === 'per_mapel'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mode Leger Mapel
            </button>
          </div>

          {!isLocked && currentSubject && (
            <button
              type="button"
              onClick={() =>
                onBulkGenerateNarratives(
                  viewMode === 'per_mapel' ? currentSubject.code : undefined
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0F4C4C] rounded-lg hover:bg-[#0B3B3B] whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>
                {viewMode === 'per_mapel'
                  ? `Buat Narasi Otomatis (${currentSubject.shortName})`
                  : 'Buat Semua Narasi Kelas'}
              </span>
            </button>
          )}
        </div>
      </div>

      {activeUser.role === 'guru_mapel' && (
        <div className="px-4 py-3 bg-slate-100 border border-slate-200 rounded-lg text-xs text-slate-700">
          Akses Guru Mata Pelajaran Khusus aktif: Anda memiliki kewenangan input nilai dan
          deskripsi capaian kompetensi khusus untuk{' '}
          <span className="font-semibold text-slate-900">
            {visibleSubjects.map((s) => s.name).join(', ')}
          </span>
          .
        </div>
      )}

      {viewMode === 'per_siswa' && currentStudent && (
        <div className="space-y-6">
          {/* Student Selector Bar + Kotak Upload Leger Kelas */}
          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
                <label
                  htmlFor="grade-student-select"
                  className="text-xs font-medium text-slate-500 whitespace-nowrap"
                >
                  Pilih Peserta Didik:
                </label>
                <select
                  id="grade-student-select"
                  value={currentStudent.id}
                  onChange={(e) => onSelectStudentId(e.target.value)}
                  className="w-full sm:max-w-sm px-3 py-2 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                >
                  {activeStudents.map((s, i) => (
                    <option key={s.id} value={s.id}>
                      {i + 1}. {s.name} (NISN {s.nisn})
                    </option>
                  ))}
                </select>
              </div>

              <div className="text-xs text-slate-600 flex flex-wrap items-center gap-3 shrink-0">
                <span>Agama: {currentStudent.religion}</span>
                <span aria-hidden="true">·</span>
                <span>
                  Rata-rata Rapor:{' '}
                  <strong className="font-mono tabular-nums text-slate-900">
                    {calculateStudentAverage(
                      reports[currentStudent.id],
                      reportSubjects
                    )?.toFixed(1) ?? '—'}
                  </strong>
                </span>
              </div>
            </div>

            {activeUser.role !== 'guru_mapel' && (
              <div className="pt-2">
                {renderUploadBox(
                  'all',
                  !isLocked,
                  `Leger ${classProfile.rombelName}`,
                  undefined
                )}
              </div>
            )}
          </div>

          {/* Kelompok 1: Mata Pelajaran Wajib */}
          {wajibVisibleItems.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Mata Pelajaran Wajib — {phaseStructure.phase} ({classProfile.rombelName})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Struktur mata pelajaran wajib SD Kurikulum Merdeka untuk{' '}
                    {phaseStructure.phase}.
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {wajibVisibleItems.length} mata pelajaran
                </span>
              </div>
              <div className="divide-y divide-slate-200">
                {wajibVisibleItems.map((item, idx) => renderSubjectCard(item, idx + 1))}
              </div>
            </div>
          )}

          {/* Kelompok 2: Mata Pelajaran Pilihan */}
          {pilihanVisibleItems.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Mata Pelajaran Pilihan — {phaseStructure.phase} ({classProfile.rombelName})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Centang kotak &ldquo;Tampil di Cetak Rapor&rdquo; di samping mata pelajaran
                    pilihan yang diselenggarakan sekolah.
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {
                    pilihanVisibleItems.filter((i) =>
                      isSubjectEnabledForReport(
                        i.code,
                        config.classLevel,
                        classProfile,
                        subjects
                      )
                    ).length
                  }{' '}
                  / {pilihanVisibleItems.length} tampil di Rapor
                </span>
              </div>
              <div className="divide-y divide-slate-200">
                {pilihanVisibleItems.map((item, idx) => renderSubjectCard(item, idx + 1))}
              </div>
            </div>
          )}
        </div>
      )}

      {viewMode === 'per_mapel' && currentSubject && (
        <div className="space-y-4">
          {/* Subject Tabs grouped by Phase */}
          <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 rounded-lg">
            {visibleSubjects.map((subj) => {
              const meta = getPhaseItemMeta(subj.code);
              const activeInRapor = isSubjectEnabledForReport(
                subj.code,
                config.classLevel,
                classProfile
              );
              const hasPendingUpload = Boolean(stagedUploads[subj.code]);
              return (
                <button
                  key={subj.code}
                  type="button"
                  onClick={() => setSelectedSubjectCode(subj.code)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                    selectedSubjectCode === subj.code
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {subj.shortName}
                  {meta?.category === 'pilihan' ? ' (Pilihan)' : ''}
                  {meta?.hasReportCheckbox ? (activeInRapor ? ' ✓' : '') : ''}
                  {hasPendingUpload ? ' •' : ''}
                </button>
              );
            })}
          </div>

          {/* Class Gradebook Table for Selected Subject */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-col gap-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Leger Nilai:{' '}
                    {currentSubject.code === 'seni_budaya'
                      ? `Seni dan Budaya (${artBranchLabel})`
                      : currentSubject.name}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Input manual Rata-rata Formatif, PTS, PAS, Nilai Akhir, Predikat, dan
                    Deskripsi seluruh peserta didik {classProfile.rombelName}, atau simpan file
                    di Kotak Upload Sementara lalu klik Generate NA.
                  </p>
                </div>

                {currentSubjectMeta?.hasReportCheckbox && (
                  <label
                    className={`inline-flex items-center gap-2 text-xs font-medium px-3 py-1.5 rounded-md border select-none shrink-0 ${
                      currentSubjectEnabledOnReport
                        ? 'bg-[#0F4C4C]/10 border-[#0F4C4C]/30 text-[#0F4C4C]'
                        : 'bg-white border-slate-300 text-slate-600'
                    } ${
                      canConfigureCurriculum
                        ? 'cursor-pointer'
                        : 'opacity-75 cursor-not-allowed'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={currentSubjectEnabledOnReport}
                      disabled={!canConfigureCurriculum}
                      onChange={(e) =>
                        handleToggleReportSubject(currentSubject.code, e.target.checked)
                      }
                      className="w-3.5 h-3.5 accent-[#0F4C4C] rounded"
                    />
                    <span>Tampil di Cetak Rapor Siswa</span>
                  </label>
                )}
              </div>

              {/* Kotak Upload Sementara untuk Mapel Terpilih */}
              {renderUploadBox(
                currentSubject.code,
                canEditCurrentSubject,
                currentSubject.shortName,
                currentSubject
              )}

              {currentSubject.code === 'seni_budaya' && (
                <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <span className="text-xs font-medium text-slate-600">
                    Bidang Materi Pilihan (min. 1):
                  </span>
                  {ART_BRANCHES.map((branch) => {
                    const checked = selectedArtBranches.includes(branch);
                    const isLastRemaining = checked && selectedArtBranches.length <= 1;
                    return (
                      <label
                        key={branch}
                        className={`inline-flex items-center gap-1.5 text-xs select-none ${
                          checked ? 'font-semibold text-[#0F4C4C]' : 'text-slate-600'
                        } ${
                          canConfigureCurriculum && !isLastRemaining
                            ? 'cursor-pointer'
                            : 'cursor-not-allowed opacity-75'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={!canConfigureCurriculum || isLastRemaining}
                          onChange={() => handleToggleArtBranch(branch)}
                          className="w-3.5 h-3.5 accent-[#0F4C4C] rounded"
                        />
                        <span>{branch}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[1040px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-3 px-3 w-10 text-center">No</th>
                    <th className="py-3 px-3 w-44">Nama Peserta Didik</th>
                    <th className="py-3 px-2.5 w-24 text-right">Rata2 Formatif</th>
                    <th className="py-3 px-2.5 w-20 text-right">Nilai PTS</th>
                    <th className="py-3 px-2.5 w-20 text-right">Nilai PAS</th>
                    <th className="py-3 px-2.5 w-24 text-right text-[#0F4C4C]">
                      Nilai Akhir
                    </th>
                    <th className="py-3 px-2.5 w-36">Predikat</th>
                    <th className="py-3 px-3">Deskripsi Capaian Kompetensi</th>
                    <th className="py-3 px-3 w-20 text-right">Narasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {activeStudents.map((student, idx) => {
                    const grade = reports[student.id]?.grades?.[currentSubject.code] ?? {
                      formativeScore: null,
                      ptsScore: null,
                      pasScore: null,
                      score: null,
                      predicate: '',
                      masteredTpIndex: 0,
                      guidanceTpIndex: 1,
                      description: '',
                    };
                    const editable = canUserEditSubject(
                      activeUser,
                      currentSubject.code,
                      isLocked
                    );
                    const resolvedPredicate =
                      grade.predicate !== undefined && grade.predicate !== ''
                        ? grade.predicate
                        : computeGradePredicate(grade.score);

                    return (
                      <tr key={student.id} className="align-top hover:bg-slate-50/70">
                        <td className="py-3 px-3 text-center text-xs font-mono tabular-nums text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-medium text-slate-900">{student.name}</div>
                          <div className="text-xs text-slate-500 font-mono tabular-nums">
                            {student.nisn}
                            {currentSubject.code === 'agama' ? ` · ${student.religion}` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-2.5 text-right">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            disabled={!editable}
                            value={grade.formativeScore ?? ''}
                            onChange={(e) =>
                              handleComponentScoreChange(
                                student.id,
                                currentSubject,
                                'formativeScore',
                                e.target.value,
                                grade
                              )
                            }
                            placeholder="—"
                            aria-label={`Nilai Rata-rata Formatif ${student.name}`}
                            className="w-20 px-2 py-1.5 text-xs font-mono tabular-nums text-right bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C] disabled:bg-slate-50"
                          />
                        </td>
                        <td className="py-3 px-2.5 text-right">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            disabled={!editable}
                            value={grade.ptsScore ?? ''}
                            onChange={(e) =>
                              handleComponentScoreChange(
                                student.id,
                                currentSubject,
                                'ptsScore',
                                e.target.value,
                                grade
                              )
                            }
                            placeholder="—"
                            aria-label={`Nilai PTS ${student.name}`}
                            className="w-16 px-2 py-1.5 text-xs font-mono tabular-nums text-right bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C] disabled:bg-slate-50"
                          />
                        </td>
                        <td className="py-3 px-2.5 text-right">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            disabled={!editable}
                            value={grade.pasScore ?? ''}
                            onChange={(e) =>
                              handleComponentScoreChange(
                                student.id,
                                currentSubject,
                                'pasScore',
                                e.target.value,
                                grade
                              )
                            }
                            placeholder="—"
                            aria-label={`Nilai PAS ${student.name}`}
                            className="w-16 px-2 py-1.5 text-xs font-mono tabular-nums text-right bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C] disabled:bg-slate-50"
                          />
                        </td>
                        <td className="py-3 px-2.5 text-right">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            disabled={!editable}
                            value={grade.score ?? ''}
                            onChange={(e) =>
                              handleFinalScoreChange(
                                student.id,
                                currentSubject,
                                e.target.value,
                                grade
                              )
                            }
                            placeholder="—"
                            aria-label={`Nilai Akhir ${student.name}`}
                            className={`w-20 px-2 py-1.5 text-xs font-mono tabular-nums font-bold text-right border rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C] disabled:bg-slate-50 ${
                              grade.score !== null && grade.score < config.kktp
                                ? 'border-amber-400 text-amber-900 bg-amber-50/40'
                                : 'border-[#0F4C4C]/40 text-[#0F4C4C] bg-[#0F4C4C]/[0.03]'
                            }`}
                          />
                        </td>
                        <td className="py-3 px-2.5">
                          <input
                            type="text"
                            disabled={!editable}
                            value={resolvedPredicate}
                            onChange={(e) =>
                              onUpdateGrade(student.id, currentSubject.code, {
                                predicate: e.target.value,
                              })
                            }
                            placeholder="Predikat..."
                            aria-label={`Predikat ${student.name}`}
                            className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C] disabled:bg-slate-50"
                          />
                        </td>
                        <td className="py-3 px-3">
                          <textarea
                            rows={2}
                            disabled={!editable}
                            value={grade.description}
                            onChange={(e) =>
                              onUpdateGrade(student.id, currentSubject.code, {
                                description: e.target.value,
                              })
                            }
                            placeholder="Deskripsi capaian kompetensi..."
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C] disabled:bg-slate-50"
                          />
                        </td>
                        <td className="py-3 px-3 text-right">
                          {editable && (
                            <button
                              type="button"
                              onClick={() => {
                                const text = generateCompetencyNarrative(
                                  grade.score ?? 80,
                                  currentSubject,
                                  sem,
                                  grade.masteredTpIndex,
                                  grade.guidanceTpIndex,
                                  grade.masteredTpText,
                                  grade.guidanceTpText
                                );
                                onUpdateGrade(student.id, currentSubject.code, {
                                  description: text,
                                });
                              }}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F4C4C] hover:underline whitespace-nowrap"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>Generate</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
