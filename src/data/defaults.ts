import {
  AppState,
  ClassLevel,
  ClassProfile,
  KokurikulerTemplate,
  PlatformState,
  SchoolTenant,
  Student,
  StudentSemesterReport,
  SubjectCode,
  SubjectDefinition,
  TenantStatus,
  UserAccount,
} from '../types/rapor';

export const DEFAULT_SUBJECTS: SubjectDefinition[] = [
  {
    code: 'agama',
    name: 'Pendidikan Agama dan Budi Pekerti',
    shortName: 'Pend. Agama & BP',
    tpSem1: [
      'memahami makna kasih dan rasa syukur atas karya Tuhan dalam kehidupan sehari-hari',
      'menerapkan sikap saling menghargai, jujur, dan peduli terhadap sesama di lingkungan sekolah',
      'menceritakan teladan tokoh iman dalam kehidupan keluarga dan jemaat',
    ],
    tpSem2: [
      'memahami tanggung jawab menjaga kelestarian alam sebagai wujud iman kepada Tuhan',
      'menunjukkan sikap hidup rukun, pemaaf, dan melayani sesama tanpa membeda-bedakan',
      'mempraktikkan doa dan ibadah secara tertib dalam kehidupan sehari-hari',
    ],
  },
  {
    code: 'pancasila',
    name: 'Pendidikan Pancasila',
    shortName: 'Pend. Pancasila',
    tpSem1: [
      'mengidentifikasi nilai-nilai Pancasila dan penerapannya dalam kehidupan bermasyarakat',
      'memahami norma, hak, dan kewajiban sebagai warga sekolah serta anggota keluarga',
      'menunjukkan sikap musyawarah untuk mufakat dalam menyelesaikan masalah bersama',
    ],
    tpSem2: [
      'menghargai keberagaman budaya, suku, dan adat istiadat dalam bingkai Bhinneka Tunggal Ika',
      'mengenal karakteristik wilayah kabupaten/kota serta peran gotong royong di lingkungan sekitar',
      'menunjukkan perilaku cinta tanah air dan disiplin mematuhi aturan bersama',
    ],
  },
  {
    code: 'bahasa_indonesia',
    name: 'Bahasa Indonesia',
    shortName: 'Bhs. Indonesia',
    tpSem1: [
      'memahami informasi pokok dan pesan moral dari teks narasi serta teks deskripsi',
      'menulis paragraf deskriptif dengan pilihan kosakata dan ejaan bahasa Indonesia yang tepat',
      'menyampaikan pendapat secara santun dan runtut dalam diskusi kelompok',
    ],
    tpSem2: [
      'menganalisis informasi faktual dari teks eksplanasi dan teks prosedur sederhana',
      'menyusun ringkasan bacaan serta menulis teks eksposisi singkat dengan struktur yang runtut',
      'mempresentasikan hasil pengamatan secara lisan dengan intonasi dan pelafalan yang jelas',
    ],
  },
  {
    code: 'matematika',
    name: 'Matematika',
    shortName: 'Matematika',
    tpSem1: [
      'melakukan operasi hitung bilangan cacah sampai 100.000 serta menentukan KPK dan FPB',
      'menyelesaikan operasi penjumlahan dan pengurangan bilangan pecahan dalam soal cerita',
      'menghitung keliling dan luas bangun datar segitiga serta segi empat',
    ],
    tpSem2: [
      'mengidentifikasi sifat sudut serta membandingkan ciri-ciri bangun datar dan bangun ruang',
      'mengumpulkan, menyajikan, dan menafsirkan data sederhana menggunakan tabel dan piktogram',
      'menyelesaikan masalah penalaran bilangan desimal dan perbandingan sederhana',
    ],
  },
  {
    code: 'ipas',
    name: 'Ilmu Pengetahuan Alam dan Sosial (IPAS)',
    shortName: 'IPAS',
    tpSem1: [
      'menjelaskan sifat cahaya dan bunyi serta keterkaitannya dengan organ penglihatan dan pendengaran',
      'menganalisis hubungan antar komponen ekosistem dan jaring-jaring makanan',
      'mengidentifikasi pemanfaatan magnet dan energi listrik dalam kehidupan sehari-hari',
    ],
    tpSem2: [
      'menjelaskan organ pernapasan dan pencernaan manusia serta cara menjaga kesehatannya',
      'mengidentifikasi kondisi geografis Indonesia dan keragaman warisan budaya daerah',
      'menganalisis perubahan permukaan bumi serta aktivitas ekonomi masyarakat setempat',
    ],
  },
  {
    code: 'pjok',
    name: 'Pendidikan Jasmani, Olahraga, dan Kesehatan',
    shortName: 'PJOK',
    tpSem1: [
      'mempraktikkan variasi pola gerak dasar lokomotor dan manipulatif pada permainan bola besar',
      'menunjukkan koordinasi gerak yang baik dalam permainan bola kecil dan atletik dasar',
      'menjaga sportivitas dan kerja sama tim selama aktivitas kebugaran jasmani',
    ],
    tpSem2: [
      'mempraktikkan rangkaian gerak dasar senam lantai dan aktivitas gerak berirama secara teratur',
      'menjaga kebugaran jasmani melalui latihan daya tahan, kelincahan, dan kekuatan otot',
      'memahami pencegahan bahaya rokok serta menjaga kebersihan alat reproduksi dan kesehatan diri',
    ],
  },
  {
    code: 'seni_budaya',
    name: 'Seni dan Budaya',
    shortName: 'Seni & Budaya',
    tpSem1: [
      'mengenal unsur rupa, ritme, dan prinsip keseimbangan dalam karya seni dua dimensi',
      'menciptakan karya seni dekoratif daerah dengan memanfaatkan bahan alam sekitar',
      'mengapresiasi karya seni teman sebaya dengan bahasa yang santun dan konstruktif',
    ],
    tpSem2: [
      'membuat karya kolase, mozaik, atau kriya sederhana dengan komposisi warna yang harmonis',
      'menampilkan ekspresi kreatif melalui karya seni bertema kearifan lokal Nusantara',
      'mengevaluasi proses berkarya dan kerapian hasil akhir karya seni secara mandiri',
    ],
  },
  {
    code: 'bahasa_inggris',
    name: 'Bahasa Inggris',
    shortName: 'Bhs. Inggris',
    tpSem1: [
      'memahami kosakata dasar, sapaan, dan ungkapan sederhana dalam percakapan sehari-hari di kelas',
      'membaca nyaring kalimat bahasa Inggris sederhana dengan pelafalan dan intonasi yang tepat',
      'menulis kalimat pendek mengenai identitas diri, keluarga, dan benda di lingkungan sekolah',
    ],
    tpSem2: [
      'merespons instruksi lisan dan pertanyaan sederhana dalam konteks kegiatan sehari-hari',
      'memahami informasi pokok dari teks deskriptif bergambar berbahasa Inggris sederhana',
      'menyusun paragraf singkat berbahasa Inggris tentang hobi, jadwal harian, dan cita-cita',
    ],
  },
  {
    code: 'koding_ka',
    name: 'Koding dan Kecerdasan Artifisial',
    shortName: 'Koding & KA',
    tpSem1: [
      'memahami konsep berpikir komputasional melalui dekomposisi, pola, dan penyusunan algoritma sederhana',
      'membuat rangkaian instruksi logis berbasis pemrograman visual blok untuk menyelesaikan masalah ringan',
      'menerapkan etika digital, keamanan data pribadi, dan penggunaan perangkat teknologi secara bertanggung jawab',
    ],
    tpSem2: [
      'mengenal prinsip dasar cara kerja kecerdasan artifisial dalam aplikasi yang ditemui sehari-hari',
      'merancang proyek pemrograman visual interaktif sederhana secara kolaboratif dan terstruktur',
      'mengevaluasi manfaat serta batasan teknologi kecerdasan artifisial dengan sikap kritis dan bijak',
    ],
  },
  {
    code: 'muatan_lokal',
    name: 'Muatan Lokal',
    shortName: 'Muatan Lokal',
    tpSem1: [
      'mengenal bahasa daerah, ungkapan santun, serta kearifan lokal masyarakat sekitar',
      'mengidentifikasi tradisi, kesenian, dan permainan tradisional daerah setempat',
      'menunjukkan sikap bangga dan peduli terhadap pelestarian budaya lokal di lingkungan sekolah',
    ],
    tpSem2: [
      'mempraktikkan percakapan sederhana atau karya keterampilan berbasis potensi budaya daerah',
      'menceritakan kembali cerita rakyat dan nilai luhur kearifan lokal secara runtut',
      'berpartisipasi aktif dalam kegiatan pelestarian lingkungan dan adat istiadat daerah',
    ],
  },
];

