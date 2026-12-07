import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Packer,
  PageNumber,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import {
  AcademicConfig,
  ClassProfile,
  SchoolProfile,
  Student,
  StudentSemesterReport,
  SubjectCode,
  SubjectDefinition,
} from '../types/rapor';
import {
  computeFinalScoreFromComponents,
  computeGradePredicate,
  getPhaseForClass,
} from './raporHelpers';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export const MAX_GENERATE_STUDENTS = 30;

export interface ParsedNaGradeEntry {
  studentId: string;
  studentName: string;
  subjectCode: SubjectCode;
  subjectName: string;
  formativeScore?: number | null;
  ptsScore?: number | null;
  pasScore?: number | null;
  score: number | null;
  predicate?: string;
  masteredTpText?: string;
  guidanceTpText?: string;
  description?: string;
  sourceDetail: string;
}

export interface StagedNaRow {
  rowId: string;
  rowNumber: number;
  fileNis: string;
  fileStudentName: string;
  mappedStudentId: string; // '' jika belum dicocokkan ke siswa kelas
  matchStatus: 'auto_nis' | 'auto_name' | 'unmatched';
  subjectCode: SubjectCode;
  subjectName: string;
  formativeScore: number | null;
  ptsScore: number | null;
  pasScore: number | null;
  score: number | null;
  predicate: string;
  masteredTpText?: string;
  guidanceTpText?: string;
  description: string;
  sourceDetail: string;
}

export interface ParsedNaUpload {
  fileName: string;
  fileSizeBytes: number;
  fileFormat: 'Word' | 'PDF' | 'Excel';
  uploadedAt: string;
  scope: SubjectCode | 'all';
  rows: StagedNaRow[];
  matchedSubjectCodes: SubjectCode[];
  warnings: string[];
  hasBeenGenerated?: boolean;
}

export interface DownloadNaWordOptions {
  students: Student[];
  reports: Record<string, StudentSemesterReport>;
  school: SchoolProfile;
  config: AcademicConfig;
  classProfile: ClassProfile;
  phaseSubjects: SubjectDefinition[];
  targetSubject?: SubjectDefinition;
}

const SUBJECT_HEADER_ALIASES: Record<string, string[]> = {
  agama: [
    'pendidikan agama',
    'pend agama',
    'agama',
    'pabp',
    'pai',
    'pak',
    'budi pekerti',
  ],
  pancasila: [
    'pendidikan pancasila',
    'pend pancasila',
    'pancasila',
    'ppkn',
    'pkn',
  ],
  bahasa_indonesia: [
    'bahasa indonesia',
    'b indonesia',
    'b. indonesia',
    'b.indo',
    'bindo',
    'bi',
    'indonesia',
  ],
  matematika: ['matematika', 'mtk', 'mat'],
  ipas: [
    'ilmu pengetahuan alam dan sosial',
    'ipas',
    'ipa dan ips',
    'ipa',
    'ips',
  ],
  pjok: [
    'pendidikan jasmani',
    'pjok',
    'penjas',
    'penjaskes',
    'olahraga',
  ],
  seni_budaya: [
    'seni dan budaya',
    'seni budaya',
    'sbdp',
    'sbk',
    'seni rupa',
    'seni musik',
    'seni tari',
    'seni teater',
    'seni',
  ],
  bahasa_inggris: [
    'bahasa inggris',
    'b inggris',
    'b. inggris',
    'b.ing',
    'bing',
    'english',
    'inggris',
  ],
  koding_ka: [
    'koding dan kecerdasan artifisial',
    'koding',
    'kecerdasan artifisial',
    'coding',
    'informatika',
    'ka',
  ],
  muatan_lokal: [
    'muatan lokal',
    'mulok',
    'bahasa daerah',
    'budaya daerah',
  ],
};

function normalizeText(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeDigits(value: unknown): string {
  return String(value ?? '').replace(/\D/g, '');
}

function stripLeadingZeros(digits: string): string {
  return digits.replace(/^0+/, '');
}

function parseNumericScore(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') {
    if (Number.isNaN(value) || !Number.isFinite(value)) return null;
    if (value < 0 || value > 100) return null;
    return Math.round(value);
  }
  const raw = String(value).trim();
  if (!raw || raw === '-' || raw === '—' || raw === '–') return null;

  const cleaned = raw.replace(',', '.').replace(/%$/, '').trim();
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  if (Number.isNaN(num) || !Number.isFinite(num)) return null;
  if (num < 0 || num > 100) return null;
  return Math.round(num);
}

/**
 * Separates an embedded NISN/NIS number (and optional leading row number)
 * from a combined "Nama Peserta Didik" cell
 * (such as "A'aron Kharisma Bamae\n3170622961" or "1 A'aron Kharisma Bamae" in Rekap Nilai Akhir format).
 */
function splitEmbeddedNisFromName(
  rawNameCell: string,
  explicitNis: string,
  explicitNisn: string
): { cleanName: string; nis: string; nisn: string } {
  let cleanName = rawNameCell.replace(/\s+/g, ' ').trim();
  let nis = explicitNis.trim();
  let nisn = explicitNisn.trim();

  // Strip accidental leading row number if "No" and "Nama" merged in PDF (e.g. "1 A'aron ...")
  const leadingNoMatch = cleanName.match(/^\d{1,3}[.)]?\s+([A-Za-zÀ-ÿ].*)$/);
  if (leadingNoMatch) {
    cleanName = leadingNoMatch[1].trim();
  }

  // Check for trailing or embedded 7-12 digit student ID token (e.g. "A'aron Kharisma Bamae 3170622961")
  const trailingIdMatch = cleanName.match(/^(.*?)\s+(\d{7,12})$/);
  if (trailingIdMatch) {
    cleanName = trailingIdMatch[1].trim();
    const idDigits = trailingIdMatch[2];
    if (!nisn && idDigits.length >= 8) {
      nisn = idDigits;
    } else if (!nis) {
      nis = idDigits;
    }
  } else {
    // Also handle case where NIS/NISN appears inside parentheses or after "NISN:"
    const labeledMatch = cleanName.match(
      /^(.*?)\s*\(?\s*(?:nisn|nis)\s*[:./-]?\s*(\d{4,12})\s*\)?\s*$/i
    );
    if (labeledMatch) {
      cleanName = labeledMatch[1].trim();
      if (!nisn && labeledMatch[2].length >= 8) {
        nisn = labeledMatch[2];
      } else if (!nis) {
        nis = labeledMatch[2];
      }
    }
  }

  // Clean trailing punctuation left behind if NIS/NISN was stripped or empty (e.g. "Budi -")
  cleanName = cleanName.replace(/[\s\-–—/|:]+$/, '').trim();

  return { cleanName, nis, nisn };
}

function isNameHeader(norm: string): boolean {
  if (!norm) return false;
  if (
    norm.includes('sekolah') ||
    norm.includes('satuan pendidikan') ||
    norm.includes('mata pelajaran') ||
    norm.includes('mapel') ||
    norm.includes('guru') ||
    norm.includes('wali') ||
    norm.includes('kepala') ||
    norm.includes('orang tua')
  ) {
    return false;
  }
  return (
    norm === 'nama' ||
    norm === 'nama siswa' ||
    norm === 'nama peserta didik' ||
    norm === 'namapesertadidik' ||
    norm === 'nama lengkap' ||
    norm === 'nama murid' ||
    norm === 'peserta didik' ||
    norm === 'pesertadidik' ||
    norm === 'siswa' ||
    norm === 'murid' ||
    norm === 'identitas siswa' ||
    norm.startsWith('nama peserta') ||
    norm.startsWith('nama siswa') ||
    norm.includes('nama peserta') ||
    norm.includes('nama siswa') ||
    norm.includes('nama lengkap') ||
    norm.includes('nama murid') ||
    norm.includes('peserta didik') ||
    /\bnama\b/.test(norm)
  );
}

function isNisnHeader(norm: string): boolean {
  return norm === 'nisn' || norm.includes('nisn');
}

function isNisHeader(norm: string): boolean {
  return (
    norm === 'nis' ||
    norm === 'nipd' ||
    norm === 'nis lokal' ||
    norm === 'no induk' ||
    norm === 'nomor induk' ||
    norm === 'nomor induk siswa' ||
    norm === 'nomorinduksiswa' ||
    norm.includes('nomor induk') ||
    norm.includes('no induk') ||
    norm.includes('induk siswa')
  );
}

function isDirectNaHeader(norm: string): boolean {
  return (
    norm === 'na' ||
    norm === 'nilai akhir' ||
    norm === 'nilai akhir na' ||
    norm === 'nilaiakhirna' ||
    norm === 'nilaiakhir' ||
    norm === 'nilai rapor' ||
    norm === 'nr' ||
    norm === 'nilai' ||
    norm === 'nilai akhir rapor' ||
    norm === 'akhir' ||
    norm === 'skor akhir' ||
    norm === 'score' ||
    norm.includes('nilai akhir') ||
    norm.includes('nilai rapor')
  );
}

function isRataFormatifHeader(norm: string): boolean {
  if (!norm) return false;
  if (norm.includes('per elemen') || norm === 'asesmen formatif') return false;
  return (
    norm === 'rata2 formatif' ||
    norm === 'rata 2 formatif' ||
    norm === 'rata2formatif' ||
    norm === 'rata rata formatif' ||
    norm === 'nilai rata rata formatif' ||
    norm === 'rerata formatif' ||
    norm === 'formatif' ||
    norm === 'nf' ||
    norm === 'na formatif' ||
    norm.includes('rata2 formatif') ||
    norm.includes('rata 2 formatif') ||
    norm.includes('rata rata formatif') ||
    norm.includes('rerata formatif') ||
    norm.includes('nilai formatif') ||
    (norm.includes('formatif') && !norm.includes('elemen'))
  );
}

function isPtsHeader(norm: string): boolean {
  return (
    norm === 'pts' ||
    norm === 'sts' ||
    norm === 'uts' ||
    norm === 'nilai pts' ||
    norm === 'nilai sts' ||
    norm === 'asesmen pts' ||
    norm === 'asesmenpts' ||
    norm.includes('asesmen pts') ||
    norm.includes('nilai pts') ||
    norm.includes('nilai sts') ||
    norm.includes('sumatif pts') ||
    norm.includes('tengah semester') ||
    /\bpts\b/.test(norm) ||
    /\bsts\b/.test(norm)
  );
}

function isPasHeader(norm: string): boolean {
  return (
    norm === 'pas' ||
    norm === 'sas' ||
    norm === 'uas' ||
    norm === 'nilai pas' ||
    norm === 'nilai sas' ||
    norm === 'asesmen pas' ||
    norm === 'asesmenpas' ||
    norm.includes('asesmen pas') ||
    norm.includes('nilai pas') ||
    norm.includes('nilai sas') ||
    norm.includes('sumatif pas') ||
    norm.includes('akhir semester') ||
    /\bpas\b/.test(norm) ||
    /\bsas\b/.test(norm)
  );
}

