import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { DEFAULT_EXTRACURRICULAR_OPTIONS } from '../data/defaults';
import {
  AcademicConfig,
  AchievementCategory,
  AchievementEntry,
  ClassProfile,
  ExtracurricularEntry,
  GradePredicate,
  SchoolProfile,
  Student,
  StudentSemesterReport,
  UserAccount,
} from '../types/rapor';
import {
  ParsedKokurikulerUpload,
  downloadKokurikulerTemplate,
  parseKokurikulerFile,
} from '../utils/kokurikulerImportHelper';
import {
  canUserEditHomeroomModules,
  getPredicateLabel,
} from '../utils/raporHelpers';

interface EkskulPrestasiViewProps {
  students: Student[];
  reports: Record<string, StudentSemesterReport>;
  config: AcademicConfig;
  school?: SchoolProfile;
  classProfile?: ClassProfile;
  activeUser: UserAccount;
  selectedStudentId: string;
  onSelectStudentId: (id: string) => void;
  onUpdateKokurikuler?: (
    studentId: string,
    theme: string,
    description: string,
    predicate?: string
  ) => void;
  onSaveAllKokurikuler?: (
    entriesByStudent: Record<string, { predicate: string; description: string }>
  ) => void;
  onUpdateExtracurriculars: (
    studentId: string,
    entries: ExtracurricularEntry[]
  ) => void;
  onUpdateAchievements: (
    studentId: string,
    entries: AchievementEntry[]
  ) => void;
}

interface KokurikulerDraftEntry {
  predicate: string;
  description: string;
}