export const KOKURIKULER_TEMPLATES: KokurikulerTemplate[] = [
  {
    id: 'kok-sejarah-1',
    theme: 'Kearifan Lokal & Sejarah',
    level: 'Baik',
    text: 'Ananda baik dalam mengasah kemampuan riset, berpikir analitis, serta menanamkan rasa nasionalisme dan apresiasi terhadap sejarah.',
  },
  {
    id: 'kok-sejarah-2',
    theme: 'Kearifan Lokal & Sejarah',
    level: 'Sangat Baik',
    text: 'Ananda sangat baik dalam melakukan penelusuran sejarah daerah, menyajikan temuan riset secara runtut, serta menunjukkan kecintaan dan kebanggaan terhadap warisan budaya bangsa.',
  },
  {
    id: 'kok-lingkungan-1',
    theme: 'Gaya Hidup Berkelanjutan',
    level: 'Sangat Baik',
    text: 'Ananda sangat baik dalam merancang projek pengelolaan sampah sekolah, menunjukkan kepedulian lingkungan yang tinggi, dan konsisten bekerja sama dalam tim.',
  },
  {
    id: 'kok-lingkungan-2',
    theme: 'Gaya Hidup Berkelanjutan',
    level: 'Baik',
    text: 'Ananda baik dalam memahami dampak sampah plastik bagi ekosistem serta aktif berpartisipasi dalam aksi penghijauan dan kebersihan lingkungan sekolah.',
  },
  {
    id: 'kok-bhinneka-1',
    theme: 'Bhinneka Tunggal Ika',
    level: 'Sangat Baik',
    text: 'Ananda sangat baik dalam membangun komunikasi inklusif, menghargai perbedaan tradisi teman sebaya, serta berperan aktif menjaga kerukunan di lingkungan kelas.',
  },
  {
    id: 'kok-kewirausahaan-1',
    theme: 'Kewirausahaan',
    level: 'Baik',
    text: 'Ananda baik dalam merencanakan produk olahan pangan lokal sederhana, melatih kemandirian, dan bertanggung jawab menyelesaikan tugas kelompok projek.',
  },
  {
    id: 'kok-jiwaraga-1',
    theme: 'Bangunlah Jiwa dan Raganya',
    level: 'Berkembang',
    text: 'Ananda mulai berkembang dalam mengelola emosi secara positif, menjaga kebugaran diri, serta memerlukan dorongan untuk lebih percaya diri tampil di depan kelas.',
  },
];

export const DEFAULT_EXTRACURRICULAR_OPTIONS = [
  'Praja Muda Karana (Pramuka)',
  'Kebersihan Lingkungan',
  'Kegiatan Keagamaan',
  'Seni Tari & Paduan Suara',
  'Olahraga / Atletik',
];

export const HOMEROOM_NOTE_TEMPLATES = {
  1: [
    'Pertahankan semangat belajar yang baik di semester ganjil ini. Manfaatkan masa libur semester untuk beristirahat, membaca buku cerita, dan membantu orang tua di rumah agar siap menyambut semester genap.',
    'Ananda menunjukkan perkembangan sikap dan kedisiplinan yang membanggakan. Terus latih ketelitian dalam berhitung dan membaca pemahaman selama libur semester ganjil.',
    'Ananda memiliki potensi yang baik, namun perlu meningkatkan fokus belajar dan kehadiran di kelas. Semoga masa libur semester ganjil dimanfaatkan untuk mengulang materi pokok bersama keluarga.',
  ],
  2: [
    'Selamat atas capaian belajar Ananda di akhir tahun pelajaran ini. Pertahankan semangat belajar, kedisiplinan, serta manfaatkan libur kenaikan kelas dengan kegiatan positif agar semakin siap melangkah ke jenjang berikutnya.',
    'Perkembangan karakter dan tanggung jawab Ananda sepanjang semester genap sangat baik. Terus tingkatkan minat baca dan rasa percaya diri saat memasuki kelas yang baru.',
    'Ananda perlu terus didampingi dalam melatih kebiasaan belajar mandiri dan ketekunan mengerjakan tugas. Gunakan waktu libur kenaikan kelas untuk memperkuat pemahaman dasar literasi dan numerasi.',
  ],
};

