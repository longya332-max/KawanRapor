import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AcademicConfig,
  ClassLevel,
  PlacementStatus,
  ReligionType,
  Student,
  UserAccount,
} from '../types/rapor';
import {
  CLASS_LEVELS,
  canUserEditHomeroomModules,
  isValidNisn,
} from '../utils/raporHelpers';
import {
  ParsedStudentRow,
  ParsedStudentUpload,
  downloadStudentFormatWord,
  parseStudentDataFile,
} from '../utils/studentImportHelper';

interface StudentsViewProps {
  students: Student[];
  config: AcademicConfig;
  activeUser: UserAccount;
  onAddStudent: (student: Omit<Student, 'id'>) => void;
  onBatchImportStudents: (
    rows: Omit<Student, 'id'>[],
    fileName: string
  ) => { added: number; updated: number };
  onUpdateStudent: (id: string, patch: Partial<Student>) => void;
  onDeleteStudent: (id: string) => void;
  onBatchDeleteStudents: (ids: string[]) => void;
  onValidateAllSem2Placement: (classLevel?: ClassLevel) => void;
}

const RELIGIONS: ReligionType[] = [
  'Kristen',
  'Katolik',
  'Islam',
  'Hindu',
  'Buddha',
  'Konghucu',
];

const PLACEMENT_OPTIONS: PlacementStatus[] = [
  'Aktif',
  'Mutasi Masuk',
  'Mutasi Keluar',
];

