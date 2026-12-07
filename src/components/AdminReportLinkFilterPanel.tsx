import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Filter,
  FolderOpen,
  Link2,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  ClassLevel,
  CloudStorageProvider,
  ReportArchiveLink,
  SemesterNumber,
} from '../types/rapor';
import { CLASS_LEVELS } from '../utils/raporHelpers';

interface AdminReportLinkFilterPanelProps {
  links: ReportArchiveLink[];
  currentSchoolYear: string;
  currentSemester: SemesterNumber;
  onDeleteLink?: (id: string) => void;
}

const PROVIDERS: CloudStorageProvider[] = [
  'Google Drive',
  'OneDrive',
  'Dropbox',
  'Mega',
  'MediaFire',
  'Penyimpanan Lainnya',
];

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

function formatSavedDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function AdminReportLinkFilterPanel({
  links,
  currentSchoolYear,
  currentSemester,
  onDeleteLink,
}: AdminReportLinkFilterPanelProps) {
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [semesterFilter, setSemesterFilter] = useState<'all' | '1' | '2'>('all');
  const [classFilter, setClassFilter] = useState<'all' | ClassLevel>('all');
  const [providerFilter, setProviderFilter] = useState<'all' | CloudStorageProvider>(
    'all'
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const availableYears = useMemo(() => {
    const set = new Set<string>();
    if (currentSchoolYear) set.add(currentSchoolYear);
    for (const item of links) {
      if (item.schoolYear) set.add(item.schoolYear);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [links, currentSchoolYear]);

  const filteredLinks = useMemo(() => {
    return links
      .filter((item) => {
        if (yearFilter !== 'all' && item.schoolYear !== yearFilter) return false;
        if (semesterFilter !== 'all' && String(item.semester) !== semesterFilter) {
          return false;
        }
        if (classFilter !== 'all' && item.classLevel !== classFilter) return false;
        if (providerFilter !== 'all' && item.provider !== providerFilter) return false;
        return true;
      })
      .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  }, [links, yearFilter, semesterFilter, classFilter, providerFilter]);

  const hasActiveFilters =
    yearFilter !== 'all' ||
    semesterFilter !== 'all' ||
    classFilter !== 'all' ||
    providerFilter !== 'all';

  const handleResetFilters = () => {
    setYearFilter('all');
    setSemesterFilter('all');
    setClassFilter('all');
    setProviderFilter('all');
  };

  const handleCopy = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      setCopiedId(null);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="p-2 rounded-lg bg-[#E9F3F2] text-[#0F4C4C] shrink-0 mt-0.5">
            <Filter className="w-4 h-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Filter Link Unduh Rapor
              </h2>
              <span className="text-xs font-medium px-2.5 py-0.5 rounded bg-[#E9F3F2] text-[#0F4C4C] font-mono tabular-nums">
                {filteredLinks.length} link ditemukan
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Cari link penyimpanan rapor (Google Drive maupun penyimpanan awan lain) yang disimpan
              oleh Guru Kelas berdasarkan Tahun Pelajaran, Semester, dan Kelas untuk mengunduh file
              rapor semua siswa.
            </p>
          </div>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap self-start lg:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filter</span>
          </button>
        )}
      </div>

      {/* Filter Controls */}
      <div className="px-6 py-4 bg-white border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            Tahun Pelajaran
          </label>
          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0F4C4C]"
          >
            <option value="all">Semua Tahun Pelajaran</option>
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
                {yr === currentSchoolYear ? ' (Aktif)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            Semester
          </label>
          <select
            value={semesterFilter}
            onChange={(e) => setSemesterFilter(e.target.value as 'all' | '1' | '2')}
            className="w-full px-3 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0F4C4C]"
          >
            <option value="all">Semua Semester</option>
            <option value="1">
              Semester 1 (Ganjil){currentSemester === 1 ? ' · Aktif' : ''}
            </option>
            <option value="2">
              Semester 2 (Genap){currentSemester === 2 ? ' · Aktif' : ''}
            </option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            Kelas
          </label>
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value as 'all' | ClassLevel)}
            className="w-full px-3 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0F4C4C]"
          >
            <option value="all">Semua Kelas (I – VI)</option>
            {CLASS_LEVELS.map((lvl) => (
              <option key={lvl} value={lvl}>
                Kelas {lvl}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            Sumber Penyimpanan
          </label>
          <select
            value={providerFilter}
            onChange={(e) =>
              setProviderFilter(e.target.value as 'all' | CloudStorageProvider)
            }
            className="w-full px-3 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0F4C4C]"
          >
            <option value="all">Semua Penyimpanan</option>
            {PROVIDERS.map((prov) => (
              <option key={prov} value={prov}>
                {prov}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Results List */}
      {filteredLinks.length === 0 ? (
        <div className="px-6 py-10 text-center space-y-1.5">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-slate-100 text-slate-400 mb-1">
            <FolderOpen className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-slate-700">
            {links.length === 0
              ? 'Belum ada link rapor yang disimpan oleh Guru Kelas.'
              : 'Tidak ada link rapor yang cocok dengan filter yang dipilih.'}
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Saat Guru Kelas menyimpan link Google Drive atau penyimpanan awan lain melalui kotak{' '}
            <strong>Simpan Link Rapor</strong> di menu <strong>Cetak Rapor A4</strong>, tautan
            tersebut akan langsung muncul di sini untuk diunduh oleh Admin Sekolah.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                <th className="py-3 px-4 whitespace-nowrap">Tahun / Semester</th>
                <th className="py-3 px-4 whitespace-nowrap">Kelas &amp; Guru Kelas</th>
                <th className="py-3 px-4">Sumber &amp; Link Unduh Rapor</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Akses Unduh</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filteredLinks.map((item) => {
                const safeUrl = parseSafeHttpUrl(item.url);
                const isDrive = item.provider === 'Google Drive';

                return (
                  <tr key={item.id} className="hover:bg-slate-50/70 align-top">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-mono tabular-nums text-xs font-semibold text-slate-900">
                        {item.schoolYear}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Semester {item.semester} ({item.semester === 1 ? 'Ganjil' : 'Genap'})
                      </div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="text-xs font-semibold text-slate-900">
                        {item.rombelName || `Kelas ${item.classLevel}`}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">{item.savedByName}</div>
                      <div className="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5">
                        {formatSavedDate(item.savedAt)}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 max-w-md">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded ${
                            isDrive
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-slate-100 text-slate-700 border border-slate-200'
                          }`}
                        >
                          <Link2 className="w-3 h-3" />
                          <span>{item.provider}</span>
                        </span>
                        {item.label && (
                          <span className="text-xs font-medium text-slate-800">
                            {item.label}
                          </span>
                        )}
                      </div>
                      {safeUrl ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block text-xs font-mono text-[#0F4C4C] hover:underline break-all"
                        >
                          {safeUrl}
                        </a>
                      ) : (
                        <span className="text-xs font-mono text-slate-500 break-all">
                          {item.url}
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        {safeUrl && (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F4C4C] hover:bg-[#0B3B3B] rounded-md transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Buka &amp; Unduh Rapor</span>
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleCopy(item.id, safeUrl ?? item.url)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors"
                          title="Salin link rapor"
                        >
                          {copiedId === item.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-700" />
                              <span>Tersalin</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Salin</span>
                            </>
                          )}
                        </button>
                        {onDeleteLink &&
                          (confirmDeleteId === item.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteLink(item.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md"
                              >
                                Hapus
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded-md"
                              title="Hapus link rapor"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