export function createEmptySemesterReport(
  subjects: SubjectDefinition[] = DEFAULT_SUBJECTS
): StudentSemesterReport {
  const grades = {} as StudentSemesterReport['grades'];
  for (const subj of subjects) {
    grades[subj.code] = {
      score: null,
      masteredTpIndex: 0,
      guidanceTpIndex: 1,
      description: '',
    };
  }
  return {
    grades,
    kokurikulerDescription: '',
    kokurikulerTheme: 'Kearifan Lokal & Sejarah',
    extracurriculars: [
      {
        id: 'eks-1',
        activity: 'Praja Muda Karana (Pramuka)',
        predicate: 'B',
        notes: 'Aktif mengikuti latihan kepramukaan dan disiplin dalam barisan.',
      },
      {
        id: 'eks-2',
        activity: 'Kebersihan Lingkungan',
        predicate: 'B',
        notes: 'Peduli menjaga kebersihan kelas dan taman sekolah.',
      },
      {
        id: 'eks-3',
        activity: 'Kegiatan Keagamaan',
        predicate: 'B',
        notes: 'Tertib mengikuti ibadah rutin dan kegiatan kerohanian sekolah.',
      },
    ],
    achievements: [
      {
        id: 'pres-1',
        category: 'Kesenian',
        predicate: 'B',
        description: 'Aktif berpartisipasi dalam pentas seni dan paduan suara sekolah.',
      },
      {
        id: 'pres-2',
        category: 'Olahraga',
        predicate: 'B',
        description: 'Menunjukkan sportivitas dan ketangkasan pada senam pagi bersama.',
      },
      {
        id: 'pres-3',
        category: 'Kerohanian',
        predicate: 'B',
        description: 'Taat menjalankan ibadah dan menjaga sikap sopan santun.',
      },
    ],
    health: {
      hearing: 'Baik (B)',
      hearingNotes: 'Fungsi pendengaran normal, responsif terhadap suara.',
      vision: 'Baik (B)',
      visionNotes: 'Penglihatan jelas saat membaca papan tulis.',
      dental: 'Baik (B)',
      dentalNotes: 'Kebersihan gigi dan mulut terjaga dengan baik.',
    },
    attendance: {
      sick: 0,
      permission: 0,
      alpha: 0,
    },
    homeroomNote: '',
    promotion: {
      status: 'naik',
      customNote: '',
      validatedByPrincipal: false,
      validatedAt: null,
    },
  };
}

export function createDefaultClassProfiles(): Record<ClassLevel, ClassProfile> {
  return {
    I: {
      classLevel: 'I',
      rombelName: 'Kelas I',
      homeroomTeacherName: 'Maria Magdalena Lasi, S.Pd',
      homeroomTeacherNip: '19860412 201406 2 001',
      religionTeacherName: 'Yuliana Selan, S.Pd.K',
      religionTeacherNip: '19850411 201502 2 002',
      pjokTeacherName: 'Petrus Lopo, S.Pd',
      pjokTeacherNip: '19910309 202012 1 005',
      artBranch: 'Seni Rupa',
      selectedArtBranches: ['Seni Rupa'],
      enabledReportSubjects: { bahasa_inggris: false, muatan_lokal: false },
    },
    II: {
      classLevel: 'II',
      rombelName: 'Kelas II',
      homeroomTeacherName: 'Yohana Kase, S.Pd.SD',
      homeroomTeacherNip: '19830918 201001 2 009',
      religionTeacherName: 'Yuliana Selan, S.Pd.K',
      religionTeacherNip: '19850411 201502 2 002',
      pjokTeacherName: 'Petrus Lopo, S.Pd',
      pjokTeacherNip: '19910309 202012 1 005',
      artBranch: 'Seni Musik',
      selectedArtBranches: ['Seni Musik'],
      enabledReportSubjects: { bahasa_inggris: false, muatan_lokal: false },
    },
    III: {
      classLevel: 'III',
      rombelName: 'Kelas III',
      homeroomTeacherName: 'Marthen Luther Benu, S.Pd',
      homeroomTeacherNip: '19881104 201503 1 003',
      religionTeacherName: 'Yuliana Selan, S.Pd.K',
      religionTeacherNip: '19850411 201502 2 002',
      pjokTeacherName: 'Petrus Lopo, S.Pd',
      pjokTeacherNip: '19910309 202012 1 005',
      artBranch: 'Seni Tari',
      selectedArtBranches: ['Seni Tari'],
      enabledReportSubjects: { bahasa_inggris: false, muatan_lokal: false },
    },
    IV: {
      classLevel: 'IV',
      rombelName: 'Kelas IV',
      homeroomTeacherName: 'Debora Taneo, S.Pd., Gr',
      homeroomTeacherNip: '19900723 201903 2 006',
      religionTeacherName: 'Yuliana Selan, S.Pd.K',
      religionTeacherNip: '19850411 201502 2 002',
      pjokTeacherName: 'Petrus Lopo, S.Pd',
      pjokTeacherNip: '19910309 202012 1 005',
      artBranch: 'Seni Rupa',
      selectedArtBranches: ['Seni Rupa'],
      enabledReportSubjects: { bahasa_inggris: false, muatan_lokal: false },
    },
    V: {
      classLevel: 'V',
      rombelName: 'Kelas V',
      homeroomTeacherName: 'Agrip Sugianto Sulla, S.Pd., Gr',
      homeroomTeacherNip: '19890821 201903 1 004',
      religionTeacherName: 'Yuliana Selan, S.Pd.K',
      religionTeacherNip: '19850411 201502 2 002',
      pjokTeacherName: 'Petrus Lopo, S.Pd',
      pjokTeacherNip: '19910309 202012 1 005',
      artBranch: 'Seni Rupa',
      selectedArtBranches: ['Seni Rupa'],
      enabledReportSubjects: {
        bahasa_inggris: true,
        koding_ka: false,
        muatan_lokal: false,
      },
    },
    VI: {
      classLevel: 'VI',
      rombelName: 'Kelas VI',
      homeroomTeacherName: 'Nikodemus Neno, S.Pd.SD',
      homeroomTeacherNip: '19790215 200604 1 008',
      religionTeacherName: 'Yuliana Selan, S.Pd.K',
      religionTeacherNip: '19850411 201502 2 002',
      pjokTeacherName: 'Petrus Lopo, S.Pd',
      pjokTeacherNip: '19910309 202012 1 005',
      artBranch: 'Seni Musik',
      selectedArtBranches: ['Seni Musik'],
      enabledReportSubjects: {
        bahasa_inggris: true,
        koding_ka: false,
        muatan_lokal: false,
      },
    },
  };
}