function isElemenHeader(norm: string): boolean {
  return /\belemen\s*\d+/.test(norm) || /^el\s*\d+/.test(norm);
}

function isPredicateHeader(norm: string): boolean {
  return (
    norm === 'predikat' ||
    norm === 'pred' ||
    norm === 'grade' ||
    norm === 'nilai huruf' ||
    norm.includes('predikat')
  );
}

function normalizePredicateText(raw: string, fallbackScore: number | null): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-' || trimmed === '—' || trimmed === '–') {
    return computeGradePredicate(fallbackScore);
  }
  const upper = trimmed.toUpperCase();
  if (upper === 'A') return 'A (Sangat Baik)';
  if (upper === 'B') return 'B (Baik)';
  if (upper === 'C') return 'C (Cukup)';
  if (upper === 'D') return 'D (Perlu Bimbingan)';
  return trimmed;
}

function isMasteredTpHeader(norm: string): boolean {
  return (
    norm === 'tp tercapai' ||
    norm === 'tp tertinggi' ||
    norm === 'tp baik' ||
    norm === 'tp sangat baik' ||
    norm === 'tujuan pembelajaran tercapai' ||
    norm === 'tp dikuasai' ||
    norm.includes('tp tercapai') ||
    norm.includes('tp tertinggi') ||
    norm.includes('tp sangat baik') ||
    norm.includes('tujuan pembelajaran tercapai')
  );
}

function isGuidanceTpHeader(norm: string): boolean {
  return (
    norm === 'tp perlu bimbingan' ||
    norm === 'tp bimbingan' ||
    norm === 'tp terendah' ||
    norm === 'tp penguatan' ||
    norm === 'tujuan pembelajaran bimbingan' ||
    norm === 'tujuan pembelajaran perlu bimbingan' ||
    norm.includes('perlu bimbingan') ||
    norm.includes('tp bimbingan') ||
    norm.includes('tp terendah') ||
    norm.includes('tp penguatan')
  );
}

function isDescriptionHeader(norm: string): boolean {
  return (
    norm === 'deskripsi' ||
    norm === 'deskripsi capaian' ||
    norm === 'deskripsi capaian kompetensi' ||
    norm === 'capaian kompetensi' ||
    norm === 'capaiankompetensi' ||
    norm === 'capaian' ||
    norm === 'kompetensi' ||
    norm === 'narasi' ||
    norm === 'keterangan' ||
    norm.includes('deskripsi') ||
    norm.includes('capaian') ||
    norm.includes('kompetensi')
  );
}

function isAssessmentComponentHeader(norm: string): boolean {
  if (!norm) return false;
  if (
    norm === 'no' ||
    norm === 'nomor' ||
    norm === 'l p' ||
    norm === 'jk' ||
    norm === 'jenis kelamin' ||
    norm === 'kelas' ||
    norm === 'agama' ||
    norm === 'predikat' ||
    norm === 'keterangan'
  ) {
    return false;
  }
  return (
    /^tp\s*\d+/.test(norm) ||
    /^lm\s*\d+/.test(norm) ||
    isElemenHeader(norm) ||
    isRataFormatifHeader(norm) ||
    isPtsHeader(norm) ||
    isPasHeader(norm) ||
    /^sumatif/.test(norm) ||
    /^formatif/.test(norm) ||
    /^uh\s*\d*/.test(norm) ||
    /^ph\s*\d*/.test(norm) ||
    /^tugas\s*\d*/.test(norm) ||
    norm.includes('sumatif') ||
    norm.includes('formatif') ||
    norm.includes('lingkup materi')
  );
}

function matchSubjectHeader(
  normHeader: string,
  allowedSubjects: SubjectDefinition[]
): SubjectDefinition | null {
  if (
    !normHeader ||
    isNameHeader(normHeader) ||
    isNisnHeader(normHeader) ||
    isNisHeader(normHeader) ||
    isMasteredTpHeader(normHeader) ||
    isGuidanceTpHeader(normHeader) ||
    isDescriptionHeader(normHeader) ||
    isPredicateHeader(normHeader)
  ) {
    return null;
  }

  for (const subj of allowedSubjects) {
    const aliases = SUBJECT_HEADER_ALIASES[subj.code] ?? [];
    const normName = normalizeText(subj.name);
    const normShort = normalizeText(subj.shortName);
    if (normHeader === normName || normHeader === normShort) {
      return subj;
    }
    for (const alias of aliases) {
      if (normHeader === alias || normHeader.includes(alias)) {
        if (alias.length <= 2 && normHeader !== alias) continue;
        return subj;
      }
    }
  }
  return null;
}

/**
 * Simple normalized edit-distance similarity (0..1) to tolerate minor spelling
 * differences (e.g., "A'aron" vs "Aaron", "Frenly" vs "Frensly").
 */
function stringSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const m = a.length;
  const n = b.length;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);

  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return 1 - dp[n] / Math.max(m, n);
}

/**
 * Matches an uploaded row to a student in the class.
 * Works cleanly even when Nomor Induk Siswa (NIS / NISN) is empty or missing —
 * matching by Name first if NIS is absent, and marking matched rows as synced (green).
 */
function matchStudentWithStatus(
  rowNisn: string,
  rowNis: string,
  rowName: string,
  students: Student[]
): { student: Student | null; matchStatus: 'auto_nis' | 'auto_name' | 'unmatched' } {
  // 1. Match by NISN if provided
  const cleanNisn = normalizeDigits(rowNisn);
  if (cleanNisn.length >= 6) {
    const stripped = stripLeadingZeros(cleanNisn);
    const byNisn = students.find((s) => {
      const sn = normalizeDigits(s.nisn);
      return (
        sn === cleanNisn ||
        (stripped.length >= 6 && stripLeadingZeros(sn) === stripped)
      );
    });
    if (byNisn) return { student: byNisn, matchStatus: 'auto_nis' };
  }

  // 2. Match by NIS if provided
  const cleanNisText = normalizeText(rowNis);
  const cleanNisDigits = normalizeDigits(rowNis);
  if (cleanNisText) {
    const strippedNis = stripLeadingZeros(cleanNisDigits);
    const byNis = students.find((s) => {
      if (normalizeText(s.nis) === cleanNisText) return true;
      const sNisDigits = normalizeDigits(s.nis);
      if (strippedNis && sNisDigits && stripLeadingZeros(sNisDigits) === strippedNis) {
        return true;
      }
      const sNisnDigits = normalizeDigits(s.nisn);
      if (
        cleanNisDigits.length >= 6 &&
        (sNisnDigits === cleanNisDigits ||
          stripLeadingZeros(sNisnDigits) === strippedNis)
      ) {
        return true;
      }
      return false;
    });
    if (byNis) return { student: byNis, matchStatus: 'auto_nis' };
  }

  // 3. Match by Name (works fully even when NIS/NISN is empty!)
  const cleanName = normalizeText(rowName);
  if (!cleanName) return { student: null, matchStatus: 'unmatched' };

  // 3a. Exact normalized name (apostrophe & punctuation insensitive)
  const exact = students.find((s) => normalizeText(s.name) === cleanName);
  if (exact) return { student: exact, matchStatus: 'auto_name' };

  // 3b. Unambiguous contains match
  const partialMatches = students.filter((s) => {
    const sn = normalizeText(s.name);
    return sn.includes(cleanName) || cleanName.includes(sn);
  });
  if (partialMatches.length === 1) {
    return { student: partialMatches[0], matchStatus: 'auto_name' };
  }

  // 3c. Token overlap match
  const tokens = cleanName.split(' ').filter((t) => t.length >= 2);
  if (tokens.length >= 1) {
    const scored = students
      .map((s) => {
        const stuTokens = normalizeText(s.name).split(' ');
        const hits = tokens.filter((t) => stuTokens.includes(t)).length;
        return { student: s, hits };
      })
      .filter((x) => x.hits >= (tokens.length >= 2 ? 2 : 1))
      .sort((a, b) => b.hits - a.hits);

    if (
      scored.length === 1 ||
      (scored.length > 1 && scored[0].hits > scored[1].hits)
    ) {
      return { student: scored[0].student, matchStatus: 'auto_name' };
    }

    // 3d. Single distinctive token (>= 4 chars) matching uniquely
    const longTokens = tokens.filter((t) => t.length >= 4);
    if (longTokens.length > 0) {
      const singleScored = students
        .map((s) => {
          const stuTokens = normalizeText(s.name).split(' ');
          const hits = longTokens.filter((t) => stuTokens.includes(t)).length;
          return { student: s, hits };
        })
        .filter((x) => x.hits >= 1)
        .sort((a, b) => b.hits - a.hits);

      if (
        singleScored.length === 1 ||
        (singleScored.length > 1 && singleScored[0].hits > singleScored[1].hits)
      ) {
        return { student: singleScored[0].student, matchStatus: 'auto_name' };
      }
    }
  }

  // 3e. Fuzzy full-name similarity (>= 0.80) for slight typos
  const fuzzy = students
    .map((s) => ({ student: s, sim: stringSimilarity(cleanName, normalizeText(s.name)) }))
    .filter((x) => x.sim >= 0.8)
    .sort((a, b) => b.sim - a.sim);

  if (fuzzy.length === 1 || (fuzzy.length > 1 && fuzzy[0].sim - fuzzy[1].sim >= 0.08)) {
    return { student: fuzzy[0].student, matchStatus: 'auto_name' };
  }

  return { student: null, matchStatus: 'unmatched' };
}

function scoreHeaderRow(row: unknown[]): number {
  let score = 0;
  for (const cell of row) {
    const norm = normalizeText(cell);
    if (!norm) continue;
    if (isNameHeader(norm)) score += 6;
    if (isNisnHeader(norm)) score += 4;
    if (isNisHeader(norm)) score += 4;
    if (isDirectNaHeader(norm)) score += 5;
    if (isRataFormatifHeader(norm)) score += 4;
    if (isPtsHeader(norm) || isPasHeader(norm)) score += 3;
    if (isPredicateHeader(norm)) score += 3;
    if (isMasteredTpHeader(norm) || isGuidanceTpHeader(norm)) score += 3;
    if (isDescriptionHeader(norm)) score += 3;
    if (isAssessmentComponentHeader(norm)) score += 2;
    for (const aliases of Object.values(SUBJECT_HEADER_ALIASES)) {
      if (aliases.some((a) => (a.length <= 2 ? norm === a : norm.includes(a)))) {
        score += 2;
        break;
      }
    }
  }
  return score;
}

