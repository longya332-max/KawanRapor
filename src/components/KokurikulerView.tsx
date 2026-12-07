import { useState } from 'react';
import { Check } from 'lucide-react';
import { KOKURIKULER_TEMPLATES } from '../data/defaults';
import {
  AcademicConfig,
  Student,
  StudentSemesterReport,
  UserAccount,
} from '../types/rapor';
import { canUserEditHomeroomModules } from '../utils/raporHelpers';

interface KokurikulerViewProps {
  students: Student[];
  reports: Record<string, StudentSemesterReport>;
  config: AcademicConfig;
  activeUser: UserAccount;
  selectedStudentId: string;
  onSelectStudentId: (id: string) => void;
  onUpdateKokurikuler: (
    studentId: string,
    theme: string,
    description: string
  ) => void;
}

export function KokurikulerView({
  students,
  reports,
  config,
  activeUser,
  selectedStudentId,
  onSelectStudentId,
  onUpdateKokurikuler,
}: KokurikulerViewProps) {
  const activeStudents = students.filter((s) => s.placementStatus !== 'Mutasi Keluar');
  const currentStudent =
    activeStudents.find((s) => s.id === selectedStudentId) ?? activeStudents[0];
  const [themeFilter, setThemeFilter] = useState<string>('Semua');

  const isLocked = config.lockedSemesters[2];
  const canEdit = canUserEditHomeroomModules(activeUser, isLocked);

  if (!currentStudent) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-12 text-center text-sm text-slate-600">
        Belum ada peserta didik aktif.
      </div>
    );
  }

  const report = reports[currentStudent.id];
  const themes = ['Semua', ...Array.from(new Set(KOKURIKULER_TEMPLATES.map((t) => t.theme)))];
  const visibleTemplates =
    themeFilter === 'Semua'
      ? KOKURIKULER_TEMPLATES
      : KOKURIKULER_TEMPLATES.filter((t) => t.theme === themeFilter);

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <div className="text-xs font-medium text-slate-500">
          Modul Khusus Semester 2 · Projek Penguatan Profil Pelajar (P5)
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
          Asesmen Kokurikuler Siswa
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Rekam narasi perkembangan kompetensi kokurikuler siswa (riset, berpikir analitis,
          nasionalisme, apresiasi budaya) atau pilih langsung dari Bank Template P5.
        </p>
      </div>

      {/* Student Selector */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <label className="text-xs font-medium text-slate-500 whitespace-nowrap">
            Peserta Didik:
          </label>
          <select
            value={currentStudent.id}
            onChange={(e) => onSelectStudentId(e.target.value)}
            className="w-full sm:max-w-sm px-3 py-2 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-md"
          >
            {activeStudents.map((s, idx) => (
              <option key={s.id} value={s.id}>
                {idx + 1}. {s.name} ({reports[s.id]?.kokurikulerDescription ? 'Terisi' : 'Kosong'})
              </option>
            ))}
          </select>
        </div>

        <div className="text-xs text-slate-500">
          Terisi:{' '}
          <span className="font-mono tabular-nums font-semibold text-slate-900">
            {activeStudents.filter((s) => reports[s.id]?.kokurikulerDescription?.trim()).length}/
            {activeStudents.length}
          </span>{' '}
          siswa
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Editor Column */}
        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-lg p-6 space-y-4 h-fit">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              4.1 Deskripsi Capaian Kokurikuler — {currentStudent.name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Narasi ini dicetak pada bagian Asesmen Kokurikuler di rapor Semester 2.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Tema Projek / Kokurikuler
            </label>
            <input
              type="text"
              disabled={!canEdit}
              value={report?.kokurikulerTheme ?? ''}
              onChange={(e) =>
                onUpdateKokurikuler(
                  currentStudent.id,
                  e.target.value,
                  report?.kokurikulerDescription ?? ''
                )
              }
              placeholder="Contoh: Kearifan Lokal & Sejarah"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C] disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Narasi Pencapaian Kokurikuler
            </label>
            <textarea
              rows={6}
              disabled={!canEdit}
              value={report?.kokurikulerDescription ?? ''}
              onChange={(e) =>
                onUpdateKokurikuler(
                  currentStudent.id,
                  report?.kokurikulerTheme ?? 'Kearifan Lokal & Sejarah',
                  e.target.value
                )
              }
              placeholder="Contoh: Ananda baik dalam mengasah kemampuan riset, berpikir analitis, serta menanamkan rasa nasionalisme dan apresiasi terhadap sejarah."
              className="w-full px-3 py-2.5 text-sm leading-relaxed bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C] disabled:bg-slate-50"
            />
            <div className="mt-1.5 flex items-center justify-between text-xs text-slate-400">
              <span>Dapat disesuaikan secara bebas setelah memilih template.</span>
              <span className="font-mono tabular-nums">
                {(report?.kokurikulerDescription ?? '').length} karakter
              </span>
            </div>
          </div>
        </div>

        {/* Bank Template Column */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
          <div className="p-5 border-b border-slate-200 space-y-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                4.2 Bank Template Deskripsi P5
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Klik template di bawah untuk langsung mengisi narasi siswa terpilih.
              </p>
            </div>
            <select
              value={themeFilter}
              onChange={(e) => setThemeFilter(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
            >
              {themes.map((t) => (
                <option key={t} value={t}>
                  Tema: {t}
                </option>
              ))}
            </select>
          </div>

          <div className="divide-y divide-slate-200 max-h-[460px] overflow-y-auto">
            {visibleTemplates.map((tpl) => {
              const isSelected = report?.kokurikulerDescription === tpl.text;
              return (
                <div key={tpl.id} className="p-4 space-y-2 hover:bg-slate-50/70">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-700">
                      {tpl.theme} · {tpl.level}
                    </span>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateKokurikuler(currentStudent.id, tpl.theme, tpl.text)
                        }
                        className={`inline-flex items-center gap-1 font-semibold whitespace-nowrap ${
                          isSelected
                            ? 'text-emerald-700'
                            : 'text-[#0F4C4C] hover:underline'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5" />}
                        <span>{isSelected ? 'Terpakai' : 'Gunakan'}</span>
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{tpl.text}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
