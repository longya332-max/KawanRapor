import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AcademicConfig,
  SchoolProfile,
  Student,
  StudentSemesterReport,
} from '../types/rapor';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface StagedAttendanceRow {
  rowId: string;
  rowNumber: number;
  fileNis: string;
  fileStudentName: string;
  mappedStudentId: string;
  matchStatus: 'auto_nis' | 'auto_name' | 'unmatched';
  sick: number | null;
  permission: number | null;
  alpha: number | null;
  homeroomNote: string;
}

export interface ParsedAttendanceUpload {
  fileName: string;
  fileSizeBytes: number;
  fileFormat: 'Word' | 'PDF' | 'Excel';
  uploadedAt: string;
  rows: StagedAttendanceRow[];
  warnings: string[];
}

export interface DownloadAttendanceTemplateOptions {
  students: Student[];
  reports: Record<string, StudentSemesterReport>;
  config: AcademicConfig;
  school?: SchoolProfile;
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

function isSickHeader(norm: string): boolean {
  return norm === 's' || norm === 'sakit' || norm.includes('sakit');
}

function isPermissionHeader(norm: string): boolean {
  return norm === 'i' || norm === 'izin' || norm === 'ijin' || norm.includes('izin') || norm.includes('ijin');
}

function isAlphaHeader(norm: string): boolean {
  return (
    norm === 'a' ||
    norm === 'alpa' ||
    norm === 'alpha' ||
    norm === 'tk' ||
    norm.includes('alpa') ||
    norm.includes('alpha') ||
    norm.includes('tanpa keterangan')
  );
}

function isNoteHeader(norm: string): boolean {
  return (
    norm.includes('catatan wali kelas') ||
    norm.includes('catatan evaluatif') ||
    norm.includes('catatan guru') ||
    norm === 'catatan' ||
    norm.includes('catatan') ||
    norm.includes('keterangan') ||
    norm.includes('pesan')
  );
}

function parseAttendanceNumber(raw: unknown): number | null {
  const str = String(raw ?? '').trim();
  if (!str) return null;
  if (str === '-' || str === '—' || str === '–') return 0;
  const match = str.match(/(\d{1,3})/);
  if (!match) return null;
  const val = Number(match[1]);
  if (!Number.isFinite(val)) return null;
  return Math.max(0, Math.min(180, Math.round(val)));
}

function scoreAttendanceHeaderRow(row: unknown[]): number {
  let score = 0;
  for (const cell of row) {
    const norm = normalizeText(cell);
    if (!norm) continue;
    if (norm === 'no' || norm === 'nomor') score += 1;
    if (isNameHeader(norm)) score += 6;
    if (isNisnHeader(norm)) score += 3;
    if (isNisHeader(norm)) score += 3;
    if (isSickHeader(norm)) score += 4;
    if (isPermissionHeader(norm)) score += 4;
    if (isAlphaHeader(norm)) score += 4;
    if (isNoteHeader(norm)) score += 5;
  }
  return score;
}

function findHeaderRowIndex(rows: unknown[][]): number {
  const limit = Math.min(rows.length, 35);
  let bestIdx = 0;
  let bestScore = -1;
  for (let i = 0; i < limit; i++) {
    const sc = scoreAttendanceHeaderRow(rows[i] ?? []);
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
      ...grid.slice(0, 10).map((r) => scoreAttendanceHeaderRow(r))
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
      if (r <= 1 && scoreAttendanceHeaderRow(row) >= 6) continue;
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
    const hScore = scoreAttendanceHeaderRow(rows[hIdx] ?? []);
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
        'Berkas Word (.docx) tidak dapat dibaca. Pastikan berkas tidak rusak dan berisi tabel Rekap Presensi dan Catatan Wali Kelas.'
      );
    }
    throw new Error(
      'Tabel Rekap Presensi dan Catatan Wali Kelas tidak ditemukan pada berkas Word (.docx).'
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
    'Format Word lama (.doc biner 97-2003) tidak dapat dibaca langsung di browser. Simpan ulang sebagai Word (.docx) atau Excel (.xlsx) lalu unggah kembali.'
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
      if (txt.includes('halaman ')) {
        footerTopY = Math.max(footerTopY, mergedLines[i].y + 8);
      }
    }

    const lineTexts = mergedLines.map((l) => l.segments.map((s) => s.str));
    let headerIdx = -1;
    let headerScore = 0;

