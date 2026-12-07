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
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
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
} from '../types/rapor';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface DownloadKokurikulerTemplateOptions {
  students: Student[];
  reports: Record<string, StudentSemesterReport>;
  config: AcademicConfig;
  school?: SchoolProfile;
  classProfile?: ClassProfile;
}

export interface StagedKokurikulerRow {
  rowId: string;
  rowNumber: number;
  fileNis: string;
  fileStudentName: string;
  mappedStudentId: string;
  matchStatus: 'auto_nis' | 'auto_name' | 'unmatched';
  predicate: string;
  description: string;
}

export interface ParsedKokurikulerUpload {
  fileName: string;
  fileSizeBytes: number;
  fileFormat: 'Word' | 'PDF' | 'Excel';
  uploadedAt: string;
  rows: StagedKokurikulerRow[];
  warnings: string[];
}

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

function splitEmbeddedNisFromName(
  rawNameCell: string,
  explicitNis: string,
  explicitNisn: string
): { cleanName: string; nis: string; nisn: string } {
  let cleanName = rawNameCell.replace(/\s+/g, ' ').trim();
  let nis = explicitNis.trim();
  let nisn = explicitNisn.trim();

  const leadingNoMatch = cleanName.match(/^\d{1,3}[.)]?\s+([A-Za-zÀ-ÿ].*)$/);
  if (leadingNoMatch) {
    cleanName = leadingNoMatch[1].trim();
  }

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

  return { cleanName, nis, nisn };
}

function matchStudent(
  rowNisn: string,
  rowNis: string,
  rowName: string,
  students: Student[]
): { student: Student | null; matchStatus: 'auto_nis' | 'auto_name' | 'unmatched' } {
  const cleanNisn = normalizeDigits(rowNisn);
  if (cleanNisn.length >= 6) {
    const stripped = stripLeadingZeros(cleanNisn);
    const byNisn = students.find((s) => {
      const sn = normalizeDigits(s.nisn);
      return sn === cleanNisn || (stripped.length >= 6 && stripLeadingZeros(sn) === stripped);
    });
    if (byNisn) return { student: byNisn, matchStatus: 'auto_nis' };
  }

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
        (sNisnDigits === cleanNisDigits || stripLeadingZeros(sNisnDigits) === strippedNis)
      ) {
        return true;
      }
      return false;
    });
    if (byNis) return { student: byNis, matchStatus: 'auto_nis' };
  }

  const cleanName = normalizeText(rowName);
  if (!cleanName) return { student: null, matchStatus: 'unmatched' };

  const exact = students.find((s) => normalizeText(s.name) === cleanName);
  if (exact) return { student: exact, matchStatus: 'auto_name' };

  const partial = students.filter((s) => {
    const sn = normalizeText(s.name);
    return sn.includes(cleanName) || cleanName.includes(sn);
  });
  if (partial.length === 1) return { student: partial[0], matchStatus: 'auto_name' };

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

    if (scored.length === 1 || (scored.length > 1 && scored[0].hits > scored[1].hits)) {
      return { student: scored[0].student, matchStatus: 'auto_name' };
    }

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

  const fuzzy = students
    .map((s) => ({ student: s, sim: stringSimilarity(cleanName, normalizeText(s.name)) }))
    .filter((x) => x.sim >= 0.78)
    .sort((a, b) => b.sim - a.sim);

  if (fuzzy.length === 1 || (fuzzy.length > 1 && fuzzy[0].sim - fuzzy[1].sim >= 0.08)) {
    return { student: fuzzy[0].student, matchStatus: 'auto_name' };
  }

  return { student: null, matchStatus: 'unmatched' };
}

function isNameHeader(norm: string): boolean {
  return (
    norm === 'nama' ||
    norm.includes('nama peserta didik') ||
    norm.includes('nama siswa') ||
    norm.includes('nama lengkap') ||
    norm.includes('peserta didik') ||
    norm === 'siswa'
  );
}

function isNisnHeader(norm: string): boolean {
  return norm.includes('nisn');
}

function isNisHeader(norm: string): boolean {
  return (
    norm === 'nis' ||
    norm.includes('nomor induk') ||
    norm.includes('no induk') ||
    (norm.includes('nis') && !norm.includes('nisn'))
  );
}

function isPredicateHeader(norm: string): boolean {
  return (
    norm.includes('predikat akhir') ||
    norm.includes('predikat') ||
    norm.includes('capaian akhir') ||
    norm.includes('kualifikasi') ||
    norm.includes('kategori capaian') ||
    norm === 'kategori' ||
    norm === 'kriteria' ||
    norm === 'nilai akhir' ||
    norm === 'nilai'
  );
}

function isDescriptionHeader(norm: string): boolean {
  return (
    norm.includes('deskripsi capaian') ||
    norm.includes('deskripsi') ||
    norm.includes('capaian kokurikuler') ||
    norm.includes('catatan capaian') ||
    norm.includes('catatan') ||
    norm.includes('keterangan') ||
    norm.includes('narasi') ||
    norm.includes('uraian')
  );
}

function looksLikeKokurikulerPredicate(raw: string): boolean {
  const val = normalizeText(raw);
  if (!val || val.length > 48) return false;
  return (
    /^(sb|bsh|mb|bb|a|b|c|d)$/.test(val) ||
    /^[abcd]\s*(sangat baik|baik|cukup|perlu bimbingan|kurang)/.test(val) ||
    val.includes('sangat berkembang') ||
    val.includes('berkembang sesuai harapan') ||
    val.includes('sedang berkembang') ||
    val.includes('mulai berkembang') ||
    val.includes('belum berkembang') ||
    val === 'sangat baik' ||
    val === 'baik' ||
    val === 'cukup' ||
    val === 'perlu bimbingan' ||
    val === 'kurang' ||
    val.includes('mahir') ||
    val.includes('cakap') ||
    val.includes('layak') ||
    val.includes('sangat tinggi')
  );
}

function scoreKokurikulerHeaderRow(row: unknown[]): number {
  let score = 0;
  for (const cell of row) {
    const norm = normalizeText(cell);
    if (!norm) continue;
    if (norm === 'no' || norm === 'nomor') score += 1;
    if (isNameHeader(norm)) score += 6;
    if (isNisnHeader(norm)) score += 3;
    if (isNisHeader(norm)) score += 3;
    if (isPredicateHeader(norm)) score += 5;
    if (isDescriptionHeader(norm)) score += 5;
  }
  return score;
}

