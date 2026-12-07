import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Clock,
  Download,
  FileSpreadsheet,
  Printer,
  Trash2,
} from 'lucide-react';
import {
  AppState,
  ClassLevel,
  NavSection,
  TeacherActivityLog,
} from '../types/rapor';
import {
  CLASS_LEVELS,
  calculateReportCompletion,
  calculateStudentAverage,
  getPhaseForClass,
  getReportSubjectsForClass,
} from '../utils/raporHelpers';
import { AdminReportLinkFilterPanel } from './AdminReportLinkFilterPanel';

interface TeacherReportsViewProps {
  state: AppState;
  activityLogs: TeacherActivityLog[];
  onInspectClass: (level: ClassLevel, targetSection: NavSection) => void;
  onClearActivityLogs: () => void;
  onDeleteActivityLogs: (ids: string[]) => void;
  onDeleteReportArchiveLink?: (id: string) => void;
}

function formatLogTimestamp(iso: string): string {
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return iso;
  }
}

export function TeacherReportsView({
  state,
  activityLogs,
  onInspectClass,
  onClearActivityLogs,
  onDeleteActivityLogs,
  onDeleteReportArchiveLink,
}: TeacherReportsViewProps) {
  const { config, school, classProfiles, students, subjects, reports, users } = state;
  const sem = config.activeSemester;
  const semReports = reports[sem] ?? {};

  const [classFilter, setClassFilter] = useState<'all' | ClassLevel>('all');
  const [confirmClear, setConfirmClear] = useState(false);
  const [selectedLogIds, setSelectedLogIds] = useState<string[]>([]);
  const [confirmBulkDeleteLogs, setConfirmBulkDeleteLogs] = useState(false);
  const selectAllLogsRef = useRef<HTMLInputElement | null>(null);

  // Per-class consolidated report from all Wali Kelas inputs
  const classSummaries = useMemo(() => {
    return CLASS_LEVELS.map((lvl) => {
      const profile = classProfiles[lvl];
      const waliAccount = users.find(
        (u) => u.role === 'wali_kelas' && u.assignedClassLevel === lvl
      );
      const classStudents = students.filter(
        (s) => s.classLevel === lvl && s.placementStatus !== 'Mutasi Keluar'
      );
      const reportSubjects = getReportSubjectsForClass(subjects, lvl, profile);

      let filledGrades = 0;
      const totalGradeSlots = classStudents.length * reportSubjects.length;
      let fullyReadyStudents = 0;
      const studentAverages: number[] = [];

      for (const stu of classStudents) {
        const rep = semReports[stu.id];
        if (!rep) continue;
        for (const subj of reportSubjects) {
          if (rep.grades?.[subj.code]?.score !== null && rep.grades?.[subj.code]?.score !== undefined) {
            filledGrades += 1;
          }
        }
        const comp = calculateReportCompletion(rep, reportSubjects, sem);
        if (comp.percent === 100) fullyReadyStudents += 1;
        const avg = calculateStudentAverage(rep, reportSubjects);
        if (avg !== null) studentAverages.push(avg);
      }

      const avgScore =
        studentAverages.length > 0
          ? Math.round(
              (studentAverages.reduce((a, b) => a + b, 0) / studentAverages.length) * 10
            ) / 10
          : null;

      const gradePercent =
        totalGradeSlots > 0 ? Math.round((filledGrades / totalGradeSlots) * 100) : 0;

      const classLogs = activityLogs.filter((log) => log.classLevel === lvl);
      const lastLog = classLogs[0] ?? null;

      return {
        level: lvl,
        phase: getPhaseForClass(lvl),
        rombelName: profile.rombelName,
        teacherName: waliAccount?.name || profile.homeroomTeacherName || 'Belum diatur',
        teacherNip: waliAccount?.nip || profile.homeroomTeacherNip || '-',
        hasLoginAccount: Boolean(waliAccount?.username),
        studentCount: classStudents.length,
        filledGrades,
        totalGradeSlots,
        gradePercent,
        fullyReadyStudents,
        avgScore,
        logCount: classLogs.length,
        lastLog,
      };
    });
  }, [classProfiles, users, students, subjects, semReports, sem, activityLogs]);

  const totalStudents = classSummaries.reduce((acc, c) => acc + c.studentCount, 0);
  const totalReady = classSummaries.reduce((acc, c) => acc + c.fullyReadyStudents, 0);
  const activeClassesWithGrades = classSummaries.filter((c) => c.filledGrades > 0).length;

  const filteredLogs = useMemo(() => {
    if (classFilter === 'all') return activityLogs;
    return activityLogs.filter((log) => log.classLevel === classFilter);
  }, [activityLogs, classFilter]);

  const visibleLogs = useMemo(() => filteredLogs.slice(0, 100), [filteredLogs]);
  const selectedLogIdSet = useMemo(() => new Set(selectedLogIds), [selectedLogIds]);
  const filteredLogIds = useMemo(() => filteredLogs.map((l) => l.id), [filteredLogs]);
  const selectedFilteredLogIds = useMemo(
    () => filteredLogIds.filter((id) => selectedLogIdSet.has(id)),
    [filteredLogIds, selectedLogIdSet]
  );
  const allFilteredLogsSelected =
    filteredLogIds.length > 0 &&
    selectedFilteredLogIds.length === filteredLogIds.length;
  const someFilteredLogsSelected =
    selectedFilteredLogIds.length > 0 && !allFilteredLogsSelected;

  useEffect(() => {
    if (selectAllLogsRef.current) {
      selectAllLogsRef.current.indeterminate = someFilteredLogsSelected;
    }
  }, [someFilteredLogsSelected]);

  const handleToggleSelectAllLogs = () => {
    setConfirmBulkDeleteLogs(false);
    if (allFilteredLogsSelected) {
      const visibleSet = new Set(filteredLogIds);
      setSelectedLogIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      setSelectedLogIds((prev) => Array.from(new Set([...prev, ...filteredLogIds])));
    }
  };

  const handleToggleSelectOneLog = (id: string) => {
    setConfirmBulkDeleteLogs(false);
    setSelectedLogIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleConfirmBulkDeleteLogs = () => {
    if (selectedFilteredLogIds.length === 0) return;
    onDeleteActivityLogs(selectedFilteredLogIds);
    const removedSet = new Set(selectedFilteredLogIds);
    setSelectedLogIds((prev) => prev.filter((id) => !removedSet.has(id)));
    setConfirmBulkDeleteLogs(false);
  };

  const handleExportCsvReport = () => {
    const header = [
      'Kelas',
      'Fase',
      'Wali Kelas',
      'NIP',
      'Siswa Aktif',
      `Nilai Terisi (Sem ${sem})`,
      `Total Slot Nilai`,
      'Persentase Nilai (%)',
      'Rata-Rata Kelas',
      'Rapor Siap Cetak',
      'Aktivitas Terakhir',
    ];
    const rows = classSummaries.map((c) => [
      `Kelas ${c.level}`,
      c.phase,
      `"${c.teacherName.replace(/"/g, '""')}"`,
      `"${c.teacherNip}"`,
      String(c.studentCount),
      String(c.filledGrades),
      String(c.totalGradeSlots),
      String(c.gradePercent),
      c.avgScore !== null ? c.avgScore.toFixed(1) : '-',
      `${c.fullyReadyStudents}/${c.studentCount}`,
      c.lastLog ? `"${formatLogTimestamp(c.lastLog.timestamp)} - ${c.lastLog.module}"` : '-',
    ]);

    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Laporan-Wali-Kelas-${school.npsn || 'SD'}-Sem${sem}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="text-xs font-medium text-slate-500">
            {school.name} · Tahun Pelajaran {config.schoolYear} · Semester {sem} (
            {sem === 1 ? 'Ganjil' : 'Genap'})
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
            Laporan Input Guru Wali Kelas (Kelas I – VI)
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Seluruh data siswa, nilai akademik, presensi, dan catatan yang diinput oleh guru wali
            kelas otomatis tersimpan di akun Admin Sekolah ini.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCsvReport}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C4C] rounded-lg hover:bg-[#0B3B3B] transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh Rekap CSV</span>
          </button>
        </div>
      </div>

      {/* Penyimpanan Sementara Info Strip */}
      <div className="px-4 py-3 bg-[#E9F3F2] border border-[#0F4C4C]/20 rounded-lg text-xs text-[#0C3838] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <span>
          <strong>Penyimpanan Laporan Sementara:</strong> Setiap perubahan yang diinput oleh Guru
          Wali Kelas I–VI tersimpan otomatis secara lokal di peramban dan langsung terbaca di
          laporan ini. Gunakan menu <strong>Hak Akses &amp; Backup</strong> untuk mengunduh cadangan
          JSON permanen.
        </span>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Kelas Sudah Input Nilai</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {activeClassesWithGrades}/6
          </div>
          <div className="mt-1 text-xs text-slate-500">Rombel Kelas I – VI</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Total Peserta Didik</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {totalStudents}
          </div>
          <div className="mt-1 text-xs text-slate-500">Siswa aktif seluruh kelas</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Rapor Siap Cetak</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {totalReady}/{totalStudents}
          </div>
          <div className="mt-1 text-xs text-slate-500">Kelengkapan 100% Semester {sem}</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Riwayat Input Tersimpan</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {activityLogs.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">Aktivitas input wali kelas</div>
        </div>
      </div>

      {/* Filter Link Unduh Rapor dari Guru Kelas */}
      <AdminReportLinkFilterPanel
        links={state.reportArchiveLinks ?? []}
        currentSchoolYear={config.schoolYear}
        currentSemester={sem}
        onDeleteLink={onDeleteReportArchiveLink}
      />

      {/* Rekapitulasi Progres Per Kelas I - VI */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-[#0F4C4C]" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Rekapitulasi Pengisian Per Kelas (Semester {sem})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pantau progres nilai, rata-rata kelas, dan kesiapan rapor yang diinput tiap Wali
                Kelas I sampai VI.
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                <th className="py-3 px-4">Kelas &amp; Fase</th>
                <th className="py-3 px-4">Wali Kelas</th>
                <th className="py-3 px-4 text-right">Siswa</th>
                <th className="py-3 px-4 text-right">Progres Nilai</th>
                <th className="py-3 px-4 text-right">Rata-Rata</th>
                <th className="py-3 px-4 text-right">Siap Cetak</th>
                <th className="py-3 px-4">Input Terakhir</th>
                <th className="py-3 px-4 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {classSummaries.map((row) => (
                <tr key={row.level} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="font-semibold text-slate-900">{row.rombelName}</div>
                    <div className="text-xs text-slate-500">{row.phase}</div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-medium text-slate-900">{row.teacherName}</div>
                    <div className="text-xs font-mono tabular-nums text-slate-500">
                      NIP: {row.teacherNip}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-800">
                    {row.studentCount}
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <div className="font-mono tabular-nums text-xs font-semibold text-slate-900">
                      {row.gradePercent}%
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-500">
                      {row.filledGrades}/{row.totalGradeSlots} mapel
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                    {row.avgScore !== null ? row.avgScore.toFixed(1) : '—'}
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <span
                      className={`font-mono tabular-nums text-xs font-semibold ${
                        row.studentCount > 0 && row.fullyReadyStudents === row.studentCount
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {row.fullyReadyStudents}/{row.studentCount}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-600">
                    {row.lastLog ? (
                      <div>
                        <div className="font-medium text-slate-800">{row.lastLog.module}</div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                          {formatLogTimestamp(row.lastLog.timestamp)}
                        </div>
                      </div>
                    ) : (
                      <span className="text-slate-400">Belum ada log baru</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onInspectClass(row.level, 'grades')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0F4C4C] bg-[#E9F3F2] hover:bg-[#d8ebe9] rounded-md transition-colors"
                      >
                        <span>Lihat Nilai</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onInspectClass(row.level, 'print')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
                        title={`Cetak Rapor Kelas ${row.level}`}
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Rapor</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Riwayat Input Guru Wali Kelas (Laporan Aktivitas Sementara) */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#0F4C4C]" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Riwayat Input Guru Wali Kelas (Laporan Sementara)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Catatan kronologis setiap data yang diinput atau diperbarui oleh akun guru wali
                kelas.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value as 'all' | ClassLevel)}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-700 focus:outline-none focus:border-[#0F4C4C]"
              aria-label="Filter laporan berdasarkan kelas"
            >
              <option value="all">Semua Kelas (I–VI)</option>
              {CLASS_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  Khusus Kelas {lvl}
                </option>
              ))}
            </select>

            {activityLogs.length > 0 &&
              (confirmClear ? (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClearActivityLogs();
                      setConfirmClear(false);
                    }}
                    className="px-2.5 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md"
                  >
                    Ya, Bersihkan Log
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md"
                  >
                    Batal
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-red-600 border border-slate-200 hover:border-red-200 rounded-md transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Bersihkan Riwayat</span>
                </button>
              ))}
          </div>
        </div>

        {filteredLogs.length > 0 && (
          <div className="px-6 py-2.5 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={allFilteredLogsSelected}
                onChange={handleToggleSelectAllLogs}
                className="w-4 h-4 rounded border-slate-300 text-[#0F4C4C] focus:ring-[#0F4C4C]/30 cursor-pointer"
              />
              <span>
                {allFilteredLogsSelected
                  ? `Semua ${filteredLogs.length} laporan dipilih`
                  : selectedFilteredLogIds.length > 0
                    ? `${selectedFilteredLogIds.length} dari ${filteredLogs.length} laporan dipilih`
                    : `Pilih Semua (${filteredLogs.length} laporan)`}
              </span>
            </label>

            <div className="flex items-center gap-2">
              {selectedFilteredLogIds.length > 0 ? (
                confirmBulkDeleteLogs ? (
                  <div className="inline-flex items-center gap-2 text-xs">
                    <span className="text-red-800 font-medium">
                      Hapus {selectedFilteredLogIds.length} catatan terpilih?
                    </span>
                    <button
                      type="button"
                      onClick={handleConfirmBulkDeleteLogs}
                      className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md transition-colors"
                    >
                      Ya, Hapus ({selectedFilteredLogIds.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmBulkDeleteLogs(false)}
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
                        const filteredSet = new Set(filteredLogIds);
                        setSelectedLogIds((prev) =>
                          prev.filter((id) => !filteredSet.has(id))
                        );
                      }}
                      className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                    >
                      Batal Pilih
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmBulkDeleteLogs(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>
                        {allFilteredLogsSelected
                          ? `Hapus Semua (${selectedFilteredLogIds.length})`
                          : `Hapus Terpilih (${selectedFilteredLogIds.length})`}
                      </span>
                    </button>
                  </>
                )
              ) : (
                <span className="text-[11px] text-slate-500">
                  Centang kotak pilihan atau Pilih Semua untuk menghapus catatan laporan sekaligus.
                </span>
              )}
            </div>
          </div>
        )}

        {filteredLogs.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-1.5">
            <p className="text-sm font-medium text-slate-700">
              Belum ada catatan input baru
              {classFilter !== 'all' ? ` untuk Kelas ${classFilter}` : ''}.
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Saat guru wali kelas login dan menginput nilai, siswa, presensi, atau catatan rapor,
              setiap perubahan akan otomatis tercatat di sini dan tersimpan di akun Admin Sekolah.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                  <th className="py-3 pl-4 pr-2 w-10 text-center">
                    <input
                      ref={selectAllLogsRef}
                      type="checkbox"
                      checked={allFilteredLogsSelected}
                      onChange={handleToggleSelectAllLogs}
                      aria-label="Pilih semua riwayat input guru wali kelas"
                      title="Pilih Semua"
                      className="w-4 h-4 rounded border-slate-300 text-[#0F4C4C] focus:ring-[#0F4C4C]/30 cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap">Waktu Input</th>
                  <th className="py-3 px-4 whitespace-nowrap">Kelas / Sem</th>
                  <th className="py-3 px-4">Guru / Pengguna</th>
                  <th className="py-3 px-4">Modul</th>
                  <th className="py-3 px-4">Ringkasan Input</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {visibleLogs.map((log) => {
                  const isChecked = selectedLogIdSet.has(log.id);
                  return (
                    <tr
                      key={log.id}
                      className={`transition-colors ${
                        isChecked ? 'bg-red-50/40 hover:bg-red-50/60' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <td className="py-3 pl-4 pr-2 w-10 text-center">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleSelectOneLog(log.id)}
                          aria-label={`Pilih catatan ${log.module}`}
                          className="w-4 h-4 rounded border-slate-300 text-[#0F4C4C] focus:ring-[#0F4C4C]/30 cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                        {formatLogTimestamp(log.timestamp)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs font-semibold text-slate-800">
                        Kelas {log.classLevel} · Sem {log.semester}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-slate-900">
                        {log.userName}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-[#0F4C4C] whitespace-nowrap">
                        {log.module}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">{log.summary}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