const INITIAL_STUDENTS: Student[] = [
  // Kelas I
  {
    id: 'stu-k1-1',
    name: 'Kevin Pratama Lasi',
    nisn: '0191120341',
    nis: '1201',
    gender: 'L',
    religion: 'Kristen',
    parentName: 'Yunus Lasi',
    classLevel: 'I',
    placementStatus: 'Aktif',
    sem2PlacementValidated: true,
  },
  {
    id: 'stu-k1-2',
    name: 'Naomi Gracia Selan',
    nisn: '0191120342',
    nis: '1202',
    gender: 'P',
    religion: 'Kristen',
    parentName: 'Andreas Selan',
    classLevel: 'I',
    placementStatus: 'Aktif',
    sem2PlacementValidated: true,
  },
  // Kelas II
  {
    id: 'stu-k2-1',
    name: 'Rafael Putra Neno',
    nisn: '0182230451',
    nis: '1151',
    gender: 'L',
    religion: 'Katolik',
    parentName: 'Antonius Neno',
    classLevel: 'II',
    placementStatus: 'Aktif',
    sem2PlacementValidated: true,
  },
  {
    id: 'stu-k2-2',
    name: 'Siti Nurhaliza Putri',
    nisn: '0182230452',
    nis: '1152',
    gender: 'P',
    religion: 'Islam',
    parentName: 'Ahmad Fauzi',
    classLevel: 'II',
    placementStatus: 'Aktif',
    sem2PlacementValidated: true,
  },
  // Kelas III
  {
    id: 'stu-k3-1',
    name: 'Daniel Christian Benu',
    nisn: '0173340561',
    nis: '1101',
    gender: 'L',
    religion: 'Kristen',
    parentName: 'Petrus Benu',
    classLevel: 'III',
    placementStatus: 'Aktif',
    sem2PlacementValidated: true,
  },
  {
    id: 'stu-k3-2',
    name: 'Lidia Marselina Kase',
    nisn: '0173340562',
    nis: '1102',
    gender: 'P',
    religion: 'Kristen',
    parentName: 'Soleman Kase',
    classLevel: 'III',
    placementStatus: 'Aktif',
    sem2PlacementValidated: true,
  },
  // Kelas IV
  {
    id: 'stu-k4-1',
    name: 'Joshua Immanuel Taneo',
    nisn: '0164450671',
    nis: '1071',
    gender: 'L',
    religion: 'Kristen',
    parentName: 'Yakob Taneo',
    classLevel: 'IV',
    placementStatus: 'Aktif',
    sem2PlacementValidated: true,
  },
  {
    id: 'stu-k4-2',
    name: 'Clara Yosefina Lopo',
    nisn: '0164450672',
    nis: '1072',
    gender: 'P',
    religion: 'Katolik',
    parentName: 'Martinus Lopo',
    classLevel: 'IV',
    placementStatus: 'Aktif',
    sem2PlacementValidated: true,
  },
  // Kelas V (sesuai dokumen contoh PDF)
  {
    id: 'stu-1',
    name: 'Ardian Putra Tasoin',
    nisn: '0154829103',
    nis: '1042',
    gender: 'L',
    religion: 'Kristen',
    parentName: 'Felipus Tasoin',
    classLevel: 'V',
    placementStatus: 'Aktif',
    sem2PlacementValidated: true,
  },
  {
    id: 'stu-2',
    name: 'Maria Clara Neno',
    nisn: '0156192844',
    nis: '1043',
    gender: 'P',
    religion: 'Katolik',
    parentName: 'Yohanes Neno',
    classLevel: 'V',
    placementStatus: 'Aktif',
    sem2PlacementValidated: true,
  },
  {
    id: 'stu-3',
    name: 'Samuel Benu',
    nisn: '0153904712',
    nis: '1044',
    gender: 'L',
    religion: 'Kristen',
    parentName: 'Daniel Benu',
    classLevel: 'V',
    placementStatus: 'Aktif',
    sem2PlacementValidated: true,
  },
  {
    id: 'stu-4',
    name: 'Aisyah Rahmadani',
    nisn: '0157741298',
    nis: '1045',
    gender: 'P',
    religion: 'Islam',
    parentName: 'Hendra Wijaya',
    classLevel: 'V',
    placementStatus: 'Aktif',
    sem2PlacementValidated: true,
  },
  {
    id: 'stu-5',
    name: 'Melkisedek Taneo',
    nisn: '0152884501',
    nis: '1046',
    gender: 'L',
    religion: 'Kristen',
    parentName: 'Markus Taneo',
    classLevel: 'V',
    placementStatus: 'Aktif',
    sem2PlacementValidated: true,
  },
  {
    id: 'stu-6',
    name: 'Esterina Kase',
    nisn: '0158391047',
    nis: '1047',
    gender: 'P',
    religion: 'Kristen',
    parentName: 'Simon Kase',
    classLevel: 'V',
    placementStatus: 'Aktif',
    sem2PlacementValidated: false,
  },
  // Kelas VI
  {
    id: 'stu-k6-1',
    name: 'Gabriel Alexander Sulla',
    nisn: '0145560781',
    nis: '1011',
    gender: 'L',
    religion: 'Kristen',
    parentName: 'Benyamin Sulla',
    classLevel: 'VI',
    placementStatus: 'Aktif',
    sem2PlacementValidated: true,
  },
  {
    id: 'stu-k6-2',
    name: 'Ruth Angelina Djingi',
    nisn: '0145560782',
    nis: '1012',
    gender: 'P',
    religion: 'Kristen',
    parentName: 'Obed Djingi',
    classLevel: 'VI',
    placementStatus: 'Aktif',
    sem2PlacementValidated: true,
  },
];

