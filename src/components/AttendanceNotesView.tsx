import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Printer,
  Save,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { HOMEROOM_NOTE_TEMPLATES } from '../data/defaults';
import {
  AcademicConfig,
  AttendanceRecord,
  HealthAssessment,
  HealthStatus,
  SchoolProfile,
  Student,
  StudentSemesterReport,
  UserAccount,
} from '../types/rapor';
import {
  ParsedAttendanceUpload,
  downloadAttendanceNoteTemplate,
  parseAttendanceNoteFile,
} from '../utils/attendanceImportHelper';
import {
  canUserEditHomeroomModules,
  formatHealthReportNote,
} from '../utils/raporHelpers';

interface AttendanceNotesViewProps {
  students: Student[];
  reports: Record<string, StudentSemesterReport>;
  config: AcademicConfig;
  school?: SchoolProfile;
  activeUser: UserAccount;
  onUpdateHealth: (studentId: string, patch: Partial<HealthAssessment>) => void;
  onSetAllHealthNormal: () => void;
  onSaveAllHealth: (healthByStudent: Record<string, HealthAssessment>) => void;
  onNavigateToPrint?: () => void;
  onUpdateAttendance: (studentId: string, patch: Partial<AttendanceRecord>) => void;
  onUpdateHomeroomNote: (studentId: string, note: string) => void;
  onSaveAllAttendanceNotes?: (
    entriesByStudent: Record<
      string,
      { attendance: AttendanceRecord; homeroomNote: string }
    >
  ) => void;
}

interface AttendanceNoteDraft {
  sick: number;
  permission: number;
  alpha: number;
  homeroomNote: string;
}

const HEALTH_STATUS_OPTIONS: HealthStatus[] = [
  'Baik (B)',
  'Cukup (C)',
  'Perlu Perhatian / Rujukan Medis',
];

