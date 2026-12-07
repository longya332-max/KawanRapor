import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import {
  ClassLevel,
  PlacementStatus,
  ReligionType,
  Student,
} from '../types/rapor';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ParsedStudentRow extends Omit<Student, 'id'> {
  rowNumber: number;
  notes: string[];
}

export interface ParsedStudentUpload {
  fileName: string;
  fileFormat: 'Excel' | 'Word' | 'PDF';
  uploadedAt: string;
  students: ParsedStudentRow[];
  skippedRows: string[];
  warnings: string[];
}

function normalizeHeader(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeDigits(value: unknown): string {
  return String(value ?? '').replace(/\D/g, '');
}

function isNameHeader(norm: string): boolean {
  return (
    norm === 'nama' ||
    norm === 'nama siswa' ||
    norm === 'nama peserta didik' ||
    norm === 'nama lengkap' ||
    norm === 'nama lengkap peserta didik' ||
    norm === 'peserta didik' ||
    norm === 'siswa' ||
    norm === 'murid' ||
    norm.startsWith('nama peserta') ||
    norm.startsWith('nama siswa')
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
    norm === 'induk'
  );
}

function isGenderHeader(norm: string): boolean {
  return (
    norm === 'jk' ||
    norm === 'l p' ||
    norm === 'jenis kelamin' ||
    norm === 'jenis kelamin l p' ||
    norm === 'kelamin' ||
    norm === 'gender' ||
    norm.includes('jenis kelamin')
  );
}

function isReligionHeader(norm: string): boolean {
  return norm === 'agama' || norm === 'religion' || norm.includes('agama');
}

function isParentHeader(norm: string): boolean {
  return (
    norm === 'orang tua' ||
    norm === 'nama orang tua' ||
    norm === 'orang tua wali' ||
    norm === 'nama orang tua wali' ||
    norm === 'nama lengkap orang tua wali' ||
    norm === 'nama lengkap orang tua wali murid' ||
    norm === 'wali' ||
    norm === 'nama wali' ||
    norm === 'ortu' ||
    norm.includes('orang tua') ||
    norm.includes('wali murid')
  );
}

function isFatherHeader(norm: string): boolean {
  return norm === 'ayah' || norm === 'nama ayah' || norm.includes('nama ayah');
}

function isMotherHeader(norm: string): boolean {
  return norm === 'ibu' || norm === 'nama ibu' || norm.includes('nama ibu');
}

function isClassHeader(norm: string): boolean {
  return (
    norm === 'kelas' ||
    norm === 'kelas i vi' ||
    norm === 'penempatan kelas' ||
    norm === 'rombel' ||
    norm === 'rombel saat ini' ||
    norm === 'tingkat' ||
    norm === 'class' ||
    norm.startsWith('kelas ')
  );
}

function isStatusHeader(norm: string): boolean {
  return (
    norm === 'status' ||
    norm === 'status rombel' ||
    norm === 'status penempatan' ||
    norm === 'status mutasi' ||
    norm === 'mutasi' ||
    norm === 'keterangan'
  );
}

function parseGender(value: unknown): 'L' | 'P' {
  const norm = normalizeHeader(value);
  if (
    norm === 'p' ||
    norm === 'pr' ||
    norm === 'perempuan' ||
    norm === 'wanita' ||
    norm === 'f' ||
    norm === 'female' ||
    norm.startsWith('perempuan')
  ) {
    return 'P';
  }
  return 'L';
}

function parseReligion(value: unknown): ReligionType {
  const norm = normalizeHeader(value);
  if (norm.includes('islam')) return 'Islam';
  if (norm.includes('katolik') || norm.includes('katholik')) return 'Katolik';
  if (norm.includes('hindu')) return 'Hindu';
  if (norm.includes('buddha') || norm.includes('budha')) return 'Buddha';
  if (
    norm.includes('konghucu') ||
    norm.includes('khonghucu') ||
    norm.includes('kong hu cu')
  ) {
    return 'Konghucu';
  }
  if (norm.includes('kristen') || norm.includes('protestan')) return 'Kristen';
  return 'Kristen';
}

function parseClassLevel(value: unknown, fallback: ClassLevel): ClassLevel {
  const raw = String(value ?? '')
    .trim()
    .toUpperCase();
  if (!raw) return fallback;

  const cleaned = raw
    .replace(/^KELAS\s*/i, '')
    .replace(/^ROMBEL\s*/i, '')
    .trim();
  if (
    /^VI(\b|[A-Z0-9\-\s])/.test(cleaned) ||
    cleaned === 'VI' ||
    /^6(\b|[A-Z\-\s])/.test(cleaned) ||
    cleaned === '6'
  ) {
    return 'VI';
  }
  if (
    /^IV(\b|[A-Z0-9\-\s])/.test(cleaned) ||
    cleaned === 'IV' ||
    /^4(\b|[A-Z\-\s])/.test(cleaned) ||
    cleaned === '4'
  ) {
    return 'IV';
  }
  if (
    /^V(\b|[A-Z0-9\-\s])/.test(cleaned) ||
    cleaned === 'V' ||
    /^5(\b|[A-Z\-\s])/.test(cleaned) ||
    cleaned === '5'
  ) {
    return 'V';
  }
  if (
    /^III(\b|[A-Z0-9\-\s])/.test(cleaned) ||
    cleaned === 'III' ||
    /^3(\b|[A-Z\-\s])/.test(cleaned) ||
    cleaned === '3'
  ) {
    return 'III';
  }
  if (
    /^II(\b|[A-Z0-9\-\s])/.test(cleaned) ||
    cleaned === 'II' ||
    /^2(\b|[A-Z\-\s])/.test(cleaned) ||
    cleaned === '2'
  ) {
    return 'II';
  }
  if (
    /^I(\b|[A-Z0-9\-\s])/.test(cleaned) ||
    cleaned === 'I' ||
    /^1(\b|[A-Z\-\s])/.test(cleaned) ||
    cleaned === '1'
  ) {
    return 'I';
  }

  return fallback;
}

function parsePlacementStatus(value: unknown): PlacementStatus {
  const norm = normalizeHeader(value);
  if (
    norm.includes('keluar') ||
    norm.includes('pindah keluar') ||
    norm === 'nonaktif'
  ) {
    return 'Mutasi Keluar';
  }
  if (norm.includes('masuk') || norm.includes('pindahan')) {
    return 'Mutasi Masuk';
  }
  return 'Aktif';
}

function scoreHeaderRow(row: unknown[]): number {
  let score = 0;
  for (const cell of row) {
    const norm = normalizeHeader(cell);
    if (!norm) continue;
    if (isNameHeader(norm)) score += 6;
    if (isNisnHeader(norm)) score += 5;
    if (isNisHeader(norm)) score += 4;
    if (isGenderHeader(norm)) score += 3;
    if (isReligionHeader(norm)) score += 3;
    if (isParentHeader(norm) || isFatherHeader(norm) || isMotherHeader(norm)) {
      score += 3;
    }
    if (isClassHeader(norm)) score += 2;
    if (isStatusHeader(norm)) score += 1;
  }
  return score;
}

function findHeaderRowIndex(rows: unknown[][]): number {
  const scanLimit = Math.min(rows.length, 20);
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

function extractRowsFromHtmlTables(html: string): string[][] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const tables = Array.from(doc.querySelectorAll('table'));
  if (tables.length === 0) return [];

  // Choose the table with the highest header-match score (or most rows)
  let bestRows: string[][] = [];
  let bestScore = -1;

  for (const table of tables) {
    const trList = Array.from(table.querySelectorAll('tr'));
    const extracted = trList
      .map((tr) =>
        Array.from(tr.querySelectorAll('th, td')).map((cell) =>
          getCellTextWithSpacing(cell)
        )
      )
      .filter((cells) => cells.some((c) => c.length > 0));

    if (extracted.length === 0) continue;
    const topScore = Math.max(
      ...extracted.slice(0, 5).map((r) => scoreHeaderRow(r))
    );
    const totalScore = topScore * 100 + extracted.length;
    if (totalScore > bestScore) {
      bestScore = totalScore;
      bestRows = extracted;
    }
  }

  return bestRows;
}

function splitDelimitedTextToRows(rawText: string): string[][] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) return [];

  const tabCount = lines.filter((l) => l.includes('\t')).length;
  const pipeCount = lines.filter((l) => l.includes('|')).length;
  const semiCount = lines.filter((l) => l.includes(';')).length;
  const commaCount = lines.filter((l) => l.includes(',')).length;

  let delimiter: RegExp = /\t+/;
  if (tabCount >= 2) {
    delimiter = /\t+/;
  } else if (pipeCount >= 2) {
    delimiter = /\s*\|\s*/;
  } else if (semiCount >= 2) {
    delimiter = /\s*;\s*/;
  } else if (commaCount >= 2) {
    delimiter = /\s*,\s*/;
  } else {
    delimiter = /\s{2,}/;
  }

  return lines
    .map((line) =>
      line
        .replace(/^\||\|$/g, '')
        .split(delimiter)
        .map((c) => c.trim())
    )
    .filter((cells) => cells.some((c) => c.length > 0));
}

