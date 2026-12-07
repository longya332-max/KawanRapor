import { ChangeEvent, useEffect, useState } from 'react';
import { Check, CheckCircle2, Pencil, Plus, Save, Trash2, Upload, UserCheck } from 'lucide-react';
import {
  AcademicConfig,
  ArtBranch,
  ClassLevel,
  ClassProfile,
  PlacementStatus,
  ReligionType,
  SchoolProfile,
  Student,
  SubjectCode,
  SubjectDefinition,
  UserAccount,
} from '../types/rapor';
import {
  ART_BRANCHES,
  CLASS_LEVELS,
  getPhaseForClass,
  getSelectedArtBranches,
  isSubjectEnabledForReport,
  isValidNisn,
} from '../utils/raporHelpers';
import { TutWuriLogo } from './TutWuriLogo';

interface MasterDataViewProps {
  school: SchoolProfile;
  classProfiles: Record<ClassLevel, ClassProfile>;
  config: AcademicConfig;
  subjects: SubjectDefinition[];
  students: Student[];
  activeUser: UserAccount;
  onUpdateSchool: (patch: Partial<SchoolProfile>) => void;
  onUpdateClassProfile: (level: ClassLevel, patch: Partial<ClassProfile>) => void;
  onUpdateConfig: (patch: Partial<AcademicConfig>) => void;
  onSelectActiveClass: (level: ClassLevel) => void;
  onUpdateSubjectTps: (
    code: SubjectCode,
    semester: 1 | 2,
    tps: string[]
  ) => void;
  onAddSubject: (name: string, shortName?: string) => SubjectCode | null;
  onDeleteSubject: (code: SubjectCode) => void;
  onAddStudent: (student: Omit<Student, 'id'>) => void;
  onUpdateStudent: (id: string, patch: Partial<Student>) => void;
  onDeleteStudent: (id: string) => void;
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

export function MasterDataView({
  school,
  classProfiles,
  config,
  subjects,
  students,
  activeUser,
  onUpdateSchool,
  onUpdateClassProfile,
  onUpdateConfig,
  onSelectActiveClass,
  onUpdateSubjectTps,
  onAddSubject,
  onDeleteSubject,
  onAddStudent,
  onUpdateStudent,
  onDeleteStudent,
}: MasterDataViewProps) {
  const [activeTab, setActiveTab] = useState<'per_kelas' | 'sekolah' | 'kalender' | 'mapel'>(
    'per_kelas'
  );
  const [selectedClass, setSelectedClass] = useState<ClassLevel>(config.classLevel);
  const [selectedSubject, setSelectedSubject] = useState<SubjectCode>('agama');
  const [tpSemTab, setTpSemTab] = useState<1 | 2>(config.activeSemester);
  const [newTpText, setNewTpText] = useState('');
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectShortName, setNewSubjectShortName] = useState('');
  const [subjectFormError, setSubjectFormError] = useState('');

  // Inline per-class student form state
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [studentFormError, setStudentFormError] = useState('');
  const [studentForm, setStudentForm] = useState<{
    name: string;
    nisn: string;
    nis: string;
    gender: 'L' | 'P';
    religion: ReligionType;
    parentName: string;
    placementStatus: PlacementStatus;
    sem2PlacementValidated: boolean;
  }>({
    name: '',
    nisn: '',
    nis: '',
    gender: 'L',
    religion: 'Kristen',
    parentName: '',
    placementStatus: 'Aktif',
    sem2PlacementValidated: true,
  });

  const isLocked = config.lockedSemesters[config.activeSemester];
  const isWaliKelasLocked =
    activeUser.role === 'wali_kelas' && Boolean(activeUser.assignedClassLevel);
  const effectiveSelectedClass: ClassLevel = isWaliKelasLocked
    ? activeUser.assignedClassLevel!
    : selectedClass;
  const effectiveTab =
    isWaliKelasLocked && (activeTab === 'sekolah' || activeTab === 'kalender')
      ? 'per_kelas'
      : activeTab;
  const canEdit =
    !isLocked &&
    (activeUser.role === 'admin_kepsek' || activeUser.role === 'wali_kelas');

  const classProfile = classProfiles[effectiveSelectedClass];
  const classPhase = getPhaseForClass(effectiveSelectedClass);
  const classStudents = students.filter((s) => s.classLevel === effectiveSelectedClass);

  // Draft state untuk Formulir Data Guru Kelas (Wali Kelas) & Guru Mata Pelajaran
  const [teacherDraft, setTeacherDraft] = useState<{
    rombelName: string;
    artBranch: ArtBranch;
    selectedArtBranches: ArtBranch[];
    homeroomTeacherName: string;
    homeroomTeacherNip: string;
    religionTeacherName: string;
    religionTeacherNip: string;
    pjokTeacherName: string;
    pjokTeacherNip: string;
  }>(() => {
    const branches = getSelectedArtBranches(classProfile, classProfile.artBranch);
    return {
      rombelName: classProfile.rombelName,
      artBranch: branches[0],
      selectedArtBranches: branches,
      homeroomTeacherName: classProfile.homeroomTeacherName,
      homeroomTeacherNip: classProfile.homeroomTeacherNip,
      religionTeacherName: classProfile.religionTeacherName,
      religionTeacherNip: classProfile.religionTeacherNip,
      pjokTeacherName: classProfile.pjokTeacherName,
      pjokTeacherNip: classProfile.pjokTeacherNip,
    };
  });
  const [teacherSavedMessage, setTeacherSavedMessage] = useState('');

