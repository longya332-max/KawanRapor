import { Check } from 'lucide-react';
import {
  AcademicConfig,
  HealthAssessment,
  HealthStatus,
  Student,
  StudentSemesterReport,
  UserAccount,
} from '../types/rapor';
import { canUserEditHomeroomModules } from '../utils/raporHelpers';

interface HealthPhysicalViewProps {
  students: Student[];
  reports: Record<string, StudentSemesterReport>;
  config: AcademicConfig;
  activeUser: UserAccount;
  onUpdateHealth: (studentId: string, patch: Partial<HealthAssessment>) => void;
  onSetAllNormal: () => void;
}

const HEALTH_STATUS_OPTIONS: HealthStatus[] = [
  'Baik (B)',
  'Cukup (C)',
  'Perlu Perhatian / Rujukan Medis',
];

export function HealthPhysicalView({
  students,
  reports,
  config,
  activeUser,
  onUpdateHealth,
  onSetAllNormal,
}: HealthPhysicalViewProps) {
  const activeStudents = students.filter((s) => s.placementStatus !== 'Mutasi Keluar');
  const isLocked = config.lockedSemesters[2];
  const canEdit = canUserEditHomeroomModules(activeUser, isLocked);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="text-xs font-medium text-slate-500">
            Modul Khusus Semester 2 · Pemeriksaan Berkala Menjelang Kenaikan Kelas
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
            Pemantauan Aspek Fisik & Kesehatan Siswa
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Evaluasi kondisi organ indera dan fisik standar: Pendengaran, Penglihatan, serta
            Kesehatan Gigi untuk seluruh peserta didik {config.rombelName}.
          </p>
        </div>

        {canEdit && activeStudents.length > 0 && (
          <button
            type="button"
            onClick={onSetAllNormal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Check className="w-3.5 h-3.5 text-emerald-700" />
            <span>Set Semua Kondisi Baik (B)</span>
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {activeStudents.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500">
            Belum ada peserta didik aktif.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4 w-10 text-center">No</th>
                  <th className="py-3 px-4 w-52">Nama Peserta Didik</th>
                  <th className="py-3 px-4">1. Pendengaran</th>
                  <th className="py-3 px-4">2. Penglihatan</th>
                  <th className="py-3 px-4">3. Kesehatan Gigi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {activeStudents.map((student, idx) => {
                  const health: HealthAssessment = reports[student.id]?.health ?? {
                    hearing: 'Baik (B)',
                    hearingNotes: '',
                    vision: 'Baik (B)',
                    visionNotes: '',
                    dental: 'Baik (B)',
                    dentalNotes: '',
                  };

                  return (
                    <tr key={student.id} className="align-top hover:bg-slate-50/70">
                      <td className="py-4 px-4 text-center text-xs font-mono tabular-nums text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-4 px-4">
                        <div className="font-medium text-slate-900">{student.name}</div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          NISN {student.nisn}
                        </div>
                      </td>

                      {/* Pendengaran */}
                      <td className="py-4 px-4 space-y-2 min-w-[210px]">
                        <select
                          disabled={!canEdit}
                          value={health.hearing}
                          onChange={(e) =>
                            onUpdateHealth(student.id, {
                              hearing: e.target.value as HealthStatus,
                            })
                          }
                          className={`w-full px-2.5 py-1.5 text-xs font-medium border rounded-md bg-white disabled:bg-slate-50 ${
                            health.hearing === 'Perlu Perhatian / Rujukan Medis'
                              ? 'border-red-300 text-red-800'
                              : health.hearing === 'Cukup (C)'
                                ? 'border-amber-300 text-amber-800'
                                : 'border-slate-300 text-slate-900'
                          }`}
                        >
                          {HEALTH_STATUS_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={health.hearingNotes}
                          onChange={(e) =>
                            onUpdateHealth(student.id, { hearingNotes: e.target.value })
                          }
                          placeholder="Catatan pendengaran..."
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md disabled:bg-slate-50"
                        />
                      </td>

                      {/* Penglihatan */}
                      <td className="py-4 px-4 space-y-2 min-w-[210px]">
                        <select
                          disabled={!canEdit}
                          value={health.vision}
                          onChange={(e) =>
                            onUpdateHealth(student.id, {
                              vision: e.target.value as HealthStatus,
                            })
                          }
                          className={`w-full px-2.5 py-1.5 text-xs font-medium border rounded-md bg-white disabled:bg-slate-50 ${
                            health.vision === 'Perlu Perhatian / Rujukan Medis'
                              ? 'border-red-300 text-red-800'
                              : health.vision === 'Cukup (C)'
                                ? 'border-amber-300 text-amber-800'
                                : 'border-slate-300 text-slate-900'
                          }`}
                        >
                          {HEALTH_STATUS_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={health.visionNotes}
                          onChange={(e) =>
                            onUpdateHealth(student.id, { visionNotes: e.target.value })
                          }
                          placeholder="Catatan penglihatan..."
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md disabled:bg-slate-50"
                        />
                      </td>

                      {/* Kesehatan Gigi */}
                      <td className="py-4 px-4 space-y-2 min-w-[210px]">
                        <select
                          disabled={!canEdit}
                          value={health.dental}
                          onChange={(e) =>
                            onUpdateHealth(student.id, {
                              dental: e.target.value as HealthStatus,
                            })
                          }
                          className={`w-full px-2.5 py-1.5 text-xs font-medium border rounded-md bg-white disabled:bg-slate-50 ${
                            health.dental === 'Perlu Perhatian / Rujukan Medis'
                              ? 'border-red-300 text-red-800'
                              : health.dental === 'Cukup (C)'
                                ? 'border-amber-300 text-amber-800'
                                : 'border-slate-300 text-slate-900'
                          }`}
                        >
                          {HEALTH_STATUS_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={health.dentalNotes}
                          onChange={(e) =>
                            onUpdateHealth(student.id, { dentalNotes: e.target.value })
                          }
                          placeholder="Catatan kesehatan gigi..."
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md disabled:bg-slate-50"
                        />
                      </td>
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
