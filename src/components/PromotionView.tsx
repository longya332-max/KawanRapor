import { CheckCircle2, RefreshCw, ShieldCheck } from 'lucide-react';
import {
  AcademicConfig,
  PromotionDecision,
  PromotionStatusType,
  Student,
  StudentSemesterReport,
  SubjectDefinition,
  UserAccount,
} from '../types/rapor';
import {
  canUserEditHomeroomModules,
  evaluatePromotionRecommendation,
  getPromotionLabel,
} from '../utils/raporHelpers';

interface PromotionViewProps {
  students: Student[];
  subjects: SubjectDefinition[];
  sem2Reports: Record<string, StudentSemesterReport>;
  config: AcademicConfig;
  activeUser: UserAccount;
  onUpdateConfig: (patch: Partial<AcademicConfig>) => void;
  onUpdatePromotion: (studentId: string, patch: Partial<PromotionDecision>) => void;
  onApplyAllRecommendations: () => void;
  onValidateAllByPrincipal: () => void;
}

export function PromotionView({
  students,
  subjects,
  sem2Reports,
  config,
  activeUser,
  onUpdateConfig,
  onUpdatePromotion,
  onApplyAllRecommendations,
  onValidateAllByPrincipal,
}: PromotionViewProps) {
  const activeStudents = students.filter((s) => s.placementStatus !== 'Mutasi Keluar');
  const isLocked = config.lockedSemesters[2];
  const canEdit = canUserEditHomeroomModules(activeUser, isLocked);
  const isPrincipal = activeUser.role === 'admin_kepsek';
  const isClassSix = config.classLevel === 'VI';

  const statusOptions: { value: PromotionStatusType; label: string }[] = isClassSix
    ? [
        { value: 'lulus', label: getPromotionLabel('lulus', 'VI') },
        { value: 'tidak_lulus', label: getPromotionLabel('tidak_lulus', 'VI') },
      ]
    : [
        { value: 'naik', label: getPromotionLabel('naik', config.classLevel) },
        { value: 'tinggal', label: getPromotionLabel('tinggal', config.classLevel) },
      ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="text-xs font-medium text-slate-500">
            Modul Kunci Semester 2 · {isClassSix ? 'Penetapan Kelulusan Kelas VI' : 'Penetapan Kenaikan Kelas'}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
            Keputusan {isClassSix ? 'Kelulusan' : 'Kenaikan Kelas'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Evaluasi otomatis berbasis batas ketidakhadiran (Alpa) dan ketuntasan kompetensi KKTP
            sebelum disahkan oleh Kepala Sekolah.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {canEdit && (
            <button
              type="button"
              onClick={onApplyAllRecommendations}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Terapkan Rekomendasi Sistem</span>
            </button>
          )}
          {isPrincipal && !isLocked && (
            <button
              type="button"
              onClick={onValidateAllByPrincipal}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F4C4C] rounded-lg hover:bg-[#0B3B3B] whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Sahkan Semua Keputusan (Kepsek)</span>
            </button>
          )}
        </div>
      </div>

      {/* Criteria Configuration */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Kriteria Rekomendasi Otomatis Dewan Guru
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Sistem menganalisis setiap siswa berdasarkan batas maksimal Alpa dan jumlah mapel
              di bawah KKTP.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div className="flex items-center gap-2">
              <label className="text-slate-600 whitespace-nowrap">KKTP:</label>
              <input
                type="number"
                min={50}
                max={95}
                disabled={!canEdit}
                value={config.kktp}
                onChange={(e) =>
                  onUpdateConfig({ kktp: Math.max(0, Number(e.target.value) || 70) })
                }
                className="w-16 px-2 py-1.5 font-mono tabular-nums text-right border border-slate-300 rounded-md bg-white disabled:bg-slate-50"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-slate-600 whitespace-nowrap">Maks. Alpa (hari):</label>
              <input
                type="number"
                min={1}
                max={60}
                disabled={!canEdit}
                value={config.maxAlpaForPromotion}
                onChange={(e) =>
                  onUpdateConfig({
                    maxAlpaForPromotion: Math.max(1, Number(e.target.value) || 15),
                  })
                }
                className="w-16 px-2 py-1.5 font-mono tabular-nums text-right border border-slate-300 rounded-md bg-white disabled:bg-slate-50"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-slate-600 whitespace-nowrap">Maks. Mapel &lt; KKTP:</label>
              <input
                type="number"
                min={0}
                max={7}
                disabled={!canEdit}
                value={config.maxBelowKktpForPromotion}
                onChange={(e) =>
                  onUpdateConfig({
                    maxBelowKktpForPromotion: Math.max(0, Number(e.target.value) || 2),
                  })
                }
                className="w-16 px-2 py-1.5 font-mono tabular-nums text-right border border-slate-300 rounded-md bg-white disabled:bg-slate-50"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Promotion Decision Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-3 px-4 w-10 text-center">No</th>
                <th className="py-3 px-4">Peserta Didik</th>
                <th className="py-3 px-4 text-right">Rata-Rata</th>
                <th className="py-3 px-4 text-right">Alpa</th>
                <th className="py-3 px-4 text-right">&lt; KKTP</th>
                <th className="py-3 px-4">Rekomendasi Sistem</th>
                <th className="py-3 px-4 w-56">Keputusan Resmi</th>
                <th className="py-3 px-4">Validasi Kepsek</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {activeStudents.map((student, idx) => {
                const rep = sem2Reports[student.id];
                const evalResult = evaluatePromotionRecommendation(
                  student,
                  rep,
                  subjects,
                  config
                );
                const decision = rep?.promotion ?? {
                  status: isClassSix ? 'lulus' : 'naik',
                  customNote: '',
                  validatedByPrincipal: false,
                  validatedAt: null,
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
                    <td className="py-4 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                      {evalResult.average !== null ? evalResult.average.toFixed(1) : '—'}
                    </td>
                    <td
                      className={`py-4 px-4 text-right font-mono tabular-nums ${
                        evalResult.alphaDays > config.maxAlpaForPromotion
                          ? 'text-red-700 font-semibold'
                          : 'text-slate-700'
                      }`}
                    >
                      {evalResult.alphaDays} hr
                    </td>
                    <td
                      className={`py-4 px-4 text-right font-mono tabular-nums ${
                        evalResult.belowKktpCount > config.maxBelowKktpForPromotion
                          ? 'text-red-700 font-semibold'
                          : 'text-slate-700'
                      }`}
                    >
                      {evalResult.belowKktpCount} mapel
                    </td>
                    <td className="py-4 px-4 text-xs max-w-xs">
                      <div
                        className={`font-semibold ${
                          evalResult.meetsCriteria ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {getPromotionLabel(evalResult.recommendedStatus, config.classLevel)}
                      </div>
                      <ul className="mt-1 space-y-0.5 text-slate-500">
                        {evalResult.reasons.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    </td>
                    <td className="py-4 px-4 space-y-2">
                      <select
                        disabled={!canEdit}
                        value={decision.status}
                        onChange={(e) =>
                          onUpdatePromotion(student.id, {
                            status: e.target.value as PromotionStatusType,
                          })
                        }
                        className={`w-full px-2.5 py-1.5 text-xs font-semibold border rounded-md bg-white disabled:bg-slate-50 ${
                          decision.status === 'tinggal' || decision.status === 'tidak_lulus'
                            ? 'border-red-300 text-red-800'
                            : 'border-slate-300 text-slate-900'
                        }`}
                      >
                        {statusOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={decision.customNote}
                        onChange={(e) =>
                          onUpdatePromotion(student.id, { customNote: e.target.value })
                        }
                        placeholder="Catatan keputusan (opsional)"
                        className="w-full px-2.5 py-1 text-xs border border-slate-200 rounded-md bg-white disabled:bg-slate-50"
                      />
                    </td>
                    <td className="py-4 px-4 text-xs whitespace-nowrap">
                      {isPrincipal && !isLocked ? (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdatePromotion(student.id, {
                              validatedByPrincipal: !decision.validatedByPrincipal,
                              validatedAt: !decision.validatedByPrincipal
                                ? new Date().toISOString().slice(0, 10)
                                : null,
                            })
                          }
                          className={`inline-flex items-center gap-1.5 font-semibold ${
                            decision.validatedByPrincipal
                              ? 'text-emerald-700 hover:underline'
                              : 'text-[#0F4C4C] hover:underline'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            {decision.validatedByPrincipal ? 'Disahkan' : 'Sahkan Sekarang'}
                          </span>
                        </button>
                      ) : (
                        <span
                          className={
                            decision.validatedByPrincipal
                              ? 'text-emerald-700 font-medium'
                              : 'text-slate-400'
                          }
                        >
                          {decision.validatedByPrincipal
                            ? `Disahkan (${decision.validatedAt ?? 'Valid'})`
                            : 'Menunggu Kepsek'}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