function findHeaderRowIndex(rows: unknown[][]): number {
  const scanLimit = Math.min(rows.length, 40);
  let bestIdx = 0;
  let bestScore = -1;

  for (let i = 0; i < scanLimit; i++) {
    const score = scoreHeaderRow(rows[i] ?? []);
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  return bestIdx;
}

function getCellTextWithSpacing(cell: Element): string {
  const parts: string[] = [];
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const t = node.textContent ?? '';
      if (t.trim()) parts.push(t.trim());
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const tag = (node as Element).tagName.toLowerCase();
      if (tag === 'br') {
        parts.push(' ');
      } else {
        node.childNodes.forEach(walk);
        if (tag === 'p' || tag === 'div' || tag === 'li' || tag === 'tr') {
          parts.push(' ');
        }
      }
    }
  };
  walk(cell);
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

function extractGridFromHtmlTable(table: HTMLTableElement): string[][] {
  const trs = Array.from(table.querySelectorAll('tr'));
  const grid: string[][] = [];
  const occupied: boolean[][] = [];

  trs.forEach((tr, rIdx) => {
    if (!grid[rIdx]) grid[rIdx] = [];
    if (!occupied[rIdx]) occupied[rIdx] = [];

    let cIdx = 0;
    const cells = Array.from(tr.querySelectorAll('th, td'));
    for (const cell of cells) {
      while (occupied[rIdx][cIdx]) {
        cIdx++;
      }
      const text = getCellTextWithSpacing(cell);
      const rowSpan = Math.max(1, Number(cell.getAttribute('rowspan') || '1'));
      const colSpan = Math.max(1, Number(cell.getAttribute('colspan') || '1'));

      for (let dr = 0; dr < rowSpan; dr++) {
        for (let dc = 0; dc < colSpan; dc++) {
          const rr = rIdx + dr;
          const cc = cIdx + dc;
          if (!grid[rr]) grid[rr] = [];
          if (!occupied[rr]) occupied[rr] = [];
          occupied[rr][cc] = true;
          grid[rr][cc] = dc === 0 ? text : '';
        }
      }
      cIdx += colSpan;
    }
  });

  const maxCols = grid.reduce((m, r) => Math.max(m, r.length), 0);
  return grid
    .map((r) => {
      const copy = [...r];
      while (copy.length < maxCols) copy.push('');
      return copy.map((c) => c ?? '');
    })
    .filter((r) => r.some((c) => c.length > 0));
}

function isFooterOrSignatureTable(grid: string[][]): boolean {
  if (grid.length === 0) return true;
  const joined = normalizeText(
    grid
      .slice(0, 3)
      .map((r) => r.join(' '))
      .join(' ')
  );
  if (!joined) return true;
  if (
    joined.startsWith('mengetahui') ||
    joined.includes('kepala sekolah') ||
    joined.includes('wali kelas') ||
    (joined.includes('halaman') && grid.length <= 2)
  ) {
    return true;
  }
  return false;
}

function extractBestTableFromHtml(html: string): string[][] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const tables = Array.from(doc.querySelectorAll('table'));
  if (tables.length === 0) return [];

  const parsedTables: { grid: string[][]; score: number; cols: number }[] = [];

  for (const table of tables) {
    const grid = extractGridFromHtmlTable(table);
    if (grid.length === 0) continue;
    const cols = grid.reduce((m, r) => Math.max(m, r.length), 0);
    const headerBonus = Math.max(
      ...grid.slice(0, 12).map((r) => scoreHeaderRow(r))
    );
    const totalScore = headerBonus * 100 + grid.length;
    parsedTables.push({ grid, score: totalScore, cols });
  }

  if (parsedTables.length === 0) return [];

  // Pick primary table with highest header + row score
  let bestIdx = 0;
  for (let i = 1; i < parsedTables.length; i++) {
    if (parsedTables[i].score > parsedTables[bestIdx].score) {
      bestIdx = i;
    }
  }

  const primary = parsedTables[bestIdx];
  if (primary.grid.length < 2) return primary.grid;

  const combined: string[][] = [...primary.grid];
  const targetCols = primary.cols;

  // Merge continuation tables on subsequent pages in Word (.docx)
  // (e.g. when a 10–30 student table was split into 1 table per page)
  for (let i = bestIdx + 1; i < parsedTables.length; i++) {
    const cand = parsedTables[i];
    if (isFooterOrSignatureTable(cand.grid)) continue;
    if (Math.abs(cand.cols - targetCols) > 1) continue;

    for (let r = 0; r < cand.grid.length; r++) {
      const row = cand.grid[r];
      // Skip repeated header rows at top of continuation table
      if (r <= 1 && !rowLooksLikeData(row) && scoreHeaderRow(row) >= 6) {
        continue;
      }
      const normalizedRow = [...row];
      while (normalizedRow.length < targetCols) normalizedRow.push('');
      combined.push(normalizedRow.slice(0, targetCols));
    }
  }

  return combined;
}

async function extractRowsFromExcel(buffer: ArrayBuffer): Promise<unknown[][]> {
  const workbook = XLSX.read(buffer, { type: 'array' });
  if (workbook.SheetNames.length === 0) {
    throw new Error('Berkas Excel tidak memiliki lembar kerja (sheet) yang dapat dibaca.');
  }

  let bestRows: unknown[][] = [];
  let bestScore = -1;

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: '',
      blankrows: false,
    });
    if (rows.length < 2) continue;
    const headerIdx = findHeaderRowIndex(rows);
    const headerScore = scoreHeaderRow(rows[headerIdx] ?? []);
    const totalScore = headerScore * 100 + rows.length;
    if (totalScore > bestScore) {
      bestScore = totalScore;
      bestRows = rows;
    }
  }

  if (bestRows.length > 0) return bestRows;
  const fallbackSheet = workbook.Sheets[workbook.SheetNames[0]];
  return XLSX.utils.sheet_to_json<unknown[]>(fallbackSheet, {
    header: 1,
    defval: '',
    blankrows: false,
  });
}

async function extractRowsFromWord(
  file: File,
  buffer: ArrayBuffer
): Promise<unknown[][]> {
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.docx')) {
    try {
      const htmlResult = await mammoth.convertToHtml({ arrayBuffer: buffer });
      const grid = extractBestTableFromHtml(htmlResult.value);
      if (grid.length >= 2) return grid;
    } catch {
      throw new Error(
        'Berkas Word (.docx) tidak dapat dibaca. Pastikan berkas tidak rusak dan berisi tabel rekap nilai.'
      );
    }
    throw new Error(
      'Tabel Rekapitulasi Nilai Akhir tidak ditemukan pada berkas Word (.docx). Gunakan tombol "Unduh Rekap Nilai Akhir" sebagai acuan.'
    );
  }

  const decoded = new TextDecoder('utf-8', { fatal: false }).decode(buffer);
  if (decoded.includes('<table') || decoded.includes('<TABLE')) {
    const grid = extractBestTableFromHtml(decoded);
    if (grid.length >= 2) return grid;
  }

  try {
    const htmlResult = await mammoth.convertToHtml({ arrayBuffer: buffer });
    const grid = extractBestTableFromHtml(htmlResult.value);
    if (grid.length >= 2) return grid;
  } catch {
    // Fall through
  }

  throw new Error(
    'Format Word lama (.doc biner 97-2003) tidak dapat dibaca langsung di browser. Simpan ulang sebagai Word Document (.docx) lalu unggah kembali.'
  );
}

interface RawPdfTextItem {
  str: string;
  x: number;
  endX: number;
  centerX: number;
  y: number;
}

interface ColAnchor {
  x: number;
  endX: number;
  centerX: number;
  label: string;
}

/**
 * Page-aware vertical-band PDF table extractor designed specifically to handle
 * multi-page Rekapitulasi Nilai Akhir PDFs where each student row has:
 *  - Vertically centered No / Formatif / PTS / PAS / Nilai Akhir / Predikat
 *  - 2-line Nama Peserta Didik (Name + optional NISN beneath)
 *  - 3-to-5-line wrapped Deskripsi Capaian Kompetensi
 */
