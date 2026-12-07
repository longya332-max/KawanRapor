import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  PageBreak,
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
import { AppState, Student, StudentSemesterReport } from '../types/rapor';
import {
  formatArtBranches,
  formatHealthReportNote,
  getPhaseForClass,
  getPredicateLabel,
  getPromotionLabel,
  getReportSubjectsForClass,
  getSubjectDisplayName,
} from './raporHelpers';

const FONT = 'Calibri';

const BORDER_THIN = {
  style: BorderStyle.SINGLE,
  size: 6,
  color: '334155',
};

const CELL_BORDERS = {
  top: BORDER_THIN,
  bottom: BORDER_THIN,
  left: BORDER_THIN,
  right: BORDER_THIN,
};

const NO_BORDERS = {
  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
};

const CELL_MARGINS = {
  top: 70,
  bottom: 70,
  left: 110,
  right: 110,
};

function sanitizeFileSegment(text: string): string {
  return (
    text
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'Siswa'
  );
}

function makeTextCell(
  text: string,
  options?: {
    bold?: boolean;
    size?: number;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    widthDxa?: number;
    shade?: string;
    colSpan?: number;
  }
): TableCell {
  return new TableCell({
    width: options?.widthDxa
      ? { size: options.widthDxa, type: WidthType.DXA }
      : undefined,
    columnSpan: options?.colSpan,
    verticalAlign: VerticalAlign.CENTER,
    borders: CELL_BORDERS,
    margins: CELL_MARGINS,
    shading: options?.shade
      ? { type: ShadingType.CLEAR, color: 'auto', fill: options.shade }
      : undefined,
    children: [
      new Paragraph({
        alignment: options?.align ?? AlignmentType.LEFT,
        spacing: { before: 0, after: 0, line: 240 },
        children: [
          new TextRun({
            text,
            font: FONT,
            size: options?.size ?? 19,
            bold: options?.bold ?? false,
            color: '0F172A',
          }),
        ],
      }),
    ],
  });
}