function buildSampleGrades(
  scores: Partial<Record<SubjectCode, number>>,
  semester: 1 | 2
): StudentSemesterReport['grades'] {
  const result = {} as StudentSemesterReport['grades'];
  for (const subj of DEFAULT_SUBJECTS) {
    const score = scores[subj.code] ?? (semester === 1 ? 83 : 85);
    const tps = semester === 1 ? subj.tpSem1 : subj.tpSem2;
    const tpGood = tps[0];
    const tpNeed = tps[1];
    let description = '';
    if (score >= 88) {
      description = `Ananda menunjukkan penguasaan yang sangat baik dalam ${tpGood}. Tetap tingkatkan ketelitian dalam ${tpNeed}.`;
    } else if (score >= 75) {
      description = `Ananda menunjukkan pemahaman yang baik dalam ${tpGood}. Ananda perlu bimbingan lebih lanjut dalam ${tpNeed}.`;
    } else if (score >= 65) {
      description = `Ananda cukup memahami ${tpGood}, namun masih memerlukan latihan rutin dan bimbingan dalam ${tpNeed}.`;
    } else {
      description = `Ananda memerlukan bimbingan intensif dan pendampingan khusus dalam ${tpGood} serta ${tpNeed}.`;
    }
    result[subj.code] = {
      score,
      masteredTpIndex: 0,
      guidanceTpIndex: 1,
      description,
    };
  }
  return result;
}

function buildInitialReports(): AppState['reports'] {
  const sem1Scores: Record<string, Partial<Record<SubjectCode, number>>> = {
    'stu-1': { agama: 86, pancasila: 84, bahasa_indonesia: 85, matematika: 80, ipas: 83, pjok: 88, seni_budaya: 85, bahasa_inggris: 84, koding_ka: 85, muatan_lokal: 86 },
    'stu-2': { agama: 92, pancasila: 90, bahasa_indonesia: 93, matematika: 88, ipas: 91, pjok: 87, seni_budaya: 94, bahasa_inggris: 91, koding_ka: 90, muatan_lokal: 92 },
    'stu-3': { agama: 80, pancasila: 78, bahasa_indonesia: 76, matematika: 74, ipas: 77, pjok: 89, seni_budaya: 82, bahasa_inggris: 78, koding_ka: 80, muatan_lokal: 81 },
    'stu-4': { agama: 91, pancasila: 89, bahasa_indonesia: 90, matematika: 92, ipas: 88, pjok: 84, seni_budaya: 89, bahasa_inggris: 90, koding_ka: 92, muatan_lokal: 88 },
    'stu-5': { agama: 74, pancasila: 72, bahasa_indonesia: 70, matematika: 66, ipas: 71, pjok: 82, seni_budaya: 76, bahasa_inggris: 72, koding_ka: 74, muatan_lokal: 75 },
    'stu-6': { agama: 84, pancasila: 85, bahasa_indonesia: 86, matematika: 81, ipas: 84, pjok: 83, seni_budaya: 90, bahasa_inggris: 85, koding_ka: 84, muatan_lokal: 87 },
  };

  const sem2Scores: Record<string, Partial<Record<SubjectCode, number>>> = {
    'stu-1': { agama: 88, pancasila: 86, bahasa_indonesia: 87, matematika: 83, ipas: 86, pjok: 90, seni_budaya: 88, bahasa_inggris: 86, koding_ka: 87, muatan_lokal: 88 },
    'stu-2': { agama: 94, pancasila: 92, bahasa_indonesia: 95, matematika: 91, ipas: 93, pjok: 89, seni_budaya: 95, bahasa_inggris: 93, koding_ka: 92, muatan_lokal: 94 },
    'stu-3': { agama: 82, pancasila: 80, bahasa_indonesia: 79, matematika: 76, ipas: 80, pjok: 91, seni_budaya: 84, bahasa_inggris: 80, koding_ka: 82, muatan_lokal: 83 },
    'stu-4': { agama: 93, pancasila: 91, bahasa_indonesia: 92, matematika: 94, ipas: 90, pjok: 86, seni_budaya: 91, bahasa_inggris: 92, koding_ka: 94, muatan_lokal: 90 },
    'stu-5': { agama: 76, pancasila: 73, bahasa_indonesia: 71, matematika: 68, ipas: 72, pjok: 84, seni_budaya: 78, bahasa_inggris: 74, koding_ka: 76, muatan_lokal: 77 },
    'stu-6': { agama: 86, pancasila: 87, bahasa_indonesia: 88, matematika: 84, ipas: 85, pjok: 85, seni_budaya: 92, bahasa_inggris: 87, koding_ka: 86, muatan_lokal: 89 },
  };

  const sem1: Record<string, StudentSemesterReport> = {};
  const sem2: Record<string, StudentSemesterReport> = {};

  INITIAL_STUDENTS.forEach((student, idx) => {
    const fallbackSem1: Partial<Record<SubjectCode, number>> = {
      agama: 84 + (idx % 6),
      pancasila: 82 + (idx % 7),
      bahasa_indonesia: 83 + (idx % 6),
      matematika: 79 + (idx % 8),
      ipas: 82 + (idx % 6),
      pjok: 85 + (idx % 5),
      seni_budaya: 84 + (idx % 6),
      bahasa_inggris: 82 + (idx % 6),
      koding_ka: 83 + (idx % 5),
      muatan_lokal: 84 + (idx % 5),
    };
    const fallbackSem2: Partial<Record<SubjectCode, number>> = {
      agama: 86 + (idx % 6),
      pancasila: 84 + (idx % 7),
      bahasa_indonesia: 85 + (idx % 6),
      matematika: 81 + (idx % 8),
      ipas: 84 + (idx % 6),
      pjok: 87 + (idx % 5),
      seni_budaya: 86 + (idx % 6),
      bahasa_inggris: 84 + (idx % 6),
      koding_ka: 85 + (idx % 5),
      muatan_lokal: 86 + (idx % 5),
    };

    const r1 = createEmptySemesterReport();
    r1.grades = buildSampleGrades(sem1Scores[student.id] ?? fallbackSem1, 1);
    r1.attendance = {
      sick: idx % 3,
      permission: student.id === 'stu-5' ? 2 : idx % 2,
      alpha: student.id === 'stu-5' ? 3 : 0,
    };
    r1.homeroomNote = HOMEROOM_NOTE_TEMPLATES[1][idx % 3];
    if (student.id === 'stu-2' || student.id === 'stu-4') {
      r1.extracurriculars[0].predicate = 'A';
      r1.achievements[0].predicate = 'A';
    }
    sem1[student.id] = r1;

    const r2 = createEmptySemesterReport();
    r2.grades = buildSampleGrades(sem2Scores[student.id] ?? fallbackSem2, 2);
    r2.kokurikulerTheme =
      student.id === 'stu-1' || student.id === 'stu-2'
        ? 'Kearifan Lokal & Sejarah'
        : idx % 2 === 0
          ? 'Gaya Hidup Berkelanjutan'
          : 'Bhinneka Tunggal Ika';
    r2.kokurikulerDescription =
      student.id === 'stu-1'
        ? KOKURIKULER_TEMPLATES[0].text
        : KOKURIKULER_TEMPLATES[idx % KOKURIKULER_TEMPLATES.length].text;
    r2.attendance = {
      sick: student.id === 'stu-3' ? 2 : idx % 2,
      permission: student.id === 'stu-5' ? 2 : 1,
      alpha: student.id === 'stu-5' ? 4 : 0,
    };
    r2.health = {
      hearing: 'Baik (B)',
      hearingNotes: 'Pendengaran normal dan merespons instruksi dengan baik.',
      vision: student.id === 'stu-5' ? 'Cukup (C)' : 'Baik (B)',
      visionNotes:
        student.id === 'stu-5'
          ? 'Disarankan duduk di bangku barisan depan saat menyalin papan tulis.'
          : 'Penglihatan normal dan jelas membaca jarak jauh maupun dekat.',
      dental: student.id === 'stu-3' ? 'Cukup (C)' : 'Baik (B)',
      dentalNotes:
        student.id === 'stu-3'
          ? 'Perlu menjaga rutinitas menyikat gigi setelah makan dan sebelum tidur.'
          : 'Gigi bersih dan sehat tanpa keluhan.',
    };
    r2.homeroomNote = HOMEROOM_NOTE_TEMPLATES[2][idx % 3];
    r2.promotion = {
      status: student.classLevel === 'VI' ? 'lulus' : 'naik',
      customNote: '',
      validatedByPrincipal: student.id !== 'stu-5' && student.id !== 'stu-6',
      validatedAt:
        student.id !== 'stu-5' && student.id !== 'stu-6' ? '2026-06-20' : null,
    };
    if (student.id === 'stu-1') {
      r2.achievements = [
        { id: 'pres-1', category: 'Kesenian', predicate: 'B', description: 'Menampilkan seni musik daerah pada kegiatan akhir tahun.' },
        { id: 'pres-2', category: 'Olahraga', predicate: 'A', description: 'Juara 2 lomba lari estafet antar kelas tingkat SD.' },
        { id: 'pres-3', category: 'Kerohanian', predicate: 'B', description: 'Aktif memimpin doa pagi dan kegiatan kerohanian sekolah.' },
      ];
    }
    sem2[student.id] = r2;
  });

  return { 1: sem1, 2: sem2 };
}