async function extractRowsFromPdf(buffer: ArrayBuffer): Promise<unknown[][]> {
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise;

  let globalAnchors: ColAnchor[] = [];
  let globalBoundaries: number[] = [];
  const allTableRows: string[][] = [];

  const fallbackLines: string[][] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();

    const items: RawPdfTextItem[] = [];
    for (const rawItem of textContent.items) {
      if (!('str' in rawItem)) continue;
      const str = String(rawItem.str ?? '').trim();
      if (!str) continue;
      const transform = rawItem.transform as number[];
      const x = transform[4] ?? 0;
      const y = transform[5] ?? 0;
      const width =
        typeof rawItem.width === 'number' && rawItem.width > 0
          ? rawItem.width
          : str.length * 4.5;
      items.push({ str, x, endX: x + width, centerX: x + width / 2, y });
    }

    if (items.length === 0) continue;

    // Group into horizontal lines (sorted top-to-bottom: high y -> low y)
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const pageLines: { y: number; segments: RawPdfTextItem[] }[] = [];

    for (const item of items) {
      const existing = pageLines.find((l) => Math.abs(l.y - item.y) <= 4.0);
      if (existing) {
        existing.segments.push(item);
      } else {
        pageLines.push({ y: item.y, segments: [item] });
      }
    }

    // Merge close horizontal tokens on each line (be conservative after short "No" tokens so "No" doesn't fuse with "Nama")
    const mergedLines = pageLines.map((line) => {
      line.segments.sort((a, b) => a.x - b.x);
      const segs: RawPdfTextItem[] = [];
      for (const item of line.segments) {
        const prev = segs[segs.length - 1];
        const prevNorm = prev ? normalizeText(prev.str) : '';
        const mergeThreshold =
          prevNorm === 'no' || /^\d{1,3}$/.test(prevNorm) ? 4.0 : 6.0;
        if (prev && item.x - prev.endX <= mergeThreshold) {
          prev.str = `${prev.str} ${item.str}`.replace(/\s+/g, ' ').trim();
          prev.endX = Math.max(prev.endX, item.endX);
          prev.centerX = (prev.x + prev.endX) / 2;
        } else {
          segs.push({ ...item });
        }
      }
      return { y: line.y, segments: segs };
    });

    for (const ml of mergedLines) {
      const segTexts = ml.segments.map((s) => s.str);
      if (segTexts.length >= 2) {
        fallbackLines.push(segTexts);
      }
    }

    // Find footer line at bottom of page (e.g. "Daftar Nilai Akhir ... Halaman 1 dari 3")
    let footerTopY = -Infinity;
    for (let i = mergedLines.length - 1; i >= Math.max(0, mergedLines.length - 4); i--) {
      const txt = normalizeText(mergedLines[i].segments.map((s) => s.str).join(' '));
      if (
        txt.includes('halaman ') ||
        txt.startsWith('daftar nilai akhir') ||
        txt.startsWith('rekap nilai akhir')
      ) {
        footerTopY = Math.max(footerTopY, mergedLines[i].y + 8);
      }
    }

    // Detect table header on this page:
    // On Page 1 (before globalAnchors exist), scan full header zone.
    // On Page 2+ (globalAnchors already found), ONLY inspect top 6 lines so student rows/descriptions
    // containing words like "nilai", "kompetensi", or subject names are NEVER mistaken for headers!
    const lineTexts = mergedLines.map((l) => l.segments.map((s) => s.str));
    let headerIdx = -1;
    let headerScore = 0;

    if (globalAnchors.length === 0) {
      headerIdx = findHeaderRowIndex(lineTexts);
      headerScore = scoreHeaderRow(lineTexts[headerIdx] ?? []);
    } else {
      const topLimit = Math.min(lineTexts.length, 6);
      let bestTopScore = 0;
      let bestTopIdx = -1;
      for (let i = 0; i < topLimit; i++) {
        const candTexts = lineTexts[i] ?? [];
        const hasLongNarrative = candTexts.some((t) => t.length > 40);
        if (hasLongNarrative || rowLooksLikeData(candTexts)) continue;
        const sc = scoreHeaderRow(candTexts);
        if (sc > bestTopScore) {
          bestTopScore = sc;
          bestTopIdx = i;
        }
      }
      if (bestTopIdx !== -1 && bestTopScore >= 8) {
        headerIdx = bestTopIdx;
        headerScore = bestTopScore;
      }
    }

    let headerBottomY = Infinity;
    let pageAnchors = globalAnchors;
    let pageBoundaries = globalBoundaries;

    if (headerIdx >= 0 && headerScore >= 5) {
      // Gather vertical header band BOTH UPWARD and DOWNWARD so vertically centered headers
      // like "Nama Peserta Didik" sitting above/below wrapped "Rata2 / Formatif" are never dropped!
      const headerBandIndices = [headerIdx];

      const isMetadataOrTitleLine = (normJoined: string): boolean =>
        normJoined.includes('satuan pendidikan') ||
        normJoined.includes('rekapitulasi nilai') ||
        normJoined.includes('daftar nilai akhir') ||
        normJoined.includes('tahun pelajaran') ||
        normJoined.includes('mata pelajaran') ||
        normJoined.includes('kktp minimal') ||
        normJoined.includes('kelas fase');

      // Scan UPWARD (up to 3 lines within 26pt)
      let prevIdx = headerIdx - 1;
      while (prevIdx >= Math.max(0, headerIdx - 3)) {
        const cand = mergedLines[prevIdx];
        const yGap = cand.y - mergedLines[headerBandIndices[0]].y;
        const candTexts = cand.segments.map((s) => s.str);
        const candNorm = normalizeText(candTexts.join(' '));

        if (yGap > 26 || isMetadataOrTitleLine(candNorm)) break;
        const looksParentHeader =
          scoreHeaderRow(candTexts) > 0 ||
          /\b(no|nama|peserta|didik|siswa|nis|nisn|rata2|rata|formatif|sumatif|elemen|nilai|pts|pas|na|akhir|predikat|deskripsi|capaian|kompetensi)\b/.test(
            candNorm
          );
        if (!looksParentHeader) break;
        headerBandIndices.unshift(prevIdx);
        prevIdx--;
      }

      // Scan DOWNWARD (up to 4 lines within 26pt)
      let nextIdx = headerIdx + 1;
      while (nextIdx < Math.min(mergedLines.length, headerIdx + 5)) {
        const cand = mergedLines[nextIdx];
        const yGap =
          mergedLines[headerBandIndices[headerBandIndices.length - 1]].y - cand.y;
        const candTexts = cand.segments.map((s) => s.str);
        const candNorm = normalizeText(candTexts.join(' '));
        const hasRowNum = /^\d{1,3}\.?$/.test(candTexts[0] ?? '');
        const hasLongNarrative = candTexts.some((t) => t.length > 36);

        if (yGap > 26 || hasRowNum || hasLongNarrative) break;
        const looksSub =
          scoreHeaderRow(candTexts) > 0 ||
          /\b(nama|peserta|didik|formatif|sumatif|elemen|pts|pas|na|akhir|siswa|induk|predikat|deskripsi|capaian|kompetensi)\b/.test(
            candNorm
          );
        if (!looksSub) break;
        headerBandIndices.push(nextIdx);
        nextIdx++;
      }

      headerBottomY =
        mergedLines[headerBandIndices[headerBandIndices.length - 1]].y - 6;

      // Build column anchors from this page's header (if not already built)
      if (globalAnchors.length === 0) {
        const anchors: ColAnchor[] = [];
        for (const hIdx of headerBandIndices) {
          for (const seg of mergedLines[hIdx].segments) {
            const norm = normalizeText(seg.str);
            if (
              norm.includes('rata rata asesmen formatif') ||
              norm === 'asesmen sumatif' ||
              norm === 'per elemen'
            ) {
              continue;
            }
            const existing = anchors.find((a) => {
              const overlapsHorizontally =
                seg.x <= a.endX + 4 && seg.endX >= a.x - 4;
              const veryCloseCenters = Math.abs(a.centerX - seg.centerX) <= 14;
              // Never fuse standalone "No" column with an adjacent text column
              const aNorm = normalizeText(a.label);
              if ((aNorm === 'no' || norm === 'no') && !overlapsHorizontally) {
                return false;
              }
              return overlapsHorizontally || veryCloseCenters;
            });
            if (existing) {
              existing.label = `${existing.label} ${seg.str}`
                .replace(/\s+/g, ' ')
                .trim();
              existing.x = Math.min(existing.x, seg.x);
              existing.endX = Math.max(existing.endX, seg.endX);
              existing.centerX = (existing.x + existing.endX) / 2;
            } else {
              anchors.push({
                x: seg.x,
                endX: seg.endX,
                centerX: seg.centerX,
                label: seg.str,
              });
            }
          }
        }
        anchors.sort((a, b) => a.x - b.x);

        // Compute clean left-edge/midpoint column boundaries
        const boundaries: number[] = [];
        for (let i = 0; i < anchors.length - 1; i++) {
          const cur = anchors[i];
          const nxt = anchors[i + 1];
          // For wide left-aligned columns (Nama Peserta Didik, Deskripsi), split closer to next column's left edge
          const curNorm = normalizeText(cur.label);
          if (isNameHeader(curNorm)) {
            boundaries.push(nxt.x - 12);
          } else {
            boundaries.push((cur.endX + nxt.x) / 2);
          }
        }

        globalAnchors = anchors;
        globalBoundaries = boundaries;
        pageAnchors = anchors;
        pageBoundaries = boundaries;
        allTableRows.push(anchors.map((a) => a.label));
      }
    }

    if (pageAnchors.length === 0) continue;

    const pickColumn = (item: RawPdfTextItem): number => {
      // Use left edge (x + 2) for wide text columns and centerX for short numeric columns
      const probeX = item.str.length > 12 ? item.x + 2 : item.centerX;
      for (let i = 0; i < pageBoundaries.length; i++) {
        if (probeX < pageBoundaries[i]) return i;
      }
      return pageAnchors.length - 1;
    };

    // Collect all body items strictly below header and above page footer
    const bodyItems = items.filter((it) => {
      if (it.y >= headerBottomY) return false;
      if (it.y <= footerTopY) return false;
      return true;
    });

    // Identify vertical row anchors on this page:
    // Every line that has a numeric row index in Column 0 ("1", "2", ...), OR has >= 2 numeric scores in score columns, OR starts with "RATA-RATA KELAS"
    const bodyLines = mergedLines.filter(
      (l) => l.y < headerBottomY && l.y > footerTopY
    );

    const leftMarginLimitX = pageBoundaries[1] ?? 220;
    const rowAnchorYs: number[] = [];
    for (const line of bodyLines) {
      const joinedNorm = normalizeText(line.segments.map((s) => s.str).join(' '));
      const startsNearLeft = (line.segments[0]?.x ?? Infinity) < leftMarginLimitX;
      const lineScoreCount = line.segments.filter(
        (s) => pickColumn(s) > 0 && parseNumericScore(s.str) !== null
      ).length;

      // Only stop for genuine bottom legend / signature blocks, never wrapped student descriptions
      const isLegendOrSignature =
        startsNearLeft &&
        lineScoreCount === 0 &&
        (joinedNorm.includes('rumus penilaian') ||
          joinedNorm.includes('rentang predikat') ||
          (joinedNorm.includes('kriteria ketercapaian') && joinedNorm.length < 75) ||
          (joinedNorm.startsWith('mengetahui') && joinedNorm.length < 45));

      if (isLegendOrSignature) {
        footerTopY = Math.max(footerTopY, line.y + 6);
        break;
      }

      // Skip repeated top title / metadata lines if they appear on Page 2+ without a table header
      if (
        rowAnchorYs.length === 0 &&
        lineScoreCount === 0 &&
        (joinedNorm.startsWith('rekapitulasi nilai') ||
          joinedNorm.startsWith('satuan pendidikan') ||
          joinedNorm.startsWith('daftar nilai akhir'))
      ) {
        headerBottomY = Math.min(headerBottomY, line.y - 4);
        continue;
      }

      let hasCol0No = false;
      let numericScoreHits = 0;
      const isSummaryLine =
        joinedNorm.startsWith('rata rata kelas') ||
        joinedNorm.startsWith('nilai tertinggi') ||
        joinedNorm.startsWith('nilai terendah');

      for (const seg of line.segments) {
        const col = pickColumn(seg);
        if (
          col === 0 &&
          (/^\d{1,3}\.?$/.test(seg.str) ||
            /^\d{1,3}[.)]?\s+[A-Za-zÀ-ÿ]/.test(seg.str))
        ) {
          hasCol0No = true;
        } else if (col > 0 && parseNumericScore(seg.str) !== null) {
          numericScoreHits++;
        }
      }

      if (hasCol0No || numericScoreHits >= 2 || isSummaryLine) {
        // Deduplicate anchors within 8pt of each other (supports compact 30-student tables)
        if (
          rowAnchorYs.length === 0 ||
          Math.abs(rowAnchorYs[rowAnchorYs.length - 1] - line.y) > 8
        ) {
          rowAnchorYs.push(line.y);
        }
      }
    }

    // Assign every body item on the page into its exact row's vertical band [bottomY, topY]
    const activeBodyItems = bodyItems.filter((it) => it.y > footerTopY);

    for (let r = 0; r < rowAnchorYs.length; r++) {
      const curY = rowAnchorYs[r];
      const topY = r === 0 ? headerBottomY : (rowAnchorYs[r - 1] + curY) / 2;
      const bottomY =
        r === rowAnchorYs.length - 1
          ? footerTopY
          : (curY + rowAnchorYs[r + 1]) / 2;

      const bandItems = activeBodyItems
        .filter((it) => it.y <= topY && it.y > bottomY)
        .sort((a, b) => b.y - a.y || a.x - b.x);

      const cellsByCol: RawPdfTextItem[][] = Array.from(
        { length: pageAnchors.length },
        () => []
      );
      for (const it of bandItems) {
        const col = pickColumn(it);
        cellsByCol[col].push(it);
      }

      const rowStrings = cellsByCol.map((colItems) => {
        if (colItems.length === 0) return '';
        // Group items inside this cell into lines (top-to-bottom, left-to-right)
        const cellLines: { y: number; parts: RawPdfTextItem[] }[] = [];
        for (const it of colItems) {
          const ln = cellLines.find((l) => Math.abs(l.y - it.y) <= 4.5);
          if (ln) ln.parts.push(it);
          else cellLines.push({ y: it.y, parts: [it] });
        }
        cellLines.sort((a, b) => b.y - a.y);
        return cellLines
          .map((ln) =>
            ln.parts
              .sort((a, b) => a.x - b.x)
              .map((p) => p.str)
              .join(' ')
          )
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
      });

      if (rowStrings.some((c) => c.length > 0)) {
        allTableRows.push(rowStrings);
      }
    }
  }

  if (allTableRows.length >= 2) {
    return allTableRows;
  }

  if (fallbackLines.length >= 2) {
    return fallbackLines;
  }

  throw new Error(
    'Berkas PDF tidak memuat tabel Rekap Nilai Akhir yang terbaca (pastikan PDF bukan hasil scan gambar).'
  );
}