    if (globalAnchors.length === 0) {
      headerIdx = findHeaderRowIndex(lineTexts);
      headerScore = scoreAttendanceHeaderRow(lineTexts[headerIdx] ?? []);
    } else {
      const topLimit = Math.min(lineTexts.length, 6);
      let bestTop = 0;
      let bestTopIdx = -1;
      for (let i = 0; i < topLimit; i++) {
        const cand = lineTexts[i] ?? [];
        if (cand.some((t) => t.length > 42)) continue;
        if (/^\d{1,3}\.?$/.test(cand[0] ?? '')) continue;
        const sc = scoreAttendanceHeaderRow(cand);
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
      let nextIdx = headerIdx + 1;
      while (nextIdx < Math.min(mergedLines.length, headerIdx + 3)) {
        const cand = mergedLines[nextIdx];
        const gap = mergedLines[bandIndices[bandIndices.length - 1]].y - cand.y;
        const candTexts = cand.segments.map((s) => s.str);
        if (gap > 24 || /^\d{1,3}\.?$/.test(candTexts[0] ?? '') || candTexts.some((t) => t.length > 36)) {
          break;
        }
        if (scoreAttendanceHeaderRow(candTexts) === 0) break;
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
              const close = Math.abs(a.centerX - seg.centerX) <= 14;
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

      if (startsNearLeft && joinedNorm.startsWith('mengetahui') && joinedNorm.length < 45) {
        footerTopY = Math.max(footerTopY, line.y + 6);
        break;
      }

      let hasCol0No = false;
      for (const seg of line.segments) {
        const col = pickColumn(seg);
        if (
          col === 0 &&
          (/^\d{1,3}\.?$/.test(seg.str) || /^\d{1,3}[.)]?\s+[A-Za-zÀ-ÿ]/.test(seg.str))
        ) {
          hasCol0No = true;
        }
      }

      if (hasCol0No) {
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
    'Berkas PDF tidak memuat tabel Rekap Presensi dan Catatan Wali Kelas yang terbaca (pastikan bukan hasil scan gambar).'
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
    else if (
      isSickHeader(ns) ||
      isPermissionHeader(ns) ||
      isAlphaHeader(ns) ||
      isNoteHeader(ns)
    ) {
      out.push(sub);
    } else {
      out.push(`${top} ${sub}`.replace(/\s+/g, ' ').trim());
    }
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

  return { colIdx: -1, effectiveStartRow: startRow };
}

function parseRowsToAttendanceUpload(
  rows: unknown[][],
  fileName: string,
  fileSizeBytes: number,
  fileFormat: 'Word' | 'PDF' | 'Excel',
  students: Student[]
): ParsedAttendanceUpload {
  if (rows.length < 2) {
    throw new Error(
      'Isi berkas terlalu sedikit. Pastikan terdapat judul kolom dan minimal 1 baris data presensi & catatan siswa.'
    );
  }

  const headerIdx = findHeaderRowIndex(rows);
  let rawHeaders = (rows[headerIdx] ?? []).map((c) => String(c ?? '').trim());
  let dataStartRow = headerIdx + 1;

  const nextRow = rows[headerIdx + 1];
  if (nextRow) {
    const nextTexts = nextRow.map((c) => String(c ?? '').trim());
    const nextNorms = nextTexts.map((t) => normalizeText(t));
    const hasSeqNo = /^\d{1,3}\.?$/.test(nextTexts[0] ?? '');
    if (
      !hasSeqNo &&
      nextNorms.some(
        (n) =>
          isSickHeader(n) ||
          isPermissionHeader(n) ||
          isAlphaHeader(n) ||
          isNoteHeader(n)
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

  const sickCol = normHeaders.findIndex((h) => isSickHeader(h));
  const permCol = normHeaders.findIndex((h) => isPermissionHeader(h));
  const alphaCol = normHeaders.findIndex((h) => isAlphaHeader(h));
  let noteCol = normHeaders.findIndex((h) => h.includes('catatan wali kelas'));
  if (noteCol === -1) {
    noteCol = normHeaders.findIndex((h) => isNoteHeader(h));
  }

  if (sickCol === -1 && permCol === -1 && alphaCol === -1 && noteCol === -1) {
    throw new Error(
      'Kolom Presensi (Sakit / Izin / Alpa) maupun Catatan Wali Kelas tidak ditemukan pada berkas.'
    );
  }

  const stagedRows: StagedAttendanceRow[] = [];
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

    const sick = sickCol >= 0 ? parseAttendanceNumber(row[sickCol]) : null;
    const permission = permCol >= 0 ? parseAttendanceNumber(row[permCol]) : null;
    const alpha = alphaCol >= 0 ? parseAttendanceNumber(row[alphaCol]) : null;
    const rawNote = noteCol >= 0 ? String(row[noteCol] ?? '').trim() : '';
    const homeroomNote = rawNote && rawNote !== '-' && rawNote !== '—' ? rawNote : '';

    if (sick === null && permission === null && alpha === null && !homeroomNote) {
      continue;
    }

    const { student, matchStatus } = matchStudent(nisn, nis, cleanName, students);
    stagedRows.push({
      rowId: `att-${r}-${seq}`,
      rowNumber: seq,
      fileNis: nisn || nis,
      fileStudentName: cleanName || nisn || nis || `Siswa Baris ${r + 1}`,
      mappedStudentId: student?.id ?? '',
      matchStatus,
      sick,
      permission,
      alpha,
      homeroomNote,
    });
    seq++;
  }

  if (stagedRows.length === 0) {
    throw new Error(
      'Berkas terbaca, namun belum ada data Presensi (Sakit/Izin/Alpa) atau Catatan Wali Kelas yang terisi.'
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

export async function parseAttendanceNoteFile(
  file: File,
  students: Student[]
): Promise<ParsedAttendanceUpload> {
  const lowerName = file.name.toLowerCase();
  const buffer = await file.arrayBuffer();

  if (lowerName.endsWith('.pdf') || file.type === 'application/pdf') {
    const rows = await extractRowsFromPdf(buffer);
    return parseRowsToAttendanceUpload(rows, file.name, file.size, 'PDF', students);
  }

  if (
    lowerName.endsWith('.docx') ||
    lowerName.endsWith('.doc') ||
    file.type.includes('word') ||
    file.type.includes('officedocument.wordprocessingml')
  ) {
    const rows = await extractRowsFromWord(file, buffer);
    return parseRowsToAttendanceUpload(rows, file.name, file.size, 'Word', students);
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
    return parseRowsToAttendanceUpload(rows, file.name, file.size, 'Excel', students);
  }

  throw new Error(
    'Format berkas tidak didukung. Unggah berkas berformat Excel (.xlsx/.xls/.csv), Word (.docx/.doc), atau PDF (.pdf).'
  );
}

export function downloadAttendanceNoteTemplate({
  students,
  reports,
  config,
  school,
}: DownloadAttendanceTemplateOptions): void {
  const activeStudents = students.filter(
    (s) => s.placementStatus !== 'Mutasi Keluar'
  );
  const semLabel =
    config.activeSemester === 1 ? 'Semester 1 (Ganjil)' : 'Semester 2 (Genap)';

  const sheetData: (string | number)[][] = [
    ['FORMAT REKAP PRESENSI DAN CATATAN WALI KELAS'],
    [
      'Satuan Pendidikan',
      school?.name ?? 'Sekolah Dasar',
      '',
      'Kelas',
      config.rombelName,
    ],
    [
      'Tahun Pelajaran',
      config.schoolYear,
      '',
      'Semester',
      semLabel,
    ],
    [],
    [
      'No',
      'Nama Peserta Didik',
      'NISN',
      'NIS',
      'Sakit (S)',
      'Izin (I)',
      'Alpa (A)',
      'Catatan Wali Kelas',
    ],
  ];

  activeStudents.forEach((stu, idx) => {
    const rep = reports[stu.id];
    const att = rep?.attendance ?? { sick: 0, permission: 0, alpha: 0 };
    sheetData.push([
      idx + 1,
      stu.name,
      stu.nisn || '',
      stu.nis || '',
      att.sick ?? 0,
      att.permission ?? 0,
      att.alpha ?? 0,
      rep?.homeroomNote ?? '',
    ]);
  });

  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 30 },
    { wch: 16 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 56 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Presensi & Catatan');

  const safeYear = config.schoolYear.replace(/[^0-9A-Za-z-]/g, '-');
  const fileName = `Format_Rekap_Presensi_dan_Catatan_Wali_Kelas_Kelas_${config.classLevel}_Sem${config.activeSemester}_${safeYear}.xlsx`;
  XLSX.writeFile(wb, fileName);
}