async function extractRowsFromExcel(buffer: ArrayBuffer): Promise<unknown[][]> {
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('Berkas Excel tidak memiliki lembar kerja (sheet) yang dapat dibaca.');
  }
  const sheet = workbook.Sheets[firstSheetName];
  return XLSX.utils.sheet_to_json<unknown[]>(sheet, {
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

  // Modern .docx (Office Open XML)
  if (lowerName.endsWith('.docx')) {
    try {
      const htmlResult = await mammoth.convertToHtml({ arrayBuffer: buffer });
      const tableRows = extractRowsFromHtmlTables(htmlResult.value);
      if (tableRows.length >= 2) {
        return tableRows;
      }
      const textResult = await mammoth.extractRawText({ arrayBuffer: buffer });
      const textRows = splitDelimitedTextToRows(textResult.value);
      if (textRows.length >= 2) {
        return textRows;
      }
    } catch {
      throw new Error(
        'Berkas Word (.docx) tidak dapat dibaca. Pastikan berkas tidak rusak dan berisi tabel data siswa.'
      );
    }
    throw new Error(
      'Tabel data siswa tidak ditemukan pada dokumen Word (.docx). Gunakan tombol "Unduh Format Data Siswa" sebagai acuan tabel.'
    );
  }

  // Legacy .doc: handle HTML-saved .doc or attempt mammoth/text extraction
  const decoded = new TextDecoder('utf-8', { fatal: false }).decode(buffer);
  if (decoded.includes('<table') || decoded.includes('<TABLE')) {
    const tableRows = extractRowsFromHtmlTables(decoded);
    if (tableRows.length >= 2) return tableRows;
  }

  // Try mammoth in case a .docx file was renamed with .doc extension
  try {
    const htmlResult = await mammoth.convertToHtml({ arrayBuffer: buffer });
    const tableRows = extractRowsFromHtmlTables(htmlResult.value);
    if (tableRows.length >= 2) return tableRows;
  } catch {
    // Ignore and surface clear guidance below
  }

  throw new Error(
    'Format Word lama (.doc biner 97-2003) tidak dapat dibaca langsung di browser. Buka di Microsoft Word lalu simpan ulang sebagai Word Document (.docx), atau unduh "Format Data Siswa".'
  );
}

interface PdfCellSegment {
  x: number;
  endX: number;
  text: string;
}

interface PdfLine {
  y: number;
  segments: PdfCellSegment[];
}

async function extractRowsFromPdf(buffer: ArrayBuffer): Promise<unknown[][]> {
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
  });
  const pdf = await loadingTask.promise;

  const allLines: PdfLine[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();

    interface RawPdfItem {
      str: string;
      x: number;
      y: number;
      width: number;
    }

    const items: RawPdfItem[] = [];
    for (const rawItem of textContent.items) {
      if (!('str' in rawItem)) continue;
      const str = String(rawItem.str ?? '').trim();
      if (!str) continue;
      const transform = rawItem.transform as number[];
      const x = transform[4] ?? 0;
      const y = transform[5] ?? 0;
      const width = typeof rawItem.width === 'number' ? rawItem.width : str.length * 5;
      items.push({ str, x, y, width });
    }

    // Group items into horizontal lines (within y tolerance of 4pt)
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const pageLines: { y: number; items: RawPdfItem[] }[] = [];

    for (const item of items) {
      const existingLine = pageLines.find((l) => Math.abs(l.y - item.y) <= 4);
      if (existingLine) {
        existingLine.items.push(item);
      } else {
        pageLines.push({ y: item.y, items: [item] });
      }
    }

    // Merge close horizontal items into column segments
    for (const line of pageLines) {
      line.items.sort((a, b) => a.x - b.x);
      const segments: PdfCellSegment[] = [];
      for (const item of line.items) {
        const prev = segments[segments.length - 1];
        if (prev && item.x - prev.endX <= 7) {
          prev.text = `${prev.text} ${item.str}`.replace(/\s+/g, ' ').trim();
          prev.endX = Math.max(prev.endX, item.x + item.width);
        } else {
          segments.push({
            x: item.x,
            endX: item.x + item.width,
            text: item.str,
          });
        }
      }
      if (segments.length > 0) {
        allLines.push({ y: line.y, segments });
      }
    }
  }

  if (allLines.length < 2) {
    throw new Error(
      'Berkas PDF tidak memuat teks tabel yang terbaca (pastikan PDF bukan hasil scan gambar).'
    );
  }

  // Find header line index using segment texts
  const rawSegmentRows = allLines.map((l) => l.segments.map((s) => s.text));
  const headerIdx = findHeaderRowIndex(rawSegmentRows);
  const headerScore = scoreHeaderRow(rawSegmentRows[headerIdx] ?? []);

  // If a clear header row is found, align all subsequent lines to header X-anchors
  if (headerScore >= 6) {
    const headerLine = allLines[headerIdx];
    const colAnchors = headerLine.segments.map((seg) => seg.x);
    const headerCells = headerLine.segments.map((seg) => seg.text);

    // Check if the immediately following line is a wrapped continuation of the header (e.g. "Nama Peserta" + "Didik")
    let dataStartIdx = headerIdx + 1;
    if (dataStartIdx < allLines.length) {
      const nextLine = allLines[dataStartIdx];
      const nextScore = scoreHeaderRow(nextLine.segments.map((s) => s.text));
      const hasNumericNo = /^\d+$/.test(nextLine.segments[0]?.text ?? '');
      const hasNisn = nextLine.segments.some((s) => /\d{8,10}/.test(s.text));
      if (!hasNumericNo && !hasNisn && nextScore > 0) {
        for (const seg of nextLine.segments) {
          let bestCol = 0;
          let bestDist = Infinity;
          colAnchors.forEach((anchor, cIdx) => {
            const dist = Math.abs(seg.x - anchor);
            if (dist < bestDist) {
              bestDist = dist;
              bestCol = cIdx;
            }
          });
          headerCells[bestCol] = `${headerCells[bestCol]} ${seg.text}`.trim();
        }
        dataStartIdx++;
      }
    }

    const alignedRows: string[][] = [headerCells];

    for (let i = dataStartIdx; i < allLines.length; i++) {
      const line = allLines[i];
      // Skip repeated page header lines on multi-page PDFs
      if (scoreHeaderRow(line.segments.map((s) => s.text)) >= 6) {
        continue;
      }

      const rowArr = new Array<string>(colAnchors.length).fill('');
      for (const seg of line.segments) {
        let bestCol = 0;
        let bestDist = Infinity;
        colAnchors.forEach((anchor, cIdx) => {
          const dist = Math.abs(seg.x - anchor);
          if (dist < bestDist) {
            bestDist = dist;
            bestCol = cIdx;
          }
        });
        rowArr[bestCol] = rowArr[bestCol]
          ? `${rowArr[bestCol]} ${seg.text}`.trim()
          : seg.text;
      }

      // If this line looks like a wrapped continuation of the previous data row (no leading No/NISN and only 1-2 short cells), merge into previous row
      const nonEmptyCols = rowArr.filter((c) => c.length > 0).length;
      const firstCellIsNumber = /^\d{1,3}\.?$/.test(rowArr[0] ?? '');
      const rowHasNisn = rowArr.some((c) => /\d{8,10}/.test(c));
      if (
        alignedRows.length > 1 &&
        !firstCellIsNumber &&
        !rowHasNisn &&
        nonEmptyCols <= 2
      ) {
        const prevRow = alignedRows[alignedRows.length - 1];
        rowArr.forEach((cell, cIdx) => {
          if (cell) {
            prevRow[cIdx] = prevRow[cIdx] ? `${prevRow[cIdx]} ${cell}`.trim() : cell;
          }
        });
      } else if (nonEmptyCols > 0) {
        alignedRows.push(rowArr);
      }
    }

    return alignedRows;
  }

  return rawSegmentRows;
}