function mergeTwoHeaderRows(topRow: string[], subRow: string[]): string[] {
  const colCount = Math.max(topRow.length, subRow.length);
  const merged: string[] = [];
  for (let c = 0; c < colCount; c++) {
    const top = (topRow[c] ?? '').trim();
    const sub = (subRow[c] ?? '').trim();
    const normTop = normalizeText(top);
    const normSub = normalizeText(sub);
    if (!top) {
      merged.push(sub);
    } else if (!sub || normSub === normTop) {
      merged.push(top);
    } else if (
      isElemenHeader(normSub) ||
      isPtsHeader(normSub) ||
      isPasHeader(normSub) ||
      isRataFormatifHeader(normSub) ||
      isDirectNaHeader(normSub) ||
      isPredicateHeader(normSub) ||
      isDescriptionHeader(normSub)
    ) {
      merged.push(sub);
    } else {
      merged.push(`${top} ${sub}`.replace(/\s+/g, ' ').trim());
    }
  }
  return merged;
}

function rowLooksLikeData(row: string[]): boolean {
  const nonEmpty = row.filter((c) => c.trim().length > 0);
  if (nonEmpty.length === 0) return false;
  const first = row[0]?.trim() ?? '';
  const hasSeqNo = /^\d{1,3}\.?$/.test(first);
  const numericScores = nonEmpty.filter((c) => parseNumericScore(c) !== null).length;
  return (hasSeqNo && numericScores >= 1) || numericScores >= 3;
}

function resolveHeaderAndDataStart(rows: unknown[][]): {
  rawHeaders: string[];
  dataStartRow: number;
} {
  const headerIdx = findHeaderRowIndex(rows);
  let mergedHeaders = (rows[headerIdx] ?? []).map((cell) =>
    String(cell ?? '').trim()
  );
  let dataStartRow = headerIdx + 1;

  // Check if the row IMMEDIATELY ABOVE headerIdx is a parent merged header row
  // (e.g., Row 0 has "No | Nama Peserta Didik | Asesmen Formatif", Row 1 has "Elemen 1 | Rata2 Formatif | PTS | PAS")
  if (headerIdx > 0) {
    const prevTexts = (rows[headerIdx - 1] ?? []).map((cell) =>
      String(cell ?? '').trim()
    );
    const prevNorms = prevTexts.map((t) => normalizeText(t));
    const prevJoined = prevNorms.join(' ');
    const isMetaLine =
      prevJoined.includes('satuan pendidikan') ||
      prevJoined.includes('rekapitulasi nilai') ||
      prevJoined.includes('mata pelajaran') ||
      prevJoined.includes('tahun pelajaran');
    const prevHasHeaderKeywords = prevNorms.some(
      (n) =>
        isNameHeader(n) ||
        isNisHeader(n) ||
        isNisnHeader(n) ||
        n === 'no' ||
        n.includes('formatif') ||
        n.includes('sumatif') ||
        n.includes('nilai') ||
        n.includes('predikat') ||
        n.includes('deskripsi') ||
        n.includes('capaian')
    );

    if (!isMetaLine && prevHasHeaderKeywords && !rowLooksLikeData(prevTexts)) {
      mergedHeaders = mergeTwoHeaderRows(prevTexts, mergedHeaders);
    }
  }

  // Check if the row IMMEDIATELY BELOW headerIdx is a sub-header / wrapped continuation row
  const nextRow = rows[headerIdx + 1];
  if (nextRow) {
    const nextTexts = nextRow.map((cell) => String(cell ?? '').trim());
    const nextNorms = nextTexts.map((t) => normalizeText(t));
    const looksLikeSubHeader =
      !rowLooksLikeData(nextTexts) &&
      nextNorms.some(
        (n) =>
          isElemenHeader(n) ||
          isRataFormatifHeader(n) ||
          isPtsHeader(n) ||
          isPasHeader(n) ||
          isDirectNaHeader(n) ||
          isPredicateHeader(n) ||
          isDescriptionHeader(n) ||
          n.includes('elemen') ||
          n.includes('asesmen pts') ||
          n.includes('asesmen pas') ||
          n === 'formatif' ||
          n === 'kompetensi' ||
          n === 'didik' ||
          n === 'akhir'
      );

    if (looksLikeSubHeader) {
      mergedHeaders = mergeTwoHeaderRows(mergedHeaders, nextTexts);
      dataStartRow = headerIdx + 2;
    }
  }

  return { rawHeaders: mergedHeaders, dataStartRow };
}

/**
 * Fallback column detector used when a file's header row has unusual wording,
 * merged cells, or missing labels: infers the student-name column by matching
 * against class students first, then by human-name cell characteristics.
 */
function inferNameColumnFromData(
  rows: unknown[][],
  startRow: number,
  students: Student[]
): { colIdx: number; effectiveStartRow: number } {
  const maxCols = rows.reduce((m, r) => Math.max(m, (r ?? []).length), 0);
  if (maxCols === 0) return { colIdx: -1, effectiveStartRow: startRow };

  const scanStart = Math.max(0, startRow);
  const scanEnd = Math.min(rows.length, scanStart + 60);

  // Pass 1: Look for direct matches against class student names (across ALL rows including row 0)
  let bestMatchCol = -1;
  let bestMatchHits = 0;
  let firstMatchedRow = scanStart;

  for (let c = 0; c < maxCols; c++) {
    let hits = 0;
    let earliestRow = rows.length;
    for (let r = 0; r < Math.min(rows.length, 60); r++) {
      const raw = String(rows[r]?.[c] ?? '').trim();
      if (!raw || raw.length < 3 || raw.length > 90) continue;
      const { cleanName, nis, nisn } = splitEmbeddedNisFromName(raw, '', '');
      if (!cleanName) continue;
      const matched = matchStudentWithStatus(nisn, nis, cleanName, students);
      if (matched.student) {
        hits++;
        if (r < earliestRow) earliestRow = r;
      }
    }
    if (hits > bestMatchHits) {
      bestMatchHits = hits;
      bestMatchCol = c;
      firstMatchedRow = earliestRow;
    }
  }

  if (bestMatchCol !== -1 && bestMatchHits >= 1) {
    return {
      colIdx: bestMatchCol,
      effectiveStartRow: Math.min(scanStart, firstMatchedRow),
    };
  }

  // Pass 2: Infer by person-name-like alphabetic text (short multi-word names, not numbers, not predicates, not long narratives)
  let bestTextCol = -1;
  let bestTextScore = 0;

  for (let c = 0; c < maxCols; c++) {
    let score = 0;
    for (let r = scanStart; r < scanEnd; r++) {
      const raw = String(rows[r]?.[c] ?? '').trim();
      if (!raw) continue;
      const { cleanName } = splitEmbeddedNisFromName(raw, '', '');
      if (!cleanName || cleanName.length < 3 || cleanName.length > 60) continue;
      if (parseNumericScore(cleanName) !== null) continue;
      if (/^[ABCD](\s*\(.*\))?$/i.test(cleanName)) continue;
      if (/[a-zA-Z]{2,}/.test(cleanName)) {
        const wordCount = cleanName.split(/\s+/).length;
        // Person names usually have 1..6 words
        if (wordCount <= 6) score += wordCount >= 2 ? 2 : 1;
      }
    }
    if (score > bestTextScore) {
      bestTextScore = score;
      bestTextCol = c;
    }
  }

  return { colIdx: bestTextCol, effectiveStartRow: scanStart };
}