function createDefaultHealth(existing?: HealthAssessment): HealthAssessment {
  return {
    hearing: existing?.hearing ?? 'Baik (B)',
    hearingNotes: existing?.hearingNotes ?? '',
    vision: existing?.vision ?? 'Baik (B)',
    visionNotes: existing?.visionNotes ?? '',
    dental: existing?.dental ?? 'Baik (B)',
    dentalNotes: existing?.dentalNotes ?? '',
    other: existing?.other ?? '',
    otherNotes: existing?.otherNotes ?? '',
    savedToReport: existing?.savedToReport,
    savedAt: existing?.savedAt,
  };
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function AttendanceNotesView({
  students,
  reports,
  config,
  school,
  activeUser,
  onUpdateHealth,
  onSetAllHealthNormal,
  onSaveAllHealth,
  onNavigateToPrint,
  onUpdateAttendance,
  onUpdateHomeroomNote,
  onSaveAllAttendanceNotes,
}: AttendanceNotesViewProps) {
  const activeStudents = useMemo(
    () => students.filter((s) => s.placementStatus !== 'Mutasi Keluar'),
    [students]
  );
  const sem = config.activeSemester;
  const isLocked = config.lockedSemesters[sem];
  const canEdit = canUserEditHomeroomModules(activeUser, isLocked);
  const templates = HOMEROOM_NOTE_TEMPLATES[sem];

  const contextKey = `${config.classLevel}|${sem}|${activeStudents
    .map((s) => s.id)
    .join(',')}`;

  // =========================================================================
  // STATE BAGIAN 1: PEMANTAUAN ASPEK FISIK & KESEHATAN SISWA
  // =========================================================================
  const [healthDrafts, setHealthDrafts] = useState<
    Record<string, HealthAssessment>
  >({});
  const [hasUnsavedHealthChanges, setHasUnsavedHealthChanges] = useState(false);
  const [healthError, setHealthError] = useState('');
  const [healthSavedMessage, setHealthSavedMessage] = useState('');

  useEffect(() => {
    const nextDrafts: Record<string, HealthAssessment> = {};
    for (const stu of activeStudents) {
      nextDrafts[stu.id] = createDefaultHealth(reports[stu.id]?.health);
    }
    setHealthDrafts(nextDrafts);
    setHasUnsavedHealthChanges(false);
    setHealthError('');
    setHealthSavedMessage('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contextKey]);

  const getDraftHealth = (studentId: string): HealthAssessment =>
    healthDrafts[studentId] ?? createDefaultHealth(reports[studentId]?.health);

  const completedHealthCount = activeStudents.filter((stu) => {
    const h = getDraftHealth(stu.id);
    return Boolean(h.hearing && h.vision && h.dental);
  }).length;

  const allAlreadySentToReport =
    activeStudents.length > 0 &&
    activeStudents.every((stu) => Boolean(reports[stu.id]?.health?.savedToReport));

  const handleDraftHealthChange = (
    studentId: string,
    patch: Partial<HealthAssessment>
  ) => {
    setHealthDrafts((prev) => {
      const current = prev[studentId] ?? createDefaultHealth(reports[studentId]?.health);
      return {
        ...prev,
        [studentId]: { ...current, ...patch },
      };
    });
    setHasUnsavedHealthChanges(true);
    setHealthError('');
    setHealthSavedMessage('');
    onUpdateHealth(studentId, patch);
  };

  const handleSetAllNormal = () => {
    if (!canEdit) return;
    const nextDrafts: Record<string, HealthAssessment> = {};
    for (const stu of activeStudents) {
      const cur = getDraftHealth(stu.id);
      nextDrafts[stu.id] = {
        ...cur,
        hearing: 'Baik (B)',
        vision: 'Baik (B)',
        dental: 'Baik (B)',
      };
    }
    setHealthDrafts(nextDrafts);
    setHasUnsavedHealthChanges(true);
    setHealthError('');
    setHealthSavedMessage('');
    onSetAllHealthNormal();
  };

  const handleSavePhysicalHealth = () => {
    if (!canEdit || activeStudents.length === 0) return;

    const incompleteStudents: string[] = [];
    const payload: Record<string, HealthAssessment> = {};

    for (const stu of activeStudents) {
      const h = getDraftHealth(stu.id);
      if (!h.hearing || !h.vision || !h.dental) {
        incompleteStudents.push(stu.name);
      } else {
        payload[stu.id] = {
          ...h,
          hearingNotes: h.hearingNotes.trim(),
          visionNotes: h.visionNotes.trim(),
          dentalNotes: h.dentalNotes.trim(),
          savedToReport: true,
        };
      }
    }

    if (incompleteStudents.length > 0) {
      setHealthError(
        `Masih ada ${incompleteStudents.length} siswa yang aspek fisiknya belum lengkap (${incompleteStudents.slice(0, 3).join(', ')}${incompleteStudents.length > 3 ? ', ...' : ''}). Pastikan Pendengaran, Penglihatan, dan Gigi terisi untuk seluruh siswa.`
      );
      return;
    }

    onSaveAllHealth(payload);
    setHealthDrafts(payload);
    setHasUnsavedHealthChanges(false);
    setHealthError('');
    setHealthSavedMessage(
      `Berhasil disimpan! Data Pemantauan Aspek Fisik & Kesehatan untuk seluruh ${activeStudents.length} siswa telah dikirim ke lembar Cetak Rapor A4 (tepat di bawah penilaian Ekstrakurikuler).`
    );
  };

  // =========================================================================
  // STATE BAGIAN 2: PRESENSI KUMULATIF & CATATAN WALI KELAS (UPLOAD/GENERATE/SIMPAN)
  // =========================================================================
  const attendanceFileInputRef = useRef<HTMLInputElement | null>(null);

  const savedAttendanceMap = useMemo(() => {
    const map: Record<string, AttendanceNoteDraft> = {};
    for (const stu of activeStudents) {
      const rep = reports[stu.id];
      map[stu.id] = {
        sick: rep?.attendance?.sick ?? 0,
        permission: rep?.attendance?.permission ?? 0,
        alpha: rep?.attendance?.alpha ?? 0,
        homeroomNote: rep?.homeroomNote ?? '',
      };
    }
    return map;
  }, [activeStudents, reports]);

  const [attendanceDrafts, setAttendanceDrafts] =
    useState<Record<string, AttendanceNoteDraft>>(savedAttendanceMap);
  const [generatedAttendanceIds, setGeneratedAttendanceIds] = useState<string[]>([]);
  const [stagedAttendanceUpload, setStagedAttendanceUpload] =
    useState<ParsedAttendanceUpload | null>(null);
  const [isParsingAttendance, setIsParsingAttendance] = useState(false);
  const [attendanceUploadError, setAttendanceUploadError] = useState<string | null>(null);
  const [attendanceGenerateNotice, setAttendanceGenerateNotice] = useState<string | null>(null);
  const [attendanceSaveMsg, setAttendanceSaveMsg] = useState<string | null>(null);
  const [showAttendancePreview, setShowAttendancePreview] = useState(false);

  useEffect(() => {
    setAttendanceDrafts(savedAttendanceMap);
    setGeneratedAttendanceIds([]);
    setStagedAttendanceUpload(null);
    setAttendanceUploadError(null);
    setAttendanceGenerateNotice(null);
    setAttendanceSaveMsg(null);
    setShowAttendancePreview(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contextKey]);

  const getDraftAttendance = (studentId: string): AttendanceNoteDraft =>
    attendanceDrafts[studentId] ??
    savedAttendanceMap[studentId] ?? {
      sick: 0,
      permission: 0,
      alpha: 0,
      homeroomNote: '',
    };

  const hasUnsavedAttendance = useMemo(() => {
    return activeStudents.some((stu) => {
      const d = attendanceDrafts[stu.id] ?? savedAttendanceMap[stu.id];
      const s = savedAttendanceMap[stu.id];
      if (!d || !s) return false;
      return (
        d.sick !== s.sick ||
        d.permission !== s.permission ||
        d.alpha !== s.alpha ||
        d.homeroomNote.trim() !== s.homeroomNote.trim()
      );
    });
  }, [activeStudents, attendanceDrafts, savedAttendanceMap]);

  const filledNotesCount = useMemo(() => {
    return activeStudents.filter((stu) => {
      const d = getDraftAttendance(stu.id);
      return Boolean(d.homeroomNote.trim());
    }).length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeStudents, attendanceDrafts, savedAttendanceMap]);

  const matchedAttendanceUploadCount = useMemo(() => {
    if (!stagedAttendanceUpload) return 0;
    return stagedAttendanceUpload.rows.filter((r) => Boolean(r.mappedStudentId)).length;
  }, [stagedAttendanceUpload]);

  const unmatchedAttendanceUploadCount = useMemo(() => {
    if (!stagedAttendanceUpload) return 0;
    return stagedAttendanceUpload.rows.filter((r) => !r.mappedStudentId).length;
  }, [stagedAttendanceUpload]);

  const handleAttendanceDraftChange = (
    studentId: string,
    patch: Partial<AttendanceNoteDraft>
  ) => {
    setAttendanceSaveMsg(null);
    setAttendanceDrafts((prev) => {
      const current = prev[studentId] ??
        savedAttendanceMap[studentId] ?? {
          sick: 0,
          permission: 0,
          alpha: 0,
          homeroomNote: '',
        };
      return {
        ...prev,
        [studentId]: { ...current, ...patch },
      };
    });
  };

  const handleDownloadAttendanceFormat = () => {
    downloadAttendanceNoteTemplate({
      students: activeStudents,
      reports,
      config,
      school,
    });
  };

  const handleAttendanceUploadClick = () => {
    if (!canEdit) return;
    setAttendanceUploadError(null);
    setAttendanceGenerateNotice(null);
    attendanceFileInputRef.current?.click();
  };

  const handleAttendanceFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsParsingAttendance(true);
    setAttendanceUploadError(null);
    setAttendanceGenerateNotice(null);
    setAttendanceSaveMsg(null);

    try {
      const parsed = await parseAttendanceNoteFile(file, activeStudents);
      setStagedAttendanceUpload(parsed);
      const unmatched = parsed.rows.filter((r) => !r.mappedStudentId).length;
      setShowAttendancePreview(unmatched > 0);
    } catch (err) {
      setAttendanceUploadError(
        err instanceof Error
          ? err.message
          : 'Gagal membaca berkas Rekap Presensi dan Catatan Wali Kelas.'
      );
    } finally {
      setIsParsingAttendance(false);
    }
  };

  const handleUpdateStagedAttendanceMapping = (rowId: string, studentId: string) => {
    setStagedAttendanceUpload((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        rows: prev.rows.map((r) =>
          r.rowId === rowId
            ? {
                ...r,
                mappedStudentId: studentId,
                matchStatus: studentId ? 'auto_name' : 'unmatched',
              }
            : r
        ),
      };
    });
  };

  const handleClearStagedAttendanceUpload = () => {
    setStagedAttendanceUpload(null);
    setAttendanceUploadError(null);
    setAttendanceGenerateNotice(null);
    setShowAttendancePreview(false);
  };

  const handleGenerateAttendanceRecap = () => {
    if (!canEdit) return;
    if (!stagedAttendanceUpload) {
      setAttendanceUploadError(
        'Silakan unggah berkas "Rekap Presensi dan Catatan Wali Kelas" terlebih dahulu sebelum menekan Generate Rekapan.'
      );
      return;
    }

    const matchedRows = stagedAttendanceUpload.rows.filter((r) =>
      Boolean(r.mappedStudentId)
    );

    if (matchedRows.length === 0) {
      setAttendanceUploadError(
        'Belum ada baris siswa pada berkas upload yang cocok dengan daftar siswa kelas ini. Cocokkan nama siswa pada rincian berkas terlebih dahulu.'
      );
      setShowAttendancePreview(true);
      return;
    }

    setAttendanceUploadError(null);
    setAttendanceSaveMsg(null);

    const updatedIds: string[] = [];
    setAttendanceDrafts((prev) => {
      const next: Record<string, AttendanceNoteDraft> = { ...prev };
      for (const stu of activeStudents) {
        if (!next[stu.id]) {
          next[stu.id] = savedAttendanceMap[stu.id] ?? {
            sick: 0,
            permission: 0,
            alpha: 0,
            homeroomNote: '',
          };
        }
      }
      for (const row of matchedRows) {
        const sid = row.mappedStudentId;
        const current = next[sid] ?? {
          sick: 0,
          permission: 0,
          alpha: 0,
          homeroomNote: '',
        };
        next[sid] = {
          sick: row.sick !== null ? row.sick : current.sick,
          permission: row.permission !== null ? row.permission : current.permission,
          alpha: row.alpha !== null ? row.alpha : current.alpha,
          homeroomNote: row.homeroomNote || current.homeroomNote,
        };
        if (!updatedIds.includes(sid)) {
          updatedIds.push(sid);
        }
      }
      return next;
    });

    setGeneratedAttendanceIds(updatedIds);
    const skippedCount = stagedAttendanceUpload.rows.length - matchedRows.length;
    setAttendanceGenerateNotice(
      skippedCount > 0
        ? `Berhasil mengisi otomatis Presensi (Sakit, Izin, Alpa) dan Catatan Wali Kelas untuk ${updatedIds.length} siswa (${skippedCount} baris belum tercocokkan). Periksa kembali lalu klik tombol "Simpan".`
        : `Berhasil mengisi otomatis Presensi dan Catatan Wali Kelas untuk seluruh ${updatedIds.length} siswa dari berkas "${stagedAttendanceUpload.fileName}". Silakan klik tombol "Simpan" untuk menyimpan hasil generate.`
    );
  };

  const handleSaveAllAttendanceNotes = () => {
    if (!canEdit || activeStudents.length === 0) return;

    const payload: Record<
      string,
      { attendance: AttendanceRecord; homeroomNote: string }
    > = {};
    const normalizedDrafts: Record<string, AttendanceNoteDraft> = {};

    for (const stu of activeStudents) {
      const d = getDraftAttendance(stu.id);
      const sick = Math.max(0, Math.round(Number(d.sick) || 0));
      const permission = Math.max(0, Math.round(Number(d.permission) || 0));
      const alpha = Math.max(0, Math.round(Number(d.alpha) || 0));
      const homeroomNote = d.homeroomNote.trim();

      payload[stu.id] = {
        attendance: { sick, permission, alpha },
        homeroomNote,
      };
      normalizedDrafts[stu.id] = { sick, permission, alpha, homeroomNote };
    }

    if (onSaveAllAttendanceNotes) {
      onSaveAllAttendanceNotes(payload);
    } else {
      for (const stu of activeStudents) {
        onUpdateAttendance(stu.id, payload[stu.id].attendance);
        onUpdateHomeroomNote(stu.id, payload[stu.id].homeroomNote);
      }
    }

    setAttendanceDrafts(normalizedDrafts);
    setGeneratedAttendanceIds([]);
    setAttendanceGenerateNotice(null);
    setAttendanceSaveMsg(
      `Seluruh data Presensi Kumulatif dan Catatan Wali Kelas untuk ${activeStudents.length} peserta didik berhasil disimpan.`
    );
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-5">
        <div className="text-xs font-medium text-slate-500">
          {config.rombelName} · Semester {sem} ({sem === 1 ? 'Ganjil' : 'Genap'})
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
          Aspek Fisik, Presensi & Catatan Wali Kelas
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Kelola Pemantauan Aspek Fisik & Kesehatan Siswa, rekapitulasi ketidakhadiran (Sakit,
          Izin, Alpa), serta catatan evaluatif Wali Kelas untuk cetakan rapor A4.
        </p>
      </div>

      {/* BAGIAN 1: PEMANTAUAN ASPEK FISIK & KESEHATAN SISWA */}
      <section className="space-y-3">
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900">
                  Pemantauan Aspek Fisik & Kesehatan Siswa
                </h2>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  ({completedHealthCount}/{activeStudents.length} siswa lengkap)
                </span>
                {allAlreadySentToReport && !hasUnsavedHealthChanges && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Tersimpan di Cetak Rapor A4</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Isi kondisi Pendengaran, Penglihatan, dan Gigi untuk seluruh siswa, lalu klik{' '}
                <strong>Simpan</strong> untuk mengirim tabel Aspek Fisik ke lembar{' '}
                <strong>Cetak Rapor A4</strong> tepat di bawah penilaian Ekstrakurikuler.
              </p>
            </div>

            {canEdit && activeStudents.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleSetAllNormal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                >
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Set Semua Kondisi Baik (B)</span>
                </button>
                <button
                  type="button"
                  onClick={handleSavePhysicalHealth}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C4C] rounded-lg hover:bg-[#0B3B3B] whitespace-nowrap transition-colors"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Simpan</span>
                </button>
              </div>
            )}
          </div>

          {healthError && (
            <div className="mx-5 mt-4 px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-md text-xs text-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{healthError}</span>
            </div>
          )}

          {healthSavedMessage && (
            <div className="mx-5 mt-4 px-3.5 py-2.5 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>{healthSavedMessage}</span>
              </div>
              {onNavigateToPrint && (
                <button
                  type="button"
                  onClick={onNavigateToPrint}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F4C4C] rounded-md hover:bg-[#0B3B3B] whitespace-nowrap shrink-0"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Lihat di Cetak Rapor A4</span>
                </button>
              )}
            </div>
          )}

          {activeStudents.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-slate-500">
              Belum ada peserta didik aktif.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <th className="py-3 px-4 w-10 text-center">No</th>
                      <th className="py-3 px-4 w-52">Nama Peserta Didik</th>
                      <th className="py-3 px-4">1. Pendengaran</th>
                      <th className="py-3 px-4">2. Penglihatan</th>
                      <th className="py-3 px-4">3. Gigi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {activeStudents.map((student, idx) => {
                      const health = getDraftHealth(student.id);

                      return (
                        <tr key={student.id} className="align-top hover:bg-slate-50/70">
                          <td className="py-3.5 px-4 text-center text-xs font-mono tabular-nums text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-medium text-slate-900">{student.name}</div>
                            <div className="text-xs text-slate-500 font-mono tabular-nums">
                              NISN {student.nisn}
                            </div>
                          </td>

                          {/* 1. Pendengaran */}
                          <td className="py-3.5 px-4 space-y-2 min-w-[205px]">
                            <select
                              disabled={!canEdit}
                              value={health.hearing}
                              onChange={(e) =>
                                handleDraftHealthChange(student.id, {
                                  hearing: e.target.value as HealthStatus,
                                })
                              }
                              className={`w-full px-2.5 py-1.5 text-xs font-medium border rounded-md bg-white disabled:bg-slate-50 ${
                                health.hearing === 'Perlu Perhatian / Rujukan Medis'
                                  ? 'border-red-300 text-red-800'
                                  : health.hearing === 'Cukup (C)'
                                    ? 'border-amber-300 text-amber-800'
                                    : 'border-slate-300 text-slate-900'
                              }`}
                            >
                              {HEALTH_STATUS_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              disabled={!canEdit}
                              value={health.hearingNotes}
                              onChange={(e) =>
                                handleDraftHealthChange(student.id, {
                                  hearingNotes: e.target.value,
                                })
                              }
                              placeholder="Catatan pendengaran (opsional)..."
                              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md disabled:bg-slate-50"
                            />
                          </td>

                          {/* 2. Penglihatan */}
                          <td className="py-3.5 px-4 space-y-2 min-w-[205px]">
                            <select
                              disabled={!canEdit}
                              value={health.vision}
                              onChange={(e) =>
                                handleDraftHealthChange(student.id, {
                                  vision: e.target.value as HealthStatus,
                                })
                              }
                              className={`w-full px-2.5 py-1.5 text-xs font-medium border rounded-md bg-white disabled:bg-slate-50 ${
                                health.vision === 'Perlu Perhatian / Rujukan Medis'
                                  ? 'border-red-300 text-red-800'
                                  : health.vision === 'Cukup (C)'
                                    ? 'border-amber-300 text-amber-800'
                                    : 'border-slate-300 text-slate-900'
                              }`}
                            >
                              {HEALTH_STATUS_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              disabled={!canEdit}
                              value={health.visionNotes}
                              onChange={(e) =>
                                handleDraftHealthChange(student.id, {
                                  visionNotes: e.target.value,
                                })
                              }
                              placeholder="Catatan penglihatan (opsional)..."
                              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md disabled:bg-slate-50"
                            />
                          </td>

                          {/* 3. Gigi */}
                          <td className="py-3.5 px-4 space-y-2 min-w-[205px]">
                            <select
                              disabled={!canEdit}
                              value={health.dental}
                              onChange={(e) =>
                                handleDraftHealthChange(student.id, {
                                  dental: e.target.value as HealthStatus,
                                })
                              }
                              className={`w-full px-2.5 py-1.5 text-xs font-medium border rounded-md bg-white disabled:bg-slate-50 ${
                                health.dental === 'Perlu Perhatian / Rujukan Medis'
                                  ? 'border-red-300 text-red-800'
                                  : health.dental === 'Cukup (C)'
                                    ? 'border-amber-300 text-amber-800'
                                    : 'border-slate-300 text-slate-900'
                              }`}
                            >
                              {HEALTH_STATUS_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              disabled={!canEdit}
                              value={health.dentalNotes}
                              onChange={(e) =>
                                handleDraftHealthChange(student.id, {
                                  dentalNotes: e.target.value,
                                })
                              }
                              placeholder="Catatan gigi (opsional)..."
                              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md disabled:bg-slate-50"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Footer Simpan Pemantauan Aspek Fisik & Kesehatan Siswa */}
              {canEdit && (
                <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-slate-600">
                    Pastikan kondisi <strong>Pendengaran</strong>, <strong>Penglihatan</strong>,
                    dan <strong>Gigi</strong> sudah terisi benar untuk seluruh{' '}
                    <strong className="font-mono tabular-nums text-slate-900">
                      {activeStudents.length} siswa
                    </strong>
                    , lalu klik <strong>Simpan</strong> untuk mengirim ke{' '}
                    <strong>Cetak Rapor A4</strong> (tampilan:{' '}
                    <span className="font-mono text-slate-800">
                      {formatHealthReportNote(
                        getDraftHealth(activeStudents[0].id).hearing,
                        getDraftHealth(activeStudents[0].id).hearingNotes
                      )}
                    </span>
                    ).
                  </div>
                  <button
                    type="button"
                    onClick={handleSavePhysicalHealth}
                    className="inline-flex items-center justify-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-[#0F4C4C] rounded-lg hover:bg-[#0B3B3B] whitespace-nowrap shrink-0 transition-colors"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Simpan ke Cetak Rapor A4</span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* ===================================================================== */}
      {/* BAGIAN 2: PRESENSI KUMULATIF & CATATAN WALI KELAS                     */}
      {/* ===================================================================== */}
      <section className="space-y-3">
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/80 flex flex-col gap-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-slate-900">
                    Presensi Kumulatif & Catatan Wali Kelas — Semester {sem}
                  </h2>
                  <span className="text-xs font-medium text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded">
                    {filledNotesCount}/{activeStudents.length} catatan terisi
                  </span>
                  {hasUnsavedAttendance && (
                    <span className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded">
                      Perubahan belum disimpan
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Isi ketidakhadiran (Sakit, Izin, Alpa) dan Catatan Wali Kelas secara manual, atau
                  unduh format, unggah berkas rekap, klik <strong>Generate Rekapan</strong>, lalu{' '}
                  <strong>Simpan</strong> untuk seluruh siswa.
                </p>
              </div>
            </div>

            {canEdit && activeStudents.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  ref={attendanceFileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv,.docx,.doc,.pdf"
                  onChange={handleAttendanceFileSelected}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={handleDownloadAttendanceFormat}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F4C4C] bg-[#E9F3F2] border border-[#0F4C4C]/30 rounded-md hover:bg-[#d8ebe9] whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh Format Rekap Presensi dan Catatan Wali Kelas</span>
                </button>

                <button
                  type="button"
                  onClick={handleAttendanceUploadClick}
                  disabled={isParsingAttendance}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
                >
                  {isParsingAttendance ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>Upload Rekap Presensi dan Catatan Wali Kelas</span>
                </button>

                <button
                  type="button"
                  onClick={handleGenerateAttendanceRecap}
                  disabled={!stagedAttendanceUpload || isParsingAttendance}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-700 disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Generate Rekapan</span>
                </button>

                <button
                  type="button"
                  onClick={handleSaveAllAttendanceNotes}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C4C] rounded-md hover:bg-[#0B3B3B] whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Simpan</span>
                </button>
              </div>
            )}
          </div>

          {/* Kotak Upload Sementara & Notifikasi Presensi/Catatan */}
          {(attendanceUploadError ||
            stagedAttendanceUpload ||
            attendanceGenerateNotice ||
            attendanceSaveMsg) && (
            <div className="px-5 pt-4 space-y-3">
              {attendanceUploadError && (
                <div className="flex items-start gap-2.5 px-4 py-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <div className="flex-1">{attendanceUploadError}</div>
                  <button
                    type="button"
                    onClick={() => setAttendanceUploadError(null)}
                    className="text-red-500 hover:text-red-700"
                    aria-label="Tutup pesan galat"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {stagedAttendanceUpload && (
                <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="p-2 rounded-md bg-emerald-100 text-emerald-700 shrink-0">
                        {stagedAttendanceUpload.fileFormat === 'Excel' ? (
                          <FileSpreadsheet className="w-4 h-4" />
                        ) : (
                          <FileText className="w-4 h-4" />
                        )}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-emerald-950">
                            Kotak Upload: {stagedAttendanceUpload.fileName}
                          </span>
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                            {stagedAttendanceUpload.fileFormat} ·{' '}
                            {formatFileSize(stagedAttendanceUpload.fileSizeBytes)}
                          </span>
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-emerald-600 text-white">
                            {matchedAttendanceUploadCount}/{stagedAttendanceUpload.rows.length}{' '}
                            siswa sinkron
                          </span>
                        </div>
                        <p className="text-xs text-emerald-800 mt-1">
                          Berkas terbaca dan tersimpan sementara. Klik tombol{' '}
                          <strong>Generate Rekapan</strong> untuk mengisi otomatis Sakit, Izin,
                          Alpa, dan Catatan Wali Kelas seluruh siswa, lalu klik{' '}
                          <strong>Simpan</strong>.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setShowAttendancePreview((prev) => !prev)}
                        className="px-2.5 py-1.5 text-xs font-medium text-emerald-900 bg-white border border-emerald-300 rounded hover:bg-emerald-50"
                      >
                        {showAttendancePreview
                          ? 'Sembunyikan Rincian'
                          : `Rincian (${stagedAttendanceUpload.rows.length})`}
                      </button>
                      <button
                        type="button"
                        onClick={handleClearStagedAttendanceUpload}
                        className="p-1.5 text-emerald-700 hover:text-red-600 hover:bg-white rounded"
                        title="Hapus berkas dari kotak upload"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {unmatchedAttendanceUploadCount > 0 && (
                    <div className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded px-3 py-2">
                      Terdapat <strong>{unmatchedAttendanceUploadCount} baris</strong> yang belum
                      cocok otomatis dengan daftar siswa kelas ini. Cocokkan pada tabel rincian di
                      bawah sebelum menekan Generate Rekapan.
                    </div>
                  )}

                  {showAttendancePreview && (
                    <div className="bg-white border border-emerald-200 rounded-md overflow-x-auto max-h-64 overflow-y-auto">
                      <table className="w-full text-xs text-left border-collapse">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                          <tr>
                            <th className="px-3 py-2 font-semibold w-10 text-center">No</th>
                            <th className="px-3 py-2 font-semibold">Nama di Berkas</th>
                            <th className="px-3 py-2 font-semibold">Cocokkan ke Siswa Kelas</th>
                            <th className="px-3 py-2 font-semibold text-center w-12">S</th>
                            <th className="px-3 py-2 font-semibold text-center w-12">I</th>
                            <th className="px-3 py-2 font-semibold text-center w-12">A</th>
                            <th className="px-3 py-2 font-semibold">Catatan Wali Kelas</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {stagedAttendanceUpload.rows.map((row) => (
                            <tr
                              key={row.rowId}
                              className={
                                row.mappedStudentId ? 'bg-emerald-50/30' : 'bg-amber-50/40'
                              }
                            >
                              <td className="px-3 py-2 text-center text-slate-500">
                                {row.rowNumber}
                              </td>
                              <td className="px-3 py-2 font-medium text-slate-800">
                                <div>{row.fileStudentName}</div>
                                {row.fileNis && (
                                  <div className="text-[11px] text-slate-500">
                                    NIS/NISN: {row.fileNis}
                                  </div>
                                )}
                              </td>
                              <td className="px-3 py-2">
                                <select
                                  value={row.mappedStudentId}
                                  onChange={(e) =>
                                    handleUpdateStagedAttendanceMapping(
                                      row.rowId,
                                      e.target.value
                                    )
                                  }
                                  className={`w-full px-2 py-1 text-xs rounded border ${
                                    row.mappedStudentId
                                      ? 'border-emerald-300 bg-white text-emerald-900'
                                      : 'border-amber-300 bg-white text-amber-900'
                                  }`}
                                >
                                  <option value="">— Tidak dicocokkan —</option>
                                  {activeStudents.map((s) => (
                                    <option key={s.id} value={s.id}>
                                      {s.name}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="px-3 py-2 text-center font-mono">
                                {row.sick ?? '—'}
                              </td>
                              <td className="px-3 py-2 text-center font-mono">
                                {row.permission ?? '—'}
                              </td>
                              <td className="px-3 py-2 text-center font-mono">
                                {row.alpha ?? '—'}
                              </td>
                              <td className="px-3 py-2 text-slate-600 max-w-xs truncate">
                                {row.homeroomNote || '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {attendanceGenerateNotice && (
                <div className="flex items-start gap-2.5 px-4 py-3 bg-indigo-50 border border-indigo-200 rounded-md text-xs text-indigo-900">
                  <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-indigo-600" />
                  <div className="flex-1">{attendanceGenerateNotice}</div>
                  <button
                    type="button"
                    onClick={() => setAttendanceGenerateNotice(null)}
                    className="text-indigo-500 hover:text-indigo-700"
                    aria-label="Tutup notifikasi generate"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {attendanceSaveMsg && (
                <div className="flex items-start gap-2.5 px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                  <div className="flex-1">{attendanceSaveMsg}</div>
                  <button
                    type="button"
                    onClick={() => setAttendanceSaveMsg(null)}
                    className="text-emerald-600 hover:text-emerald-800"
                    aria-label="Tutup notifikasi simpan"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          {activeStudents.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-slate-500">
              Belum ada peserta didik aktif.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto mt-3 border-t border-slate-200">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <th className="py-3 px-4 w-10 text-center">No</th>
                      <th className="py-3 px-4 w-52">Nama Peserta Didik</th>
                      <th className="py-3 px-3 w-20 text-right">Sakit (S)</th>
                      <th className="py-3 px-3 w-20 text-right">Izin (I)</th>
                      <th className="py-3 px-3 w-20 text-right">Alpa (A)</th>
                      <th className="py-3 px-4">Catatan Evaluatif Wali Kelas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {activeStudents.map((student, idx) => {
                      const entry = getDraftAttendance(student.id);
                      const saved = savedAttendanceMap[student.id] ?? {
                        sick: 0,
                        permission: 0,
                        alpha: 0,
                        homeroomNote: '',
                      };
                      const isDirtyRow =
                        entry.sick !== saved.sick ||
                        entry.permission !== saved.permission ||
                        entry.alpha !== saved.alpha ||
                        entry.homeroomNote.trim() !== saved.homeroomNote.trim();
                      const isJustGenerated = generatedAttendanceIds.includes(student.id);
                      const highAlpha = entry.alpha > config.maxAlpaForPromotion;

                      return (
                        <tr
                          key={student.id}
                          className={
                            isJustGenerated
                              ? 'bg-indigo-50/35 align-top'
                              : isDirtyRow
                                ? 'bg-amber-50/25 align-top'
                                : 'align-top hover:bg-slate-50/70'
                          }
                        >
                          <td className="py-4 px-4 text-center text-xs font-mono tabular-nums text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="py-4 px-4">
                            <div className="font-medium text-slate-900">{student.name}</div>
                            <div className="text-xs text-slate-500">
                              Orang Tua: {student.parentName}
                            </div>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {isJustGenerated ? (
                                <span className="inline-block text-[11px] font-medium px-2 py-0.5 rounded bg-indigo-100 text-indigo-800">
                                  Hasil Generate
                                </span>
                              ) : isDirtyRow ? (
                                <span className="inline-block text-[11px] font-medium px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                                  Belum disimpan
                                </span>
                              ) : (
                                <span className="inline-block text-[11px] font-medium px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  Tersimpan
                                </span>
                              )}
                            </div>
                            {highAlpha && (
                              <div className="text-xs font-medium text-red-700 mt-1">
                                Alpa melewati batas ({config.maxAlpaForPromotion} hari)
                              </div>
                            )}
                          </td>
                          <td className="py-4 px-3">
                            <input
                              type="number"
                              min={0}
                              max={180}
                              disabled={!canEdit}
                              value={entry.sick}
                              onChange={(e) =>
                                handleAttendanceDraftChange(student.id, {
                                  sick: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="w-16 px-2 py-1.5 text-sm font-mono tabular-nums text-right border border-slate-300 rounded-md bg-white disabled:bg-slate-50"
                            />
                          </td>
                          <td className="py-4 px-3">
                            <input
                              type="number"
                              min={0}
                              max={180}
                              disabled={!canEdit}
                              value={entry.permission}
                              onChange={(e) =>
                                handleAttendanceDraftChange(student.id, {
                                  permission: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="w-16 px-2 py-1.5 text-sm font-mono tabular-nums text-right border border-slate-300 rounded-md bg-white disabled:bg-slate-50"
                            />
                          </td>
                          <td className="py-4 px-3">
                            <input
                              type="number"
                              min={0}
                              max={180}
                              disabled={!canEdit}
                              value={entry.alpha}
                              onChange={(e) =>
                                handleAttendanceDraftChange(student.id, {
                                  alpha: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className={`w-16 px-2 py-1.5 text-sm font-mono tabular-nums text-right border rounded-md bg-white disabled:bg-slate-50 ${
                                highAlpha
                                  ? 'border-red-400 text-red-800 bg-red-50/40 font-semibold'
                                  : 'border-slate-300 text-slate-900'
                              }`}
                            />
                          </td>
                          <td className="py-4 px-4 space-y-2 min-w-[320px]">
                            <textarea
                              rows={3}
                              disabled={!canEdit}
                              value={entry.homeroomNote}
                              onChange={(e) =>
                                handleAttendanceDraftChange(student.id, {
                                  homeroomNote: e.target.value,
                                })
                              }
                              placeholder={
                                sem === 1
                                  ? 'Tulis evaluasi belajar dan pesan pemanfaatan libur semester ganjil...'
                                  : 'Tulis pesan pembinaan, motivasi kenaikan jenjang, dan pemanfaatan libur kenaikan kelas...'
                              }
                              className="w-full px-3 py-2 text-xs leading-relaxed bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C] disabled:bg-slate-50"
                            />
                            {canEdit && (
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="text-slate-400">Template cepat:</span>
                                {templates.map((tpl, tIdx) => (
                                  <button
                                    key={tIdx}
                                    type="button"
                                    onClick={() =>
                                      handleAttendanceDraftChange(student.id, {
                                        homeroomNote: tpl,
                                      })
                                    }
                                    className="text-[#0F4C4C] hover:underline font-medium"
                                  >
                                    {tIdx === 0
                                      ? 'Motivasi Baik'
                                      : tIdx === 1
                                        ? 'Apresiasi Disiplin'
                                        : 'Perlu Pendampingan'}
                                  </button>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {canEdit && (
                <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-slate-600">
                    {hasUnsavedAttendance
                      ? 'Terdapat perubahan Presensi & Catatan Wali Kelas yang belum disimpan. Klik Simpan untuk menerapkan ke seluruh siswa.'
                      : `Seluruh data Presensi & Catatan Wali Kelas (${activeStudents.length} siswa) sudah tersimpan.`}
                  </p>
                  <button
                    type="button"
                    onClick={handleSaveAllAttendanceNotes}
                    className="inline-flex items-center justify-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-[#0F4C4C] rounded-md hover:bg-[#0B3B3B] whitespace-nowrap shrink-0"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Simpan</span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* Parent Feedback Box Format Preview */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Format Area Tanggapan Orang Tua / Wali Murid pada Cetakan Fisik
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Setiap cetakan rapor A4 secara otomatis menyertakan kotak bergaris berikut agar
            orang tua/wali dapat menulis umpan balik fisik sebelum menandatangani rapor.
          </p>
        </div>

        <div className="border border-slate-300 rounded-md p-4 bg-slate-50/40 space-y-5">
          <div className="text-xs font-semibold text-slate-700">Tanggapan Orang Tua / Wali</div>
          <div className="border-b border-dotted border-slate-400 h-4" />
          <div className="border-b border-dotted border-slate-400 h-4" />
          <div className="border-b border-dotted border-slate-400 h-4" />
        </div>
      </div>
    </div>
  );
}