export function StudentsView({
  students,
  config,
  activeUser,
  onAddStudent,
  onBatchImportStudents,
  onUpdateStudent,
  onDeleteStudent,
  onBatchDeleteStudents,
  onValidateAllSem2Placement,
}: StudentsViewProps) {
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState<'all' | ClassLevel>(config.classLevel);
  const [statusFilter, setStatusFilter] = useState<'all' | PlacementStatus>('all');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [formError, setFormError] = useState('');
  const selectAllRef = useRef<HTMLInputElement | null>(null);

  // State untuk Upload & Generate Data Siswa otomatis
  const [stagedUpload, setStagedUpload] = useState<ParsedStudentUpload | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [generateSuccess, setGenerateSuccess] = useState('');

  const [formState, setFormState] = useState<Omit<Student, 'id'>>({
    name: '',
    nisn: '',
    nis: '',
    gender: 'L',
    religion: 'Kristen',
    parentName: '',
    classLevel: config.classLevel,
    placementStatus: 'Aktif',
    sem2PlacementValidated: true,
  });

  const isLocked = config.lockedSemesters[config.activeSemester];
  const isWaliKelasLocked =
    activeUser.role === 'wali_kelas' && Boolean(activeUser.assignedClassLevel);
  const effectiveClassFilter: 'all' | ClassLevel = isWaliKelasLocked
    ? activeUser.assignedClassLevel!
    : classFilter;
  const targetDefaultClass: ClassLevel =
    effectiveClassFilter === 'all' ? config.classLevel : effectiveClassFilter;
  const canEdit = canUserEditHomeroomModules(activeUser, isLocked);

  const filtered = students.filter((s) => {
    const q = search.trim().toLowerCase();
    const matchesClass =
      effectiveClassFilter === 'all' || s.classLevel === effectiveClassFilter;
    const matchesSearch =
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.nisn.includes(q) ||
      s.nis.toLowerCase().includes(q) ||
      s.parentName.toLowerCase().includes(q);
    const matchesStatus =
      statusFilter === 'all' || s.placementStatus === statusFilter;
    return matchesClass && matchesSearch && matchesStatus;
  });

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const visibleIds = useMemo(() => filtered.map((s) => s.id), [filtered]);
  const selectedVisibleIds = useMemo(
    () => visibleIds.filter((id) => selectedIdSet.has(id)),
    [visibleIds, selectedIdSet]
  );
  const allVisibleSelected =
    visibleIds.length > 0 && selectedVisibleIds.length === visibleIds.length;
  const someVisibleSelected =
    selectedVisibleIds.length > 0 && !allVisibleSelected;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someVisibleSelected;
    }
  }, [someVisibleSelected]);

  const handleToggleSelectAll = () => {
    setConfirmBulkDelete(false);
    if (allVisibleSelected) {
      const visibleSet = new Set(visibleIds);
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const handleToggleSelectOne = (id: string) => {
    setConfirmBulkDelete(false);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleConfirmBulkDelete = () => {
    if (selectedVisibleIds.length === 0) return;
    onBatchDeleteStudents(selectedVisibleIds);
    const removedSet = new Set(selectedVisibleIds);
    setSelectedIds((prev) => prev.filter((id) => !removedSet.has(id)));
    setConfirmBulkDelete(false);
  };

  const uploadSummary = useMemo(() => {
    if (!stagedUpload) return null;
    const existingNisns = new Set(students.map((s) => s.nisn));
    let newCount = 0;
    let updateCount = 0;
    const classes = new Set<ClassLevel>();

    for (const row of stagedUpload.students) {
      classes.add(row.classLevel);
      if (existingNisns.has(row.nisn)) {
        updateCount++;
      } else {
        newCount++;
      }
    }

    return {
      newCount,
      updateCount,
      classes: Array.from(classes),
    };
  }, [stagedUpload, students]);

  const handleUploadStudentFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsUploading(true);
    setUploadError('');
    setGenerateSuccess('');

    try {
      const parsed = await parseStudentDataFile(
        file,
        targetDefaultClass,
        isWaliKelasLocked ? activeUser.assignedClassLevel : undefined,
        students.length
      );
      setStagedUpload(parsed);
    } catch (err) {
      setStagedUpload(null);
      setUploadError(
        err instanceof Error
          ? err.message
          : 'Gagal membaca berkas data siswa. Pastikan berkas berformat PDF, Word (.docx/.doc), atau Excel (.xlsx/.xls/.csv).'
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleExecuteGenerateStudents = () => {
    if (!stagedUpload) return;

    const payload: Omit<Student, 'id'>[] = stagedUpload.students.map(
      (row: ParsedStudentRow) => ({
        name: row.name,
        nisn: row.nisn,
        nis: row.nis,
        gender: row.gender,
        religion: row.religion,
        parentName: row.parentName,
        classLevel: row.classLevel,
        placementStatus: row.placementStatus,
        sem2PlacementValidated: row.sem2PlacementValidated,
      })
    );

    const result = onBatchImportStudents(payload, stagedUpload.fileName);

    // Jika kelas hasil generate berbeda dari filter saat ini (untuk Admin Sekolah), tampilkan semua atau kelas terkait
    if (
      !isWaliKelasLocked &&
      uploadSummary &&
      uploadSummary.classes.length > 0 &&
      classFilter !== 'all' &&
      !uploadSummary.classes.includes(classFilter)
    ) {
      setClassFilter(
        uploadSummary.classes.length === 1 ? uploadSummary.classes[0] : 'all'
      );
    }

    setStagedUpload(null);
    setUploadError('');
    setGenerateSuccess(
      `Generate Data Siswa berhasil: ${result.added} siswa baru ditambahkan dan ${result.updated} data siswa diperbarui otomatis di seluruh modul aplikasi (Direktori Siswa, Data Master, Nilai Akademik, dan Cetak Rapor).`
    );
  };

  const openAddModal = () => {
    setEditingId(null);
    setFormError('');
    setFormState({
      name: '',
      nisn: '',
      nis: '',
      gender: 'L',
      religion: 'Kristen',
      parentName: '',
      classLevel: targetDefaultClass,
      placementStatus: 'Aktif',
      sem2PlacementValidated: true,
    });
    setShowForm(true);
  };

  const openEditModal = (student: Student) => {
    setEditingId(student.id);
    setFormError('');
    setFormState({
      name: student.name,
      nisn: student.nisn,
      nis: student.nis,
      gender: student.gender,
      religion: student.religion,
      parentName: student.parentName,
      classLevel: student.classLevel,
      placementStatus: student.placementStatus,
      sem2PlacementValidated: student.sem2PlacementValidated,
    });
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.name.trim()) {
      setFormError('Nama lengkap peserta didik wajib diisi.');
      return;
    }
    if (!isValidNisn(formState.nisn)) {
      setFormError('NISN harus terdiri dari tepat 10 digit angka.');
      return;
    }
    if (!formState.nis.trim()) {
      setFormError('NIS lokal wajib diisi.');
      return;
    }
    if (!formState.parentName.trim()) {
      setFormError('Nama orang tua / wali wajib diisi untuk kolom pengesahan rapor.');
      return;
    }

    if (editingId) {
      onUpdateStudent(editingId, {
        ...formState,
        name: formState.name.trim(),
        nisn: formState.nisn.trim(),
        nis: formState.nis.trim(),
        parentName: formState.parentName.trim(),
      });
    } else {
      onAddStudent({
        ...formState,
        name: formState.name.trim(),
        nisn: formState.nisn.trim(),
        nis: formState.nis.trim(),
        parentName: formState.parentName.trim(),
      });
    }
    setShowForm(false);
  };

  const unvalidatedCount = filtered.filter(
    (s) => s.placementStatus !== 'Mutasi Keluar' && !s.sem2PlacementValidated
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Direktori &amp; Penempatan Peserta Didik (Kelas I – VI)
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Tambah siswa secara manual atau unggah berkas PDF, Word, maupun Excel lewat tombol{' '}
            <strong className="text-slate-800">Generate Data Siswa</strong> untuk pengisian
            otomatis seluruh data peserta didik.
          </p>
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {config.activeSemester === 2 && unvalidatedCount > 0 && (
              <button
                type="button"
                onClick={() =>
                  onValidateAllSem2Placement(
                    classFilter === 'all' ? undefined : classFilter
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5 text-emerald-700" />
                <span>Validasi Sem 2 ({unvalidatedCount})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                void downloadStudentFormatWord(targetDefaultClass);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
              title="Unduh Format Data Siswa dalam berkas Microsoft Word (.docx)"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh Format Data Siswa</span>
            </button>

            {/* Tombol Upload: Generate Data Siswa (mendukung PDF, Word, dan Excel) */}
            <label
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                isUploading
                  ? 'bg-slate-100 border-slate-300 text-slate-500 cursor-wait'
                  : 'bg-white border-[#0F4C4C] text-[#0F4C4C] hover:bg-[#0F4C4C]/5 cursor-pointer'
              }`}
              title="Unggah daftar siswa berformat PDF (.pdf), Word (.docx/.doc), atau Excel (.xlsx/.xls/.csv)"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>
                {isUploading ? 'Membaca Berkas...' : 'Generate Data Siswa'}
              </span>
              <input
                type="file"
                accept=".pdf,.doc,.docx,.xlsx,.xls,.csv,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                disabled={isUploading}
                onChange={handleUploadStudentFile}
                className="sr-only"
              />
            </label>

            {/* Tombol Generate Sekarang Data Siswa muncul tepat di sampingnya setelah upload berhasil */}
            {stagedUpload && (
              <button
                type="button"
                onClick={handleExecuteGenerateStudents}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Generate Sekarang Data Siswa</span>
              </button>
            )}

            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F4C4C] rounded-lg hover:bg-[#0B3B3B] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Siswa</span>
            </button>
          </div>
        )}
      </div>

      {/* Pesan Error Upload */}
      {uploadError && (
        <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{uploadError}</span>
          </div>
          <button
            type="button"
            onClick={() => setUploadError('')}
            className="text-red-700 hover:text-red-900 shrink-0"
            aria-label="Tutup pesan kesalahan"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Notifikasi Sukses Generate Data Siswa */}
      {generateSuccess && !stagedUpload && (
        <div className="px-4 py-3 bg-[#0F4C4C]/5 border border-[#0F4C4C]/25 rounded-lg text-xs text-[#0F4C4C] flex items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{generateSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setGenerateSuccess('')}
            className="text-[#0F4C4C] hover:opacity-75 shrink-0"
            aria-label="Tutup notifikasi"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Panel Pratinjau Berkas Terunggah Sebelum Klik "Generate Sekarang Data Siswa" */}
      {stagedUpload && uploadSummary && (
        <div className="bg-white border border-emerald-300 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 bg-emerald-50/70 border-b border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-950">
                <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>
                  Berkas {stagedUpload.fileFormat} terunggah:{' '}
                  <span className="font-mono text-xs">{stagedUpload.fileName}</span>
                </span>
              </div>
              <p className="text-xs text-emerald-900">
                Terbaca{' '}
                <strong className="font-mono tabular-nums">
                  {stagedUpload.students.length}
                </strong>{' '}
                peserta didik ({uploadSummary.newCount} siswa baru,{' '}
                {uploadSummary.updateCount} pembaruan data) untuk{' '}
                <strong>
                  Kelas {uploadSummary.classes.join(', ')}
                </strong>
                . Klik tombol <strong>Generate Sekarang Data Siswa</strong> untuk mengisi
                seluruh data secara otomatis.
              </p>
              {stagedUpload.warnings.length > 0 && (
                <p className="text-xs text-amber-800">
                  {stagedUpload.warnings.join(' ')}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExecuteGenerateStudents}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Generate Sekarang Data Siswa</span>
              </button>
              <button
                type="button"
                onClick={() => setStagedUpload(null)}
                className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
              >
                <X className="w-3.5 h-3.5" />
                <span>Batal</span>
              </button>
            </div>
          </div>

          <div className="max-h-60 overflow-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-medium sticky top-0">
                  <th className="py-2 px-3 w-10 text-center">No</th>
                  <th className="py-2 px-3">Nama Peserta Didik</th>
                  <th className="py-2 px-3">NISN / NIS</th>
                  <th className="py-2 px-3">L/P</th>
                  <th className="py-2 px-3">Agama</th>
                  <th className="py-2 px-3">Orang Tua / Wali</th>
                  <th className="py-2 px-3">Kelas</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {stagedUpload.students.map((row, idx) => (
                  <tr key={`${row.nisn}-${idx}`} className="hover:bg-slate-50/70">
                    <td className="py-2 px-3 text-center font-mono tabular-nums text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-2 px-3 font-medium text-slate-900">{row.name}</td>
                    <td className="py-2 px-3 font-mono tabular-nums text-slate-700">
                      {row.nisn} / {row.nis}
                    </td>
                    <td className="py-2 px-3 text-slate-700">{row.gender}</td>
                    <td className="py-2 px-3 text-slate-700">{row.religion}</td>
                    <td className="py-2 px-3 text-slate-700">{row.parentName}</td>
                    <td className="py-2 px-3 font-semibold text-[#0F4C4C]">
                      Kelas {row.classLevel}
                    </td>
                    <td className="py-2 px-3 text-slate-700">{row.placementStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Class Filter Bar (Hanya untuk Admin Sekolah) */}
      {!isWaliKelasLocked && (
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-200/70 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setClassFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
              classFilter === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Semua Kelas ({students.length})
          </button>
          {CLASS_LEVELS.map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setClassFilter(lvl)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                classFilter === lvl
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Kelas {lvl} ({students.filter((s) => s.classLevel === lvl).length})
            </button>
          ))}
        </div>
      )}

      {/* Search & Status Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama siswa, NISN, NIS, atau orang tua..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
          />
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
          {(['all', 'Aktif', 'Mutasi Masuk', 'Mutasi Keluar'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                statusFilter === st
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st === 'all' ? 'Semua Status' : st}
            </button>
          ))}
        </div>
      </div>

      {/* Students Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {canEdit && filtered.length > 0 && (
          <div className="px-4 py-2.5 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={allVisibleSelected}
                onChange={handleToggleSelectAll}
                className="w-4 h-4 rounded border-slate-300 text-[#0F4C4C] focus:ring-[#0F4C4C]/30 cursor-pointer"
              />
              <span>
                {allVisibleSelected
                  ? `Semua ${filtered.length} siswa dipilih`
                  : selectedVisibleIds.length > 0
                    ? `${selectedVisibleIds.length} dari ${filtered.length} siswa dipilih`
                    : `Pilih Semua (${filtered.length} siswa)`}
              </span>
            </label>

            <div className="flex items-center gap-2">
              {selectedVisibleIds.length > 0 ? (
                confirmBulkDelete ? (
                  <div className="inline-flex items-center gap-2 text-xs">
                    <span className="text-red-800 font-medium">
                      Hapus {selectedVisibleIds.length} siswa terpilih?
                    </span>
                    <button
                      type="button"
                      onClick={handleConfirmBulkDelete}
                      className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md transition-colors"
                    >
                      Ya, Hapus ({selectedVisibleIds.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmBulkDelete(false)}
                      className="px-2.5 py-1 text-xs font-medium text-slate-600 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const visibleSet = new Set(visibleIds);
                        setSelectedIds((prev) =>
                          prev.filter((id) => !visibleSet.has(id))
                        );
                      }}
                      className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                    >
                      Batal Pilih
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmBulkDelete(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>
                        {allVisibleSelected
                          ? `Hapus Semua (${selectedVisibleIds.length})`
                          : `Hapus Terpilih (${selectedVisibleIds.length})`}
                      </span>
                    </button>
                  </>
                )
              ) : (
                <span className="text-[11px] text-slate-500">
                  Centang kotak di samping siswa atau centang Pilih Semua untuk menghapus sekaligus.
                </span>
              )}
            </div>
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500">
            Tidak ditemukan peserta didik yang sesuai dengan filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  {canEdit && (
                    <th className="py-3 pl-4 pr-2 w-10 text-center">
                      <input
                        ref={selectAllRef}
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={handleToggleSelectAll}
                        aria-label="Pilih semua siswa pada daftar ini"
                        title="Pilih Semua"
                        className="w-4 h-4 rounded border-slate-300 text-[#0F4C4C] focus:ring-[#0F4C4C]/30 cursor-pointer"
                      />
                    </th>
                  )}
                  <th className="py-3 px-4 w-10 text-center">No</th>
                  <th className="py-3 px-4">Nama Peserta Didik</th>
                  <th className="py-3 px-4">Kelas</th>
                  <th className="py-3 px-4">NISN / NIS</th>
                  <th className="py-3 px-4">Agama</th>
                  <th className="py-3 px-4">Orang Tua / Wali</th>
                  <th className="py-3 px-4">Status Rombel</th>
                  {config.activeSemester === 2 && (
                    <th className="py-3 px-4">Validasi Sem 2</th>
                  )}
                  {canEdit && <th className="py-3 px-4 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filtered.map((student, idx) => {
                  const isChecked = selectedIdSet.has(student.id);
                  return (
                  <tr
                    key={student.id}
                    className={`transition-colors ${
                      isChecked ? 'bg-red-50/40 hover:bg-red-50/60' : 'hover:bg-slate-50/80'
                    }`}
                  >
                    {canEdit && (
                      <td className="py-3 pl-4 pr-2 w-10 text-center">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleSelectOne(student.id)}
                          aria-label={`Pilih ${student.name}`}
                          className="w-4 h-4 rounded border-slate-300 text-[#0F4C4C] focus:ring-[#0F4C4C]/30 cursor-pointer"
                        />
                      </td>
                    )}
                    <td className="py-3 px-4 text-center text-xs font-mono tabular-nums text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{student.name}</div>
                      <div className="text-xs text-slate-500">
                        {student.gender === 'L' ? 'Laki-laki' : 'Perempuan'}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-[#0F4C4C]">
                      Kelas {student.classLevel}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700">
                      {student.nisn} / {student.nis}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">{student.religion}</td>
                    <td className="py-3 px-4 text-slate-700">{student.parentName}</td>
                    <td className="py-3 px-4 text-xs">
                      <span
                        className={`font-medium ${
                          student.placementStatus === 'Mutasi Keluar'
                            ? 'text-red-700'
                            : student.placementStatus === 'Mutasi Masuk'
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                        }`}
                      >
                        {student.placementStatus}
                      </span>
                    </td>
                    {config.activeSemester === 2 && (
                      <td className="py-3 px-4 text-xs">
                        {canEdit ? (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateStudent(student.id, {
                                sem2PlacementValidated: !student.sem2PlacementValidated,
                              })
                            }
                            className={`font-medium hover:underline ${
                              student.sem2PlacementValidated
                                ? 'text-emerald-700'
                                : 'text-amber-700'
                            }`}
                          >
                            {student.sem2PlacementValidated
                              ? 'Tervalidasi'
                              : 'Belum divalidasi (Klik)'}
                          </button>
                        ) : (
                          <span className="text-slate-600">
                            {student.sem2PlacementValidated ? 'Tervalidasi' : 'Belum'}
                          </span>
                        )}
                      </td>
                    )}
                    {canEdit && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {confirmDeleteId === student.id ? (
                          <div className="inline-flex items-center gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteStudent(student.id);
                                setConfirmDeleteId(null);
                              }}
                              className="font-semibold text-red-700 hover:underline"
                            >
                              Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-slate-500 hover:underline"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditModal(student)}
                              className="p-1.5 text-slate-500 hover:text-[#0F4C4C] rounded-md"
                              title="Edit biodata"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(student.id)}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded-md"
                              title="Hapus siswa"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Student Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-lg overflow-hidden shadow-lg">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                {editingId ? 'Edit Biodata Peserta Didik' : 'Tambah Peserta Didik Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {formError && (
                <div className="px-3.5 py-2.5 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-md">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Lengkap Peserta Didik
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.name}
                    onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                    placeholder="Contoh: Ardian Putra Tasoin"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Penempatan Kelas
                  </label>
                  <select
                    disabled={isWaliKelasLocked}
                    value={
                      isWaliKelasLocked
                        ? activeUser.assignedClassLevel!
                        : formState.classLevel
                    }
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        classLevel: e.target.value as ClassLevel,
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white disabled:bg-slate-50"
                  >
                    {CLASS_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        Kelas {lvl}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    NISN (Tepat 10 Digit)
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={10}
                    value={formState.nisn}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        nisn: e.target.value.replace(/\D/g, '').slice(0, 10),
                      })
                    }
                    placeholder="0154829103"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    NIS Lokal
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.nis}
                    onChange={(e) => setFormState({ ...formState, nis: e.target.value })}
                    placeholder="1048"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Jenis Kelamin
                  </label>
                  <select
                    value={formState.gender}
                    onChange={(e) =>
                      setFormState({ ...formState, gender: e.target.value as 'L' | 'P' })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Agama (Mapel Pend. Agama)
                  </label>
                  <select
                    value={formState.religion}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        religion: e.target.value as ReligionType,
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    {RELIGIONS.map((rel) => (
                      <option key={rel} value={rel}>
                        {rel}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Lengkap Orang Tua / Wali Murid
                </label>
                <input
                  type="text"
                  required
                  value={formState.parentName}
                  onChange={(e) =>
                    setFormState({ ...formState, parentName: e.target.value })
                  }
                  placeholder="Contoh: Felipus Tasoin"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Status Penempatan / Mutasi
                  </label>
                  <select
                    value={formState.placementStatus}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        placementStatus: e.target.value as PlacementStatus,
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    {PLACEMENT_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formState.sem2PlacementValidated}
                      onChange={(e) =>
                        setFormState({
                          ...formState,
                          sem2PlacementValidated: e.target.checked,
                        })
                      }
                      className="rounded border-slate-300 text-[#0F4C4C]"
                    />
                    <span>Tervalidasi pada Rombel Semester 2</span>
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-[#0F4C4C] rounded-md hover:bg-[#0B3B3B]"
                >
                  {editingId ? 'Simpan Perubahan' : 'Simpan Siswa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