function parseRowsToStagedUpload(
  rows: unknown[][],
  fileName: string,
  fileSizeBytes: number,
  fileFormat: 'Word' | 'PDF' | 'Excel',
  students: Student[],
  phaseSubjects: SubjectDefinition[],
  targetSubjectCode?: SubjectCode
): ParsedNaUpload {
  if (rows.length < 2) {
    throw new Error(
      'Isi berkas terlalu sedikit. Pastikan terdapat baris judul kolom dan minimal 1 baris data nilai siswa.'
    );
  }

  const resolved = resolveHeaderAndDataStart(rows);
  const rawHeaders = resolved.rawHeaders;
  let dataStartRow = resolved.dataStartRow;
  const normHeaders = rawHeaders.map((h) => normalizeText(h));

  let nameCol = normHeaders.findIndex((h) => isNameHeader(h));
  const nisnCol = normHeaders.findIndex((h) => isNisnHeader(h));
  const nisCol = normHeaders.findIndex((h) => isNisHeader(h));

  const warnings: string[] = [];

  if (nameCol === -1 && nisnCol === -1 && nisCol === -1) {
    const inferred = inferNameColumnFromData(rows, dataStartRow, students);
    if (inferred.colIdx !== -1) {
      nameCol = inferred.colIdx;
      dataStartRow = inferred.effectiveStartRow;
    }
  }

  if (nameCol === -1 && nisnCol === -1 && nisCol === -1) {
    throw new Error(
      'Kolom identitas siswa (Nama Peserta Didik / NISN / NIS) tidak ditemukan pada berkas.'
    );
  }

  const masteredTpCol = normHeaders.findIndex((h) => isMasteredTpHeader(h));
  const guidanceTpCol = normHeaders.findIndex((h) => isGuidanceTpHeader(h));
  let descCol = normHeaders.findIndex((h) => isDescriptionHeader(h));
  let predicateCol = normHeaders.findIndex((h) => isPredicateHeader(h));

  const stagedRows: StagedNaRow[] = [];
  const matchedSubjectSet = new Set<SubjectCode>();

  if (targetSubjectCode) {
    const targetSubject = phaseSubjects.find((s) => s.code === targetSubjectCode);
    if (!targetSubject) {
      throw new Error('Mata pelajaran tujuan tidak ditemukan pada fase kelas ini.');
    }

    let directScoreCol = normHeaders.findIndex((h) => isDirectNaHeader(h));
    if (directScoreCol === -1) {
      directScoreCol = normHeaders.findIndex(
        (h) => matchSubjectHeader(h, [targetSubject])?.code === targetSubject.code
      );
    }

    let rataFormatifCol = normHeaders.findIndex((h) => isRataFormatifHeader(h));
    let ptsCol = normHeaders.findIndex((h) => isPtsHeader(h));
    let pasCol = normHeaders.findIndex((h) => isPasHeader(h));

    const elemenCols: { idx: number; label: string }[] = [];
    const componentCols: { idx: number; label: string; isTpCol: boolean }[] = [];

    normHeaders.forEach((h, idx) => {
      if (
        idx === nameCol ||
        idx === nisnCol ||
        idx === nisCol ||
        idx === directScoreCol ||
        idx === masteredTpCol ||
        idx === guidanceTpCol ||
        idx === descCol ||
        idx === predicateCol
      ) {
        return;
      }
      if (isElemenHeader(h)) {
        elemenCols.push({ idx, label: rawHeaders[idx] });
      }
      if (isAssessmentComponentHeader(h)) {
        componentCols.push({
          idx,
          label: rawHeaders[idx],
          isTpCol: /^tp\s*\d+/i.test(rawHeaders[idx]) || isElemenHeader(h),
        });
      }
    });

    // Content-based fallback for standard Rekap Nilai Akhir columns when headers are missing/non-standard
    const maxCols = rows.reduce((m, r) => Math.max(m, (r ?? []).length), rawHeaders.length);
    const sampleEnd = Math.min(rows.length, dataStartRow + 25);

    if (
      rataFormatifCol === -1 &&
      ptsCol === -1 &&
      pasCol === -1 &&
      directScoreCol === -1
    ) {
      const candidateNumericCols: number[] = [];
      for (let c = 0; c < maxCols; c++) {
        if (
          c === nameCol ||
          c === nisnCol ||
          c === nisCol ||
          c === masteredTpCol ||
          c === guidanceTpCol ||
          c === descCol ||
          c === predicateCol ||
          normHeaders[c] === 'no' ||
          normHeaders[c] === 'nomor' ||
          normHeaders[c] === 'l p'
        ) {
          continue;
        }
        // Skip column 0 if it's strictly 1, 2, 3... sequential row numbering
        if (c === 0 && c < nameCol) continue;

        let numericHits = 0;
        let nonEmpty = 0;
        for (let r = dataStartRow; r < sampleEnd; r++) {
          const val = String(rows[r]?.[c] ?? '').trim();
          if (!val) continue;
          nonEmpty++;
          if (parseNumericScore(val) !== null) numericHits++;
        }
        if (numericHits > 0 && numericHits >= Math.ceil(nonEmpty * 0.5)) {
          candidateNumericCols.push(c);
        }
      }

      if (candidateNumericCols.length >= 4) {
        // Standard Rekap Nilai Akhir order: Formatif, PTS, PAS, Nilai Akhir (NA)
        const lastFour = candidateNumericCols.slice(-4);
        rataFormatifCol = lastFour[0];
        ptsCol = lastFour[1];
        pasCol = lastFour[2];
        directScoreCol = lastFour[3];
      } else if (candidateNumericCols.length === 1) {
        directScoreCol = candidateNumericCols[0];
      } else if (candidateNumericCols.length > 1) {
        directScoreCol = candidateNumericCols[candidateNumericCols.length - 1];
      }
    }

    // Infer Predikat column by content if not found in header
    if (predicateCol === -1) {
      for (let c = 0; c < maxCols; c++) {
        if (
          c === nameCol ||
          c === nisnCol ||
          c === nisCol ||
          c === rataFormatifCol ||
          c === ptsCol ||
          c === pasCol ||
          c === directScoreCol ||
          c === descCol
        ) {
          continue;
        }
        let predHits = 0;
        for (let r = dataStartRow; r < sampleEnd; r++) {
          const val = String(rows[r]?.[c] ?? '').trim();
          if (/^[ABCD](\s*\(.*\))?$/i.test(val)) predHits++;
        }
        if (predHits >= 2) {
          predicateCol = c;
          break;
        }
      }
    }

    // Infer Deskripsi Capaian Kompetensi column by content if not found in header
    if (descCol === -1) {
      let bestDescCol = -1;
      let bestAvgLen = 28;
      for (let c = 0; c < maxCols; c++) {
        if (
          c === nameCol ||
          c === nisnCol ||
          c === nisCol ||
          c === rataFormatifCol ||
          c === ptsCol ||
          c === pasCol ||
          c === directScoreCol ||
          c === predicateCol
        ) {
          continue;
        }
        let totalLen = 0;
        let count = 0;
        for (let r = dataStartRow; r < sampleEnd; r++) {
          const val = String(rows[r]?.[c] ?? '').trim();
          if (val.length >= 20 && parseNumericScore(val) === null) {
            totalLen += val.length;
            count++;
          }
        }
        if (count >= 1 && totalLen / count > bestAvgLen) {
          bestAvgLen = totalLen / count;
          bestDescCol = c;
        }
      }
      if (bestDescCol !== -1) {
        descCol = bestDescCol;
      }
    }

    if (
      directScoreCol === -1 &&
      rataFormatifCol === -1 &&
      ptsCol === -1 &&
      pasCol === -1 &&
      componentCols.length === 0 &&
      descCol === -1
    ) {
      throw new Error(
        `Kolom nilai (Rata2 Formatif / PTS / PAS / Nilai Akhir) untuk ${targetSubject.shortName} tidak ditemukan pada berkas.`
      );
    }

    let seq = 1;
    for (let r = dataStartRow; r < rows.length; r++) {
      const row = rows[r] ?? [];
      const rawNameCell = nameCol >= 0 ? String(row[nameCol] ?? '').trim() : '';
      const rawNisnCell = nisnCol >= 0 ? String(row[nisnCol] ?? '').trim() : '';
      const rawNisCell = nisCol >= 0 ? String(row[nisCol] ?? '').trim() : '';

      const { cleanName, nis, nisn } = splitEmbeddedNisFromName(
        rawNameCell,
        rawNisCell,
        rawNisnCell
      );

      if (!cleanName && !nisn && !nis) continue;

      const normRowName = normalizeText(cleanName);
      if (
        normRowName.startsWith('rata rata') ||
        normRowName.startsWith('jumlah') ||
        normRowName.startsWith('total') ||
        normRowName.startsWith('nilai tertinggi') ||
        normRowName.startsWith('nilai terendah') ||
        isNameHeader(normRowName) ||
        normRowName === 'nama'
      ) {
        continue;
      }

      const elScores = elemenCols
        .map((ec) => parseNumericScore(row[ec.idx]))
        .filter((v): v is number => v !== null);
      const explicitRata =
        rataFormatifCol >= 0 ? parseNumericScore(row[rataFormatifCol]) : null;
      const formativeScore: number | null =
        explicitRata !== null
          ? explicitRata
          : elScores.length > 0
            ? Math.round(elScores.reduce((a, b) => a + b, 0) / elScores.length)
            : null;

      const ptsScore: number | null =
        ptsCol >= 0 ? parseNumericScore(row[ptsCol]) : null;
      const pasScore: number | null =
        pasCol >= 0 ? parseNumericScore(row[pasCol]) : null;

      let score: number | null =
        directScoreCol >= 0 ? parseNumericScore(row[directScoreCol]) : null;
      let sourceDetail = directScoreCol >= 0 ? rawHeaders[directScoreCol] || 'NA' : '';

      if (score === null) {
        const computed = computeFinalScoreFromComponents(
          formativeScore,
          ptsScore,
          pasScore
        );
        if (computed !== null) {
          score = computed;
          sourceDetail = 'Rumus (2×Formatif + PTS + PAS) / 4';
        } else {
          const allCompScores: number[] = [];
          for (const comp of componentCols) {
            if (comp.idx === rataFormatifCol && elScores.length > 0) continue;
            const val = parseNumericScore(row[comp.idx]);
            if (val !== null) allCompScores.push(val);
          }
          if (allCompScores.length > 0) {
            score = Math.round(
              allCompScores.reduce((acc, v) => acc + v, 0) / allCompScores.length
            );
            sourceDetail = `Rata-rata ${allCompScores.length} nilai komponen`;
          }
        }
      }

      const rawDesc = descCol >= 0 ? String(row[descCol] ?? '').trim() : '';
      const description = rawDesc && rawDesc !== '-' && rawDesc !== '—' ? rawDesc : '';

      if (
        formativeScore === null &&
        ptsScore === null &&
        pasScore === null &&
        score === null &&
        !description
      ) {
        continue;
      }

      const rawPredicate =
        predicateCol >= 0 ? String(row[predicateCol] ?? '').trim() : '';
      const predicate = normalizePredicateText(rawPredicate, score);

      const { student, matchStatus } = matchStudentWithStatus(
        nisn,
        nis,
        cleanName,
        students
      );

      matchedSubjectSet.add(targetSubject.code);
      stagedRows.push({
        rowId: `row-${targetSubject.code}-${r}-${seq}`,
        rowNumber: seq,
        fileNis: nisn || nis,
        fileStudentName: cleanName || nisn || nis || `Siswa Baris ${r + 1}`,
        mappedStudentId: student?.id ?? '',
        matchStatus,
        subjectCode: targetSubject.code,
        subjectName: targetSubject.shortName,
        formativeScore,
        ptsScore,
        pasScore,
        score,
        predicate,
        description,
        sourceDetail,
      });
      seq++;
    }
  } else {
    // Multi-Subject Leger Mode
    const subjectCols: { idx: number; subject: SubjectDefinition }[] = [];
    normHeaders.forEach((h, idx) => {
      if (idx === nameCol || idx === nisnCol || idx === nisCol) return;
      const matched = matchSubjectHeader(h, phaseSubjects);
      if (matched && !subjectCols.some((sc) => sc.subject.code === matched.code)) {
        subjectCols.push({ idx, subject: matched });
      }
    });

    if (subjectCols.length === 0) {
      // Check if user uploaded a single-subject Rekap Nilai Akhir file into the Leger box
      const looksLikeSingleSubjectRekap =
        normHeaders.some((h) => isDirectNaHeader(h)) ||
        normHeaders.some((h) => isRataFormatifHeader(h)) ||
        normHeaders.some((h) => isPtsHeader(h)) ||
        normHeaders.some((h) => isPasHeader(h)) ||
        normHeaders.some((h) => isDescriptionHeader(h));

      if (looksLikeSingleSubjectRekap) {
        // Detect subject from filename or top metadata rows
        let detectedSubject = matchSubjectHeader(
          normalizeText(fileName.replace(/\.[^.]+$/, '')),
          phaseSubjects
        );
        if (!detectedSubject) {
          for (let r = 0; r < Math.min(rows.length, 10); r++) {
            const joined = normalizeText((rows[r] ?? []).join(' '));
            const match = matchSubjectHeader(joined, phaseSubjects);
            if (match) {
              detectedSubject = match;
              break;
            }
          }
        }
        if (detectedSubject) {
          const singleParsed = parseRowsToStagedUpload(
            rows,
            fileName,
            fileSizeBytes,
            fileFormat,
            students,
            phaseSubjects,
            detectedSubject.code
          );
          return {
            ...singleParsed,
            scope: 'all',
            warnings: [
              ...singleParsed.warnings,
              `Berkas terdeteksi otomatis sebagai Rekap Nilai Akhir untuk mata pelajaran ${detectedSubject.shortName}.`,
            ],
          };
        }
      }

      throw new Error(
        'Tidak ditemukan kolom nama Mata Pelajaran pada berkas Leger. Unggah file Rekap Nilai Akhir per mata pelajaran di kotak masing-masing Mata Pelajaran.'
      );
    }

    let seq = 1;
    for (let r = dataStartRow; r < rows.length; r++) {
      const row = rows[r] ?? [];
      const rawNameCell = nameCol >= 0 ? String(row[nameCol] ?? '').trim() : '';
      const rawNisnCell = nisnCol >= 0 ? String(row[nisnCol] ?? '').trim() : '';
      const rawNisCell = nisCol >= 0 ? String(row[nisCol] ?? '').trim() : '';
      const { cleanName, nis, nisn } = splitEmbeddedNisFromName(
        rawNameCell,
        rawNisCell,
        rawNisnCell
      );

      if (!cleanName && !nisn && !nis) continue;
      const normRowName = normalizeText(cleanName);
      if (
        normRowName.startsWith('rata rata') ||
        normRowName.startsWith('jumlah') ||
        normRowName.startsWith('total') ||
        normRowName.startsWith('nilai tertinggi') ||
        normRowName.startsWith('nilai terendah')
      ) {
        continue;
      }

      const { student, matchStatus } = matchStudentWithStatus(
        nisn,
        nis,
        cleanName,
        students
      );

      for (const sc of subjectCols) {
        const score = parseNumericScore(row[sc.idx]);
        if (score === null) continue;
        matchedSubjectSet.add(sc.subject.code);
        stagedRows.push({
          rowId: `row-${sc.subject.code}-${r}-${seq}`,
          rowNumber: seq,
          fileNis: nisn || nis,
          fileStudentName: cleanName || nisn || nis || `Siswa Baris ${r + 1}`,
          mappedStudentId: student?.id ?? '',
          matchStatus,
          subjectCode: sc.subject.code,
          subjectName: sc.subject.shortName,
          formativeScore: null,
          ptsScore: null,
          pasScore: null,
          score,
          predicate: computeGradePredicate(score),
          description: '',
          sourceDetail: rawHeaders[sc.idx] || sc.subject.shortName,
        });
        seq++;
      }
    }
  }

  if (stagedRows.length === 0) {
    throw new Error(
      'Berkas terbaca, namun belum ada angka nilai yang terisi pada kolom Rata2 Formatif, Nilai PTS, Nilai PAS, maupun Nilai Akhir.'
    );
  }

  return {
    fileName,
    fileSizeBytes,
    fileFormat,
    uploadedAt: new Date().toISOString(),
    scope: targetSubjectCode ?? 'all',
    rows: stagedRows,
    matchedSubjectCodes: Array.from(matchedSubjectSet),
    warnings,
    hasBeenGenerated: false,
  };
}