function findHeaderRowIndex(rows: unknown[][]): number {
  const limit = Math.min(rows.length, 35);
  let bestIdx = 0;
  let bestScore = -1;
  for (let i = 0; i < limit; i++) {
    const sc = scoreKokurikulerHeaderRow(rows[i] ?? []);
    if (sc > bestScore) {
      bestScore = sc;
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
      while (occupied[rIdx][cIdx]) cIdx++;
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

function isSignatureOrFooterTable(grid: string[][]): boolean {
  if (grid.length === 0) return true;
  const joined = normalizeText(
    grid
      .slice(0, 3)
      .map((r) => r.join(' '))
      .join(' ')
  );
  if (!joined) return true;
  return (
    joined.startsWith('mengetahui') ||
    joined.includes('kepala sekolah') ||
    joined.includes('wali kelas') ||
    (joined.includes('halaman') && grid.length <= 2)
  );
}

function extractCombinedTableFromHtml(html: string): string[][] {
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
      ...grid.slice(0, 10).map((r) => scoreKokurikulerHeaderRow(r))
    );
    parsedTables.push({ grid, score: headerBonus * 100 + grid.length, cols });
  }
  if (parsedTables.length === 0) return [];

  let bestIdx = 0;
  for (let i = 1; i < parsedTables.length; i++) {
    if (parsedTables[i].score > parsedTables[bestIdx].score) bestIdx = i;
  }

  const primary = parsedTables[bestIdx];
  const combined: string[][] = [...primary.grid];
  const targetCols = primary.cols;

  for (let i = bestIdx + 1; i < parsedTables.length; i++) {
    const cand = parsedTables[i];
    if (isSignatureOrFooterTable(cand.grid)) continue;
    if (Math.abs(cand.cols - targetCols) > 1) continue;
    for (let r = 0; r < cand.grid.length; r++) {
      const row = cand.grid[r];
      if (r <= 1 && scoreKokurikulerHeaderRow(row) >= 6) continue;
      const copy = [...row];
      while (copy.length < targetCols) copy.push('');
      combined.push(copy.slice(0, targetCols));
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
    const hIdx = findHeaderRowIndex(rows);
    const hScore = scoreKokurikulerHeaderRow(rows[hIdx] ?? []);
    const total = hScore * 100 + rows.length;
    if (total > bestScore) {
      bestScore = total;
      bestRows = rows;
    }
  }

  if (bestRows.length > 0) return bestRows;
  const fallback = workbook.Sheets[workbook.SheetNames[0]];
  return XLSX.utils.sheet_to_json<unknown[]>(fallback, {
    header: 1,
    defval: '',
    blankrows: false,
  });
}

async function extractRowsFromWord(file: File, buffer: ArrayBuffer): Promise<unknown[][]> {
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.docx')) {
    try {
      const htmlResult = await mammoth.convertToHtml({ arrayBuffer: buffer });
      const grid = extractCombinedTableFromHtml(htmlResult.value);
      if (grid.length >= 2) return grid;
    } catch {
      throw new Error(
        'Berkas Word (.docx) tidak dapat dibaca. Pastikan berkas tidak rusak dan berisi tabel Penilaian Kokurikuler.'
      );
    }
    throw new Error(
      'Tabel Lembar Penilaian Capaian Kokurikuler tidak ditemukan pada berkas Word (.docx).'
    );
  }

  const decoded = new TextDecoder('utf-8', { fatal: false }).decode(buffer);
  if (decoded.includes('<table') || decoded.includes('<TABLE')) {
    const grid = extractCombinedTableFromHtml(decoded);
    if (grid.length >= 2) return grid;
  }

  try {
    const htmlResult = await mammoth.convertToHtml({ arrayBuffer: buffer });
    const grid = extractCombinedTableFromHtml(htmlResult.value);
    if (grid.length >= 2) return grid;
  } catch {
    // Fall through
  }

  throw new Error(
    'Format Word lama (.doc biner 97-2003) tidak dapat dibaca langsung di browser. Simpan ulang sebagai Word Document (.docx) lalu unggah kembali.'
  );
}

interface RawPdfItem {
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

async function extractRowsFromPdf(buffer: ArrayBuffer): Promise<unknown[][]> {
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise;

  let globalAnchors: ColAnchor[] = [];
  let globalBoundaries: number[] = [];
  const allTableRows: string[][] = [];
  const fallbackLines: string[][] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();

    const items: RawPdfItem[] = [];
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

    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const pageLines: { y: number; segments: RawPdfItem[] }[] = [];
    for (const item of items) {
      const existing = pageLines.find((l) => Math.abs(l.y - item.y) <= 4.0);
      if (existing) existing.segments.push(item);
      else pageLines.push({ y: item.y, segments: [item] });
    }

    const mergedLines = pageLines.map((line) => {
      line.segments.sort((a, b) => a.x - b.x);
      const segs: RawPdfItem[] = [];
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
      if (segTexts.length >= 2) fallbackLines.push(segTexts);
    }

    let footerTopY = -Infinity;
    for (let i = mergedLines.length - 1; i >= Math.max(0, mergedLines.length - 4); i--) {
      const txt = normalizeText(mergedLines[i].segments.map((s) => s.str).join(' '));
      if (txt.includes('halaman ') || txt.startsWith('lembar penilaian')) {
        footerTopY = Math.max(footerTopY, mergedLines[i].y + 8);
      }
    }

    const lineTexts = mergedLines.map((l) => l.segments.map((s) => s.str));
    let headerIdx = -1;
    let headerScore = 0;

    if (globalAnchors.length === 0) {
      headerIdx = findHeaderRowIndex(lineTexts);
      headerScore = scoreKokurikulerHeaderRow(lineTexts[headerIdx] ?? []);
    } else {
      const topLimit = Math.min(lineTexts.length, 6);
      let bestTop = 0;
      let bestTopIdx = -1;
      for (let i = 0; i < topLimit; i++) {
        const cand = lineTexts[i] ?? [];
        if (cand.some((t) => t.length > 42)) continue;
        if (/^\d{1,3}\.?$/.test(cand[0] ?? '')) continue;
        const sc = scoreKokurikulerHeaderRow(cand);
        if (sc > bestTop) {
          bestTop = sc;
          bestTopIdx = i;
        }
      }
      if (bestTopIdx !== -1 && bestTop >= 8) {
        headerIdx = bestTopIdx;
        headerScore = bestTop;
      }
    }

    let headerBottomY = Infinity;
    let pageAnchors = globalAnchors;
    let pageBoundaries = globalBoundaries;

    if (headerIdx >= 0 && headerScore >= 5) {
      const bandIndices = [headerIdx];
      const isMeta = (s: string) =>
        s.includes('satuan pendidikan') ||
        s.includes('lembar penilaian') ||
        s.includes('tahun pelajaran') ||
        s.includes('tema projek');

      let prevIdx = headerIdx - 1;
      while (prevIdx >= Math.max(0, headerIdx - 2)) {
        const cand = mergedLines[prevIdx];
        const gap = cand.y - mergedLines[bandIndices[0]].y;
        const candTexts = cand.segments.map((s) => s.str);
        const candNorm = normalizeText(candTexts.join(' '));
        if (gap > 24 || isMeta(candNorm)) break;
        if (scoreKokurikulerHeaderRow(candTexts) === 0) break;
        bandIndices.unshift(prevIdx);
        prevIdx--;
      }

      let nextIdx = headerIdx + 1;
      while (nextIdx < Math.min(mergedLines.length, headerIdx + 3)) {
        const cand = mergedLines[nextIdx];
        const gap = mergedLines[bandIndices[bandIndices.length - 1]].y - cand.y;
        const candTexts = cand.segments.map((s) => s.str);
        const candNorm = normalizeText(candTexts.join(' '));
        if (gap > 24 || /^\d{1,3}\.?$/.test(candTexts[0] ?? '') || candTexts.some((t) => t.length > 36)) {
          break;
        }
        if (
          scoreKokurikulerHeaderRow(candTexts) === 0 &&
          !/\b(akhir|capaian|peserta|didik|kokurikuler|deskripsi|predikat)\b/.test(candNorm)
        ) {
          break;
        }
        bandIndices.push(nextIdx);
        nextIdx++;
      }

      headerBottomY = mergedLines[bandIndices[bandIndices.length - 1]].y - 6;

      if (globalAnchors.length === 0) {
        const anchors: ColAnchor[] = [];
        for (const hIdx of bandIndices) {
          for (const seg of mergedLines[hIdx].segments) {
            const norm = normalizeText(seg.str);
            const existing = anchors.find((a) => {
              const overlap = seg.x <= a.endX + 4 && seg.endX >= a.x - 4;
              const close = Math.abs(a.centerX - seg.centerX) <= 16;
              const aNorm = normalizeText(a.label);
              if ((aNorm === 'no' || norm === 'no') && !overlap) return false;
              return overlap || close;
            });
            if (existing) {
              existing.label = `${existing.label} ${seg.str}`.replace(/\s+/g, ' ').trim();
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

        const boundaries: number[] = [];
        for (let i = 0; i < anchors.length - 1; i++) {
          const cur = anchors[i];
          const nxt = anchors[i + 1];
          const curNorm = normalizeText(cur.label);
          if (isNameHeader(curNorm)) {
            boundaries.push(nxt.x - 10);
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

    const pickColumn = (item: RawPdfItem): number => {
      const probeX = item.str.length > 14 ? item.x + 2 : item.centerX;
      for (let i = 0; i < pageBoundaries.length; i++) {
        if (probeX < pageBoundaries[i]) return i;
      }
      return pageAnchors.length - 1;
    };

    const bodyItems = items.filter((it) => it.y < headerBottomY && it.y > footerTopY);
    const bodyLines = mergedLines.filter((l) => l.y < headerBottomY && l.y > footerTopY);
    const leftMarginLimitX = pageBoundaries[1] ?? 220;

    const rowAnchorYs: number[] = [];
    for (const line of bodyLines) {
      const joinedNorm = normalizeText(line.segments.map((s) => s.str).join(' '));
      const startsNearLeft = (line.segments[0]?.x ?? Infinity) < leftMarginLimitX;

      if (
        startsNearLeft &&
        ((joinedNorm.startsWith('mengetahui') && joinedNorm.length < 45) ||
          joinedNorm.includes('keterangan predikat') ||
          joinedNorm.includes('rubrik penilaian') ||
          joinedNorm.includes('dimensi profil kelulusan') ||
          joinedNorm.includes('kriteria predikat asesmen') ||
          joinedNorm.includes('formulasi penulisan deskripsi') ||
          joinedNorm.startsWith('catatan data siswa nomor urut'))
      ) {
        footerTopY = Math.max(footerTopY, line.y + 6);
        break;
      }

      let hasCol0No = false;
      let hasPredicateCell = false;

      for (const seg of line.segments) {
        const col = pickColumn(seg);
        if (
          col === 0 &&
          (/^\d{1,3}\.?$/.test(seg.str) || /^\d{1,3}[.)]?\s+[A-Za-zÀ-ÿ]/.test(seg.str))
        ) {
          hasCol0No = true;
        }
        if (col > 0 && looksLikeKokurikulerPredicate(seg.str)) {
          hasPredicateCell = true;
        }
      }

      if (hasCol0No || hasPredicateCell) {
        if (
          rowAnchorYs.length === 0 ||
          Math.abs(rowAnchorYs[rowAnchorYs.length - 1] - line.y) > 8
        ) {
          rowAnchorYs.push(line.y);
        }
      }
    }

    const activeBodyItems = bodyItems.filter((it) => it.y > footerTopY);
    for (let r = 0; r < rowAnchorYs.length; r++) {
      const curY = rowAnchorYs[r];
      const topY = r === 0 ? headerBottomY : (rowAnchorYs[r - 1] + curY) / 2;
      const bottomY =
        r === rowAnchorYs.length - 1 ? footerTopY : (curY + rowAnchorYs[r + 1]) / 2;

      const bandItems = activeBodyItems
        .filter((it) => it.y <= topY && it.y > bottomY)
        .sort((a, b) => b.y - a.y || a.x - b.x);

      const cellsByCol: RawPdfItem[][] = Array.from({ length: pageAnchors.length }, () => []);
      for (const it of bandItems) {
        cellsByCol[pickColumn(it)].push(it);
      }

      const rowStrings = cellsByCol.map((colItems) => {
        if (colItems.length === 0) return '';
        const cellLines: { y: number; parts: RawPdfItem[] }[] = [];
        for (const it of colItems) {
          const ln = cellLines.find((l) => Math.abs(l.y - it.y) <= 4.0);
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

  if (allTableRows.length >= 2) return allTableRows;
  if (fallbackLines.length >= 2) return fallbackLines;

  throw new Error(
    'Berkas PDF tidak memuat tabel Lembar Penilaian Capaian Kokurikuler yang terbaca (pastikan bukan hasil scan gambar).'
  );
}

function mergeTwoHeaderRows(topRow: string[], subRow: string[]): string[] {
  const cols = Math.max(topRow.length, subRow.length);
  const out: string[] = [];
  for (let c = 0; c < cols; c++) {
    const top = (topRow[c] ?? '').trim();
    const sub = (subRow[c] ?? '').trim();
    const nt = normalizeText(top);
    const ns = normalizeText(sub);
    if (!top) out.push(sub);
    else if (!sub || nt === ns) out.push(top);
    else if (isPredicateHeader(ns) || isDescriptionHeader(ns)) out.push(sub);
    else out.push(`${top} ${sub}`.replace(/\s+/g, ' ').trim());
  }
  return out;
}

function inferNameColumnFromData(
  rows: unknown[][],
  startRow: number,
  students: Student[]
): { colIdx: number; effectiveStartRow: number } {
  const maxCols = rows.reduce((m, r) => Math.max(m, (r ?? []).length), 0);
  if (maxCols === 0) return { colIdx: -1, effectiveStartRow: startRow };

  let bestCol = -1;
  let bestHits = 0;
  let earliestRow = startRow;

  for (let c = 0; c < maxCols; c++) {
    let hits = 0;
    let firstHit = rows.length;
    for (let r = 0; r < Math.min(rows.length, 60); r++) {
      const raw = String(rows[r]?.[c] ?? '').trim();
      if (!raw || raw.length < 3 || raw.length > 90) continue;
      const { cleanName, nis, nisn } = splitEmbeddedNisFromName(raw, '', '');
      if (!cleanName) continue;
      if (matchStudent(nisn, nis, cleanName, students).student) {
        hits++;
        if (r < firstHit) firstHit = r;
      }
    }
    if (hits > bestHits) {
      bestHits = hits;
      bestCol = c;
      earliestRow = firstHit;
    }
  }

  if (bestCol !== -1 && bestHits >= 1) {
    return { colIdx: bestCol, effectiveStartRow: Math.min(startRow, earliestRow) };
  }

  let bestTextCol = -1;
  let bestScore = 0;
  for (let c = 0; c < maxCols; c++) {
    let sc = 0;
    for (let r = startRow; r < Math.min(rows.length, startRow + 40); r++) {
      const raw = String(rows[r]?.[c] ?? '').trim();
      if (!raw || raw.length < 3 || raw.length > 55) continue;
      if (/^\d+$/.test(raw) || looksLikeKokurikulerPredicate(raw)) continue;
      if (/[a-zA-Z]{2,}/.test(raw)) {
        const wc = raw.split(/\s+/).length;
        if (wc <= 6) sc += wc >= 2 ? 2 : 1;
      }
    }
    if (sc > bestScore) {
      bestScore = sc;
      bestTextCol = c;
    }
  }
  return { colIdx: bestTextCol, effectiveStartRow: startRow };
}

function parseRowsToKokurikulerUpload(
  rows: unknown[][],
  fileName: string,
  fileSizeBytes: number,
  fileFormat: 'Word' | 'PDF' | 'Excel',
  students: Student[]
): ParsedKokurikulerUpload {
  if (rows.length < 2) {
    throw new Error(
      'Isi berkas terlalu sedikit. Pastikan terdapat judul kolom dan minimal 1 baris data penilaian kokurikuler siswa.'
    );
  }

  const headerIdx = findHeaderRowIndex(rows);
  let rawHeaders = (rows[headerIdx] ?? []).map((c) => String(c ?? '').trim());
  let dataStartRow = headerIdx + 1;

  // Merge sub-header row if present
  const nextRow = rows[headerIdx + 1];
  if (nextRow) {
    const nextTexts = nextRow.map((c) => String(c ?? '').trim());
    const nextNorms = nextTexts.map((t) => normalizeText(t));
    const hasSeqNo = /^\d{1,3}\.?$/.test(nextTexts[0] ?? '');
    if (
      !hasSeqNo &&
      nextNorms.some(
        (n) =>
          isPredicateHeader(n) ||
          isDescriptionHeader(n) ||
          n === 'akhir' ||
          n === 'capaian' ||
          n === 'didik'
      )
    ) {
      rawHeaders = mergeTwoHeaderRows(rawHeaders, nextTexts);
      dataStartRow = headerIdx + 2;
    }
  }

  const normHeaders = rawHeaders.map((h) => normalizeText(h));
  let nameCol = normHeaders.findIndex((h) => isNameHeader(h));
  const nisnCol = normHeaders.findIndex((h) => isNisnHeader(h));
  const nisCol = normHeaders.findIndex((h) => isNisHeader(h));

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

  // Prefer "Predikat Akhir" specifically before generic "Predikat" / "Nilai"
  let predCol = normHeaders.findIndex((h) => h.includes('predikat akhir'));
  if (predCol === -1) {
    predCol = normHeaders.findIndex((h) => isPredicateHeader(h));
  }

  let descCol = normHeaders.findIndex((h) => h.includes('deskripsi capaian'));
  if (descCol === -1) {
    descCol = normHeaders.findIndex((h) => isDescriptionHeader(h));
  }

  const maxCols = rows.reduce((m, r) => Math.max(m, (r ?? []).length), rawHeaders.length);
  const sampleEnd = Math.min(rows.length, dataStartRow + 30);

  // Content-based fallback for Predikat Akhir
  if (predCol === -1) {
    let bestPredCol = -1;
    let bestHits = 0;
    for (let c = 0; c < maxCols; c++) {
      if (c === nameCol || c === nisnCol || c === nisCol || c === descCol) continue;
      if (c === 0 && c < nameCol) continue;
      let hits = 0;
      for (let r = dataStartRow; r < sampleEnd; r++) {
        const val = String(rows[r]?.[c] ?? '').trim();
        if (looksLikeKokurikulerPredicate(val)) hits++;
      }
      if (hits > bestHits) {
        bestHits = hits;
        bestPredCol = c;
      }
    }
    if (bestPredCol !== -1 && bestHits >= 1) predCol = bestPredCol;
  }

  // Content-based fallback for Deskripsi Capaian (longest narrative column)
  if (descCol === -1) {
    let bestDescCol = -1;
    let bestAvg = 22;
    for (let c = 0; c < maxCols; c++) {
      if (c === nameCol || c === nisnCol || c === nisCol || c === predCol) continue;
      if (c === 0 && c < nameCol) continue;
      let totalLen = 0;
      let count = 0;
      for (let r = dataStartRow; r < sampleEnd; r++) {
        const val = String(rows[r]?.[c] ?? '').trim();
        if (val.length >= 18 && !/^\d+(\.\d+)?$/.test(val)) {
          totalLen += val.length;
          count++;
        }
      }
      if (count >= 1 && totalLen / count > bestAvg) {
        bestAvg = totalLen / count;
        bestDescCol = c;
      }
    }
    if (bestDescCol !== -1) descCol = bestDescCol;
  }

  if (predCol === -1 && descCol === -1) {
    throw new Error(
      'Kolom "Predikat Akhir" maupun "Deskripsi Capaian" tidak ditemukan pada berkas.'
    );
  }

  const stagedRows: StagedKokurikulerRow[] = [];
  const warnings: string[] = [];
  let seq = 1;

  for (let r = dataStartRow; r < rows.length; r++) {
    const row = rows[r] ?? [];
    const rawName = nameCol >= 0 ? String(row[nameCol] ?? '').trim() : '';
    const rawNisn = nisnCol >= 0 ? String(row[nisnCol] ?? '').trim() : '';
    const rawNis = nisCol >= 0 ? String(row[nisCol] ?? '').trim() : '';

    const { cleanName, nis, nisn } = splitEmbeddedNisFromName(rawName, rawNis, rawNisn);
    if (!cleanName && !nisn && !nis) continue;

    const normName = normalizeText(cleanName);
    if (
      isNameHeader(normName) ||
      normName.startsWith('rata rata') ||
      normName.startsWith('jumlah') ||
      normName.startsWith('total') ||
      normName.startsWith('mengetahui')
    ) {
      continue;
    }

    const rawPred = predCol >= 0 ? String(row[predCol] ?? '').trim() : '';
    const rawDesc = descCol >= 0 ? String(row[descCol] ?? '').trim() : '';
    const predicate = rawPred && rawPred !== '-' && rawPred !== '—' ? rawPred : '';
    const description = rawDesc && rawDesc !== '-' && rawDesc !== '—' ? rawDesc : '';

    if (!predicate && !description) continue;

    const { student, matchStatus } = matchStudent(nisn, nis, cleanName, students);
    stagedRows.push({
      rowId: `kok-${r}-${seq}`,
      rowNumber: seq,
      fileNis: nisn || nis,
      fileStudentName: cleanName || nisn || nis || `Siswa Baris ${r + 1}`,
      mappedStudentId: student?.id ?? '',
      matchStatus,
      predicate,
      description,
    });
    seq++;
  }

  if (stagedRows.length === 0) {
    throw new Error(
      'Berkas terbaca, namun belum ada data Predikat Akhir atau Deskripsi Capaian yang terisi.'
    );
  }

  return {
    fileName,
    fileSizeBytes,
    fileFormat,
    uploadedAt: new Date().toISOString(),
    rows: stagedRows,
    warnings,
  };
}

export async function parseKokurikulerFile(
  file: File,
  students: Student[]
): Promise<ParsedKokurikulerUpload> {
  const lowerName = file.name.toLowerCase();
  const buffer = await file.arrayBuffer();

  if (lowerName.endsWith('.pdf') || file.type === 'application/pdf') {
    const rows = await extractRowsFromPdf(buffer);
    return parseRowsToKokurikulerUpload(rows, file.name, file.size, 'PDF', students);
  }

  if (
    lowerName.endsWith('.docx') ||
    lowerName.endsWith('.doc') ||
    file.type.includes('word') ||
    file.type.includes('officedocument.wordprocessingml')
  ) {
    const rows = await extractRowsFromWord(file, buffer);
    return parseRowsToKokurikulerUpload(rows, file.name, file.size, 'Word', students);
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
    return parseRowsToKokurikulerUpload(rows, file.name, file.size, 'Excel', students);
  }

  throw new Error(
    'Format berkas tidak didukung. Unggah berkas berformat Word (.docx/.doc), PDF (.pdf), atau Excel (.xlsx/.xls/.csv).'
  );
}

function toShortKokurikulerCode(predicate: string): string {
  const norm = normalizeText(predicate);
  if (!norm) return '';
  if (norm === 'sb' || norm.includes('sangat berkembang') || norm.includes('sangat baik')) {
    return 'SB';
  }
  if (norm === 'bsh' || norm.includes('berkembang sesuai harapan') || norm === 'baik' || norm === 'b') {
    return 'BSH';
  }
  if (norm === 'mb' || norm.includes('mulai berkembang') || norm.includes('sedang berkembang') || norm === 'cukup' || norm === 'c') {
    return 'MB';
  }
  if (norm === 'bb' || norm.includes('belum berkembang') || norm.includes('perlu bimbingan') || norm === 'd') {
    return 'BB';
  }
  return predicate.trim();
}

export async function downloadKokurikulerTemplate({
  students,
  reports,
  config,
  school,
  classProfile,
}: DownloadKokurikulerTemplateOptions): Promise<void> {
  const activeStudents = students.filter(
    (s) => s.placementStatus !== 'Mutasi Keluar'
  );
  const semWord = config.activeSemester === 1 ? 'Ganjil' : 'Genap';
  const schoolName = school?.name?.trim() || 'UPTD SD NEGERI';
  const schoolAddress = school?.address?.trim() || 'Alamat Satuan Pendidikan';
  const schoolCity = school?.city?.trim() || 'Oelii';
  const principalName = school?.principalName?.trim() || 'Kepala Sekolah';
  const principalNip = school?.principalNip?.trim() || '-';
  const teacherName =
    classProfile?.homeroomTeacherName?.trim() ||
    school?.homeroomTeacherName?.trim() ||
    `Guru Kelas ${config.classLevel}`;
  const teacherNip =
    classProfile?.homeroomTeacherNip?.trim() ||
    school?.homeroomTeacherNip?.trim() ||
    '-';

  const firstSavedTheme = activeStudents
    .map((s) => reports[s.id]?.kokurikulerTheme?.trim())
    .find((t) => Boolean(t));
  const themeLabel = firstSavedTheme || 'Bangunlah Jiwa & Raga';
  const projectLabel = 'Operasi Semut & Tata Ruang Kelasku';
  const currentYear =
    config.schoolYear.split('/')[1]?.trim() ||
    String(new Date().getFullYear());

  const NAVY = '1E3A8A';
  const BLUE = '2563EB';
  const BORDER_GRAY = '94A3B8';
  const FONT = 'Calibri';

  const solidBorder = (color = BORDER_GRAY, size = 4) => ({
    style: BorderStyle.SINGLE,
    size,
    color,
  });

  const noBorder = {
    style: BorderStyle.NONE,
    size: 0,
    color: 'FFFFFF',
  };

  const fullCellBorders = {
    top: solidBorder(BORDER_GRAY, 4),
    bottom: solidBorder(BORDER_GRAY, 4),
    left: solidBorder(BORDER_GRAY, 4),
    right: solidBorder(BORDER_GRAY, 4),
  };

  const headerCellBorders = {
    top: solidBorder(NAVY, 6),
    bottom: solidBorder(NAVY, 6),
    left: solidBorder('3B82F6', 4),
    right: solidBorder('3B82F6', 4),
  };

  const makeHeaderCell = (
    lines: string[],
    widthDxa: number,
    options?: {
      fill?: string;
      rowSpan?: number;
      columnSpan?: number;
      fontSize?: number;
    }
  ) =>
    new TableCell({
      width: { size: widthDxa, type: WidthType.DXA },
      rowSpan: options?.rowSpan,
      columnSpan: options?.columnSpan,
      verticalAlign: VerticalAlign.CENTER,
      shading: {
        type: ShadingType.CLEAR,
        fill: options?.fill ?? NAVY,
        color: 'auto',
      },
      borders: headerCellBorders,
      margins: { top: 80, bottom: 80, left: 60, right: 60 },
      children: lines.map(
        (line, i) =>
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: i < lines.length - 1 ? 20 : 0 },
            children: [
              new TextRun({
                text: line,
                bold: true,
                size: options?.fontSize ?? 17,
                font: FONT,
                color: 'FFFFFF',
              }),
            ],
          })
      ),
    });

  // Total fixed width = 10200 DXA (A4 portrait with 1.25cm margins ≈ 10488 DXA)
  const colW = {
    no: 460,
    name: 1960,
    gender: 460,
    dim1: 680,
    dim2: 680,
    dim3: 680,
    dim4: 680,
    pred: 960,
    desc: 3640,
  };

  const headerRow1 = new TableRow({
    tableHeader: true,
    children: [
      makeHeaderCell(['No'], colW.no, { rowSpan: 2 }),
      makeHeaderCell(['Nama Lengkap Siswa'], colW.name, { rowSpan: 2 }),
      makeHeaderCell(['L/P'], colW.gender, { rowSpan: 2 }),
      makeHeaderCell(
        ['Dimensi Profil Kelulusan', '(KBC & P5)'],
        colW.dim1 + colW.dim2 + colW.dim3 + colW.dim4,
        { columnSpan: 4, fill: NAVY, fontSize: 16 }
      ),
      makeHeaderCell(['Predikat', 'Akhir'], colW.pred, { rowSpan: 2 }),
      makeHeaderCell(['Deskripsi Capaian (Rapor Siswa)'], colW.desc, {
        rowSpan: 2,
      }),
    ],
  });

  const headerRow2 = new TableRow({
    tableHeader: true,
    children: [
      makeHeaderCell(['DIM 1', '(KSH)'], colW.dim1, { fill: BLUE, fontSize: 15 }),
      makeHeaderCell(['DIM 2', '(KMD)'], colW.dim2, { fill: BLUE, fontSize: 15 }),
      makeHeaderCell(['DIM 3', '(KLB)'], colW.dim3, { fill: BLUE, fontSize: 15 }),
      makeHeaderCell(['DIM 4', '(IMTAQ)'], colW.dim4, { fill: BLUE, fontSize: 15 }),
    ],
  });

  const dataRows: TableRow[] = activeStudents.map((stu, idx) => {
    const rep = reports[stu.id];
    const savedPredRaw = rep?.kokurikulerPredicate?.trim() ?? '';
    const shortPred = toShortKokurikulerCode(savedPredRaw);
    const savedDesc = rep?.kokurikulerDescription?.trim() ?? '';
    const dimDefault = shortPred || '';

    const predFill =
      shortPred === 'SB'
        ? 'DCFCE7'
        : shortPred === 'BSH'
          ? 'E0F2FE'
          : shortPred === 'MB'
            ? 'FEF3C7'
            : shortPred === 'BB'
              ? 'FEE2E2'
              : undefined;
    const predTextColor =
      shortPred === 'SB'
        ? '166534'
        : shortPred === 'BSH'
          ? '075985'
          : shortPred === 'MB'
            ? '92400E'
            : shortPred === 'BB'
              ? '991B1B'
              : '0F172A';

    const makeBodyCell = (
      text: string,
      widthDxa: number,
      opts?: {
        bold?: boolean;
        align?: (typeof AlignmentType)[keyof typeof AlignmentType];
        fill?: string;
        color?: string;
        size?: number;
      }
    ) =>
      new TableCell({
        width: { size: widthDxa, type: WidthType.DXA },
        verticalAlign: VerticalAlign.CENTER,
        shading: opts?.fill
          ? { type: ShadingType.CLEAR, fill: opts.fill, color: 'auto' }
          : undefined,
        borders: fullCellBorders,
        margins: { top: 80, bottom: 80, left: 70, right: 70 },
        children: [
          new Paragraph({
            alignment: opts?.align ?? AlignmentType.CENTER,
            spacing: { before: 0, after: 0 },
            children: [
              new TextRun({
                text,
                bold: opts?.bold ?? false,
                size: opts?.size ?? 17,
                font: FONT,
                color: opts?.color ?? '1E293B',
              }),
            ],
          }),
        ],
      });

    return new TableRow({
      cantSplit: true,
      children: [
        makeBodyCell(String(idx + 1), colW.no),
        makeBodyCell(stu.name, colW.name, {
          bold: true,
          align: AlignmentType.LEFT,
          color: '0F172A',
        }),
        makeBodyCell(stu.gender || '', colW.gender),
        makeBodyCell(dimDefault, colW.dim1, { bold: Boolean(dimDefault), size: 16 }),
        makeBodyCell(dimDefault, colW.dim2, { bold: Boolean(dimDefault), size: 16 }),
        makeBodyCell(dimDefault, colW.dim3, { bold: Boolean(dimDefault), size: 16 }),
        makeBodyCell(dimDefault, colW.dim4, { bold: Boolean(dimDefault), size: 16 }),
        makeBodyCell(savedPredRaw || '', colW.pred, {
          bold: true,
          fill: predFill,
          color: predTextColor,
          size: 16,
        }),
        makeBodyCell(savedDesc, colW.desc, {
          align: AlignmentType.LEFT,
          size: 16,
          color: '1E293B',
        }),
      ],
    });
  });

  // Title banner table (left title + right KELAS badge)
  const titleBannerTable = new Table({
    width: { size: 10200, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: {
      top: noBorder,
      bottom: solidBorder('CBD5E1', 4),
      left: noBorder,
      right: noBorder,
      insideHorizontal: noBorder,
      insideVertical: noBorder,
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 8100, type: WidthType.DXA },
            borders: { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder },
            margins: { top: 40, bottom: 80, left: 0, right: 80 },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 30 },
                children: [
                  new TextRun({
                    text: 'LEMBAR PENILAIAN CAPAIAN KOKURIKULER SISWA',
                    bold: true,
                    size: 22,
                    font: FONT,
                    color: NAVY,
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: 'Tema: ',
                    bold: true,
                    size: 17,
                    font: FONT,
                    color: '334155',
                  }),
                  new TextRun({
                    text: `${themeLabel}  |  `,
                    size: 17,
                    font: FONT,
                    color: '334155',
                  }),
                  new TextRun({
                    text: 'Proyek: ',
                    bold: true,
                    size: 17,
                    font: FONT,
                    color: '334155',
                  }),
                  new TextRun({
                    text: `${projectLabel}  |  `,
                    size: 17,
                    font: FONT,
                    color: '334155',
                  }),
                  new TextRun({
                    text: 'Semester: ',
                    bold: true,
                    size: 17,
                    font: FONT,
                    color: '334155',
                  }),
                  new TextRun({
                    text: semWord,
                    size: 17,
                    font: FONT,
                    color: '334155',
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 2100, type: WidthType.DXA },
            verticalAlign: VerticalAlign.CENTER,
            shading: { type: ShadingType.CLEAR, fill: NAVY, color: 'auto' },
            borders: {
              top: solidBorder(NAVY, 4),
              bottom: solidBorder(NAVY, 4),
              left: solidBorder(NAVY, 4),
              right: solidBorder(NAVY, 4),
            },
            margins: { top: 70, bottom: 70, left: 80, right: 80 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: `KELAS ${config.classLevel} • SEM ${config.activeSemester}`,
                    bold: true,
                    size: 17,
                    font: FONT,
                    color: 'FFFFFF',
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  // Main 9-column table
  const mainTable = new Table({
    width: { size: 10200, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    rows: [headerRow1, headerRow2, ...dataRows],
  });

  // Legend & Criteria 2-column box (matching Page 2 of uploaded PDF)
  const makeLegendLine = (prefix: string, body: string) =>
    new Paragraph({
      spacing: { before: 0, after: 40 },
      children: [
        new TextRun({
          text: prefix,
          bold: true,
          size: 16,
          font: FONT,
          color: '0F172A',
        }),
        new TextRun({
          text: body,
          size: 16,
          font: FONT,
          color: '334155',
        }),
      ],
    });

  const legendTable = new Table({
    width: { size: 10200, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 5000, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, fill: 'F8FAFC', color: 'auto' },
            borders: {
              top: solidBorder('CBD5E1', 4),
              bottom: solidBorder('CBD5E1', 4),
              left: solidBorder('CBD5E1', 4),
              right: solidBorder('CBD5E1', 4),
            },
            margins: { top: 100, bottom: 100, left: 120, right: 120 },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 60 },
                children: [
                  new TextRun({
                    text: 'Dimensi Profil Kelulusan (KBC & P5)',
                    bold: true,
                    size: 17,
                    font: FONT,
                    color: NAVY,
                  }),
                ],
              }),
              makeLegendLine(
                'DIM 1 (KSH): ',
                'Higienitas raga, sanitasi meja & pemilahan sampah.'
              ),
              makeLegendLine(
                'DIM 2 (KMD): ',
                'Inisiatif merawat meja belajar & loker tanpa teguran.'
              ),
              makeLegendLine(
                'DIM 3 (KLB): ',
                'Gotong royong regu piket & estetika sudut kelas.'
              ),
              makeLegendLine(
                'DIM 4 (IMTAQ): ',
                'Pengamalan kebersihan wujud syukur & ibadah.'
              ),
            ],
          }),
          new TableCell({
            width: { size: 200, type: WidthType.DXA },
            borders: { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder },
            children: [new Paragraph({ children: [] })],
          }),
          new TableCell({
            width: { size: 5000, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, fill: 'F8FAFC', color: 'auto' },
            borders: {
              top: solidBorder('CBD5E1', 4),
              bottom: solidBorder('CBD5E1', 4),
              left: solidBorder('CBD5E1', 4),
              right: solidBorder('CBD5E1', 4),
            },
            margins: { top: 100, bottom: 100, left: 120, right: 120 },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 60 },
                children: [
                  new TextRun({
                    text: 'Kriteria Predikat Asesmen',
                    bold: true,
                    size: 17,
                    font: FONT,
                    color: NAVY,
                  }),
                ],
              }),
              makeLegendLine(
                'SB (Sangat Berkembang): ',
                'Inisiatif tinggi konsisten & membimbing rekan (Dominan predikat SB).'
              ),
              makeLegendLine(
                'BSH (Berkembang Sesuai Harapan): ',
                'Menuntaskan aksi mandiri & cermat (Dominan predikat BSH).'
              ),
              makeLegendLine(
                'MB (Mulai Berkembang): ',
                'Berpartisipasi dengan arahan berkala.'
              ),
              makeLegendLine(
                'BB (Belum Berkembang): ',
                'Perlu pendampingan intensif pendidik.'
              ),
            ],
          }),
        ],
      }),
    ],
  });

  // Formula box (matching Page 2 of uploaded PDF)
  const dashedBlue = {
    style: BorderStyle.DASHED,
    size: 6,
    color: '60A5FA',
  };
  const formulaTable = new Table({
    width: { size: 10200, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 10200, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, fill: 'EFF6FF', color: 'auto' },
            borders: {
              top: dashedBlue,
              bottom: dashedBlue,
              left: dashedBlue,
              right: dashedBlue,
            },
            margins: { top: 90, bottom: 90, left: 140, right: 140 },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 50 },
                children: [
                  new TextRun({
                    text: 'Formulasi Penulisan Deskripsi Capaian Kokurikuler Rapor Siswa',
                    bold: true,
                    size: 17,
                    font: FONT,
                    color: BLUE,
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 0, after: 40 },
                children: [
                  new TextRun({
                    text: '[Ananda] + [Nama Lengkap Siswa] + [Kategori Predikat] + [Dimensi Penilaian Terunggul/Dikuatkan] + [Tema Kegiatan / Proyek]',
                    bold: true,
                    size: 16,
                    font: FONT,
                    color: NAVY,
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: 'Dirumuskan dengan kalimat baku, apresiatif, serta memuat dimensi penonjolan karakter peserta didik selama semester berjalan.',
                    italics: true,
                    size: 15,
                    font: FONT,
                    color: '2563EB',
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  // Signature block (2 columns, borderless)
  const signatureTable = new Table({
    width: { size: 10200, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: {
      top: noBorder,
      bottom: noBorder,
      left: noBorder,
      right: noBorder,
      insideHorizontal: noBorder,
      insideVertical: noBorder,
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 5100, type: WidthType.DXA },
            borders: { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 20 },
                children: [
                  new TextRun({ text: 'Mengetahui,', size: 18, font: FONT, color: '0F172A' }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 520 },
                children: [
                  new TextRun({
                    text: `Kepala ${schoolName}`,
                    bold: true,
                    size: 18,
                    font: FONT,
                    color: '0F172A',
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 20 },
                children: [
                  new TextRun({
                    text: principalName,
                    bold: true,
                    underline: {},
                    size: 18,
                    font: FONT,
                    color: '0F172A',
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: `NIP. ${principalNip}`,
                    size: 16,
                    font: FONT,
                    color: '334155',
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 5100, type: WidthType.DXA },
            borders: { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 20 },
                children: [
                  new TextRun({
                    text: `${schoolCity}, .................................. ${currentYear}`,
                    size: 18,
                    font: FONT,
                    color: '0F172A',
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 520 },
                children: [
                  new TextRun({
                    text: `Guru Kelas ${config.classLevel} / Penyusun:`,
                    bold: true,
                    size: 18,
                    font: FONT,
                    color: '0F172A',
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 20 },
                children: [
                  new TextRun({
                    text: teacherName,
                    bold: true,
                    underline: {},
                    size: 18,
                    font: FONT,
                    color: '0F172A',
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: `NIP. ${teacherNip}`,
                    size: 16,
                    font: FONT,
                    color: '334155',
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
            margin: {
              top: 680,
              bottom: 680,
              left: 720,
              right: 720,
            },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.LEFT,
                border: {
                  top: solidBorder('CBD5E1', 4),
                },
                spacing: { before: 80, after: 0 },
                children: [
                  new TextRun({
                    text: `${schoolName} • Asesmen Kokurikuler TP ${config.schoolYear}          Halaman `,
                    size: 16,
                    font: FONT,
                    color: '64748B',
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    size: 16,
                    font: FONT,
                    color: '64748B',
                  }),
                  new TextRun({
                    text: ' dari ',
                    size: 16,
                    font: FONT,
                    color: '64748B',
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    size: 16,
                    font: FONT,
                    color: '64748B',
                  }),
                ],
              }),
            ],
          }),
        },
        children: [
          // Kop Sekolah
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 20 },
            children: [
              new TextRun({
                text: schoolName.toUpperCase(),
                bold: true,
                size: 26,
                font: FONT,
                color: NAVY,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 140 },
            border: {
              bottom: {
                style: BorderStyle.DOUBLE,
                size: 12,
                color: NAVY,
              },
            },
            children: [
              new TextRun({
                text: `${schoolAddress}  |  TP. ${config.schoolYear}`,
                size: 17,
                font: FONT,
                color: '475569',
              }),
            ],
          }),

          // Judul Lembar & Badge Kelas
          titleBannerTable,
          new Paragraph({ spacing: { before: 0, after: 120 }, children: [] }),

          // Tabel 9 Kolom Penilaian Kokurikuler
          mainTable,
          new Paragraph({ spacing: { before: 0, after: 160 }, children: [] }),

          // Kotak Dimensi Profil Kelulusan & Kriteria Predikat Asesmen
          legendTable,
          new Paragraph({ spacing: { before: 0, after: 140 }, children: [] }),

          // Kotak Formulasi Penulisan Deskripsi
          formulaTable,
          new Paragraph({ spacing: { before: 0, after: 220 }, children: [] }),

          // Blok Pengesahan Tanda Tangan
          signatureTable,
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeYear = config.schoolYear.replace(/[^0-9A-Za-z-]/g, '-');
  a.href = url;
  a.download = `Format_Penilaian_Capaian_Kokurikuler_Kelas_${config.classLevel}_Sem${config.activeSemester}_${safeYear}.docx`;
  a.click();
  URL.revokeObjectURL(url);
}