export function createInitialAppState(): AppState {
  const classProfiles = createDefaultClassProfiles();
  return {
    school: {
      name: 'UPTD SD Negeri Oelii',
      address: 'Jl. Borgo Merdeka Oelii',
      npsn: '50300412',
      city: 'Oelii',
      logoDataUrl: null,
      principalName: 'Jospia Haba Djingi, S.Pd.SD',
      principalNip: '19720514 199803 2 007',
      homeroomTeacherName: classProfiles.V.homeroomTeacherName,
      homeroomTeacherNip: classProfiles.V.homeroomTeacherNip,
    },
    classProfiles,
    config: {
      schoolYear: '2025/2026',
      activeSemester: 2,
      classLevel: 'V',
      rombelName: 'Kelas V',
      artBranch: 'Seni Rupa',
      dateSem1: '22 Desember 2025',
      dateSem2: '22 Juni 2026',
      kktp: 70,
      maxAlpaForPromotion: 15,
      maxBelowKktpForPromotion: 2,
      lockedSemesters: {
        1: false,
        2: false,
      },
    },
    subjects: DEFAULT_SUBJECTS,
    students: INITIAL_STUDENTS,
    reports: buildInitialReports(),
    users: [
      {
        id: 'usr-kepsek',
        name: 'Jospia Haba Djingi, S.Pd.SD',
        email: 'admin@sdnoelii.sch.id',
        nip: '19720514 199803 2 007',
        role: 'admin_kepsek',
        active: true,
      },
      {
        id: 'usr-wali-1',
        name: classProfiles.I.homeroomTeacherName,
        email: 'wali.kls1@sdnoelii.sch.id',
        username: 'wali.kelas1',
        password: 'wali123',
        nip: classProfiles.I.homeroomTeacherNip,
        role: 'wali_kelas',
        assignedClassLevel: 'I',
        active: true,
      },
      {
        id: 'usr-wali-2',
        name: classProfiles.II.homeroomTeacherName,
        email: 'wali.kls2@sdnoelii.sch.id',
        username: 'wali.kelas2',
        password: 'wali123',
        nip: classProfiles.II.homeroomTeacherNip,
        role: 'wali_kelas',
        assignedClassLevel: 'II',
        active: true,
      },
      {
        id: 'usr-wali-3',
        name: classProfiles.III.homeroomTeacherName,
        email: 'wali.kls3@sdnoelii.sch.id',
        username: 'wali.kelas3',
        password: 'wali123',
        nip: classProfiles.III.homeroomTeacherNip,
        role: 'wali_kelas',
        assignedClassLevel: 'III',
        active: true,
      },
      {
        id: 'usr-wali-4',
        name: classProfiles.IV.homeroomTeacherName,
        email: 'wali.kls4@sdnoelii.sch.id',
        username: 'wali.kelas4',
        password: 'wali123',
        nip: classProfiles.IV.homeroomTeacherNip,
        role: 'wali_kelas',
        assignedClassLevel: 'IV',
        active: true,
      },
      {
        id: 'usr-wali',
        name: classProfiles.V.homeroomTeacherName,
        email: 'wali.kls5@sdnoelii.sch.id',
        username: 'wali.kelas5',
        password: 'wali123',
        nip: classProfiles.V.homeroomTeacherNip,
        role: 'wali_kelas',
        assignedClassLevel: 'V',
        active: true,
      },
      {
        id: 'usr-wali-6',
        name: classProfiles.VI.homeroomTeacherName,
        email: 'wali.kls6@sdnoelii.sch.id',
        username: 'wali.kelas6',
        password: 'wali123',
        nip: classProfiles.VI.homeroomTeacherNip,
        role: 'wali_kelas',
        assignedClassLevel: 'VI',
        active: true,
      },
      {
        id: 'usr-agama',
        name: 'Yuliana Selan, S.Pd.K',
        email: 'agama@sdnoelii.sch.id',
        nip: '19850411 201502 2 002',
        role: 'guru_mapel',
        assignedSubjects: ['agama'],
        active: true,
      },
      {
        id: 'usr-pjok',
        name: 'Petrus Lopo, S.Pd',
        email: 'pjok@sdnoelii.sch.id',
        nip: '19910309 202012 1 005',
        role: 'guru_mapel',
        assignedSubjects: ['pjok'],
        active: true,
      },
    ],
    activeUserId: 'usr-kepsek',
  };
}