export async function parseNaDataFile(
  file: File,
  students: Student[],
  phaseSubjects: SubjectDefinition[],
  targetSubjectCode?: SubjectCode
): Promise<ParsedNaUpload> {
  const lowerName = file.name.toLowerCase();
  const buffer = await file.arrayBuffer();

  if (lowerName.endsWith('.pdf') || file.type === 'application/pdf') {
    const rows = await extractRowsFromPdf(buffer);
    return parseRowsToStagedUpload(
      rows,
      file.name,
      file.size,
      'PDF',
      students,
      phaseSubjects,
      targetSubjectCode
    );
  }

  if (
    lowerName.endsWith('.docx') ||
    lowerName.endsWith('.doc') ||
    file.type.includes('word') ||
    file.type.includes('officedocument.wordprocessingml')
  ) {
    const rows = await extractRowsFromWord(file, buffer);
    return parseRowsToStagedUpload(
      rows,
      file.name,
      file.size,
      'Word',
      students,
      phaseSubjects,
      targetSubjectCode
    );
  }

  if (
    lowerName.endsWith('.xlsx') ||
    lowerName.endsWith('.xls') ||
    lowerName.endsWith('.csv') ||
    file.type.includes('spreadsheet') ||
    file.type.includes('excel') ||
    file.type === 'text/csv'
  ) {
    const rows = await extractRowsFromExcel(buffer);
    return parseRowsToStagedUpload(
      rows,
      file.name,
      file.size,
      'Excel',
      students,
      phaseSubjects,
      targetSubjectCode
    );
  }

  throw new Error(
    'Format berkas tidak didukung. Unggah berkas berformat Word (.docx/.doc), PDF (.pdf), atau Excel (.xlsx/.xls/.csv).'
  );
}

/**
 * Generates an official Landscape A4 Microsoft Word (.docx) "REKAPITULASI NILAI AKHIR PESERTA DIDIK"
 * matching the exact clean layout of Rekap_Nilai_Siswa_cc28183f.pdf:
 * - Header title + single-line metadata strip + dark teal divider
 * - 8-column table: No | Nama Peserta Didik (+ NISN below) | Rata2 Formatif | Nilai PTS | Nilai PAS | Nilai Akhir | Predikat | Deskripsi Capaian Kompetensi
 * - Summary row: RATA-RATA KELAS
 * - Running page footer: Daftar Nilai Akhir <Mapel> - <Sekolah>  |  Halaman X dari Y
 */