function makeHeaderBlock(student: Student, state: AppState): (Paragraph | Table)[] {
  const { school, config, classProfiles } = state;
  const classProfile = classProfiles[config.classLevel];
  const phase = getPhaseForClass(config.classLevel);
  const semText =
    config.activeSemester === 1 ? '1 (Satu / Ganjil)' : '2 (Dua / Genap)';

  const identityRow = (
    leftLabel: string,
    leftValue: string,
    rightLabel: string,
    rightValue: string,
    boldLeft = false,
    boldRight = false
  ) =>
    new TableRow({
      children: [
        new TableCell({
          width: { size: 1900, type: WidthType.DXA },
          borders: NO_BORDERS,
          margins: { top: 25, bottom: 25, left: 0, right: 40 },
          children: [
            new Paragraph({
              spacing: { before: 0, after: 0 },
              children: [new TextRun({ text: leftLabel, font: FONT, size: 19 })],
            }),
          ],
        }),
        new TableCell({
          width: { size: 220, type: WidthType.DXA },
          borders: NO_BORDERS,
          margins: { top: 25, bottom: 25, left: 0, right: 0 },
          children: [
            new Paragraph({
              spacing: { before: 0, after: 0 },
              children: [new TextRun({ text: ':', font: FONT, size: 19 })],
            }),
          ],
        }),
        new TableCell({
          width: { size: 3350, type: WidthType.DXA },
          borders: NO_BORDERS,
          margins: { top: 25, bottom: 25, left: 0, right: 160 },
          children: [
            new Paragraph({
              spacing: { before: 0, after: 0 },
              children: [
                new TextRun({
                  text: leftValue,
                  font: FONT,
                  size: 19,
                  bold: boldLeft,
                }),
              ],
            }),
          ],
        }),
        new TableCell({
          width: { size: 1650, type: WidthType.DXA },
          borders: NO_BORDERS,
          margins: { top: 25, bottom: 25, left: 0, right: 40 },
          children: [
            new Paragraph({
              spacing: { before: 0, after: 0 },
              children: [new TextRun({ text: rightLabel, font: FONT, size: 19 })],
            }),
          ],
        }),
        new TableCell({
          width: { size: 220, type: WidthType.DXA },
          borders: NO_BORDERS,
          margins: { top: 25, bottom: 25, left: 0, right: 0 },
          children: [
            new Paragraph({
              spacing: { before: 0, after: 0 },
              children: [new TextRun({ text: ':', font: FONT, size: 19 })],
            }),
          ],
        }),
        new TableCell({
          width: { size: 2660, type: WidthType.DXA },
          borders: NO_BORDERS,
          margins: { top: 25, bottom: 25, left: 0, right: 0 },
          children: [
            new Paragraph({
              spacing: { before: 0, after: 0 },
              children: [
                new TextRun({
                  text: rightValue,
                  font: FONT,
                  size: 19,
                  bold: boldRight,
                }),
              ],
            }),
          ],
        }),
      ],
    });

  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 20 },
      children: [
        new TextRun({
          text: 'LAPORAN HASIL BELAJAR',
          font: FONT,
          size: 24,
          bold: true,
          color: '0F172A',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 140 },
      children: [
        new TextRun({
          text: '(RAPOR)',
          font: FONT,
          size: 22,
          bold: true,
          color: '0F172A',
        }),
      ],
    }),
    new Table({
      width: { size: 10000, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      borders: {
        top: NO_BORDERS.top,
        bottom: NO_BORDERS.bottom,
        left: NO_BORDERS.left,
        right: NO_BORDERS.right,
        insideHorizontal: NO_BORDERS.top,
        insideVertical: NO_BORDERS.left,
      },
      rows: [
        identityRow(
          'Nama Peserta Didik',
          student.name,
          'Kelas',
          classProfile.rombelName,
          true,
          true
        ),
        identityRow(
          'NISN / NIS',
          `${student.nisn} / ${student.nis}`,
          'Fase',
          phase
        ),
        identityRow('Nama Sekolah', school.name, 'Semester', semText),
        identityRow(
          'Alamat Sekolah',
          school.address,
          'Tahun Pelajaran',
          config.schoolYear
        ),
      ],
    }),
  ];
}

function makeSectionTitle(title: string): Paragraph {
  return new Paragraph({
    spacing: { before: 180, after: 70 },
    children: [
      new TextRun({
        text: title,
        font: FONT,
        size: 20,
        bold: true,
        color: '0F172A',
      }),
    ],
  });
}