function parseRowsToStudents(
  rows: unknown[][],
  fileName: string,
  fileFormat: 'Excel' | 'Word' | 'PDF',
  defaultClassLevel: ClassLevel,
  lockedClassLevel?: ClassLevel,
  existingStudentsCount = 0
): ParsedStudentUpload {
  if (rows.length < 2) {
    throw new Error(
      'Isi berkas terlalu sedikit. Pastikan terdapat baris judul kolom dan minimal 1 baris data siswa.'
    );
  }

  const headerIdx = findHeaderRowIndex(rows);
  const rawHeaders = (rows[headerIdx] ?? []).map((c) => String(c ?? '').trim());
  const normHeaders = rawHeaders.map((h) => normalizeHeader(h));

  const nameCol = normHeaders.findIndex((h) => isNameHeader(h));
  const nisnCol = normHeaders.findIndex((h) => isNisnHeader(h));
  const nisCol = normHeaders.findIndex((h) => isNisHeader(h));
  const genderCol = normHeaders.findIndex((h) => isGenderHeader(h));
  const religionCol = normHeaders.findIndex((h) => isReligionHeader(h));
  const parentCol = normHeaders.findIndex((h) => isParentHeader(h));
  const fatherCol = normHeaders.findIndex((h) => isFatherHeader(h));
  const motherCol = normHeaders.findIndex((h) => isMotherHeader(h));
  const classCol = normHeaders.findIndex((h) => isClassHeader(h));
  const statusCol = normHeaders.findIndex((h) => isStatusHeader(h));

  if (nameCol === -1) {
    throw new Error(
      'Kolom "Nama Peserta Didik" / "Nama Siswa" tidak ditemukan pada berkas. Gunakan tombol "Unduh Format Data Siswa" sebagai panduan struktur tabel.'
    );
  }

  const warnings: string[] = [];
  const skippedRows: string[] = [];
  const parsedStudents: ParsedStudentRow[] = [];

  if (nisnCol === -1) {
    warnings.push(
      'Kolom NISN tidak ditemukan; NISN 10 digit akan dibuatkan otomatis dan dapat disunting kemudian.'
    );
  }
  if (parentCol === -1 && fatherCol === -1 && motherCol === -1) {
    warnings.push(
      'Kolom Nama Orang Tua / Wali tidak ditemukan; diisi otomatis (dapat disunting kapan saja).'
    );
  }
  if (lockedClassLevel) {
    warnings.push(
      `Seluruh siswa otomatis ditempatkan pada Kelas ${lockedClassLevel} sesuai penugasan Wali Kelas.`
    );
  }

  let autoSequence = existingStudentsCount + 1;
  let paddedNisnCount = 0;

  for (let r = headerIdx + 1; r < rows.length; r++) {
    const row = rows[r] ?? [];
    const rawName = String(row[nameCol] ?? '').trim();
    if (!rawName) continue;

    const normName = normalizeHeader(rawName);
    if (
      normName === 'nama' ||
      normName === 'nama siswa' ||
      normName === 'nama peserta didik' ||
      normName.startsWith('jumlah') ||
      normName.startsWith('total') ||
      normName.startsWith('rata rata') ||
      normName.startsWith('contoh')
    ) {
      continue;
    }

    const rowNotes: string[] = [];

    let nisnDigits = nisnCol >= 0 ? normalizeDigits(row[nisnCol]) : '';
    if (nisnDigits.length >= 7 && nisnDigits.length < 10) {
      nisnDigits = nisnDigits.padStart(10, '0');
      paddedNisnCount++;
    } else if (nisnDigits.length > 10) {
      nisnDigits = nisnDigits.slice(0, 10);
    } else if (nisnDigits.length < 7) {
      nisnDigits = `015${String(1000000 + autoSequence * 137).slice(-7)}`;
      rowNotes.push('NISN otomatis');
    }

    const rawNis = nisCol >= 0 ? String(row[nisCol] ?? '').trim() : '';
    const nis = rawNis || String(1000 + autoSequence);

    const gender: 'L' | 'P' =
      genderCol >= 0 ? parseGender(row[genderCol]) : 'L';
    const religion: ReligionType =
      religionCol >= 0 ? parseReligion(row[religionCol]) : 'Kristen';

    const explicitParent =
      parentCol >= 0 ? String(row[parentCol] ?? '').trim() : '';
    const fatherName =
      fatherCol >= 0 ? String(row[fatherCol] ?? '').trim() : '';
    const motherName =
      motherCol >= 0 ? String(row[motherCol] ?? '').trim() : '';
    const parentName =
      explicitParent ||
      fatherName ||
      motherName ||
      `Orang Tua ${rawName.split(' ')[0]}`;

    const classLevel: ClassLevel = lockedClassLevel
      ? lockedClassLevel
      : classCol >= 0
        ? parseClassLevel(row[classCol], defaultClassLevel)
        : defaultClassLevel;

    const placementStatus: PlacementStatus =
      statusCol >= 0 ? parsePlacementStatus(row[statusCol]) : 'Aktif';

    parsedStudents.push({
      rowNumber: r + 1,
      name: rawName,
      nisn: nisnDigits,
      nis,
      gender,
      religion,
      parentName,
      classLevel,
      placementStatus,
      sem2PlacementValidated: true,
      notes: rowNotes,
    });

    autoSequence++;
  }

  if (paddedNisnCount > 0) {
    warnings.push(
      `${paddedNisnCount} NISN dilengkapi angka nol di depan (0...) menjadi 10 digit secara otomatis.`
    );
  }

  if (parsedStudents.length === 0) {
    throw new Error(
      'Tidak ditemukan baris data peserta didik yang valid pada berkas yang diunggah.'
    );
  }

  return {
    fileName,
    fileFormat,
    uploadedAt: new Date().toISOString(),
    students: parsedStudents,
    skippedRows,
    warnings,
  };
}