export interface NewSchoolRegistrationInput {
  schoolName: string;
  npsn: string;
  address: string;
  city: string;
  schoolYear: string;
  adminName: string;
  adminEmail: string;
  adminUsername: string;
  adminPassword: string;
  adminPhone: string;
  adminNip: string;
  status?: TenantStatus;
}

export function createNewSchoolTenant(
  input: NewSchoolRegistrationInput
): SchoolTenant {
  const tenantId = `ten-${Date.now()}`;
  const adminUserId = `usr-adm-${Date.now()}`;
  const blankClassProfile = (lvl: ClassLevel): ClassProfile => ({
    classLevel: lvl,
    rombelName: `Kelas ${lvl}`,
    homeroomTeacherName: '',
    homeroomTeacherNip: '',
    religionTeacherName: '',
    religionTeacherNip: '',
    pjokTeacherName: '',
    pjokTeacherNip: '',
    artBranch: 'Seni Rupa',
    selectedArtBranches: ['Seni Rupa'],
    enabledReportSubjects:
      lvl === 'V' || lvl === 'VI'
        ? { bahasa_inggris: true, koding_ka: false, muatan_lokal: false }
        : { bahasa_inggris: false, muatan_lokal: false },
  });

  const classProfiles: Record<ClassLevel, ClassProfile> = {
    I: blankClassProfile('I'),
    II: blankClassProfile('II'),
    III: blankClassProfile('III'),
    IV: blankClassProfile('IV'),
    V: blankClassProfile('V'),
    VI: blankClassProfile('VI'),
  };

  const cleanUsername = input.adminUsername.trim();
  const cleanPassword = input.adminPassword;

  const adminUser: UserAccount = {
    id: adminUserId,
    name: input.adminName.trim(),
    email: input.adminEmail.trim(),
    username: cleanUsername,
    password: cleanPassword,
    nip: input.adminNip.trim() || '-',
    role: 'admin_kepsek',
    active: true,
  };

  return {
    id: tenantId,
    registeredAt: new Date().toISOString().slice(0, 10),
    status: input.status ?? 'Aktif',
    adminName: input.adminName.trim(),
    adminEmail: input.adminEmail.trim(),
    adminUsername: cleanUsername,
    adminPassword: cleanPassword,
    adminPhone: input.adminPhone.trim(),
    adminNip: input.adminNip.trim() || '-',
    school: {
      name: input.schoolName.trim(),
      address: input.address.trim(),
      npsn: input.npsn.trim(),
      city: input.city.trim(),
      logoDataUrl: null,
      principalName: input.adminName.trim(),
      principalNip: input.adminNip.trim() || '-',
      homeroomTeacherName: '',
      homeroomTeacherNip: '',
    },
    classProfiles,
    config: {
      schoolYear: input.schoolYear.trim() || '2025/2026',
      activeSemester: 1,
      classLevel: 'I',
      rombelName: 'Kelas I',
      artBranch: 'Seni Rupa',
      dateSem1: '20 Desember 2025',
      dateSem2: '20 Juni 2026',
      kktp: 70,
      maxAlpaForPromotion: 15,
      maxBelowKktpForPromotion: 2,
      lockedSemesters: { 1: false, 2: false },
    },
    subjects: DEFAULT_SUBJECTS.map((s) => ({
      ...s,
      tpSem1: [...s.tpSem1],
      tpSem2: [...s.tpSem2],
    })),
    students: [],
    reports: { 1: {}, 2: {} },
    users: [adminUser],
  };
}

