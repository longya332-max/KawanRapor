import { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
  Link2,
  Printer,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  AcademicConfig,
  AppState,
  CloudStorageProvider,
  ReportArchiveLink,
  Student,
  StudentSemesterReport,
  UserAccount,
} from '../types/rapor';
import {
  formatArtBranches,
  formatHealthReportNote,
  getPhaseForClass,
  getPredicateLabel,
  getPromotionLabel,
  getReportSubjectsForClass,
  getSubjectDisplayName,
} from '../utils/raporHelpers';
import { downloadStudentReportWord } from '../utils/reportDocxHelper';
import { AdminReportLinkFilterPanel } from './AdminReportLinkFilterPanel';
import { TutWuriLogo } from './TutWuriLogo';

interface ReportPrintViewProps {
  state: AppState;
  activeUser: UserAccount;
  selectedStudentId: string;
  onSelectStudentId: (id: string) => void;
  onUpdateConfig: (patch: Partial<AcademicConfig>) => void;
  onSaveReportArchiveLink: (
    entry: Omit<ReportArchiveLink, 'id' | 'savedByUserId' | 'savedByName' | 'savedAt'>
  ) => void;
  onDeleteReportArchiveLink: (id: string) => void;
}

const STORAGE_PROVIDERS: CloudStorageProvider[] = [
  'Google Drive',
  'OneDrive',
  'Dropbox',
  'Mega',
  'MediaFire',
  'Penyimpanan Lainnya',
];

function detectStorageProvider(rawUrl: string): CloudStorageProvider | null {
  const lower = rawUrl.toLowerCase();
  if (lower.includes('drive.google.com') || lower.includes('docs.google.com')) {
    return 'Google Drive';
  }
  if (lower.includes('onedrive.live.com') || lower.includes('1drv.ms') || lower.includes('sharepoint.com')) {
    return 'OneDrive';
  }
  if (lower.includes('dropbox.com')) {
    return 'Dropbox';
  }
  if (lower.includes('mega.nz') || lower.includes('mega.co.nz')) {
    return 'Mega';
  }
  if (lower.includes('mediafire.com')) {
    return 'MediaFire';
  }
  return null;
}

function parseSafeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

interface ReportCardPagesProps {
  student: Student;
  report: StudentSemesterReport;
  state: AppState;
  showWatermark: boolean;
}

function ReportWatermark({
  logoDataUrl,
  visible,
}: {
  logoDataUrl: string | null;
  visible: boolean;
}) {
  if (!visible) return null;
  return (
    <div
      aria-hidden="true"
      className="report-watermark absolute inset-0 flex items-center justify-center pointer-events-none select-none z-0 overflow-hidden"
    >
      <TutWuriLogo
        className="w-[390px] h-[390px] opacity-[0.16]"
        customLogoUrl={logoDataUrl}
      />
    </div>
  );
}