function buildStudentReportChildren(
  student: Student,
  report: StudentSemesterReport,
  state: AppState,
  includeLeadingPageBreak: boolean
): (Paragraph | Table)[] {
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

  const items: (Paragraph | Table)[] = [];

  if (includeLeadingPageBreak) {
    items.push(new Paragraph({ children: [new PageBreak()] }));
  }

  // ===== HALAMAN 1 =====
  items.push(...makeHeaderBlock(student, state));
  items.push(makeSectionTitle('A. Nilai Akademik dan Capaian Kompetensi'));

  const gradeRows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      children: [
        makeTextCell('No', {
          bold: true,
          align: AlignmentType.CENTER,
          widthDxa: 600,
          shade: 'F1F5F9',
        }),
        makeTextCell('Mata Pelajaran', {
          bold: true,
          align: AlignmentType.CENTER,
          widthDxa: 2700,
          shade: 'F1F5F9',
        }),
        makeTextCell('Nilai Akhir', {
          bold: true,
          align: AlignmentType.CENTER,
          widthDxa: 1100,
          shade: 'F1F5F9',
        }),
        makeTextCell('Capaian Kompetensi', {
          bold: true,
          align: AlignmentType.CENTER,
          widthDxa: 5600,
          shade: 'F1F5F9',
        }),
      ],
    }),
    ...reportSubjects.map((subject, idx) => {
      const g = report.grades?.[subject.code];
      const displayName = getSubjectDisplayName(subject, student, artBranchLabel);
      const scoreStr =
        g?.score !== null && g?.score !== undefined ? String(g.score) : '—';
      const descStr = g?.description?.trim() || '—';

      return new TableRow({
        children: [
          makeTextCell(String(idx + 1), {
            align: AlignmentType.CENTER,
            widthDxa: 600,
          }),
          makeTextCell(displayName, { bold: true, widthDxa: 2700 }),
          makeTextCell(scoreStr, {
            bold: true,
            align: AlignmentType.CENTER,
            widthDxa: 1100,
          }),
          makeTextCell(descStr, { size: 18, widthDxa: 5600 }),
        ],
      });
    }),
  ];

  items.push(
    new Table({
      width: { size: 10000, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      rows: gradeRows,
    })
  );

  const showKokurikuler =
    sem === 2 ||
    Boolean(
      report.kokurikulerPredicate?.trim() || report.kokurikulerDescription?.trim()
    );
  const showPhysicalTable = Boolean(report.health?.savedToReport || sem === 2);

  let nextLetterCode = (showKokurikuler ? 'C' : 'B').charCodeAt(0);
  const nextSectionLetter = () => String.fromCharCode(nextLetterCode++);
  const ekskulLetter = nextSectionLetter();
  const fisikLetter = showPhysicalTable ? nextSectionLetter() : '';
  const prestasiLetter = nextSectionLetter();
  const presensiLetter = nextSectionLetter();
  const catatanLetter = nextSectionLetter();
  const tanggapanLetter = nextSectionLetter();
  const keputusanLetter = sem === 2 ? nextSectionLetter() : '';

  // Kokurikuler
  if (showKokurikuler) {
    items.push(makeSectionTitle('B. Penilaian Kokurikuler'));
    items.push(
      new Table({
        width: { size: 10000, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        rows: [
          new TableRow({
            tableHeader: true,
            children: [
              makeTextCell('Predikat Akhir', {
                bold: true,
                align: AlignmentType.CENTER,
                widthDxa: 2400,
                shade: 'F1F5F9',
              }),
              makeTextCell('Deskripsi Capaian', {
                bold: true,
                align: AlignmentType.CENTER,
                widthDxa: 7600,
                shade: 'F1F5F9',
              }),
            ],
          }),
          new TableRow({
            children: [
              makeTextCell(report.kokurikulerPredicate?.trim() || '—', {
                bold: true,
                align: AlignmentType.CENTER,
                widthDxa: 2400,
              }),
              makeTextCell(
                report.kokurikulerDescription?.trim() ||
                  'Belum ada deskripsi capaian kokurikuler.',
                { size: 18, widthDxa: 7600 }
              ),
            ],
          }),
        ],
      })
    );
  }

  // ===== HALAMAN 2 =====
  items.push(new Paragraph({ children: [new PageBreak()] }));
  items.push(...makeHeaderBlock(student, state));

  // Ekstrakurikuler
  items.push(
    makeSectionTitle(`${ekskulLetter}. Kegiatan Ekstrakurikuler`)
  );
  const ekskulRows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      children: [
        makeTextCell('No', {
          bold: true,
          align: AlignmentType.CENTER,
          widthDxa: 600,
          shade: 'F1F5F9',
        }),
        makeTextCell('Kegiatan Ekstrakurikuler', {
          bold: true,
          align: AlignmentType.CENTER,
          widthDxa: 3000,
          shade: 'F1F5F9',
        }),
        makeTextCell('Predikat', {
          bold: true,
          align: AlignmentType.CENTER,
          widthDxa: 1800,
          shade: 'F1F5F9',
        }),
        makeTextCell('Keterangan', {
          bold: true,
          align: AlignmentType.CENTER,
          widthDxa: 4600,
          shade: 'F1F5F9',
        }),
      ],
    }),
    ...(report.extracurriculars.length === 0
      ? [
          new TableRow({
            children: [
              makeTextCell('—', {
                align: AlignmentType.CENTER,
                colSpan: 4,
              }),
            ],
          }),
        ]
      : report.extracurriculars.map(
          (ek, idx) =>
            new TableRow({
              children: [
                makeTextCell(String(idx + 1), {
                  align: AlignmentType.CENTER,
                  widthDxa: 600,
                }),
                makeTextCell(ek.activity, { bold: true, widthDxa: 3000 }),
                makeTextCell(getPredicateLabel(ek.predicate), {
                  align: AlignmentType.CENTER,
                  widthDxa: 1800,
                }),
                makeTextCell(ek.notes || '—', { size: 18, widthDxa: 4600 }),
              ],
            })
        )),
  ];
  items.push(
    new Table({
      width: { size: 10000, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      rows: ekskulRows,
    })
  );

  // Aspek Fisik (tepat di bawah Ekstrakurikuler, 3 kolom sesuai format PNG)
  if (showPhysicalTable) {
    items.push(makeSectionTitle(`${fisikLetter}. Aspek Fisik`));
    items.push(
      new Table({
        width: { size: 10000, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        rows: [
          new TableRow({
            tableHeader: true,
            children: [
              makeTextCell('No', {
                bold: true,
                align: AlignmentType.CENTER,
                widthDxa: 650,
                shade: 'E2E8F0',
              }),
              makeTextCell('Aspek Fisik', {
                bold: true,
                align: AlignmentType.CENTER,
                widthDxa: 3000,
                shade: 'E2E8F0',
              }),
              makeTextCell('Keterangan', {
                bold: true,
                align: AlignmentType.CENTER,
                widthDxa: 6350,
                shade: 'E2E8F0',
              }),
            ],
          }),
          new TableRow({
            children: [
              makeTextCell('1', { align: AlignmentType.CENTER, widthDxa: 650 }),
              makeTextCell('Pendengaran', { widthDxa: 3000 }),
              makeTextCell(
                formatHealthReportNote(
                  report.health?.hearing,
                  report.health?.hearingNotes
                ),
                { widthDxa: 6350 }
              ),
            ],
          }),
          new TableRow({
            children: [
              makeTextCell('2', { align: AlignmentType.CENTER, widthDxa: 650 }),
              makeTextCell('Penglihatan', { widthDxa: 3000 }),
              makeTextCell(
                formatHealthReportNote(
                  report.health?.vision,
                  report.health?.visionNotes
                ),
                { widthDxa: 6350 }
              ),
            ],
          }),
          new TableRow({
            children: [
              makeTextCell('3', { align: AlignmentType.CENTER, widthDxa: 650 }),
              makeTextCell('Gigi', { widthDxa: 3000 }),
              makeTextCell(
                formatHealthReportNote(
                  report.health?.dental,
                  report.health?.dentalNotes
                ),
                { widthDxa: 6350 }
              ),
            ],
          }),
        ],
      })
    );
  }

  // Prestasi
  items.push(
    makeSectionTitle(`${prestasiLetter}. Aspek Prestasi Bakat dan Minat`)
  );
  const achievementRows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      children: [
        makeTextCell('No', {
          bold: true,
          align: AlignmentType.CENTER,
          widthDxa: 600,
          shade: 'F1F5F9',
        }),
        makeTextCell('Bidang Prestasi', {
          bold: true,
          align: AlignmentType.CENTER,
          widthDxa: 2400,
          shade: 'F1F5F9',
        }),
        makeTextCell('Predikat', {
          bold: true,
          align: AlignmentType.CENTER,
          widthDxa: 1800,
          shade: 'F1F5F9',
        }),
        makeTextCell('Keterangan', {
          bold: true,
          align: AlignmentType.CENTER,
          widthDxa: 5200,
          shade: 'F1F5F9',
        }),
      ],
    }),
    ...(report.achievements.length === 0
      ? [
          new TableRow({
            children: [
              makeTextCell('—', {
                align: AlignmentType.CENTER,
                colSpan: 4,
              }),
            ],
          }),
        ]
      : report.achievements.map(
          (pr, idx) =>
            new TableRow({
              children: [
                makeTextCell(String(idx + 1), {
                  align: AlignmentType.CENTER,
                  widthDxa: 600,
                }),
                makeTextCell(pr.category, { bold: true, widthDxa: 2400 }),
                makeTextCell(getPredicateLabel(pr.predicate), {
                  align: AlignmentType.CENTER,
                  widthDxa: 1800,
                }),
                makeTextCell(pr.description || '—', {
                  size: 18,
                  widthDxa: 5200,
                }),
              ],
            })
        )),
  ];
  items.push(
    new Table({
      width: { size: 10000, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      rows: achievementRows,
    })
  );

  // Ketidakhadiran
  items.push(makeSectionTitle(`${presensiLetter}. Ketidakhadiran`));
  items.push(
    new Table({
      width: { size: 5200, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      rows: [
        new TableRow({
          children: [
            makeTextCell('Sakit (S)', { widthDxa: 3400 }),
            makeTextCell(`${report.attendance.sick} hari`, {
              align: AlignmentType.RIGHT,
              widthDxa: 1800,
            }),
          ],
        }),
        new TableRow({
          children: [
            makeTextCell('Izin (I)', { widthDxa: 3400 }),
            makeTextCell(`${report.attendance.permission} hari`, {
              align: AlignmentType.RIGHT,
              widthDxa: 1800,
            }),
          ],
        }),
        new TableRow({
          children: [
            makeTextCell('Tanpa Keterangan (Alpa)', { widthDxa: 3400 }),
            makeTextCell(`${report.attendance.alpha} hari`, {
              align: AlignmentType.RIGHT,
              widthDxa: 1800,
            }),
          ],
        }),
      ],
    })
  );

  // Catatan Wali Kelas
  items.push(makeSectionTitle(`${catatanLetter}. Catatan Wali Kelas`));
  items.push(
    new Table({
      width: { size: 10000, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      rows: [
        new TableRow({
          children: [
            makeTextCell(report.homeroomNote?.trim() || '—', {
              size: 18,
              widthDxa: 10000,
            }),
          ],
        }),
      ],
    })
  );

  // Tanggapan Orang Tua
  items.push(
    makeSectionTitle(`${tanggapanLetter}. Tanggapan Orang Tua / Wali`)
  );
  items.push(
    new Table({
      width: { size: 10000, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 10000, type: WidthType.DXA },
              borders: CELL_BORDERS,
              margins: { top: 100, bottom: 100, left: 120, right: 120 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 120 },
                  children: [new TextRun({ text: ' ', font: FONT, size: 18 })],
                }),
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [new TextRun({ text: ' ', font: FONT, size: 18 })],
                }),
              ],
            }),
          ],
        }),
      ],
    })
  );

  // Keputusan Akhir Tahun (Semester 2)
  if (sem === 2) {
    items.push(makeSectionTitle(`${keputusanLetter}. Keputusan Akhir Tahun`));
    const decisionText = getPromotionLabel(
      report.promotion.status,
      config.classLevel
    );
    items.push(
      new Table({
        width: { size: 10000, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 10000, type: WidthType.DXA },
                borders: CELL_BORDERS,
                margins: { top: 100, bottom: 100, left: 140, right: 140 },
                shading: {
                  type: ShadingType.CLEAR,
                  color: 'auto',
                  fill: 'F8FAFC',
                },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 40 },
                    children: [
                      new TextRun({
                        text: 'Berdasarkan pencapaian seluruh kompetensi, peserta didik dinyatakan:',
                        font: FONT,
                        size: 18,
                        color: '475569',
                      }),
                    ],
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: report.promotion.customNote ? 40 : 0 },
                    children: [
                      new TextRun({
                        text: decisionText,
                        font: FONT,
                        size: 21,
                        bold: true,
                        color: '0F172A',
                      }),
                    ],
                  }),
                  ...(report.promotion.customNote
                    ? [
                        new Paragraph({
                          spacing: { before: 0, after: 0 },
                          children: [
                            new TextRun({
                              text: report.promotion.customNote,
                              font: FONT,
                              size: 17,
                              color: '334155',
                            }),
                          ],
                        }),
                      ]
                    : []),
                ],
              }),
            ],
          }),
        ],
      })
    );
  }

  // Blok Pengesahan Tripartit
  items.push(
    new Paragraph({
      spacing: { before: 240, after: 0 },
      children: [new TextRun({ text: '' })],
    })
  );

  items.push(
    new Table({
      width: { size: 10000, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      borders: {
        top: NO_BORDERS.top,
        bottom: NO_BORDERS.bottom,
        left: NO_BORDERS.left,
        right: NO_BORDERS.right,
        insideHorizontal: NO_BORDERS.top,
        insideVertical: NO_BORDERS.left,
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 5000, type: WidthType.DXA },
              borders: NO_BORDERS,
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 20 },
                  children: [new TextRun({ text: ' ', font: FONT, size: 19 })],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 20 },
                  children: [
                    new TextRun({ text: 'Mengetahui,', font: FONT, size: 19 }),
                  ],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 560 },
                  children: [
                    new TextRun({
                      text: 'Orang Tua / Wali Murid',
                      font: FONT,
                      size: 19,
                    }),
                  ],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 0 },
                  children: [
                    new TextRun({
                      text: student.parentName,
                      font: FONT,
                      size: 19,
                      bold: true,
                      underline: {},
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 5000, type: WidthType.DXA },
              borders: NO_BORDERS,
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 20 },
                  children: [
                    new TextRun({
                      text: `${school.city}, ${dateText}`,
                      font: FONT,
                      size: 19,
                    }),
                  ],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 560 },
                  children: [
                    new TextRun({
                      text: `Wali ${classProfile.rombelName}`,
                      font: FONT,
                      size: 19,
                    }),
                  ],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 20 },
                  children: [
                    new TextRun({
                      text: classProfile.homeroomTeacherName,
                      font: FONT,
                      size: 19,
                      bold: true,
                      underline: {},
                    }),
                  ],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 0 },
                  children: [
                    new TextRun({
                      text: `NIP. ${classProfile.homeroomTeacherNip}`,
                      font: FONT,
                      size: 17,
                      color: '334155',
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    })
  );

  // Kepala Sekolah (Tengah Bawah)
  items.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 220, after: 20 },
      children: [new TextRun({ text: 'Mengetahui,', font: FONT, size: 19 })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 560 },
      children: [
        new TextRun({
          text: `Kepala ${school.name}`,
          font: FONT,
          size: 19,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 20 },
      children: [
        new TextRun({
          text: school.principalName,
          font: FONT,
          size: 19,
          bold: true,
          underline: {},
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 0 },
      children: [
        new TextRun({
          text: `NIP. ${school.principalNip}`,
          font: FONT,
          size: 17,
          color: '334155',
        }),
      ],
    })
  );

  return items;
}

export async function downloadStudentReportWord(
  students: Student[],
  state: AppState
): Promise<void> {
  const sem = state.config.activeSemester;
  const semReports = state.reports[sem] ?? {};
  const children: (Paragraph | Table)[] = [];

  let renderedCount = 0;
  for (const student of students) {
    const report = semReports[student.id];
    if (!report) continue;
    children.push(
      ...buildStudentReportChildren(student, report, state, renderedCount > 0)
    );
    renderedCount += 1;
  }

  if (renderedCount === 0) {
    throw new Error('Tidak ada data rapor siswa yang dapat diunduh.');
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: 11906, // A4 Portrait 210mm
              height: 16838, // A4 Portrait 297mm
            },
            margin: {
              top: 720,
              bottom: 720,
              left: 900,
              right: 900,
            },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const classTag = `Kelas_${state.config.classLevel}`;
  const semTag = `Sem${sem}`;
  const fileName =
    students.length === 1
      ? `Rapor_${sanitizeFileSegment(students[0].name)}_${classTag}_${semTag}.docx`
      : `Rapor_Kolektif_${classTag}_${semTag}.docx`;

  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