export async function downloadRekapNilaiWord({
  students,
  reports,
  school,
  config,
  phaseSubjects,
  targetSubject,
}: DownloadNaWordOptions): Promise<void> {
  const semRoman = config.activeSemester === 1 ? 'I' : 'II';
  const semWord = config.activeSemester === 1 ? 'Ganjil' : 'Genap';
  const phaseLabel = getPhaseForClass(config.classLevel);
  const subjectName = targetSubject
    ? targetSubject.name
    : 'Semua Mata Pelajaran (Leger)';

  const rowLineBorder = {
    style: BorderStyle.SINGLE,
    size: 4,
    color: 'E2E8F0',
  };

  const headerBottomBorder = {
    style: BorderStyle.SINGLE,
    size: 8,
    color: 'CBD5E1',
  };

  const noSideBorder = {
    style: BorderStyle.NONE,
    size: 0,
    color: 'FFFFFF',
  };

  const tableBorders = {
    top: headerBottomBorder,
    bottom: headerBottomBorder,
    left: noSideBorder,
    right: noSideBorder,
    insideHorizontal: rowLineBorder,
    insideVertical: noSideBorder,
  };

  const makeHeaderCell = (
    lines: string[],
    widthPercent: number,
    align: (typeof AlignmentType)[keyof typeof AlignmentType] = AlignmentType.CENTER
  ) =>
    new TableCell({
      width: { size: widthPercent, type: WidthType.PERCENTAGE },
      verticalAlign: VerticalAlign.CENTER,
      shading: { type: ShadingType.CLEAR, fill: 'F8FAFC', color: 'auto' },
      borders: {
        top: headerBottomBorder,
        bottom: headerBottomBorder,
        left: noSideBorder,
        right: noSideBorder,
      },
      margins: { top: 100, bottom: 100, left: 70, right: 70 },
      children: lines.map(
        (line, i) =>
          new Paragraph({
            alignment: align,
            spacing: { before: 0, after: i < lines.length - 1 ? 20 : 0 },
            children: [
              new TextRun({
                text: line,
                bold: true,
                size: 17,
                font: 'Calibri',
                color: '334155',
              }),
            ],
          })
      ),
    });

  const makeBoxedCell = (
    text: string,
    widthPercent: number,
    options?: {
      fill?: string;
      borderColor?: string;
      textColor?: string;
      bold?: boolean;
      align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    }
  ) =>
    new TableCell({
      width: { size: widthPercent, type: WidthType.PERCENTAGE },
      verticalAlign: VerticalAlign.CENTER,
      shading: options?.fill
        ? { type: ShadingType.CLEAR, fill: options.fill, color: 'auto' }
        : undefined,
      margins: { top: 90, bottom: 90, left: 60, right: 60 },
      children: [
        new Paragraph({
          alignment: options?.align ?? AlignmentType.CENTER,
          spacing: { before: 0, after: 0 },
          children: [
            new TextRun({
              text,
              bold: options?.bold ?? false,
              size: 17,
              font: 'Calibri',
              color: options?.textColor ?? '1E293B',
            }),
          ],
        }),
      ],
    });

  let mainTable: Table;

  if (targetSubject) {
    // Exact 8-column Rekapitulasi Nilai Akhir layout matching Rekap_Nilai_Siswa_cc28183f.pdf
    const w = {
      no: 4,
      nama: 19,
      fmt: 8,
      pts: 8,
      pas: 8,
      na: 8,
      pred: 10,
      desc: 35,
    };

    const headerRow = new TableRow({
      tableHeader: true,
      children: [
        makeHeaderCell(['No'], w.no, AlignmentType.CENTER),
        makeHeaderCell(['Nama Peserta Didik'], w.nama, AlignmentType.LEFT),
        makeHeaderCell(['Rata2', 'Formatif'], w.fmt, AlignmentType.CENTER),
        makeHeaderCell(['Nilai PTS'], w.pts, AlignmentType.CENTER),
        makeHeaderCell(['Nilai PAS'], w.pas, AlignmentType.CENTER),
        makeHeaderCell(['Nilai Akhir'], w.na, AlignmentType.CENTER),
        makeHeaderCell(['Predikat'], w.pred, AlignmentType.CENTER),
        makeHeaderCell(
          ['Deskripsi Capaian Kompetensi'],
          w.desc,
          AlignmentType.LEFT
        ),
      ],
    });

    const fmtValues: number[] = [];
    const ptsValues: number[] = [];
    const pasValues: number[] = [];
    const naValues: number[] = [];

    const dataRows: TableRow[] = students.map((stu, idx) => {
      const g = reports[stu.id]?.grades?.[targetSubject.code];
      const fmtVal = g?.formativeScore ?? null;
      const ptsVal = g?.ptsScore ?? null;
      const pasVal = g?.pasScore ?? null;
      const naVal = g?.score ?? null;
      const predVal =
        (g?.predicate && g.predicate.trim()) || computeGradePredicate(naVal);
      const descVal = g?.description?.trim() ?? '';

      if (fmtVal !== null) fmtValues.push(fmtVal);
      if (ptsVal !== null) ptsValues.push(ptsVal);
      if (pasVal !== null) pasValues.push(pasVal);
      if (naVal !== null) naValues.push(naVal);

      const isGoodPred = predVal.startsWith('A') || predVal.startsWith('B');

      return new TableRow({
        children: [
          makeBoxedCell(String(idx + 1), w.no, {
            textColor: '64748B',
            align: AlignmentType.CENTER,
          }),
          new TableCell({
            width: { size: w.nama, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 90, bottom: 90, left: 70, right: 70 },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 20 },
                children: [
                  new TextRun({
                    text: stu.name,
                    bold: true,
                    size: 18,
                    font: 'Calibri',
                    color: '0F172A',
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: stu.nisn || stu.nis || '',
                    size: 15,
                    font: 'Calibri',
                    color: '64748B',
                  }),
                ],
              }),
            ],
          }),
          makeBoxedCell(fmtVal !== null ? String(fmtVal) : '', w.fmt),
          makeBoxedCell(ptsVal !== null ? String(ptsVal) : '', w.pts),
          makeBoxedCell(pasVal !== null ? String(pasVal) : '', w.pas),
          makeBoxedCell(naVal !== null ? String(naVal) : '', w.na, {
            fill: 'FFFBEB',
            textColor: 'B45309',
            bold: true,
          }),
          makeBoxedCell(predVal, w.pred, {
            fill: predVal ? (isGoodPred ? 'EFF6FF' : 'F8FAFC') : undefined,
            textColor: isGoodPred ? '1D4ED8' : '334155',
            bold: isGoodPred,
          }),
          new TableCell({
            width: { size: w.desc, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 90, bottom: 90, left: 80, right: 80 },
            children: [
              new Paragraph({
                alignment: AlignmentType.LEFT,
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: descVal,
                    size: 16,
                    font: 'Calibri',
                    color: '334155',
                  }),
                ],
              }),
            ],
          }),
        ],
      });
    });

    const avg = (arr: number[]) =>
      arr.length > 0
        ? (arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2)
        : '';
    const avgNaNum =
      naValues.length > 0
        ? naValues.reduce((a, b) => a + b, 0) / naValues.length
        : null;
    const avgPred =
      avgNaNum !== null ? computeGradePredicate(Math.round(avgNaNum)) : '';
    const summaryText =
      avgNaNum !== null
        ? avgNaNum >= config.kktp
          ? `Rata-rata kelas tuntas (${avgNaNum.toFixed(2)}) di atas ambang batas KKTP minimal (${config.kktp}).`
          : `Rata-rata kelas (${avgNaNum.toFixed(2)}) masih memerlukan penguatan untuk mencapai KKTP minimal (${config.kktp}).`
        : '';

    const summaryRow = new TableRow({
      children: [
        new TableCell({
          columnSpan: 2,
          width: { size: w.no + w.nama, type: WidthType.PERCENTAGE },
          verticalAlign: VerticalAlign.CENTER,
          shading: { type: ShadingType.CLEAR, fill: 'F8FAFC', color: 'auto' },
          margins: { top: 90, bottom: 90, left: 70, right: 70 },
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({
                  text: 'RATA-RATA KELAS',
                  bold: true,
                  size: 17,
                  font: 'Calibri',
                  color: '0F172A',
                }),
              ],
            }),
          ],
        }),
        makeBoxedCell(avg(fmtValues), w.fmt, { fill: 'F8FAFC', bold: true }),
        makeBoxedCell(avg(ptsValues), w.pts, { fill: 'F8FAFC', bold: true }),
        makeBoxedCell(avg(pasValues), w.pas, { fill: 'F8FAFC', bold: true }),
        makeBoxedCell(avg(naValues), w.na, {
          fill: 'FFFBEB',
          textColor: 'B45309',
          bold: true,
        }),
        makeBoxedCell(avgPred, w.pred, { fill: 'F8FAFC', bold: true }),
        makeBoxedCell(summaryText, w.desc, {
          fill: 'F8FAFC',
          align: AlignmentType.LEFT,
          bold: true,
          textColor: '1E293B',
        }),
      ],
    });

    mainTable = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: tableBorders,
      rows: [headerRow, ...dataRows, summaryRow],
    });
  } else {
    // Multi-Subject Leger Rekap in the same clean Rekapitulasi visual style
    const subjCount = Math.max(1, phaseSubjects.length);
    const subjWidth = Math.floor(72 / subjCount);
    const headerRow = new TableRow({
      tableHeader: true,
      children: [
        makeHeaderCell(['No'], 5, AlignmentType.CENTER),
        makeHeaderCell(['Nama Peserta Didik'], 23, AlignmentType.LEFT),
        ...phaseSubjects.map((s) =>
          makeHeaderCell([s.shortName], subjWidth, AlignmentType.CENTER)
        ),
      ],
    });

    const dataRows = students.map((stu, idx) => {
      return new TableRow({
        children: [
          makeBoxedCell(String(idx + 1), 5, {
            textColor: '64748B',
            align: AlignmentType.CENTER,
          }),
          new TableCell({
            width: { size: 23, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 80, bottom: 80, left: 70, right: 70 },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 15 },
                children: [
                  new TextRun({
                    text: stu.name,
                    bold: true,
                    size: 17,
                    font: 'Calibri',
                    color: '0F172A',
                  }),
                ],
              }),
              new Paragraph({
                children: [
                  new TextRun({
                    text: stu.nisn || stu.nis || '',
                    size: 14,
                    font: 'Calibri',
                    color: '64748B',
                  }),
                ],
              }),
            ],
          }),
          ...phaseSubjects.map((subj) => {
            const val = reports[stu.id]?.grades?.[subj.code]?.score ?? null;
            return makeBoxedCell(val !== null ? String(val) : '', subjWidth, {
              bold: val !== null,
            });
          }),
        ],
      });
    });

    mainTable = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: tableBorders,
      rows: [headerRow, ...dataRows],
    });
  }

  // Clean Running Footer matching Rekap_Nilai_Siswa_cc28183f.pdf
  const footerTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
      bottom: noSideBorder,
      left: noSideBorder,
      right: noSideBorder,
      insideHorizontal: noSideBorder,
      insideVertical: noSideBorder,
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 70, type: WidthType.PERCENTAGE },
            margins: { top: 60 },
            children: [
              new Paragraph({
                alignment: AlignmentType.LEFT,
                children: [
                  new TextRun({
                    text: `Daftar Nilai Akhir ${targetSubject ? targetSubject.name : `Kelas ${config.classLevel}`} - ${school.name}`,
                    size: 15,
                    font: 'Calibri',
                    color: '64748B',
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 30, type: WidthType.PERCENTAGE },
            margins: { top: 60 },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: 'Halaman ',
                    size: 15,
                    font: 'Calibri',
                    color: '64748B',
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    size: 15,
                    font: 'Calibri',
                    color: '64748B',
                  }),
                  new TextRun({
                    text: ' dari ',
                    size: 15,
                    font: 'Calibri',
                    color: '64748B',
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    size: 15,
                    font: 'Calibri',
                    color: '64748B',
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              orientation: PageOrientation.LANDSCAPE,
            },
            margin: {
              top: 560,
              bottom: 560,
              left: 560,
              right: 560,
            },
          },
        },
        footers: {
          default: new Footer({
            children: [footerTable],
          }),
        },
        children: [
          new Paragraph({
            alignment: AlignmentType.LEFT,
            spacing: { before: 0, after: 60 },
            children: [
              new TextRun({
                text: 'REKAPITULASI NILAI AKHIR PESERTA DIDIK',
                bold: true,
                size: 28,
                font: 'Calibri',
                color: '0F6B5C',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.LEFT,
            spacing: { before: 0, after: 160 },
            border: {
              bottom: { style: BorderStyle.SINGLE, size: 14, color: '0F6B5C' },
            },
            children: [
              new TextRun({ text: 'Satuan Pendidikan: ', bold: true, size: 17, font: 'Calibri', color: '0F172A' }),
              new TextRun({ text: `${school.name}    `, size: 17, font: 'Calibri', color: '334155' }),
              new TextRun({ text: 'Mata Pelajaran: ', bold: true, size: 17, font: 'Calibri', color: '0F172A' }),
              new TextRun({ text: `${subjectName}    `, size: 17, font: 'Calibri', color: '334155' }),
              new TextRun({ text: 'Kelas / Fase: ', bold: true, size: 17, font: 'Calibri', color: '0F172A' }),
              new TextRun({ text: `Kelas ${config.classLevel} / ${phaseLabel}    `, size: 17, font: 'Calibri', color: '334155' }),
              new TextRun({ text: 'Semester: ', bold: true, size: 17, font: 'Calibri', color: '0F172A' }),
              new TextRun({ text: `${semRoman} (${semWord}) TP. ${config.schoolYear}    `, size: 17, font: 'Calibri', color: '334155' }),
              new TextRun({ text: 'KKTP Minimal: ', bold: true, size: 17, font: 'Calibri', color: '0F172A' }),
              new TextRun({ text: String(config.kktp), size: 17, font: 'Calibri', color: '334155' }),
            ],
          }),
          mainTable,
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  const safeSubject = targetSubject
    ? targetSubject.shortName.replace(/[^a-zA-Z0-9]+/g, '_')
    : 'Semua_Mapel';
  anchor.download = `Rekap_Nilai_Akhir_${safeSubject}_Kelas_${config.classLevel}_Sem${config.activeSemester}.docx`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