const PREDICATES: GradePredicate[] = ['A', 'B', 'C', 'D'];
const ACHIEVEMENT_CATEGORIES: AchievementCategory[] = [
  'Kesenian',
  'Olahraga',
  'Kerohanian',
  'Akademik',
];
const KOKURIKULER_PREDICATE_SUGGESTIONS: string[] = [
  'Sangat Baik (SB)',
  'Baik (B)',
  'Cukup (C)',
  'Perlu Bimbingan (PB)',
  'Sangat Berkembang (SB)',
  'Berkembang Sesuai Harapan (BSH)',
  'Mulai Berkembang (MB)',
  'Belum Berkembang (BB)',
];

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function EkskulPrestasiView({
  students,
  reports,
  config,
  school,
  classProfile,
  activeUser,
  selectedStudentId,
  onSelectStudentId,
  onSaveAllKokurikuler,
  onUpdateKokurikuler,
  onUpdateExtracurriculars,
  onUpdateAchievements,
}: EkskulPrestasiViewProps) {
  const activeStudents = useMemo(
    () => students.filter((s) => s.placementStatus !== 'Mutasi Keluar'),
    [students]
  );

  const currentStudent =
    activeStudents.find((s) => s.id === selectedStudentId) ?? activeStudents[0];

  const isLocked = config.lockedSemesters[config.activeSemester];
  const canEdit = canUserEditHomeroomModules(activeUser, isLocked);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Build baseline map from saved reports
  const savedKokurikulerMap = useMemo(() => {
    const map: Record<string, KokurikulerDraftEntry> = {};
    for (const s of activeStudents) {
      const rep = reports[s.id];
      map[s.id] = {
        predicate: rep?.kokurikulerPredicate ?? '',
        description: rep?.kokurikulerDescription ?? '',
      };
    }
    return map;
  }, [activeStudents, reports]);

  const contextKey = `${config.classLevel}|${config.activeSemester}|${activeStudents
    .map((s) => s.id)
    .join(',')}`;

  const [drafts, setDrafts] =
    useState<Record<string, KokurikulerDraftEntry>>(savedKokurikulerMap);
  const [generatedStudentIds, setGeneratedStudentIds] = useState<string[]>([]);
  const [stagedUpload, setStagedUpload] =
    useState<ParsedKokurikulerUpload | null>(null);
  const [isDownloadingFormat, setIsDownloadingFormat] = useState(false);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [generateNotice, setGenerateNotice] = useState<string | null>(null);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [showMappingPreview, setShowMappingPreview] = useState(false);

  // Sync draft state when class / semester / student roster changes
  useEffect(() => {
    setDrafts(savedKokurikulerMap);
    setGeneratedStudentIds([]);
    setStagedUpload(null);
    setUploadError(null);
    setGenerateNotice(null);
    setSaveSuccessMsg(null);
    setShowMappingPreview(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contextKey]);

  const getDraft = (studentId: string): KokurikulerDraftEntry =>
    drafts[studentId] ??
    savedKokurikulerMap[studentId] ?? { predicate: '', description: '' };

  const hasUnsavedKokurikuler = useMemo(() => {
    return activeStudents.some((s) => {
      const d = drafts[s.id] ?? savedKokurikulerMap[s.id];
      const saved = savedKokurikulerMap[s.id];
      if (!d || !saved) return false;
      return (
        d.predicate.trim() !== saved.predicate.trim() ||
        d.description.trim() !== saved.description.trim()
      );
    });
  }, [activeStudents, drafts, savedKokurikulerMap]);

  const filledStudentsCount = useMemo(() => {
    return activeStudents.filter((s) => {
      const d = getDraft(s.id);
      return Boolean(d.predicate.trim() || d.description.trim());
    }).length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeStudents, drafts, savedKokurikulerMap]);

  const matchedUploadCount = useMemo(() => {
    if (!stagedUpload) return 0;
    return stagedUpload.rows.filter((r) => Boolean(r.mappedStudentId)).length;
  }, [stagedUpload]);

  const unmatchedUploadCount = useMemo(() => {
    if (!stagedUpload) return 0;
    return stagedUpload.rows.filter((r) => !r.mappedStudentId).length;
  }, [stagedUpload]);

  const handleDraftChange = (
    studentId: string,
    field: 'predicate' | 'description',
    value: string
  ) => {
    setSaveSuccessMsg(null);
    setDrafts((prev) => {
      const current = prev[studentId] ??
        savedKokurikulerMap[studentId] ?? { predicate: '', description: '' };
      return {
        ...prev,
        [studentId]: {
          ...current,
          [field]: value,
        },
      };
    });
  };

  const handleDownloadKokurikulerFormat = async () => {
    setIsDownloadingFormat(true);
    setUploadError(null);
    try {
      await downloadKokurikulerTemplate({
        students: activeStudents,
        reports,
        config,
        school,
        classProfile,
      });
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : 'Gagal menyiapkan berkas Format Penilaian Kokurikuler.'
      );
    } finally {
      setIsDownloadingFormat(false);
    }
  };

  const handleUploadButtonClick = () => {
    if (!canEdit) return;
    setUploadError(null);
    setGenerateNotice(null);
    fileInputRef.current?.click();
  };

  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsParsingFile(true);
    setUploadError(null);
    setGenerateNotice(null);
    setSaveSuccessMsg(null);

    try {
      const parsed = await parseKokurikulerFile(file, activeStudents);
      setStagedUpload(parsed);
      const unmatched = parsed.rows.filter((r) => !r.mappedStudentId).length;
      setShowMappingPreview(unmatched > 0);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Gagal membaca berkas Lembar Penilaian Capaian Kokurikuler.';
      setUploadError(message);
    } finally {
      setIsParsingFile(false);
    }
  };

  const handleUpdateStagedMapping = (rowId: string, studentId: string) => {
    setStagedUpload((prev) => {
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

  const handleClearStagedUpload = () => {
    setStagedUpload(null);
    setUploadError(null);
    setGenerateNotice(null);
    setShowMappingPreview(false);
  };

  const handleGenerateFromUpload = () => {
    if (!canEdit) return;
    if (!stagedUpload) {
      setUploadError(
        'Silakan unggah berkas "Lembar Penilaian Capaian Kokurikuler Siswa" terlebih dahulu sebelum melakukan Generate.'
      );
      return;
    }

    const matchedRows = stagedUpload.rows.filter((r) =>
      Boolean(r.mappedStudentId)
    );

    if (matchedRows.length === 0) {
      setUploadError(
        'Belum ada baris siswa pada berkas upload yang cocok dengan daftar siswa kelas ini. Cocokkan nama siswa pada pratinjau berkas terlebih dahulu.'
      );
      setShowMappingPreview(true);
      return;
    }

    setUploadError(null);
    setSaveSuccessMsg(null);

    const updatedIds: string[] = [];
    setDrafts((prev) => {
      const next: Record<string, KokurikulerDraftEntry> = { ...prev };
      for (const s of activeStudents) {
        if (!next[s.id]) {
          next[s.id] = savedKokurikulerMap[s.id] ?? {
            predicate: '',
            description: '',
          };
        }
      }
      for (const row of matchedRows) {
        const sid = row.mappedStudentId;
        const current = next[sid] ?? { predicate: '', description: '' };
        next[sid] = {
          predicate: row.predicate || current.predicate,
          description: row.description || current.description,
        };
        if (!updatedIds.includes(sid)) {
          updatedIds.push(sid);
        }
      }
      return next;
    });

    setGeneratedStudentIds(updatedIds);
    const skippedCount = stagedUpload.rows.length - matchedRows.length;
    setGenerateNotice(
      skippedCount > 0
        ? `Berhasil mengisi otomatis Predikat Akhir dan Deskripsi Capaian untuk ${updatedIds.length} siswa (${skippedCount} baris belum tercocokkan). Periksa kembali isian lalu klik tombol "Simpan".`
        : `Berhasil mengisi otomatis Predikat Akhir dan Deskripsi Capaian untuk seluruh ${updatedIds.length} siswa dari berkas "${stagedUpload.fileName}". Silakan klik tombol "Simpan" untuk menyimpan seluruh perubahan.`
    );
  };

  const handleSaveAll = () => {
    if (!canEdit) return;
    const payload: Record<string, KokurikulerDraftEntry> = {};
    for (const s of activeStudents) {
      const d = getDraft(s.id);
      payload[s.id] = {
        predicate: d.predicate.trim(),
        description: d.description.trim(),
      };
    }

    if (onSaveAllKokurikuler) {
      onSaveAllKokurikuler(payload);
    } else if (onUpdateKokurikuler) {
      for (const s of activeStudents) {
        const rep = reports[s.id];
        onUpdateKokurikuler(
          s.id,
          rep?.kokurikulerTheme || 'Projek Penguatan Profil Pelajar',
          payload[s.id].description,
          payload[s.id].predicate
        );
      }
    }

    setDrafts(payload);
    setGeneratedStudentIds([]);
    setGenerateNotice(null);
    setSaveSuccessMsg(
      `Seluruh perubahan Penilaian Kokurikuler untuk ${activeStudents.length} peserta didik berhasil disimpan.`
    );
  };

  if (!currentStudent) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-12 text-center text-sm text-slate-600">
        Belum ada peserta didik aktif.
      </div>
    );
  }

  const report = reports[currentStudent.id];
  const extracurriculars = report?.extracurriculars ?? [];
  const achievements = report?.achievements ?? [];

  const addEkskul = () => {
    const next: ExtracurricularEntry = {
      id: `eks-${Date.now()}`,
      activity: DEFAULT_EXTRACURRICULAR_OPTIONS[0],
      predicate: 'B',
      notes: 'Mengikuti kegiatan dengan baik dan tertib.',
    };
    onUpdateExtracurriculars(currentStudent.id, [...extracurriculars, next]);
  };

  const updateEkskul = (id: string, patch: Partial<ExtracurricularEntry>) => {
    onUpdateExtracurriculars(
      currentStudent.id,
      extracurriculars.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      )
    );
  };

  const removeEkskul = (id: string) => {
    onUpdateExtracurriculars(
      currentStudent.id,
      extracurriculars.filter((item) => item.id !== id)
    );
  };

  const addAchievement = () => {
    const next: AchievementEntry = {
      id: `pres-${Date.now()}`,
      category: 'Kesenian',
      predicate: 'B',
      description: '',
    };
    onUpdateAchievements(currentStudent.id, [...achievements, next]);
  };

  const updateAchievement = (id: string, patch: Partial<AchievementEntry>) => {
    onUpdateAchievements(
      currentStudent.id,
      achievements.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      )
    );
  };

  const removeAchievement = (id: string) => {
    onUpdateAchievements(
      currentStudent.id,
      achievements.filter((item) => item.id !== id)
    );
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Kokurikuler, Ekskul & Prestasi
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Kelola Penilaian Kokurikuler seluruh siswa (manual maupun otomatis dari berkas upload),
          kegiatan ekstrakurikuler, dan prestasi bakat minat pada Semester {config.activeSemester}.
        </p>
      </div>

      {/* ===================================================================== */}
      {/* BAGIAN 1: PENILAIAN KOKURIKULER UNTUK SEMUA SISWA                     */}
      {/* ===================================================================== */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-base font-semibold text-slate-900">
                Penilaian Kokurikuler
              </h2>
              <span className="text-xs font-medium text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded">
                {filledStudentsCount}/{activeStudents.length} siswa terisi
              </span>
              {hasUnsavedKokurikuler && (
                <span className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded">
                  Perubahan belum disimpan
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Isi <strong>Predikat Akhir</strong> dan <strong>Deskripsi Capaian</strong> secara
              manual per siswa, atau unduh format, unggah berkas{' '}
              <strong>Penilaian Kokurikuler</strong> (Excel, Word, atau PDF), klik{' '}
              <strong>Generate Rekapan</strong>, lalu klik <strong>Simpan</strong> untuk seluruh
              siswa.
            </p>
          </div>

          {canEdit && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv,.docx,.doc,.pdf"
                onChange={handleFileSelected}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => void handleDownloadKokurikulerFormat()}
                disabled={isDownloadingFormat}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F4C4C] bg-[#E9F3F2] border border-[#0F4C4C]/30 rounded-md hover:bg-[#d8ebe9] disabled:opacity-60 whitespace-nowrap"
              >
                {isDownloadingFormat ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>Unduh Format Penilaian Kokurikuler</span>
              </button>

              <button
                type="button"
                onClick={handleUploadButtonClick}
                disabled={isParsingFile}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
              >
                {isParsingFile ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                <span>Upload Penilaian Kokurikuler</span>
              </button>

              <button
                type="button"
                onClick={handleGenerateFromUpload}
                disabled={!stagedUpload || isParsingFile}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-indigo-600 rounded-md hover:bg-indigo-700 disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Generate Rekapan</span>
              </button>

              <button
                type="button"
                onClick={handleSaveAll}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C4C] rounded-md hover:bg-[#0B3B3B] whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Simpan</span>
              </button>
            </div>
          )}
        </div>

        {/* Kotak Upload Sementara & Status Notifikasi */}
        <div className="px-6 pt-4 space-y-3">
          {uploadError && (
            <div className="flex items-start gap-2.5 px-4 py-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <div className="flex-1">{uploadError}</div>
              <button
                type="button"
                onClick={() => setUploadError(null)}
                className="text-red-500 hover:text-red-700"
                aria-label="Tutup pesan galat"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {stagedUpload && (
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-md bg-emerald-100 text-emerald-700 shrink-0">
                    {stagedUpload.fileFormat === 'Excel' ? (
                      <FileSpreadsheet className="w-4 h-4" />
                    ) : (
                      <FileText className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-emerald-950">
                        Kotak Upload: {stagedUpload.fileName}
                      </span>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                        {stagedUpload.fileFormat} · {formatFileSize(stagedUpload.fileSizeBytes)}
                      </span>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-emerald-600 text-white">
                        {matchedUploadCount}/{stagedUpload.rows.length} siswa sinkron
                      </span>
                    </div>
                    <p className="text-xs text-emerald-800 mt-1">
                      Berkas terbaca dan tersimpan sementara. Klik tombol{' '}
                      <strong>Generate Rekapan</strong> untuk mengisi kotak isian{' '}
                      <strong>Predikat Akhir</strong> dan <strong>Deskripsi Capaian</strong> seluruh
                      siswa secara otomatis, lalu klik <strong>Simpan</strong>.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowMappingPreview((prev) => !prev)}
                    className="px-2.5 py-1.5 text-xs font-medium text-emerald-900 bg-white border border-emerald-300 rounded hover:bg-emerald-50"
                  >
                    {showMappingPreview
                      ? 'Sembunyikan Rincian'
                      : `Rincian (${stagedUpload.rows.length})`}
                  </button>
                  <button
                    type="button"
                    onClick={handleClearStagedUpload}
                    className="p-1.5 text-emerald-700 hover:text-red-600 hover:bg-white rounded"
                    title="Hapus berkas dari kotak upload"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {unmatchedUploadCount > 0 && (
                <div className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded px-3 py-2">
                  Terdapat <strong>{unmatchedUploadCount} baris</strong> yang belum cocok otomatis
                  dengan daftar siswa kelas ini. Anda dapat memilih siswa secara manual pada tabel
                  rincian di bawah sebelum menekan Generate.
                </div>
              )}

              {showMappingPreview && (
                <div className="bg-white border border-emerald-200 rounded-md overflow-x-auto max-h-64 overflow-y-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                      <tr>
                        <th className="px-3 py-2 font-semibold w-10 text-center">No</th>
                        <th className="px-3 py-2 font-semibold">Nama di Berkas</th>
                        <th className="px-3 py-2 font-semibold">Cocokkan ke Siswa Kelas</th>
                        <th className="px-3 py-2 font-semibold w-36">Predikat Akhir</th>
                        <th className="px-3 py-2 font-semibold">Deskripsi Capaian</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {stagedUpload.rows.map((row) => (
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
                                handleUpdateStagedMapping(row.rowId, e.target.value)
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
                          <td className="px-3 py-2 font-medium text-slate-800">
                            {row.predicate || '—'}
                          </td>
                          <td className="px-3 py-2 text-slate-600 max-w-xs truncate">
                            {row.description || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {generateNotice && (
            <div className="flex items-start gap-2.5 px-4 py-3 bg-indigo-50 border border-indigo-200 rounded-md text-xs text-indigo-900">
              <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-indigo-600" />
              <div className="flex-1">{generateNotice}</div>
              <button
                type="button"
                onClick={() => setGenerateNotice(null)}
                className="text-indigo-500 hover:text-indigo-700"
                aria-label="Tutup notifikasi generate"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {saveSuccessMsg && (
            <div className="flex items-start gap-2.5 px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-900">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <div className="flex-1">{saveSuccessMsg}</div>
              <button
                type="button"
                onClick={() => setSaveSuccessMsg(null)}
                className="text-emerald-600 hover:text-emerald-800"
                aria-label="Tutup notifikasi simpan"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Tabel Input Penilaian Kokurikuler Semua Siswa */}
        <div className="mt-4 overflow-x-auto border-t border-slate-200">
          <table className="w-full text-sm text-left border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
              <tr>
                <th className="px-4 py-3 w-12 text-center">No</th>
                <th className="px-4 py-3 min-w-[200px]">Nama Peserta Didik</th>
                <th className="px-4 py-3 min-w-[210px] w-60">Predikat Akhir</th>
                <th className="px-4 py-3 min-w-[340px]">Deskripsi Capaian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {activeStudents.map((stu, idx) => {
                const entry = getDraft(stu.id);
                const saved = savedKokurikulerMap[stu.id] ?? {
                  predicate: '',
                  description: '',
                };
                const isDirtyRow =
                  entry.predicate.trim() !== saved.predicate.trim() ||
                  entry.description.trim() !== saved.description.trim();
                const isJustGenerated = generatedStudentIds.includes(stu.id);

                return (
                  <tr
                    key={stu.id}
                    className={
                      isJustGenerated
                        ? 'bg-indigo-50/35 align-top'
                        : isDirtyRow
                          ? 'bg-amber-50/25 align-top'
                          : 'hover:bg-slate-50/60 align-top'
                    }
                  >
                    <td className="px-4 py-3 text-center text-xs font-mono text-slate-500 pt-4">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3 pt-3.5">
                      <div className="font-medium text-slate-900">{stu.name}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        NISN: {stu.nisn || '—'} · NIS: {stu.nis || '—'}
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
                        ) : entry.predicate.trim() || entry.description.trim() ? (
                          <span className="inline-block text-[11px] font-medium px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Tersimpan
                          </span>
                        ) : (
                          <span className="inline-block text-[11px] text-slate-400">
                            Belum diisi
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="text"
                        list="kokurikuler-predicate-options"
                        disabled={!canEdit}
                        value={entry.predicate}
                        onChange={(e) =>
                          handleDraftChange(stu.id, 'predicate', e.target.value)
                        }
                        placeholder="Contoh: Sangat Baik (SB) / BSH"
                        className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C] disabled:bg-slate-50"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <textarea
                        rows={2}
                        disabled={!canEdit}
                        value={entry.description}
                        onChange={(e) =>
                          handleDraftChange(stu.id, 'description', e.target.value)
                        }
                        placeholder="Tuliskan deskripsi capaian kokurikuler siswa..."
                        className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C] disabled:bg-slate-50 resize-y"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <datalist id="kokurikuler-predicate-options">
          {KOKURIKULER_PREDICATE_SUGGESTIONS.map((opt) => (
            <option key={opt} value={opt} />
          ))}
        </datalist>

        {canEdit && (
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-slate-600">
              {hasUnsavedKokurikuler
                ? 'Terdapat perubahan Penilaian Kokurikuler yang belum disimpan. Klik Simpan untuk menerapkan ke seluruh siswa.'
                : `Seluruh isian Penilaian Kokurikuler (${filledStudentsCount}/${activeStudents.length} siswa terisi) sudah tersimpan.`}
            </p>
            <button
              type="button"
              onClick={handleSaveAll}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-[#0F4C4C] rounded-md hover:bg-[#0B3B3B] whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Simpan</span>
            </button>
          </div>
        )}
      </div>

      {/* ===================================================================== */}
      {/* BAGIAN 2: EKSTRAKURIKULER & PRESTASI BAKAT MINAT (PER SISWA)          */}
      {/* ===================================================================== */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <label className="text-xs font-medium text-slate-500 whitespace-nowrap">
            Peserta Didik (Ekskul & Prestasi):
          </label>
          <select
            value={currentStudent.id}
            onChange={(e) => onSelectStudentId(e.target.value)}
            className="w-full sm:max-w-sm px-3 py-2 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-md"
          >
            {activeStudents.map((s, idx) => (
              <option key={s.id} value={s.id}>
                {idx + 1}. {s.name} (NISN {s.nisn})
              </option>
            ))}
          </select>
        </div>
        <div className="text-xs text-slate-500">
          {extracurriculars.length} ekskul · {achievements.length} prestasi tercatat
        </div>
      </div>

      {/* Extracurricular Section */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Penilaian Kegiatan Ekstrakurikuler
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pramuka (Praja Muda Karana), Kebersihan Lingkungan, Kegiatan Keagamaan, dan
              pilihan lainnya.
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={addEkskul}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0F4C4C] rounded-md hover:bg-[#0B3B3B] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Ekskul</span>
            </button>
          )}
        </div>

        <div className="divide-y divide-slate-200">
          {extracurriculars.length === 0 ? (
            <div className="px-6 py-8 text-center text-sm text-slate-500">
              Belum ada kegiatan ekstrakurikuler untuk {currentStudent.name}.
            </div>
          ) : (
            extracurriculars.map((item, idx) => (
              <div
                key={item.id}
                className="p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-start"
              >
                <div className="md:col-span-4">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Kegiatan #{idx + 1}
                  </label>
                  <input
                    type="text"
                    list="ekskul-suggestions"
                    disabled={!canEdit}
                    value={item.activity}
                    onChange={(e) => updateEkskul(item.id, { activity: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md disabled:bg-slate-50"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Predikat
                  </label>
                  <select
                    disabled={!canEdit}
                    value={item.predicate}
                    onChange={(e) =>
                      updateEkskul(item.id, {
                        predicate: e.target.value as GradePredicate,
                      })
                    }
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md disabled:bg-slate-50"
                  >
                    {PREDICATES.map((p) => (
                      <option key={p} value={p}>
                        {getPredicateLabel(p)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-4">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Keterangan
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={item.notes}
                    onChange={(e) => updateEkskul(item.id, { notes: e.target.value })}
                    placeholder="Keterangan singkat ketercapaian..."
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md disabled:bg-slate-50"
                  />
                </div>
                <div className="md:col-span-1 flex md:justify-end md:pt-6">
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => removeEkskul(item.id)}
                      className="p-2 text-slate-400 hover:text-red-600 rounded-md"
                      title="Hapus kegiatan"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
        <datalist id="ekskul-suggestions">
          {DEFAULT_EXTRACURRICULAR_OPTIONS.map((opt) => (
            <option key={opt} value={opt} />
          ))}
        </datalist>
      </div>

      {/* Achievements Section */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Perekaman Prestasi Bakat & Minat
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Inventarisasi capaian dalam pilar Kesenian, Olahraga, Kerohanian, dan Akademik.
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={addAchievement}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Prestasi</span>
            </button>
          )}
        </div>

        <div className="divide-y divide-slate-200">
          {achievements.length === 0 ? (
            <div className="px-6 py-8 text-center text-sm text-slate-500">
              Belum ada catatan prestasi untuk {currentStudent.name}.
            </div>
          ) : (
            achievements.map((item) => (
              <div
                key={item.id}
                className="p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-start"
              >
                <div className="md:col-span-3">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Bidang / Pilar
                  </label>
                  <select
                    disabled={!canEdit}
                    value={item.category}
                    onChange={(e) =>
                      updateAchievement(item.id, {
                        category: e.target.value as AchievementCategory,
                      })
                    }
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md disabled:bg-slate-50"
                  >
                    {ACHIEVEMENT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-3">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Predikat Ketercapaian
                  </label>
                  <select
                    disabled={!canEdit}
                    value={item.predicate}
                    onChange={(e) =>
                      updateAchievement(item.id, {
                        predicate: e.target.value as GradePredicate,
                      })
                    }
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md disabled:bg-slate-50"
                  >
                    {PREDICATES.map((p) => (
                      <option key={p} value={p}>
                        {getPredicateLabel(p)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-5">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Keterangan Capaian Prestasi
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={item.description}
                    onChange={(e) =>
                      updateAchievement(item.id, { description: e.target.value })
                    }
                    placeholder="Contoh: Juara 2 lomba lari estafet tingkat kecamatan..."
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md disabled:bg-slate-50"
                  />
                </div>
                <div className="md:col-span-1 flex md:justify-end md:pt-6">
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => removeAchievement(item.id)}
                      className="p-2 text-slate-400 hover:text-red-600 rounded-md"
                      title="Hapus prestasi"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