export function createInitialPlatformState(): PlatformState {
  const oeliiBase = createInitialAppState();
  const oeliiUsers = oeliiBase.users.map((u, idx) =>
    idx === 0 && u.role === 'admin_kepsek'
      ? { ...u, username: 'admin.sdnoelii', password: 'Oelii#2025' }
      : u
  );
  const tenantOelii: SchoolTenant = {
    id: 'ten-oelii',
    registeredAt: '2025-07-10',
    status: 'Aktif',
    adminName: 'Jospia Haba Djingi, S.Pd.SD',
    adminEmail: 'admin@sdnoelii.sch.id',
    adminUsername: 'admin.sdnoelii',
    adminPassword: 'Oelii#2025',
    adminPhone: '0812-3890-4412',
    adminNip: '19720514 199803 2 007',
    school: oeliiBase.school,
    classProfiles: oeliiBase.classProfiles,
    config: oeliiBase.config,
    subjects: oeliiBase.subjects,
    students: oeliiBase.students,
    reports: oeliiBase.reports,
    users: oeliiUsers,
  };

  // Sekolah 2: SD Negeri Inpres Noelbaki (Aktif)
  const noelbakiProfiles = createDefaultClassProfiles();
  noelbakiProfiles.I.homeroomTeacherName = 'Fransiska Bete, S.Pd';
  noelbakiProfiles.II.homeroomTeacherName = 'Kornelis Taek, S.Pd';
  noelbakiProfiles.III.homeroomTeacherName = 'Veronika Laka, S.Pd';
  noelbakiProfiles.IV.homeroomTeacherName = 'Benediktus Kolo, S.Pd';
  noelbakiProfiles.V.homeroomTeacherName = 'Elisabeth Nahak, S.Pd., Gr';
  noelbakiProfiles.VI.homeroomTeacherName = 'Thomas Seran, S.Pd.SD';

  const noelbakiStudents: Student[] = [
    {
      id: 'nb-stu-1',
      name: 'Bima Sakti Putra',
      nisn: '0167012201',
      nis: '2101',
      gender: 'L',
      religion: 'Islam',
      parentName: 'Rahmat Hidayat',
      classLevel: 'IV',
      placementStatus: 'Aktif',
      sem2PlacementValidated: true,
    },
    {
      id: 'nb-stu-2',
      name: 'Gracia Febriani Nahak',
      nisn: '0157012202',
      nis: '2102',
      gender: 'P',
      religion: 'Katolik',
      parentName: 'Lukas Nahak',
      classLevel: 'V',
      placementStatus: 'Aktif',
      sem2PlacementValidated: true,
    },
    {
      id: 'nb-stu-3',
      name: 'David Christian Seran',
      nisn: '0147012203',
      nis: '2103',
      gender: 'L',
      religion: 'Kristen',
      parentName: 'Simon Seran',
      classLevel: 'VI',
      placementStatus: 'Aktif',
      sem2PlacementValidated: true,
    },
  ];
  const noelbakiRep1: Record<string, StudentSemesterReport> = {};
  const noelbakiRep2: Record<string, StudentSemesterReport> = {};
  noelbakiStudents.forEach((st) => {
    const r1 = createEmptySemesterReport();
    r1.grades = buildSampleGrades(
      { agama: 87, pancasila: 85, bahasa_indonesia: 86, matematika: 82, ipas: 84, pjok: 88, seni_budaya: 86 },
      1
    );
    r1.homeroomNote = HOMEROOM_NOTE_TEMPLATES[1][0];
    noelbakiRep1[st.id] = r1;

    const r2 = createEmptySemesterReport();
    r2.grades = buildSampleGrades(
      { agama: 89, pancasila: 87, bahasa_indonesia: 88, matematika: 85, ipas: 87, pjok: 90, seni_budaya: 88 },
      2
    );
    r2.kokurikulerDescription = KOKURIKULER_TEMPLATES[0].text;
    r2.homeroomNote = HOMEROOM_NOTE_TEMPLATES[2][0];
    r2.promotion = {
      status: st.classLevel === 'VI' ? 'lulus' : 'naik',
      customNote: '',
      validatedByPrincipal: true,
      validatedAt: '2026-06-19',
    };
    noelbakiRep2[st.id] = r2;
  });

  const tenantNoelbaki: SchoolTenant = {
    id: 'ten-noelbaki',
    registeredAt: '2025-07-18',
    status: 'Aktif',
    adminName: 'Yohanes Bosco Mau, S.Pd.SD',
    adminEmail: 'operator@sdinoelbaki.sch.id',
    adminUsername: 'admin.noelbaki',
    adminPassword: 'Noelbaki#2025',
    adminPhone: '0813-4421-9088',
    adminNip: '19750320 200112 1 004',
    school: {
      name: 'SD Negeri Inpres Noelbaki',
      address: 'Jl. Timor Raya Km 14 Noelbaki',
      npsn: '50300287',
      city: 'Kupang',
      logoDataUrl: null,
      principalName: 'Yohanes Bosco Mau, S.Pd.SD',
      principalNip: '19750320 200112 1 004',
      homeroomTeacherName: noelbakiProfiles.V.homeroomTeacherName,
      homeroomTeacherNip: noelbakiProfiles.V.homeroomTeacherNip,
    },
    classProfiles: noelbakiProfiles,
    config: {
      schoolYear: '2025/2026',
      activeSemester: 2,
      classLevel: 'V',
      rombelName: 'Kelas V',
      artBranch: 'Seni Rupa',
      dateSem1: '20 Desember 2025',
      dateSem2: '20 Juni 2026',
      kktp: 72,
      maxAlpaForPromotion: 15,
      maxBelowKktpForPromotion: 2,
      lockedSemesters: { 1: true, 2: false },
    },
    subjects: DEFAULT_SUBJECTS.map((s) => ({
      ...s,
      tpSem1: [...s.tpSem1],
      tpSem2: [...s.tpSem2],
    })),
    students: noelbakiStudents,
    reports: { 1: noelbakiRep1, 2: noelbakiRep2 },
    users: [
      {
        id: 'nb-adm-1',
        name: 'Yohanes Bosco Mau, S.Pd.SD',
        email: 'operator@sdinoelbaki.sch.id',
        username: 'admin.noelbaki',
        password: 'Noelbaki#2025',
        nip: '19750320 200112 1 004',
        role: 'admin_kepsek',
        active: true,
      },
      {
        id: 'nb-wali-5',
        name: 'Elisabeth Nahak, S.Pd., Gr',
        email: 'elisabeth@sdinoelbaki.sch.id',
        nip: '19900412 201903 2 011',
        role: 'wali_kelas',
        assignedClassLevel: 'V',
        active: true,
      },
      {
        id: 'nb-wali-6',
        name: 'Thomas Seran, S.Pd.SD',
        email: 'thomas@sdinoelbaki.sch.id',
        nip: '19810809 200902 1 002',
        role: 'wali_kelas',
        assignedClassLevel: 'VI',
        active: true,
      },
    ],
  };

  // Sekolah 3: SD Kristen Harapan Oebobo (Menunggu Verifikasi)
  const tenantHarapan = createNewSchoolTenant({
    schoolName: 'SD Kristen Harapan Oebobo',
    npsn: '50300619',
    address: 'Jl. W.J. Lalamentik No. 48 Oebobo',
    city: 'Kupang',
    schoolYear: '2025/2026',
    adminName: 'Dra. Esterina Bolla',
    adminEmail: 'admin@sdkharapan.sch.id',
    adminUsername: 'admin.harapan',
    adminPassword: 'Harapan#2025',
    adminPhone: '0821-5530-7712',
    adminNip: '19781115 200501 2 009',
    status: 'Menunggu Verifikasi',
  });
  tenantHarapan.id = 'ten-harapan';
  tenantHarapan.registeredAt = '2026-05-14';

  return {
    superAdmin: {
      name: 'Yakob Lomang',
      email: 'longya332@gmail.com',
      title: 'Pemilik & Pengembang Aplikasi',
      username: 'admin',
      password: 'admin123',
    },
    tenants: [tenantOelii, tenantNoelbaki, tenantHarapan],
    session: {
      mode: 'home',
      tenantId: 'ten-oelii',
      userId: 'usr-kepsek',
      enteredFromSuperAdmin: false,
    },
  };
}