function ReportHeader({
  student,
  state,
}: {
  student: Student;
  state: AppState;
}) {
  const { school, config, classProfiles } = state;
  const classProfile = classProfiles[config.classLevel];
  const phase = getPhaseForClass(config.classLevel);
  const semText =
    config.activeSemester === 1 ? '1 (Satu)' : '2 (Dua)';

  return (
    <div className="mb-3">
      {/* Judul Rapor tanpa logo di kop (logo tampil sebagai watermark halaman) */}
      <div className="text-center pb-3">
        <div className="text-[12pt] font-bold uppercase tracking-wide text-slate-900 leading-tight">
          LAPORAN HASIL BELAJAR
        </div>
        <div className="text-[11.5pt] font-bold uppercase tracking-wide text-slate-900 leading-tight mt-0.5">
          (RAPOR)
        </div>
      </div>

      {/* Student Identity Grid */}
      <div className="grid grid-cols-2 gap-x-6 gap-y-0.5 text-[9pt] leading-snug">
        <div className="space-y-0.5">
          <div className="grid grid-cols-[112px_8px_1fr]">
            <span>Nama Peserta Didik</span>
            <span>:</span>
            <span className="font-semibold">{student.name}</span>
          </div>
          <div className="grid grid-cols-[112px_8px_1fr]">
            <span>NISN/NIS</span>
            <span>:</span>
            <span className="font-mono tabular-nums">
              {student.nisn}/{student.nis}
            </span>
          </div>
          <div className="grid grid-cols-[112px_8px_1fr]">
            <span>Nama Sekolah</span>
            <span>:</span>
            <span>{school.name}</span>
          </div>
          <div className="grid grid-cols-[112px_8px_1fr]">
            <span>Alamat Sekolah</span>
            <span>:</span>
            <span>{school.address}</span>
          </div>
        </div>

        <div className="space-y-0.5">
          <div className="grid grid-cols-[100px_8px_1fr]">
            <span>Kelas</span>
            <span>:</span>
            <span className="font-semibold">{classProfile.rombelName}</span>
          </div>
          <div className="grid grid-cols-[100px_8px_1fr]">
            <span>Fase</span>
            <span>:</span>
            <span>{phase.replace(/^Fase\s+/i, '')}</span>
          </div>
          <div className="grid grid-cols-[100px_8px_1fr]">
            <span>Semester</span>
            <span>:</span>
            <span>{semText}</span>
          </div>
          <div className="grid grid-cols-[100px_8px_1fr]">
            <span>Tahun Pelajaran</span>
            <span>:</span>
            <span className="font-mono tabular-nums">{config.schoolYear}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function ReportFooter({
  student,
  config,
  pageNumber,
}: {
  student: Student;
  config: AcademicConfig;
  pageNumber: number;
}) {
  return (
    <div className="relative z-10 mt-4 pt-2 border-t border-slate-400 flex items-center justify-between text-[8.5pt] text-slate-700">
      <span>
        {student.name} | Kelas : {config.classLevel} | Semester : {config.activeSemester} |{' '}
        {config.schoolYear}
      </span>
      <span className="font-mono tabular-nums">Halaman : {pageNumber}</span>
    </div>
  );
}

function StudentReportCardPages({
  student,
  report,
  state,
  showWatermark,
}: ReportCardPagesProps) {
  const { school, config, subjects, classProfiles } = state;
  const classProfile = classProfiles[config.classLevel];
  const sem = config.activeSemester;
  const dateText = sem === 1 ? config.dateSem1 : config.dateSem2;
  const reportSubjects = getReportSubjectsForClass(
    subjects,
    config.classLevel,
    classProfile
  );
  const artBranchLabel = formatArtBranches(classProfile, classProfile.artBranch);
  const showKokurikuler =
    sem === 2 ||
    Boolean(
      report.kokurikulerPredicate?.trim() || report.kokurikulerDescription?.trim()
    );
  const showPhysicalTable = Boolean(report.health?.savedToReport || sem === 2);

  // Penomoran huruf dinamis halaman 2 agar selalu berurutan rapi
  let nextLetterCode = (showKokurikuler ? 'C' : 'B').charCodeAt(0);
  const nextSectionLetter = () => String.fromCharCode(nextLetterCode++);
  const secEkskul = nextSectionLetter();
  const secFisik = showPhysicalTable ? nextSectionLetter() : '';
  const secPrestasi = nextSectionLetter();
  const secPresensi = nextSectionLetter();
  const secCatatan = nextSectionLetter();
  const secTanggapan = nextSectionLetter();
  const secKeputusan = sem === 2 ? nextSectionLetter() : '';

  return (
    <>
      {/* HALAMAN 1: Akademik (+ Kokurikuler pada Semester 2) */}
      <article className="a4-sheet shadow-sm border border-slate-300 mx-auto">
        <ReportWatermark logoDataUrl={school.logoDataUrl} visible={showWatermark} />
        <div className="relative z-10">
          <ReportHeader student={student} state={state} />

          {/* A. Nilai Akademik */}
          <div className="mt-2">
            <div className="text-[9.5pt] font-bold text-slate-900 mb-1.5">
              A. Nilai Akademik dan Capaian Kompetensi
            </div>
            <table className="rapor-table">
              <thead>
                <tr>
                  <th style={{ width: '32px' }}>No</th>
                  <th style={{ width: '175px' }}>Mata Pelajaran</th>
                  <th style={{ width: '58px' }}>Nilai Akhir</th>
                  <th>Capaian Kompetensi</th>
                </tr>
              </thead>
              <tbody>
                {reportSubjects.map((subject, idx) => {
                  const g = report.grades?.[subject.code];
                  const displayName = getSubjectDisplayName(
                    subject,
                    student,
                    artBranchLabel
                  );
                  return (
                    <tr key={subject.code}>
                      <td className="text-center font-mono tabular-nums">{idx + 1}</td>
                      <td className="font-medium">{displayName}</td>
                      <td className="text-center font-mono tabular-nums font-bold">
                        {g?.score !== null && g?.score !== undefined ? g.score : '—'}
                      </td>
                      <td className="text-[8.8pt] leading-snug">
                        {g?.description?.trim() || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* B. Penilaian Kokurikuler */}
          {showKokurikuler && (
            <div className="mt-4">
              <div className="text-[9.5pt] font-bold text-slate-900 mb-1.5">
                B. Penilaian Kokurikuler
              </div>
              <table className="rapor-table">
                <thead>
                  <tr>
                    <th style={{ width: '165px' }}>Predikat Akhir</th>
                    <th>Deskripsi Capaian</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="text-center font-semibold">
                      {report.kokurikulerPredicate?.trim() || '—'}
                    </td>
                    <td className="text-[9pt] leading-snug">
                      {report.kokurikulerDescription?.trim() ||
                        'Belum ada deskripsi capaian kokurikuler.'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>

        <ReportFooter student={student} config={config} pageNumber={1} />
      </article>

      {/* HALAMAN 2: Ekskul, Prestasi, Kesehatan (Sem 2), Presensi, Catatan, Tanggapan, Keputusan (Sem 2), Pengesahan Tripartit */}
      <article className="a4-sheet shadow-sm border border-slate-300 mx-auto">
        <ReportWatermark logoDataUrl={school.logoDataUrl} visible={showWatermark} />
        <div className="relative z-10 space-y-3">
          <ReportHeader student={student} state={state} />

          {/* Ekstrakurikuler */}
          <div>
            <div className="text-[9.5pt] font-bold text-slate-900 mb-1">
              {secEkskul}. Kegiatan Ekstrakurikuler
            </div>
            <table className="rapor-table">
              <thead>
                <tr>
                  <th style={{ width: '32px' }}>No</th>
                  <th style={{ width: '195px' }}>Kegiatan Ekstrakurikuler</th>
                  <th style={{ width: '110px' }}>Predikat</th>
                  <th>Keterangan</th>
                </tr>
              </thead>
              <tbody>
                {report.extracurriculars.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center text-slate-500">
                      —
                    </td>
                  </tr>
                ) : (
                  report.extracurriculars.map((ek, i) => (
                    <tr key={ek.id}>
                      <td className="text-center font-mono tabular-nums">{i + 1}</td>
                      <td className="font-medium">{ek.activity}</td>
                      <td className="text-center">{getPredicateLabel(ek.predicate)}</td>
                      <td>{ek.notes || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pemantauan Aspek Fisik (Tepat di bawah Ekstrakurikuler, 3 kolom sesuai format PNG) */}
          {showPhysicalTable && (
            <div>
              <div className="text-[9.5pt] font-bold text-slate-900 mb-1">
                {secFisik}. Aspek Fisik
              </div>
              <table className="rapor-table">
                <thead>
                  <tr>
                    <th style={{ width: '36px' }}>No</th>
                    <th style={{ width: '215px' }}>Aspek Fisik</th>
                    <th>Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="text-center font-mono tabular-nums">1</td>
                    <td>Pendengaran</td>
                    <td>
                      {formatHealthReportNote(
                        report.health?.hearing,
                        report.health?.hearingNotes
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="text-center font-mono tabular-nums">2</td>
                    <td>Penglihatan</td>
                    <td>
                      {formatHealthReportNote(
                        report.health?.vision,
                        report.health?.visionNotes
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="text-center font-mono tabular-nums">3</td>
                    <td>Gigi</td>
                    <td>
                      {formatHealthReportNote(
                        report.health?.dental,
                        report.health?.dentalNotes
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {/* Prestasi */}
          <div>
            <div className="text-[9.5pt] font-bold text-slate-900 mb-1">
              {secPrestasi}. Aspek Prestasi Bakat dan Minat
            </div>
            <table className="rapor-table">
              <thead>
                <tr>
                  <th style={{ width: '32px' }}>No</th>
                  <th style={{ width: '130px' }}>Bidang Prestasi</th>
                  <th style={{ width: '110px' }}>Predikat</th>
                  <th>Keterangan</th>
                </tr>
              </thead>
              <tbody>
                {report.achievements.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center text-slate-500">
                      —
                    </td>
                  </tr>
                ) : (
                  report.achievements.map((pr, i) => (
                    <tr key={pr.id}>
                      <td className="text-center font-mono tabular-nums">{i + 1}</td>
                      <td className="font-medium">{pr.category}</td>
                      <td className="text-center">{getPredicateLabel(pr.predicate)}</td>
                      <td>{pr.description || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Presensi & Catatan Wali Kelas Grid */}
          <div className="grid grid-cols-12 gap-3">
            <div className="col-span-5">
              <div className="text-[9.5pt] font-bold text-slate-900 mb-1">
                {secPresensi}. Ketidakhadiran
              </div>
              <table className="rapor-table">
                <tbody>
                  <tr>
                    <td style={{ width: '65%' }}>Sakit (S)</td>
                    <td className="text-right font-mono tabular-nums">
                      {report.attendance.sick} hari
                    </td>
                  </tr>
                  <tr>
                    <td>Izin (I)</td>
                    <td className="text-right font-mono tabular-nums">
                      {report.attendance.permission} hari
                    </td>
                  </tr>
                  <tr>
                    <td>Tanpa Keterangan (Alpa)</td>
                    <td className="text-right font-mono tabular-nums">
                      {report.attendance.alpha} hari
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="col-span-7">
              <div className="text-[9.5pt] font-bold text-slate-900 mb-1">
                {secCatatan}. Catatan Wali Kelas
              </div>
              <div className="border border-slate-800 p-2 text-[8.8pt] leading-snug min-h-[76px]">
                {report.homeroomNote?.trim() || '—'}
              </div>
            </div>
          </div>

          {/* Tanggapan Orang Tua & Keputusan Kenaikan Kelas (Sem 2) */}
          <div className={sem === 2 ? 'grid grid-cols-12 gap-3' : ''}>
            <div className={sem === 2 ? 'col-span-7' : ''}>
              <div className="text-[9.5pt] font-bold text-slate-900 mb-1">
                {secTanggapan}. Tanggapan Orang Tua / Wali
              </div>
              <div className="border border-slate-800 p-2 min-h-[68px] flex flex-col justify-between">
                <div className="border-b border-dotted border-slate-400 h-4" />
                <div className="border-b border-dotted border-slate-400 h-4" />
                <div className="border-b border-dotted border-slate-400 h-4" />
              </div>
            </div>

            {sem === 2 && (
              <div className="col-span-5">
                <div className="text-[9.5pt] font-bold text-slate-900 mb-1">
                  {secKeputusan}. Keputusan Akhir Tahun
                </div>
                <div className="border-2 border-slate-900 p-2.5 min-h-[68px] bg-slate-50/75 flex flex-col justify-center">
                  <div className="text-[8.2pt] text-slate-600">
                    Berdasarkan pencapaian seluruh kompetensi, peserta didik dinyatakan:
                  </div>
                  <div className="text-[10pt] font-bold text-slate-900 mt-1">
                    {getPromotionLabel(report.promotion.status, config.classLevel)}
                  </div>
                  {report.promotion.customNote && (
                    <div className="text-[8pt] text-slate-700 mt-0.5">
                      {report.promotion.customNote}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Blok Pengesahan Tripartit */}
          <div className="pt-2 text-[9pt] leading-snug">
            <div className="grid grid-cols-2 gap-8">
              {/* Kiri: Orang Tua / Wali */}
              <div className="text-center">
                <div className="h-4" />
                <div>Mengetahui:</div>
                <div>Orang Tua / Wali Murid</div>
                <div className="h-12" />
                <div className="font-semibold underline">{student.parentName}</div>
              </div>

              {/* Kanan Atas: Tempat, Tanggal & Wali Kelas */}
              <div className="text-center">
                <div>
                  {school.city}, {dateText}
                </div>
                <div>Wali {classProfile.rombelName}</div>
                <div className="h-12" />
                <div className="font-semibold underline">
                  {classProfile.homeroomTeacherName}
                </div>
                <div className="text-[8pt] font-mono tabular-nums text-slate-700">
                  NIP. {classProfile.homeroomTeacherNip}
                </div>
              </div>
            </div>

            {/* Bawah Tengah: Kepala Sekolah */}
            <div className="mt-3 flex justify-center">
              <div className="text-center relative px-8">
                <div>Mengetahui:</div>
                <div>Kepala {school.name}</div>
                <div className="h-12" />
                <div className="font-semibold underline">{school.principalName}</div>
                <div className="text-[8pt] font-mono tabular-nums text-slate-700">
                  NIP. {school.principalNip}
                </div>
              </div>
            </div>
          </div>
        </div>

        <ReportFooter student={student} config={config} pageNumber={2} />
      </article>
    </>
  );
}

export function ReportPrintView({
  state,
  activeUser,
  selectedStudentId,
  onSelectStudentId,
  onUpdateConfig,
  onSaveReportArchiveLink,
  onDeleteReportArchiveLink,
}: ReportPrintViewProps) {
  const [printMode, setPrintMode] = useState<'single' | 'batch'>('single');
  const [showWatermark, setShowWatermark] = useState(true);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');

  const isWaliKelas = activeUser.role === 'wali_kelas';
  const isAdminSekolah = activeUser.role === 'admin_kepsek';

  // Kotak Simpan Link Rapor khusus Guru Kelas (Google Drive + penyimpanan lain)
  const linkCardRef = useRef<HTMLDivElement | null>(null);
  const [linkProvider, setLinkProvider] = useState<CloudStorageProvider>('Google Drive');
  const [linkUrlDraft, setLinkUrlDraft] = useState('');
  const [linkLabelDraft, setLinkLabelDraft] = useState('');
  const [linkError, setLinkError] = useState('');
  const [linkSavedFeedback, setLinkSavedFeedback] = useState('');
  const [copiedArchiveId, setCopiedArchiveId] = useState<string | null>(null);

  // Kotak Simpan Modal (untuk peran lain atau akses cepat)
  const [showDriveModal, setShowDriveModal] = useState(false);
  const [driveUrlDraft, setDriveUrlDraft] = useState(
    state.config.googleDriveReportUrl ?? ''
  );
  const [driveError, setDriveError] = useState('');
  const [driveSavedFeedback, setDriveSavedFeedback] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const savedDriveUrl = parseSafeHttpUrl(state.config.googleDriveReportUrl ?? '');
  const allArchiveLinks = state.reportArchiveLinks ?? [];
  const currentContextArchiveLinks = allArchiveLinks.filter(
    (item) =>
      item.schoolYear === state.config.schoolYear &&
      item.semester === state.config.activeSemester &&
      item.classLevel === state.config.classLevel
  );

  const activeStudents = state.students.filter(
    (s) =>
      s.classLevel === state.config.classLevel &&
      s.placementStatus !== 'Mutasi Keluar'
  );
  const currentStudent =
    activeStudents.find((s) => s.id === selectedStudentId) ?? activeStudents[0];
  const semReports = state.reports[state.config.activeSemester] ?? {};
  const classProfile = state.classProfiles[state.config.classLevel];

  const studentsToRender =
    printMode === 'batch'
      ? activeStudents
      : currentStudent
        ? [currentStudent]
        : [];

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadReport = async () => {
    if (studentsToRender.length === 0) return;
    setIsDownloading(true);
    setDownloadError('');
    try {
      await downloadStudentReportWord(studentsToRender, state);
    } catch (err) {
      setDownloadError(
        err instanceof Error
          ? err.message
          : 'Gagal menyiapkan berkas unduhan rapor.'
      );
    } finally {
      setIsDownloading(false);
    }
  };

  const handleOpenDriveModal = () => {
    if (isWaliKelas && linkCardRef.current) {
      linkCardRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setDriveUrlDraft(state.config.googleDriveReportUrl ?? '');
    setDriveError('');
    setDriveSavedFeedback('');
    setCopiedLink(false);
    setShowDriveModal(true);
  };

  const handleSaveTeacherReportLink = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = linkUrlDraft.trim();
    if (!raw) {
      setLinkError(
        'Masukkan tautan penyimpanan file rapor terlebih dahulu (contoh: https://drive.google.com/drive/folders/...).'
      );
      return;
    }

    const safeUrl = parseSafeHttpUrl(raw);
    if (!safeUrl) {
      setLinkError(
        'Format tautan tidak valid. Pastikan diawali https:// (misal https://drive.google.com/drive/folders/...).'
      );
      return;
    }

    onSaveReportArchiveLink({
      schoolYear: state.config.schoolYear,
      semester: state.config.activeSemester,
      classLevel: state.config.classLevel,
      rombelName: classProfile.rombelName,
      provider: linkProvider,
      url: safeUrl,
      label: linkLabelDraft.trim() || undefined,
    });

    setLinkUrlDraft('');
    setLinkLabelDraft('');
    setLinkError('');
    setLinkSavedFeedback(
      `Link rapor (${linkProvider}) untuk ${classProfile.rombelName} Semester ${state.config.activeSemester} (${state.config.schoolYear}) berhasil disimpan dan kini dapat diakses oleh Admin Sekolah melalui Filter Link Unduh Rapor.`
    );
  };

  const handleCopyArchiveLink = async (id: string, urlToCopy: string) => {
    try {
      await navigator.clipboard.writeText(urlToCopy);
      setCopiedArchiveId(id);
      setTimeout(
        () => setCopiedArchiveId((prev) => (prev === id ? null : prev)),
        2000
      );
    } catch {
      setCopiedArchiveId(null);
    }
  };

  const handleSaveDriveLink = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = driveUrlDraft.trim();
    if (!raw) {
      onUpdateConfig({ googleDriveReportUrl: '' });
      setDriveError('');
      setDriveSavedFeedback('Tautan Google Drive berhasil dikosongkan.');
      return;
    }

    const safeUrl = parseSafeHttpUrl(raw);
    if (!safeUrl) {
      setDriveError(
        'Format tautan tidak valid. Masukkan tautan lengkap seperti https://drive.google.com/drive/folders/...'
      );
      return;
    }

    onUpdateConfig({ googleDriveReportUrl: safeUrl });
    setDriveUrlDraft(safeUrl);
    setDriveError('');
    setDriveSavedFeedback(
      'Link Google Drive penyimpanan rapor berhasil disimpan.'
    );
  };

  const handleCopyDriveLink = async (urlToCopy: string) => {
    try {
      await navigator.clipboard.writeText(urlToCopy);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  if (activeStudents.length === 0) {
    return (
      <div className="space-y-6">
        {isAdminSekolah && (
          <AdminReportLinkFilterPanel
            links={allArchiveLinks}
            currentSchoolYear={state.config.schoolYear}
            currentSemester={state.config.activeSemester}
            onDeleteLink={onDeleteReportArchiveLink}
          />
        )}
        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center text-sm text-slate-600">
          Belum ada peserta didik aktif di {classProfile.rombelName} untuk dicetak.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Control Toolbar (Hidden on Print) */}
      <div className="no-print space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Cetak Rapor A4 — {classProfile.rombelName} · Semester{' '}
              {state.config.activeSemester}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Wali Kelas: {classProfile.homeroomTeacherName}. Cetak ke PDF A4, unduh berkas rapor,
              atau simpan ke folder Google Drive penyimpanan rapor.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadReport}
              disabled={isDownloading}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#0F4C4C] bg-white border border-[#0F4C4C] rounded-lg hover:bg-[#0F4C4C]/5 disabled:opacity-60 whitespace-nowrap transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>
                {isDownloading
                  ? 'Menyiapkan...'
                  : printMode === 'batch'
                    ? `Unduh Rapor (${activeStudents.length} Siswa)`
                    : 'Unduh Rapor'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleOpenDriveModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 whitespace-nowrap transition-colors"
              title="Simpan dan atur tautan Google Drive penyimpanan file rapor"
            >
              <Save className="w-4 h-4" />
              <span>Simpan</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#0F4C4C] rounded-lg hover:bg-[#0B3B3B] whitespace-nowrap transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>
                {printMode === 'batch'
                  ? `Cetak / PDF ${classProfile.rombelName} (${activeStudents.length} Siswa)`
                  : 'Cetak / Simpan PDF A4'}
              </span>
            </button>
          </div>
        </div>

        {downloadError && (
          <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 flex items-center justify-between gap-3">
            <span>{downloadError}</span>
            <button
              type="button"
              onClick={() => setDownloadError('')}
              className="text-red-700 hover:text-red-900"
              aria-label="Tutup pesan kesalahan"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* KHUSUS AKUN GURU KELAS (WALI KELAS): KOTAK SIMPAN LINK RAPOR */}
        {isWaliKelas && (
          <div
            ref={linkCardRef}
            className="bg-white border border-emerald-200 rounded-xl overflow-hidden shadow-xs"
          >
            <div className="px-5 py-4 bg-emerald-50/70 border-b border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <div className="p-2 rounded-lg bg-emerald-100 text-emerald-800 shrink-0 mt-0.5">
                  <Link2 className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold text-emerald-950">
                      Simpan Link Rapor
                    </h2>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-white border border-emerald-200 text-emerald-800">
                      {classProfile.rombelName} · Semester {state.config.activeSemester} ·{' '}
                      {state.config.schoolYear}
                    </span>
                  </div>
                  <p className="text-xs text-emerald-900/80 mt-0.5">
                    Simpan tautan <strong>Google Drive</strong> maupun link penyimpanan awan lain
                    (OneDrive, Dropbox, Mega, MediaFire, dll) yang berisi file rapor seluruh siswa.
                    Link yang disimpan otomatis dapat dicari dan diunduh oleh{' '}
                    <strong>Admin Sekolah</strong> melalui <strong>Filter Link Unduh Rapor</strong>.
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={handleSaveTeacherReportLink} className="p-5 space-y-4">
              {linkError && (
                <div className="px-3.5 py-2.5 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-md flex items-center justify-between gap-2">
                  <span>{linkError}</span>
                  <button
                    type="button"
                    onClick={() => setLinkError('')}
                    className="text-red-600 hover:text-red-800"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {linkSavedFeedback && (
                <div className="px-3.5 py-2.5 text-xs font-medium text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-md flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>{linkSavedFeedback}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLinkSavedFeedback('')}
                    className="text-emerald-700 hover:text-emerald-900"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                <div className="md:col-span-3">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Sumber Penyimpanan
                  </label>
                  <select
                    value={linkProvider}
                    onChange={(e) =>
                      setLinkProvider(e.target.value as CloudStorageProvider)
                    }
                    className="w-full px-3 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                  >
                    {STORAGE_PROVIDERS.map((prov) => (
                      <option key={prov} value={prov}>
                        {prov}
                        {prov === 'Google Drive' ? ' (Utama)' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-5">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Link Penyimpanan File Rapor (Google Drive / Lainnya)
                  </label>
                  <input
                    type="text"
                    inputMode="url"
                    value={linkUrlDraft}
                    onChange={(e) => {
                      const val = e.target.value;
                      setLinkUrlDraft(val);
                      const detected = detectStorageProvider(val);
                      if (detected) setLinkProvider(detected);
                      if (linkError) setLinkError('');
                      if (linkSavedFeedback) setLinkSavedFeedback('');
                    }}
                    placeholder="https://drive.google.com/drive/folders/..."
                    className="w-full px-3 py-2 text-xs font-mono text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Keterangan (Opsional)
                  </label>
                  <input
                    type="text"
                    value={linkLabelDraft}
                    onChange={(e) => setLinkLabelDraft(e.target.value)}
                    placeholder="Contoh: Arsip PDF 28 Siswa"
                    className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                  />
                </div>

                <div className="md:col-span-2">
                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C4C] hover:bg-[#0B3B3B] rounded-lg whitespace-nowrap transition-colors"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Simpan Link Rapor</span>
                  </button>
                </div>
              </div>
            </form>

            {currentContextArchiveLinks.length > 0 && (
              <div className="px-5 pb-5 pt-1 border-t border-slate-100 space-y-2">
                <div className="text-[11px] font-semibold text-slate-600 pt-3">
                  Link Tersimpan untuk {classProfile.rombelName} · Semester{' '}
                  {state.config.activeSemester} ({state.config.schoolYear}):
                </div>
                <div className="space-y-2">
                  {currentContextArchiveLinks.map((item) => {
                    const safeUrl = parseSafeHttpUrl(item.url);
                    return (
                      <div
                        key={item.id}
                        className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded ${
                                item.provider === 'Google Drive'
                                  ? 'bg-emerald-100 text-emerald-900'
                                  : 'bg-slate-200 text-slate-800'
                              }`}
                            >
                              {item.provider}
                            </span>
                            {item.label && (
                              <span className="font-medium text-slate-800">{item.label}</span>
                            )}
                          </div>
                          <div className="truncate font-mono text-[11px] text-slate-600">
                            {item.url}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {safeUrl && (
                            <a
                              href={safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 font-semibold text-white bg-[#0F4C4C] hover:bg-[#0B3B3B] rounded-md whitespace-nowrap"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>Buka Link</span>
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleCopyArchiveLink(item.id, item.url)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
                          >
                            {copiedArchiveId === item.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-700" />
                                <span>Tersalin</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Salin</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteReportArchiveLink(item.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded-md"
                            title="Hapus link rapor ini"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* KHUSUS AKUN ADMIN SEKOLAH: FILTER LINK UNDUH RAPOR DARI GURU KELAS */}
        {isAdminSekolah && (
          <AdminReportLinkFilterPanel
            links={allArchiveLinks}
            currentSchoolYear={state.config.schoolYear}
            currentSemester={state.config.activeSemester}
            onDeleteLink={onDeleteReportArchiveLink}
          />
        )}

        {!isWaliKelas && savedDriveUrl && (
          <div className="px-4 py-3 bg-[#E9F3F2] border border-[#0F4C4C]/20 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <FolderOpen className="w-4 h-4 text-[#0F4C4C] shrink-0" />
              <span className="font-semibold text-[#0C3838] shrink-0">
                Google Drive Rapor:
              </span>
              <span className="truncate font-mono text-slate-700">
                {savedDriveUrl}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={savedDriveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 font-semibold text-white bg-[#0F4C4C] hover:bg-[#0B3B3B] rounded-md transition-colors whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Buka Google Drive</span>
              </a>
              <button
                type="button"
                onClick={handleOpenDriveModal}
                className="px-2.5 py-1.5 font-medium text-[#0F4C4C] bg-white border border-[#0F4C4C]/30 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
              >
                Ubah Link
              </button>
            </div>
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setPrintMode('single')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                  printMode === 'single'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Per Siswa (2 Halaman)
              </button>
              <button
                type="button"
                onClick={() => setPrintMode('batch')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                  printMode === 'batch'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Kolektif {classProfile.rombelName} ({activeStudents.length * 2} Halaman)
              </button>
            </div>

            {printMode === 'single' && currentStudent && (
              <select
                value={currentStudent.id}
                onChange={(e) => onSelectStudentId(e.target.value)}
                className="px-3 py-1.5 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-md"
              >
                {activeStudents.map((s, i) => (
                  <option key={s.id} value={s.id}>
                    {i + 1}. {s.name} (NISN {s.nisn})
                  </option>
                ))}
              </select>
            )}
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={showWatermark}
              onChange={(e) => setShowWatermark(e.target.checked)}
              className="rounded border-slate-300 text-[#0F4C4C]"
            />
            <span>Tampilkan Watermark Logo Resmi Rapor di Semua Halaman</span>
          </label>
        </div>
      </div>

      {/* Modal Kotak Simpan Link Google Drive Penyimpanan File Rapor */}
      {showDriveModal && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <FolderOpen className="w-5 h-5 text-[#0F4C4C]" />
                <h2 className="text-base font-semibold text-slate-900">
                  Simpan Link Google Drive Penyimpanan Rapor
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowDriveModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-md"
                aria-label="Tutup jendela simpan link Google Drive"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDriveLink} className="p-6 space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Masukkan tautan folder Google Drive tempat penyimpanan arsip file rapor{' '}
                <strong className="text-slate-800">
                  {state.school.name} (Tahun Pelajaran {state.config.schoolYear})
                </strong>
                . Setelah disimpan, Anda dapat mengunduh file rapor lalu langsung membuka folder
                Google Drive untuk mengunggah arsip rapor.
              </p>

              {driveError && (
                <div className="px-3.5 py-2.5 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-md">
                  {driveError}
                </div>
              )}

              {driveSavedFeedback && (
                <div className="px-3.5 py-2.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md flex items-center gap-2">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{driveSavedFeedback}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="google-drive-report-url"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Link Folder Google Drive Penyimpanan File Rapor
                </label>
                <input
                  id="google-drive-report-url"
                  type="text"
                  inputMode="url"
                  value={driveUrlDraft}
                  onChange={(e) => {
                    setDriveUrlDraft(e.target.value);
                    if (driveError) setDriveError('');
                    if (driveSavedFeedback) setDriveSavedFeedback('');
                  }}
                  placeholder="https://drive.google.com/drive/folders/..."
                  className="w-full px-3 py-2.5 text-sm font-mono text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                />
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Tempelkan link folder Google Drive sekolah atau wali kelas (contoh:{' '}
                  <span className="font-mono">https://drive.google.com/drive/folders/1AbC...</span>
                  ).
                </p>
              </div>

              {parseSafeHttpUrl(driveUrlDraft) && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <a
                    href={parseSafeHttpUrl(driveUrlDraft)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F4C4C] bg-[#E9F3F2] hover:bg-[#d8ebe9] rounded-md transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Buka Folder Google Drive</span>
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyDriveLink(parseSafeHttpUrl(driveUrlDraft)!)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                        <span>Link Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Salin Link</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadReport}
                    disabled={isDownloading}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isDownloading ? 'Menyiapkan...' : 'Unduh File Rapor'}</span>
                  </button>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowDriveModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C4C] rounded-lg hover:bg-[#0B3B3B]"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Simpan Link Google Drive</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* A4 Preview & Print Container */}
      <div className="print-only-container overflow-x-auto pb-8">
        <div className="space-y-8 print:space-y-0 min-w-[210mm]">
          {studentsToRender.map((student) => {
            const report = semReports[student.id];
            if (!report) return null;
            return (
              <StudentReportCardPages
                key={student.id}
                student={student}
                report={report}
                state={state}
                showWatermark={showWatermark}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