  useEffect(() => {
    const branches = getSelectedArtBranches(classProfile, classProfile.artBranch);
    setTeacherDraft({
      rombelName: classProfile.rombelName,
      artBranch: branches[0],
      selectedArtBranches: branches,
      homeroomTeacherName: classProfile.homeroomTeacherName,
      homeroomTeacherNip: classProfile.homeroomTeacherNip,
      religionTeacherName: classProfile.religionTeacherName,
      religionTeacherNip: classProfile.religionTeacherNip,
      pjokTeacherName: classProfile.pjokTeacherName,
      pjokTeacherNip: classProfile.pjokTeacherNip,
    });
  }, [effectiveSelectedClass, classProfile]);

  useEffect(() => {
    setTeacherSavedMessage('');
  }, [effectiveSelectedClass]);

  const savedBranches = getSelectedArtBranches(classProfile, classProfile.artBranch);
  const hasUnsavedTeacherChanges =
    teacherDraft.rombelName !== classProfile.rombelName ||
    teacherDraft.homeroomTeacherName !== classProfile.homeroomTeacherName ||
    teacherDraft.homeroomTeacherNip !== classProfile.homeroomTeacherNip ||
    teacherDraft.religionTeacherName !== classProfile.religionTeacherName ||
    teacherDraft.religionTeacherNip !== classProfile.religionTeacherNip ||
    teacherDraft.pjokTeacherName !== classProfile.pjokTeacherName ||
    teacherDraft.pjokTeacherNip !== classProfile.pjokTeacherNip ||
    teacherDraft.selectedArtBranches.join('|') !== savedBranches.join('|');