export async function parseStudentDataFile(
  file: File,
  defaultClassLevel: ClassLevel,
  lockedClassLevel?: ClassLevel,
  existingStudentsCount = 0
): Promise<ParsedStudentUpload> {
  const lowerName = file.name.toLowerCase();
  const buffer = await file.arrayBuffer();

  if (lowerName.endsWith('.pdf') || file.type === 'application/pdf') {
    const rows = await extractRowsFromPdf(buffer);
    return parseRowsToStudents(
      rows,
      file.name,
      'PDF',
      defaultClassLevel,
      lockedClassLevel,
      existingStudentsCount
    );
  }

  if (
    lowerName.endsWith('.docx') ||
    lowerName.endsWith('.doc') ||
    file.type.includes('word') ||
    file.type.includes('officedocument.wordprocessingml')
  ) {
    const rows = await extractRowsFromWord(file, buffer);
    return parseRowsToStudents(
      rows,
      file.name,
      'Word',
      defaultClassLevel,
      lockedClassLevel,
      existingStudentsCount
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
    return parseRowsToStudents(
      rows,
      file.name,
      'Excel',
      defaultClassLevel,
      lockedClassLevel,
      existingStudentsCount
    );
  }

  throw new Error(
    'Format berkas tidak didukung. Unggah berkas berformat PDF (.pdf), Word (.docx / .doc), atau Excel (.xlsx / .xls / .csv).'
  );
}

export async function downloadStudentFormatWord(
  defaultClassLevel: ClassLevel
): Promise<void> {
  const headers = [
    'No',
    'Nama Peserta Didik',
    'NISN',
    'NIS',
    'Jenis Kelamin (L/P)',
    'Agama',
    'Nama Orang Tua / Wali',
    'Kelas (I-VI)',
    'Status Penempatan',
  ];

  const colWidths = [5, 22, 13, 8, 10, 10, 18, 7, 7];

  const sampleRows = [
    [
      '1',
      'Ardian Putra Tasoin',
      '0154829101',
      '1051',
      'L',
      'Kristen',
      'Felipus Tasoin',
      defaultClassLevel,
      'Aktif',
    ],
    [
      '2',
      'Siti Rahmawati',
      '0154829102',
      '1052',
      'P',
      'Islam',
      'Ahmad Suryadi',
      defaultClassLevel,
      'Aktif',
    ],
    ['3', '', '', '', '', '', '', defaultClassLevel, 'Aktif'],
    ['4', '', '', '', '', '', '', defaultClassLevel, 'Aktif'],
    ['5', '', '', '', '', '', '', defaultClassLevel, 'Aktif'],
    ['6', '', '', '', '', '', '', defaultClassLevel, 'Aktif'],
    ['7', '', '', '', '', '', '', defaultClassLevel, 'Aktif'],
  ];

  const tableBorder = {
    style: BorderStyle.SINGLE,
    size: 4,
    color: 'CBD5E1',
  };

  const makeCell = (
    text: string,
    widthPercent: number,
    isHeader = false,
    center = false
  ) =>
    new TableCell({
      width: { size: widthPercent, type: WidthType.PERCENTAGE },
      shading: isHeader
        ? { type: ShadingType.CLEAR, fill: 'E6F2F2', color: 'auto' }
        : undefined,
      margins: { top: 80, bottom: 80, left: 100, right: 100 },
      children: [
        new Paragraph({
          alignment: center ? AlignmentType.CENTER : AlignmentType.LEFT,
          children: [
            new TextRun({
              text,
              bold: isHeader,
              size: isHeader ? 18 : 18,
              font: 'Calibri',
              color: isHeader ? '0F4C4C' : '0F172A',
            }),
          ],
        }),
      ],
    });

  const tableRows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      children: headers.map((h, i) => makeCell(h, colWidths[i], true, i === 0)),
    }),
    ...sampleRows.map(
      (row) =>
        new TableRow({
          children: row.map((val, i) =>
            makeCell(val, colWidths[i], false, i === 0 || i === 4 || i === 7)
          ),
        })
    ),
  ];

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              orientation: PageOrientation.LANDSCAPE,
            },
            margin: {
              top: 720,
              bottom: 720,
              left: 720,
              right: 720,
            },
          },
        },
        children: [
          new Paragraph({
            spacing: { after: 100 },
            children: [
              new TextRun({
                text: `FORMAT DATA PESERTA DIDIK — KELAS ${defaultClassLevel}`,
                bold: true,
                size: 26,
                font: 'Calibri',
                color: '0F4C4C',
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 200 },
            children: [
              new TextRun({
                text: 'Petunjuk: Ganti baris contoh dan lanjutkan pengisian daftar siswa pada tabel di bawah (Anda dapat menambah baris baru di Microsoft Word). Setelah disimpan dalam format Word (.docx) atau diekspor ke PDF, unggah kembali melalui tombol "Generate Data Siswa".',
                size: 18,
                font: 'Calibri',
                color: '475569',
              }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: tableBorder,
              bottom: tableBorder,
              left: tableBorder,
              right: tableBorder,
              insideHorizontal: tableBorder,
              insideVertical: tableBorder,
            },
            rows: tableRows,
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `Format_Data_Siswa_Kelas_${defaultClassLevel}.docx`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
