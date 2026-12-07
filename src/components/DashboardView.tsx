import { useState } from 'react';
import { ArrowRight, Check, Lock, Pencil, Printer, X } from 'lucide-react';
import { AcademicConfig, AppState, ClassLevel, NavSection, UserAccount } from '../types/rapor';
import {
  CLASS_LEVELS,
  calculateReportCompletion,
  calculateStudentAverage,
  getPhaseForClass,
  getPromotionLabel,
  getReportSubjectsForClass,
} from '../utils/raporHelpers';

interface DashboardViewProps {
  state: AppState;
  activeUser: UserAccount;
  onNavigate: (section: NavSection, studentId?: string) => void;
  onChangeClassLevel: (level: ClassLevel) => void;
  onUpdateConfig: (patch: Partial<AcademicConfig>) => void;
}

export function DashboardView({
  state,
  activeUser,
  onNavigate,
  onChangeClassLevel,
  onUpdateConfig,
}: DashboardViewProps) {
  const { config, school, classProfiles, students, subjects, reports } = state;
  const sem = config.activeSemester;
  const semReports = reports[sem] ?? {};
  const isLocked = config.lockedSemesters[sem];
  const isWaliKelas = activeUser.role === 'wali_kelas';
  const canEditSchoolYear =
    activeUser.role === 'admin_kepsek' || (activeUser.role === 'wali_kelas' && !isLocked);
  const phase = getPhaseForClass(config.classLevel);
  const currentClassProfile = classProfiles[config.classLevel];

  const [isEditingYear, setIsEditingYear] = useState(false);
  const [yearDraft, setYearDraft] = useState(config.schoolYear);
  const [yearError, setYearError] = useState('');

  const handleOpenYearEdit = () => {
    setYearDraft(config.schoolYear);
    setYearError('');
    setIsEditingYear(true);
  };

  const handleSaveYear = () => {
    const cleaned = yearDraft.trim();
    if (!cleaned) {
      setYearError('Tahun Pelajaran tidak boleh kosong.');
      return;
    }
    onUpdateConfig({ schoolYear: cleaned });
    setYearError('');
    setIsEditingYear(false);
  };

  const activeStudents = students.filter(
    (s) =>
      s.classLevel === config.classLevel && s.placementStatus !== 'Mutasi Keluar'
  );

  const activeReportSubjects = getReportSubjectsForClass(
    subjects,
    config.classLevel,
    currentClassProfile
  );

  const studentStats = activeStudents.map((student) => {
    const rep = semReports[student.id];
    const completion = calculateReportCompletion(rep, activeReportSubjects, sem);
    const avg = calculateStudentAverage(rep, activeReportSubjects);
    return { student, rep, completion, avg };
  });

  const avgClassScore = (() => {
    const valid = studentStats
      .map((s) => s.avg)
      .filter((v): v is number => v !== null);
    if (valid.length === 0) return null;
    return Math.round((valid.reduce((a, b) => a + b, 0) / valid.length) * 10) / 10;
  })();

  const fullyCompletedCount = studentStats.filter((s) => s.completion.percent === 100).length;
  const validatedPromotionCount = studentStats.filter(
    (s) => s.rep?.promotion.validatedByPrincipal
  ).length;

  const totalAlpha = studentStats.reduce(
    (acc, cur) => acc + (cur.rep?.attendance.alpha ?? 0),
    0
  );

  return (
    <div className="space-y-8">
      {/* Header Summary */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-500">
            <span>
              {school.name} · NPSN {school.npsn} ·
            </span>
            {isEditingYear ? (
              <span className="inline-flex flex-wrap items-center gap-1.5">
                <span className="text-slate-600">Tahun Pelajaran</span>
                <input
                  type="text"
                  value={yearDraft}
                  onChange={(e) => {
                    setYearDraft(e.target.value);
                    if (yearError) setYearError('');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveYear();
                    } else if (e.key === 'Escape') {
                      setIsEditingYear(false);
                      setYearError('');
                    }
                  }}
                  placeholder="Contoh: 2025/2026"
                  aria-label="Edit Tahun Pelajaran"
                  autoFocus
                  className="w-28 px-2 py-0.5 text-xs font-mono tabular-nums font-semibold text-slate-900 bg-white border border-[#0F4C4C] rounded focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20"
                />
                <button
                  type="button"
                  onClick={handleSaveYear}
                  className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold text-white bg-[#0F4C4C] rounded hover:bg-[#0B3B3B] transition-colors"
                >
                  <Check className="w-3 h-3" />
                  <span>Simpan</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingYear(false);
                    setYearError('');
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium text-slate-600 bg-white border border-slate-300 rounded hover:bg-slate-50 transition-colors"
                >
                  <X className="w-3 h-3" />
                  <span>Batal</span>
                </button>
                {yearError && (
                  <span className="text-[11px] font-medium text-red-600">{yearError}</span>
                )}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <span>
                  Tahun Pelajaran{' '}
                  <strong className="font-mono tabular-nums text-slate-800">
                    {config.schoolYear}
                  </strong>
                </span>
                {canEditSchoolYear && (
                  <button
                    type="button"
                    onClick={handleOpenYearEdit}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-[#0F4C4C] bg-[#0F4C4C]/8 hover:bg-[#0F4C4C]/15 border border-[#0F4C4C]/20 rounded transition-colors"
                    title="Ubah Tahun Pelajaran"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Edit Tahun Pelajaran</span>
                  </button>
                )}
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Ringkasan {currentClassProfile.rombelName} — Semester {sem} (
            {sem === 1 ? 'Ganjil' : 'Genap'})
          </h1>
          <p className="text-sm text-slate-600">
            {phase} · Wali Kelas: {currentClassProfile.homeroomTeacherName} · Tanggal Rapor:{' '}
            {school.city}, {sem === 1 ? config.dateSem1 : config.dateSem2}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('grades')}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            Input Nilai Mapel
          </button>
          <button
            type="button"
            onClick={() => onNavigate('print')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F4C4C] rounded-lg hover:bg-[#0B3B3B] transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>Pratinjau & Cetak A4</span>
          </button>
        </div>
      </div>

      {/* Role or Lock Notice */}
      {isLocked && (
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-900">
          <div className="flex items-center gap-2.5">
            <Lock className="w-4 h-4 shrink-0 text-amber-700" />
            <span>
              Data rapor Semester {sem} saat ini dikunci oleh Kepala Sekolah / Administrator.
              Pengubahan nilai dinonaktifkan, namun rapor tetap dapat dicetak.
            </span>
          </div>
          {activeUser.role === 'admin_kepsek' && (
            <button
              type="button"
              onClick={() => onNavigate('access')}
              className="text-xs font-semibold text-amber-900 underline whitespace-nowrap"
            >
              Kelola Kunci
            </button>
          )}
        </div>
      )}

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Peserta Didik Aktif</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {activeStudents.length}
            </span>
            <span className="text-xs text-slate-500">
              siswa di {currentClassProfile.rombelName}
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            {isWaliKelas ? (
              <span>{phase} · Khusus kelas yang Anda ampu</span>
            ) : (
              <>
                {phase} · Total seluruh SD:{' '}
                <span className="font-mono tabular-nums">
                  {students.filter((s) => s.placementStatus !== 'Mutasi Keluar').length}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Kelengkapan Rapor</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {fullyCompletedCount}/{activeStudents.length}
            </span>
            <span className="text-xs text-slate-500">siap cetak</span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            {sem === 1
              ? 'Nilai, narasi, ekskul & catatan'
              : 'Termasuk kokurikuler, fisik & kenaikan'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Rata-Rata Nilai Kelas</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {avgClassScore !== null ? avgClassScore.toFixed(1) : '—'}
            </span>
            <span className="text-xs text-slate-500">KKTP {config.kktp}</span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Total ketidakhadiran alpa:{' '}
            <span className="font-mono tabular-nums">{totalAlpha}</span> hari
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">
            {sem === 2 ? 'Pengesahan Kenaikan Kelas' : 'Status Periode Ganjil'}
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {sem === 2
                ? `${validatedPromotionCount}/${activeStudents.length}`
                : isLocked
                  ? 'Terkunci'
                  : 'Terbuka'}
            </span>
            <span className="text-xs text-slate-500">
              {sem === 2 ? 'disahkan Kepsek' : 'mode pengisian'}
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            {sem === 2
              ? 'Modul akhir tahun & kenaikan aktif'
              : 'Pindah ke Semester 2 untuk modul akhir tahun'}
          </div>
        </div>
      </div>

      {/* Ringkasan 6 Kelas (I - VI) — Hanya untuk Admin Sekolah / Guru Mapel */}
      {!isWaliKelas && (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Peta Rombongan Belajar (Kelas I – VI)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Klik kelas mana pun untuk langsung beralih kelas aktif atau lengkapi data guru &
                siswa di Data Master.
              </p>
            </div>
            <div className="flex items-center gap-4">
              {activeUser.role === 'admin_kepsek' && (
                <button
                  type="button"
                  onClick={() => onNavigate('teacher_reports')}
                  className="text-xs font-semibold text-[#0F4C4C] hover:underline whitespace-nowrap"
                >
                  Lihat Laporan Wali Kelas
                </button>
              )}
              {activeUser.role !== 'guru_mapel' && (
                <button
                  type="button"
                  onClick={() => onNavigate('master')}
                  className="text-xs font-semibold text-[#0F4C4C] hover:underline whitespace-nowrap"
                >
                  Kelola Data Master Per Kelas
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {CLASS_LEVELS.map((lvl) => {
              const prof = classProfiles[lvl];
              const count = students.filter(
                (s) => s.classLevel === lvl && s.placementStatus !== 'Mutasi Keluar'
              ).length;
              const active = config.classLevel === lvl;

              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => onChangeClassLevel(lvl)}
                  className={`text-left p-4 rounded-lg border transition-colors ${
                    active
                      ? 'border-[#0F4C4C] bg-[#0F4C4C]/[0.04]'
                      : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900">
                      {prof.rombelName}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-500">
                      {getPhaseForClass(lvl)} · {count} siswa
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 mt-1 truncate">
                    Wali Kelas: {prof.homeroomTeacherName}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Semester 2 Specific Modules Quick Access */}
      {sem === 2 && activeUser.role !== 'guru_mapel' && (
        <div className="bg-white border border-slate-200 rounded-lg p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Modul Khusus Semester 2 ({currentClassProfile.rombelName})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tiga komponen tambahan wajib pada Laporan Hasil Belajar akhir tahun pelajaran.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200 pt-4">
            <div className="pb-4 md:pb-0 md:pr-6 flex flex-col justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  1. Asesmen Kokurikuler (P5)
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Rekam narasi perkembangan projek riset, analitis, nasionalisme, dan karakter
                  berbantuan bank template P5.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('kokurikuler')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F4C4C] hover:underline w-fit"
              >
                <span>Buka Asesmen Kokurikuler</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="py-4 md:py-0 md:px-6 flex flex-col justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  2. Pemeriksaan Fisik & Kesehatan
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Evaluasi berkala organ indera dan fisik siswa: Pendengaran, Penglihatan, dan
                  Kesehatan Gigi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('health')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F4C4C] hover:underline w-fit"
              >
                <span>Buka Pemantauan Fisik</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="pt-4 md:pt-0 md:pl-6 flex flex-col justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  3. Keputusan {config.classLevel === 'VI' ? 'Kelulusan' : 'Kenaikan Kelas'}
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Rekomendasi otomatis berbasis kehadiran dan ketuntasan KKTP sebelum disahkan
                  Kepala Sekolah.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('promotion')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F4C4C] hover:underline w-fit"
              >
                <span>Buka Keputusan Akhir</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Student Completion Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Progres Pengisian Rapor — {currentClassProfile.rombelName}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantau kelengkapan nilai akademik, presensi, dan kesiapan cetak setiap peserta didik.
            </p>
          </div>
          {activeUser.role !== 'guru_mapel' && (
            <button
              type="button"
              onClick={() => onNavigate('master')}
              className="text-xs font-semibold text-[#0F4C4C] hover:underline whitespace-nowrap"
            >
              Tambah / Edit Siswa Kelas {config.classLevel}
            </button>
          )}
        </div>

        {activeStudents.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <p className="text-sm text-slate-600">
              Belum ada peserta didik aktif pada {currentClassProfile.rombelName}.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('master')}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F4C4C] rounded-lg hover:bg-[#0B3B3B]"
            >
              Isi Data Siswa di Data Master
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4 w-10 text-center">No</th>
                  <th className="py-3 px-4">Nama Peserta Didik</th>
                  <th className="py-3 px-4">NISN / NIS</th>
                  <th className="py-3 px-4 text-right">Rata-Rata</th>
                  <th className="py-3 px-4 text-right">S / I / A</th>
                  <th className="py-3 px-4 text-right">Kelengkapan</th>
                  {sem === 2 && <th className="py-3 px-4">Keputusan</th>}
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {studentStats.map(({ student, rep, completion, avg }, idx) => (
                  <tr key={student.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 text-center text-slate-500 font-mono tabular-nums text-xs">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{student.name}</div>
                      <div className="text-xs text-slate-500">
                        Orang Tua: {student.parentName} · Agama {student.religion}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600">
                      {student.nisn} / {student.nis}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                      {avg !== null ? avg.toFixed(1) : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-600">
                      {rep?.attendance.sick ?? 0} / {rep?.attendance.permission ?? 0} /{' '}
                      <span
                        className={
                          (rep?.attendance.alpha ?? 0) > config.maxAlpaForPromotion
                            ? 'text-red-700 font-semibold'
                            : ''
                        }
                      >
                        {rep?.attendance.alpha ?? 0}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <span
                        className={`font-mono tabular-nums text-xs font-medium ${
                          completion.percent === 100
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {completion.percent}% ({completion.completed}/{completion.total})
                      </span>
                    </td>
                    {sem === 2 && (
                      <td className="py-3 px-4 text-xs">
                        <span
                          className={`font-medium ${
                            rep?.promotion.status === 'tinggal' ||
                            rep?.promotion.status === 'tidak_lulus'
                              ? 'text-red-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {rep
                            ? getPromotionLabel(rep.promotion.status, config.classLevel)
                            : '—'}
                        </span>
                        <div className="text-slate-400">
                          {rep?.promotion.validatedByPrincipal
                            ? 'Disahkan Kepsek'
                            : 'Menunggu validasi'}
                        </div>
                      </td>
                    )}
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-3 text-xs font-medium">
                        <button
                          type="button"
                          onClick={() => onNavigate('grades', student.id)}
                          className="text-[#0F4C4C] hover:underline"
                        >
                          Nilai
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate('print', student.id)}
                          className="text-slate-600 hover:text-slate-900 hover:underline"
                        >
                          Cetak
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