  const handleSaveTeacherData = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    const branches =
      teacherDraft.selectedArtBranches.length > 0
        ? teacherDraft.selectedArtBranches
        : [teacherDraft.artBranch];
    onUpdateClassProfile(effectiveSelectedClass, {
      rombelName:
        teacherDraft.rombelName.trim() || `Kelas ${effectiveSelectedClass}`,
      artBranch: branches[0],
      selectedArtBranches: branches,
      homeroomTeacherName: teacherDraft.homeroomTeacherName.trim(),
      homeroomTeacherNip: teacherDraft.homeroomTeacherNip.trim(),
      religionTeacherName: teacherDraft.religionTeacherName.trim(),
      religionTeacherNip: teacherDraft.religionTeacherNip.trim(),
      pjokTeacherName: teacherDraft.pjokTeacherName.trim(),
      pjokTeacherNip: teacherDraft.pjokTeacherNip.trim(),
    });
    setTeacherSavedMessage(
      `Data Guru Kelas (Wali Kelas) & Guru Mata Pelajaran Kelas ${effectiveSelectedClass} berhasil disimpan.`
    );
  };

  const currentSubject =
    subjects.find((s) => s.code === selectedSubject) ?? subjects[0];
  const currentTps =
    tpSemTab === 1 ? currentSubject.tpSem1 : currentSubject.tpSem2;

  const resetStudentForm = () => {
    setEditingStudentId(null);
    setStudentFormError('');
    setStudentForm({
      name: '',
      nisn: '',
      nis: '',
      gender: 'L',
      religion: 'Kristen',
      parentName: '',
      placementStatus: 'Aktif',
      sem2PlacementValidated: true,
    });
  };

  const handleSelectClassTab = (lvl: ClassLevel) => {
    setSelectedClass(lvl);
    resetStudentForm();
    setConfirmDeleteId(null);
  };

  const handleEditClassStudent = (stu: Student) => {
    setEditingStudentId(stu.id);
    setStudentFormError('');
    setStudentForm({
      name: stu.name,
      nisn: stu.nisn,
      nis: stu.nis,
      gender: stu.gender,
      religion: stu.religion,
      parentName: stu.parentName,
      placementStatus: stu.placementStatus,
      sem2PlacementValidated: stu.sem2PlacementValidated,
    });
  };

  const handleStudentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentForm.name.trim()) {
      setStudentFormError('Nama lengkap siswa wajib diisi.');
      return;
    }
    if (!isValidNisn(studentForm.nisn)) {
      setStudentFormError('NISN wajib terdiri dari tepat 10 digit angka.');
      return;
    }
    if (!studentForm.nis.trim()) {
      setStudentFormError('NIS lokal wajib diisi.');
      return;
    }
    if (!studentForm.parentName.trim()) {
      setStudentFormError('Nama orang tua / wali murid wajib diisi.');
      return;
    }

    if (editingStudentId) {
      onUpdateStudent(editingStudentId, {
        ...studentForm,
        classLevel: effectiveSelectedClass,
        name: studentForm.name.trim(),
        nisn: studentForm.nisn.trim(),
        nis: studentForm.nis.trim(),
        parentName: studentForm.parentName.trim(),
      });
    } else {
      onAddStudent({
        ...studentForm,
        classLevel: effectiveSelectedClass,
        name: studentForm.name.trim(),
        nisn: studentForm.nisn.trim(),
        nis: studentForm.nis.trim(),
        parentName: studentForm.parentName.trim(),
      });
    }
    resetStudentForm();
  };

  const handleLogoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_500_000) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateSchool({ logoDataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddTp = () => {
    const clean = newTpText.trim();
    if (!clean) return;
    onUpdateSubjectTps(currentSubject.code, tpSemTab, [...currentTps, clean]);
    setNewTpText('');
  };

  const handleDeleteTp = (index: number) => {
    if (currentTps.length <= 1) return;
    const next = currentTps.filter((_, i) => i !== index);
    onUpdateSubjectTps(currentSubject.code, tpSemTab, next);
  };

  const handleToggleSubjectEnabled = (code: SubjectCode, checked: boolean) => {
    if (!canEdit) return;
    onUpdateClassProfile(effectiveSelectedClass, {
      enabledReportSubjects: {
        ...(classProfile.enabledReportSubjects ?? {}),
        [code]: checked,
      },
    });
  };

  const handleAddNewSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    const cleanName = newSubjectName.trim();
    if (!cleanName) {
      setSubjectFormError('Nama mata pelajaran wajib diisi.');
      return;
    }
    const isDuplicate = subjects.some(
      (s) => s.name.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (isDuplicate) {
      setSubjectFormError('Mata pelajaran dengan nama tersebut sudah ada.');
      return;
    }
    const createdCode = onAddSubject(cleanName, newSubjectShortName.trim() || undefined);
    if (createdCode) {
      setSelectedSubject(createdCode);
      setNewSubjectName('');
      setNewSubjectShortName('');
      setSubjectFormError('');
    }
  };

  const handleRemoveCustomSubject = (code: SubjectCode) => {
    if (!canEdit) return;
    if (selectedSubject === code) {
      const fallback = subjects.find((s) => s.code !== code);
      if (fallback) setSelectedSubject(fallback.code);
    }
    onDeleteSubject(code);
  };

  return (
    <div className="space-y-6">
      {/* Header & Top Segmented Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {isWaliKelasLocked
              ? `Data Master Kelas ${effectiveSelectedClass} (${classPhase})`
              : 'Data Master Per Kelas (Kelas I – VI) & Sekolah'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {isWaliKelasLocked
              ? `Khusus pengisian data guru dan daftar peserta didik Kelas ${effectiveSelectedClass}. Semua perubahan tersimpan otomatis ke akun Admin Sekolah.`
              : 'Isi data guru kelas, guru mapel, dan daftar peserta didik masing-masing kelas I hingga VI, serta profil satuan pendidikan dan daftar mata pelajaran.'}
          </p>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('per_kelas')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              effectiveTab === 'per_kelas'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {isWaliKelasLocked
              ? `Data Kelas ${effectiveSelectedClass}`
              : 'Data Per Kelas (I–VI)'}
          </button>
          {!isWaliKelasLocked && (
            <>
              <button
                type="button"
                onClick={() => setActiveTab('sekolah')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  effectiveTab === 'sekolah'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Profil Sekolah
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('kalender')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  effectiveTab === 'kalender'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Kalender Akademik
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('mapel')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              effectiveTab === 'mapel'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Daftar Mata Pelajaran
          </button>
        </div>
      </div>

      {/* TAB 1: DATA PER KELAS (I - VI) */}
      {effectiveTab === 'per_kelas' && (
        <div className="space-y-6">
          {/* 6-Class Selector Strip (Hanya untuk Admin Sekolah) */}
          {!isWaliKelasLocked && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {CLASS_LEVELS.map((lvl) => {
                const count = students.filter(
                  (s) => s.classLevel === lvl && s.placementStatus !== 'Mutasi Keluar'
                ).length;
                const isSelected = effectiveSelectedClass === lvl;
                const isWorkspaceActive = config.classLevel === lvl;

                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => handleSelectClassTab(lvl)}
                    className={`text-left p-3.5 rounded-lg border transition-colors ${
                      isSelected
                        ? 'bg-[#0C3838] text-white border-[#0C3838]'
                        : 'bg-white text-slate-900 border-slate-200 hover:border-[#0F4C4C]/50 hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold whitespace-nowrap">
                        Kelas {lvl}
                      </span>
                      <span
                        className={`text-[11px] font-mono tabular-nums ${
                          isSelected ? 'text-amber-300' : 'text-slate-500'
                        }`}
                      >
                        {getPhaseForClass(lvl)}
                      </span>
                    </div>
                    <div
                      className={`mt-1.5 text-xs truncate ${
                        isSelected ? 'text-teal-100/85' : 'text-slate-500'
                      }`}
                    >
                      <span className="font-mono tabular-nums font-medium">{count}</span> siswa
                      {isWorkspaceActive ? ' · Aktif' : ''}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Class Context Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 bg-white border border-slate-200 rounded-lg">
            <div>
              <div className="text-xs font-medium text-slate-500">
                Formulir Isian Master · {classProfile.rombelName} · {classPhase}
              </div>
              <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                {classProfile.rombelName} — Guru Kelas & Daftar Peserta Didik
              </h2>
            </div>

            {config.classLevel === effectiveSelectedClass ? (
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
                <Check className="w-4 h-4" />
                <span>
                  {isWaliKelasLocked
                    ? `Kelas khusus yang Anda ampu`
                    : 'Sedang menjadi kelas aktif penilaian'}
                </span>
              </div>
            ) : (
              !isWaliKelasLocked && (
                <button
                  type="button"
                  onClick={() => onSelectActiveClass(effectiveSelectedClass)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0F4C4C] rounded-md hover:bg-[#0B3B3B] whitespace-nowrap shrink-0"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Jadikan Kelas {effectiveSelectedClass} Kelas Aktif</span>
                </button>
              )
            )}
          </div>

          {/* STEP 1: FORM DATA GURU & GURU KELAS */}
          <section className="bg-white border border-slate-200 rounded-lg p-6">
            <form onSubmit={handleSaveTeacherData} className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <div className="text-xs font-semibold text-[#0F4C4C]">
                    01. Langkah Pertama — Pengisian Pendidik Kelas {effectiveSelectedClass}
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 mt-0.5">
                    Data Guru Kelas (Wali Kelas) &amp; Guru Mata Pelajaran
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Nama Wali Kelas dan NIP/NUPTK otomatis tampil pada lembar pengesahan rapor A4
                    untuk seluruh siswa di Kelas {effectiveSelectedClass}.
                  </p>
                </div>

                {canEdit && (
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C4C] hover:bg-[#0B3B3B] rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Simpan</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Nama Rombongan Belajar
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={teacherDraft.rombelName}
                    onChange={(e) => {
                      setTeacherDraft((prev) => ({ ...prev, rombelName: e.target.value }));
                      if (teacherSavedMessage) setTeacherSavedMessage('');
                    }}
                    placeholder={`Kelas ${effectiveSelectedClass}`}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C] disabled:bg-slate-50"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Fase Kurikulum Merdeka
                  </label>
                  <input
                    type="text"
                    disabled
                    value={`${classPhase} (Otomatis Kelas ${effectiveSelectedClass})`}
                    className="w-full px-3 py-2 text-sm bg-slate-50 text-slate-600 border border-slate-200 rounded-md"
                  />
                </div>

                <div className="lg:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Bidang Materi Seni &amp; Budaya Kelas {effectiveSelectedClass} (pilih minimal 1)
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {ART_BRANCHES.map((branch) => {
                      const selectedBranches = teacherDraft.selectedArtBranches;
                      const checked = selectedBranches.includes(branch);
                      const isLastSelected = checked && selectedBranches.length === 1;
                      return (
                        <label
                          key={branch}
                          className={`flex items-center gap-2 px-3 py-2 rounded-md border text-xs font-medium cursor-pointer transition-colors ${
                            checked
                              ? 'bg-[#E9F3F2] border-[#0F4C4C]/40 text-[#0F4C4C]'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          } ${!canEdit ? 'opacity-60 cursor-not-allowed' : ''}`}
                        >
                          <input
                            type="checkbox"
                            disabled={!canEdit || isLastSelected}
                            checked={checked}
                            onChange={(e) => {
                              const next = e.target.checked
                                ? [...selectedBranches, branch]
                                : selectedBranches.filter((b) => b !== branch);
                              if (next.length === 0) return;
                              setTeacherDraft((prev) => ({
                                ...prev,
                                selectedArtBranches: next,
                                artBranch: next[0],
                              }));
                              if (teacherSavedMessage) setTeacherSavedMessage('');
                            }}
                            className="h-3.5 w-3.5 rounded border-slate-300 text-[#0F4C4C] focus:ring-[#0F4C4C]"
                          />
                          <span className="truncate">{branch}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Wali Kelas */}
                <div className="md:col-span-1 lg:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Nama Guru Kelas / Wali Kelas {effectiveSelectedClass} (beserta gelar)
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={teacherDraft.homeroomTeacherName}
                    onChange={(e) => {
                      setTeacherDraft((prev) => ({
                        ...prev,
                        homeroomTeacherName: e.target.value,
                      }));
                      if (teacherSavedMessage) setTeacherSavedMessage('');
                    }}
                    placeholder="Contoh: Agrip Sugianto Sulla, S.Pd., Gr"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C] disabled:bg-slate-50"
                  />
                </div>

                <div className="md:col-span-1 lg:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    NIP / NUPTK Guru Kelas {effectiveSelectedClass}
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={teacherDraft.homeroomTeacherNip}
                    onChange={(e) => {
                      setTeacherDraft((prev) => ({
                        ...prev,
                        homeroomTeacherNip: e.target.value,
                      }));
                      if (teacherSavedMessage) setTeacherSavedMessage('');
                    }}
                    placeholder="19890821 201903 1 004"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C] disabled:bg-slate-50"
                  />
                </div>

                {/* Guru Agama */}
                <div className="lg:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Nama Guru Pend. Agama &amp; Budi Pekerti
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={teacherDraft.religionTeacherName}
                    onChange={(e) => {
                      setTeacherDraft((prev) => ({
                        ...prev,
                        religionTeacherName: e.target.value,
                      }));
                      if (teacherSavedMessage) setTeacherSavedMessage('');
                    }}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C] disabled:bg-slate-50"
                  />
                </div>

                <div className="lg:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    NIP / NUPTK Guru Agama
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={teacherDraft.religionTeacherNip}
                    onChange={(e) => {
                      setTeacherDraft((prev) => ({
                        ...prev,
                        religionTeacherNip: e.target.value,
                      }));
                      if (teacherSavedMessage) setTeacherSavedMessage('');
                    }}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C] disabled:bg-slate-50"
                  />
                </div>

                {/* Guru PJOK */}
                <div className="lg:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Nama Guru PJOK
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={teacherDraft.pjokTeacherName}
                    onChange={(e) => {
                      setTeacherDraft((prev) => ({
                        ...prev,
                        pjokTeacherName: e.target.value,
                      }));
                      if (teacherSavedMessage) setTeacherSavedMessage('');
                    }}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C] disabled:bg-slate-50"
                  />
                </div>

                <div className="lg:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    NIP / NUPTK Guru PJOK
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={teacherDraft.pjokTeacherNip}
                    onChange={(e) => {
                      setTeacherDraft((prev) => ({
                        ...prev,
                        pjokTeacherNip: e.target.value,
                      }));
                      if (teacherSavedMessage) setTeacherSavedMessage('');
                    }}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C] disabled:bg-slate-50"
                  />
                </div>
              </div>

              {canEdit && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-200">
                  <div className="text-xs">
                    {teacherSavedMessage ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>{teacherSavedMessage}</span>
                      </span>
                    ) : hasUnsavedTeacherChanges ? (
                      <span className="text-amber-700 font-medium">
                        Ada perubahan yang belum disimpan. Klik tombol Simpan untuk menerapkan.
                      </span>
                    ) : (
                      <span className="text-slate-500">
                        Klik Simpan setelah mengisi atau mengubah data guru kelas dan guru mata
                        pelajaran.
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {hasUnsavedTeacherChanges && (
                      <button
                        type="button"
                        onClick={() => {
                          const branches = getSelectedArtBranches(
                            classProfile,
                            classProfile.artBranch
                          );
                          setTeacherDraft({
                            rombelName: classProfile.rombelName,
                            artBranch: branches[0],
                            selectedArtBranches: branches,
                            homeroomTeacherName: classProfile.homeroomTeacherName,
                            homeroomTeacherNip: classProfile.homeroomTeacherNip,
                            religionTeacherName: classProfile.religionTeacherName,
                            religionTeacherNip: classProfile.religionTeacherNip,
                            pjokTeacherName: classProfile.pjokTeacherName,
                            pjokTeacherNip: classProfile.pjokTeacherNip,
                          });
                          setTeacherSavedMessage('');
                        }}
                        className="px-3.5 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                      >
                        Batal
                      </button>
                    )}
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C4C] hover:bg-[#0B3B3B] rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Simpan</span>
                    </button>
                  </div>
                </div>
              )}
            </form>
          </section>

          {/* STEP 2: FORM & DAFTAR DATA SISWA KELAS TERPILIH */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="p-6 border-b border-slate-200">
              <div className="text-xs font-semibold text-[#0F4C4C]">
                02. Langkah Kedua — Pengisian Peserta Didik Kelas {effectiveSelectedClass}
              </div>
              <h3 className="text-base font-semibold text-slate-900 mt-0.5">
                Formulir & Daftar Siswa {classProfile.rombelName} ({classStudents.length} siswa)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Tambahkan atau perbarui data identitas siswa, NISN 10 digit, agama, dan nama orang
                tua/wali langsung pada formulir di bawah ini.
              </p>
            </div>

            {/* Embedded Student Entry Form */}
            {canEdit && (
              <form
                onSubmit={handleStudentSubmit}
                className="p-6 bg-[#F6F7F5]/70 border-b border-slate-200 space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-slate-800">
                    {editingStudentId
                      ? `Sedang Menyunting Data Siswa Kelas ${effectiveSelectedClass}`
                      : `Tambah Siswa Baru ke Kelas ${effectiveSelectedClass}`}
                  </div>
                  {editingStudentId && (
                    <button
                      type="button"
                      onClick={resetStudentForm}
                      className="text-xs font-medium text-slate-500 hover:text-slate-900 underline"
                    >
                      Batal Edit
                    </button>
                  )}
                </div>

                {studentFormError && (
                  <div className="px-3.5 py-2.5 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-md">
                    {studentFormError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <div className="lg:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Nama Lengkap Peserta Didik
                    </label>
                    <input
                      type="text"
                      required
                      value={studentForm.name}
                      onChange={(e) =>
                        setStudentForm({ ...studentForm, name: e.target.value })
                      }
                      placeholder="Contoh: Ardian Putra Tasoin"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      NISN (10 Digit)
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={10}
                      value={studentForm.nisn}
                      onChange={(e) =>
                        setStudentForm({
                          ...studentForm,
                          nisn: e.target.value.replace(/\D/g, '').slice(0, 10),
                        })
                      }
                      placeholder="0154829103"
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      NIS Lokal
                    </label>
                    <input
                      type="text"
                      required
                      value={studentForm.nis}
                      onChange={(e) =>
                        setStudentForm({ ...studentForm, nis: e.target.value })
                      }
                      placeholder="1048"
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Jenis Kelamin
                    </label>
                    <select
                      value={studentForm.gender}
                      onChange={(e) =>
                        setStudentForm({
                          ...studentForm,
                          gender: e.target.value as 'L' | 'P',
                        })
                      }
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                    >
                      <option value="L">Laki-laki</option>
                      <option value="P">Perempuan</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Agama (Mapel Agama)
                    </label>
                    <select
                      value={studentForm.religion}
                      onChange={(e) =>
                        setStudentForm({
                          ...studentForm,
                          religion: e.target.value as ReligionType,
                        })
                      }
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                    >
                      {RELIGIONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Nama Orang Tua / Wali Murid
                    </label>
                    <input
                      type="text"
                      required
                      value={studentForm.parentName}
                      onChange={(e) =>
                        setStudentForm({ ...studentForm, parentName: e.target.value })
                      }
                      placeholder="Contoh: Felipus Tasoin"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Status Penempatan
                    </label>
                    <select
                      value={studentForm.placementStatus}
                      onChange={(e) =>
                        setStudentForm({
                          ...studentForm,
                          placementStatus: e.target.value as PlacementStatus,
                        })
                      }
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                    >
                      {PLACEMENT_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={studentForm.sem2PlacementValidated}
                      onChange={(e) =>
                        setStudentForm({
                          ...studentForm,
                          sem2PlacementValidated: e.target.checked,
                        })
                      }
                      className="rounded border-slate-300 text-[#0F4C4C]"
                    />
                    <span>Validasi penempatan rombel Semester 2</span>
                  </label>

                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F4C4C] rounded-md hover:bg-[#0B3B3B] whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>
                      {editingStudentId
                        ? `Simpan Perubahan Siswa`
                        : `Simpan Siswa ke Kelas ${selectedClass}`}
                    </span>
                  </button>
                </div>
              </form>
            )}

            {/* Student Table for Selected Class */}
            {classStudents.length === 0 ? (
              <div className="px-6 py-10 text-center text-sm text-slate-500">
                Belum ada peserta didik pada Kelas {selectedClass}. Silakan isi formulir di atas
                untuk menambahkan siswa pertama.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <th className="py-3 px-4 w-10 text-center">No</th>
                      <th className="py-3 px-4">Nama Peserta Didik</th>
                      <th className="py-3 px-4">NISN / NIS</th>
                      <th className="py-3 px-4">Agama</th>
                      <th className="py-3 px-4">Orang Tua / Wali</th>
                      <th className="py-3 px-4">Status</th>
                      {canEdit && <th className="py-3 px-4 text-right">Aksi</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {classStudents.map((stu, idx) => (
                      <tr key={stu.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4 text-center text-xs font-mono tabular-nums text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">{stu.name}</div>
                          <div className="text-xs text-slate-500">
                            {stu.gender === 'L' ? 'Laki-laki' : 'Perempuan'}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700">
                          {stu.nisn} / {stu.nis}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700">{stu.religion}</td>
                        <td className="py-3 px-4 text-slate-700">{stu.parentName}</td>
                        <td className="py-3 px-4 text-xs">
                          <span
                            className={`font-medium ${
                              stu.placementStatus === 'Mutasi Keluar'
                                ? 'text-red-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {stu.placementStatus}
                          </span>
                        </td>
                        {canEdit && (
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {confirmDeleteId === stu.id ? (
                              <div className="inline-flex items-center gap-2 text-xs">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteStudent(stu.id);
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
                                  onClick={() => handleEditClassStudent(stu)}
                                  className="p-1.5 text-slate-500 hover:text-[#0F4C4C] rounded-md"
                                  title="Edit siswa"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(stu.id)}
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
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: PROFIL SEKOLAH & KEPALA SEKOLAH */}
      {effectiveTab === 'sekolah' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Profil Satuan Pendidikan & Kepala Sekolah
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Identitas sekolah dan Kepala Sekolah berlaku untuk seluruh kelas (I–VI) pada
                cetakan rapor A4.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nama Satuan Pendidikan
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={school.name}
                  onChange={(e) => onUpdateSchool({ name: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C] disabled:bg-slate-50"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Alamat Sekolah
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={school.address}
                  onChange={(e) => onUpdateSchool({ address: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C] disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  NPSN
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={school.npsn}
                  onChange={(e) => onUpdateSchool({ npsn: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Tempat
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={school.city}
                  onChange={(e) => onUpdateSchool({ city: e.target.value })}
                  placeholder="Contoh: Oelii, Kupang, Bandung"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nama Kepala Sekolah & Gelar
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={school.principalName}
                  onChange={(e) => onUpdateSchool({ principalName: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  NIP / NUPTK Kepala Sekolah
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={school.principalNip}
                  onChange={(e) => onUpdateSchool({ principalNip: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md disabled:bg-slate-50"
                />
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4 h-fit">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Logo Resmi Rapor</h2>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                Lambang Tut Wuri Handayani bawaan atau unggah logo satuan pendidikan. Logo ini
                tampil sebagai <strong>Watermark Rapor</strong> di latar belakang semua halaman
                lembar rapor siswa (bukan di kop rapor).
              </p>
            </div>

            <div className="flex flex-col items-center justify-center py-6 bg-[#F6F7F5] border border-slate-200 rounded-lg gap-3">
              <TutWuriLogo
                className="w-20 h-20 opacity-50"
                customLogoUrl={school.logoDataUrl}
              />
              <span className="text-xs text-slate-500">
                {school.logoDataUrl
                  ? 'Watermark logo kustom aktif'
                  : 'Watermark Tut Wuri Handayani (Bawaan)'}
              </span>
            </div>

            {canEdit && (
              <div className="flex flex-col gap-2">
                <label className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Unggah Logo Sekolah</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={handleLogoUpload}
                  />
                </label>
                {school.logoDataUrl && (
                  <button
                    type="button"
                    onClick={() => onUpdateSchool({ logoDataUrl: null })}
                    className="px-4 py-2 text-xs font-medium text-red-700 hover:bg-red-50 rounded-md"
                  >
                    Kembalikan Logo Bawaan
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: KALENDER AKADEMIK */}
      {effectiveTab === 'kalender' && (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-6 max-w-3xl">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Tahun Pelajaran & Tanggal Rapor
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pengaturan periode akademik dan tanggal rapor Semester 1 dan Semester 2 yang
              digunakan pada seluruh rombel Kelas I–VI.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Tahun Pelajaran Aktif
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={config.schoolYear}
                onChange={(e) => onUpdateConfig({ schoolYear: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Semester Aktif
              </label>
              <select
                disabled={!canEdit}
                value={config.activeSemester}
                onChange={(e) =>
                  onUpdateConfig({
                    activeSemester: Number(e.target.value) as 1 | 2,
                  })
                }
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md disabled:bg-slate-50"
              >
                <option value={1}>Semester 1 (Ganjil)</option>
                <option value={2}>Semester 2 (Genap / Kenaikan Kelas)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Tanggal Rapor Semester 1
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={config.dateSem1}
                onChange={(e) => onUpdateConfig({ dateSem1: e.target.value })}
                placeholder="Contoh: 22 Desember 2025"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Tanggal Rapor Semester 2
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={config.dateSem2}
                onChange={(e) => onUpdateConfig({ dateSem2: e.target.value })}
                placeholder="Contoh: 20 Juni 2026"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md disabled:bg-slate-50"
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: DAFTAR MATA PELAJARAN */}
      {effectiveTab === 'mapel' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden h-fit">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-800">
                  Daftar Mata Pelajaran
                </div>
                <span className="text-[11px] font-mono tabular-nums text-[#0F4C4C] font-semibold">
                  {
                    subjects.filter((s) =>
                      isSubjectEnabledForReport(
                        s.code,
                        effectiveSelectedClass,
                        classProfile,
                        subjects
                      )
                    ).length
                  }
                  /{subjects.length} dipilih
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500">
                  Centang pilihan mapel untuk:
                </span>
                {!isWaliKelasLocked ? (
                  <select
                    value={effectiveSelectedClass}
                    onChange={(e) => handleSelectClassTab(e.target.value as ClassLevel)}
                    className="px-2 py-1 text-[11px] font-semibold text-slate-800 bg-white border border-slate-300 rounded-md"
                  >
                    {CLASS_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        Kelas {lvl}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="text-[11px] font-semibold text-slate-800">
                    Kelas {effectiveSelectedClass}
                  </span>
                )}
              </div>
            </div>

            <div className="divide-y divide-slate-200">
              {subjects.map((subj, idx) => {
                const isSelected = selectedSubject === subj.code;
                const isChecked = isSubjectEnabledForReport(
                  subj.code,
                  effectiveSelectedClass,
                  classProfile,
                  subjects
                );
                return (
                  <div
                    key={subj.code}
                    className={`px-3.5 py-2.5 flex items-center gap-2.5 transition-colors ${
                      isSelected
                        ? 'bg-[#0C3838] text-white'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      disabled={!canEdit}
                      onChange={(e) =>
                        handleToggleSubjectEnabled(subj.code, e.target.checked)
                      }
                      aria-label={`Pilih mata pelajaran ${subj.name} untuk Kelas ${effectiveSelectedClass}`}
                      title={
                        isChecked
                          ? `Aktif di Rapor Kelas ${effectiveSelectedClass}`
                          : `Nonaktif di Rapor Kelas ${effectiveSelectedClass}`
                      }
                      className="w-4 h-4 rounded border-slate-300 text-[#0F4C4C] focus:ring-[#0F4C4C] shrink-0 cursor-pointer disabled:cursor-not-allowed"
                    />

                    <button
                      type="button"
                      onClick={() => setSelectedSubject(subj.code)}
                      className="flex-1 min-w-0 text-left flex items-center justify-between gap-2 text-sm"
                    >
                      <span
                        className={`truncate ${isSelected ? 'font-medium' : ''}`}
                        title={subj.name}
                      >
                        {idx + 1}. {subj.shortName}
                      </span>
                      <span
                        className={`text-xs font-mono tabular-nums shrink-0 ${
                          isSelected ? 'text-teal-200' : 'text-slate-400'
                        }`}
                      >
                        {(tpSemTab === 1 ? subj.tpSem1 : subj.tpSem2).length} TP
                      </span>
                    </button>

                    {subj.isCustom && canEdit && (
                      <button
                        type="button"
                        onClick={() => handleRemoveCustomSubject(subj.code)}
                        className={`p-1 rounded transition-colors shrink-0 ${
                          isSelected
                            ? 'text-teal-200 hover:text-red-300'
                            : 'text-slate-400 hover:text-red-600'
                        }`}
                        title={`Hapus mata pelajaran ${subj.name}`}
                        aria-label={`Hapus mata pelajaran ${subj.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {canEdit && (
              <form
                onSubmit={handleAddNewSubject}
                className="p-3.5 border-t border-slate-200 bg-slate-50/70 space-y-2.5"
              >
                <div className="text-xs font-semibold text-slate-800">
                  Tambah Mata Pelajaran
                </div>
                {subjectFormError && (
                  <div className="text-[11px] font-medium text-red-700 bg-red-50 border border-red-200 rounded px-2.5 py-1.5">
                    {subjectFormError}
                  </div>
                )}
                <input
                  type="text"
                  value={newSubjectName}
                  onChange={(e) => {
                    setNewSubjectName(e.target.value);
                    if (subjectFormError) setSubjectFormError('');
                  }}
                  placeholder="Nama Mata Pelajaran (mis. Bahasa Daerah)"
                  className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                />
                <input
                  type="text"
                  value={newSubjectShortName}
                  onChange={(e) => setNewSubjectShortName(e.target.value)}
                  placeholder="Nama Singkat (opsional)"
                  className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                />
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#0F4C4C] rounded-md hover:bg-[#0B3B3B] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Mata Pelajaran</span>
                </button>
              </form>
            )}
          </div>

          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Tujuan Pembelajaran (TP): {currentSubject.name}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Dipakai oleh Generator Narasi Capaian Kompetensi Semester {tpSemTab}.
                </p>
              </div>
              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
                <button
                  type="button"
                  onClick={() => setTpSemTab(1)}
                  className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                    tpSemTab === 1 ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  TP Semester 1
                </button>
                <button
                  type="button"
                  onClick={() => setTpSemTab(2)}
                  className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                    tpSemTab === 2 ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  TP Semester 2
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {currentTps.map((tp, index) => (
                <div
                  key={`${currentSubject.code}-${tpSemTab}-${index}`}
                  className="flex items-start gap-2.5"
                >
                  <span className="mt-2.5 text-xs font-mono tabular-nums text-slate-400 w-7 shrink-0">
                    TP {index + 1}
                  </span>
                  <textarea
                    rows={2}
                    disabled={!canEdit}
                    value={tp}
                    onChange={(e) => {
                      const next = [...currentTps];
                      next[index] = e.target.value;
                      onUpdateSubjectTps(currentSubject.code, tpSemTab, next);
                    }}
                    className="flex-1 px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C] disabled:bg-slate-50"
                  />
                  {canEdit && currentTps.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteTp(index)}
                      className="mt-1.5 p-2 text-slate-400 hover:text-red-600 rounded-md"
                      title="Hapus TP"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {canEdit && (
              <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={newTpText}
                  onChange={(e) => setNewTpText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddTp();
                  }}
                  placeholder="Tambah rumusan Tujuan Pembelajaran baru..."
                  className="flex-1 px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                />
                <button
                  type="button"
                  onClick={handleAddTp}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0F4C4C] rounded-md hover:bg-[#0B3B3B] whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah TP</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
