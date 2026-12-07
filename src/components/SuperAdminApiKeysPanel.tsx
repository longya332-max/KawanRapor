import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
} from 'lucide-react';

type ApiKeyProvider = 'gemini' | 'openrouter';

interface ProviderStatus {
  provider: ApiKeyProvider;
  configured: boolean;
  hasSavedKey: boolean;
  source: 'saved' | 'env' | 'none';
  maskedPreview: string | null;
  savedAt: string | null;
  lastTestedAt: string | null;
  lastTestStatus: 'active' | 'error' | null;
  lastTestMessage: string | null;
  lastTestDetail: string | null;
  lastLatencyMs: number | null;
}

interface TestFeedback {
  status: 'active' | 'error';
  message: string;
  detail: string;
  testedAt: string;
  latencyMs?: number;
  testedSource?: 'input' | 'saved' | 'env';
}

const ADMIN_API_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json',
  'X-Requested-With': 'KawanRapor-SuperAdmin',
};

function formatDateTimeId(iso: string | null): string {
  if (!iso) return '-';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function SuperAdminApiKeysPanel() {
  const [statuses, setStatuses] = useState<Record<ApiKeyProvider, ProviderStatus | null>>({
    gemini: null,
    openrouter: null,
  });
  const [inputs, setInputs] = useState<Record<ApiKeyProvider, string>>({
    gemini: '',
    openrouter: '',
  });
  const [revealed, setRevealed] = useState<Record<ApiKeyProvider, boolean>>({
    gemini: false,
    openrouter: false,
  });
  const [saving, setSaving] = useState<Record<ApiKeyProvider, boolean>>({
    gemini: false,
    openrouter: false,
  });
  const [testing, setTesting] = useState<Record<ApiKeyProvider, boolean>>({
    gemini: false,
    openrouter: false,
  });
  const [clearing, setClearing] = useState<Record<ApiKeyProvider, boolean>>({
    gemini: false,
    openrouter: false,
  });
  const [saveNotice, setSaveNotice] = useState<
    Record<ApiKeyProvider, { type: 'success' | 'error'; text: string } | null>
  >({
    gemini: null,
    openrouter: null,
  });
  const [testFeedback, setTestFeedback] = useState<
    Record<ApiKeyProvider, TestFeedback | null>
  >({
    gemini: null,
    openrouter: null,
  });
  const [isLoadingStatus, setIsLoadingStatus] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchStatuses = useCallback(async () => {
    setIsLoadingStatus(true);
    setLoadError(null);
    try {
      const response = await fetch('/api/system/api-keys/status', {
        method: 'GET',
        headers: {
          'X-Requested-With': 'KawanRapor-SuperAdmin',
        },
        cache: 'no-store',
      });
      const data = await response.json();
      if (!response.ok || !data?.ok) {
        throw new Error(data?.error || 'Gagal memuat status API Keys dari server.');
      }
      setStatuses({
        gemini: data.providers.gemini,
        openrouter: data.providers.openrouter,
      });
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Gagal terhubung ke layanan manajemen API Keys.'
      );
    } finally {
      setIsLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    void fetchStatuses();
  }, [fetchStatuses]);

  const handleSaveKey = async (provider: ApiKeyProvider) => {
    const trimmed = inputs[provider].trim();
    if (!trimmed) {
      setSaveNotice((prev) => ({
        ...prev,
        [provider]: {
          type: 'error',
          text: 'Masukkan kode API Key terlebih dahulu sebelum menekan tombol Simpan.',
        },
      }));
      return;
    }

    setSaving((prev) => ({ ...prev, [provider]: true }));
    setSaveNotice((prev) => ({ ...prev, [provider]: null }));
    try {
      const response = await fetch('/api/system/api-keys/save', {
        method: 'POST',
        headers: ADMIN_API_HEADERS,
        body: JSON.stringify({ provider, apiKey: trimmed }),
      });
      const data = await response.json();
      if (!response.ok || !data?.ok) {
        setSaveNotice((prev) => ({
          ...prev,
          [provider]: {
            type: 'error',
            text: data?.error || 'Gagal menyimpan API Key.',
          },
        }));
        return;
      }

      setStatuses((prev) => ({ ...prev, [provider]: data.keyStatus }));
      setInputs((prev) => ({ ...prev, [provider]: '' }));
      setRevealed((prev) => ({ ...prev, [provider]: false }));
      setTestFeedback((prev) => ({ ...prev, [provider]: null }));
      setSaveNotice((prev) => ({
        ...prev,
        [provider]: {
          type: 'success',
          text:
            data.message ||
            'API Key berhasil disimpan. Klik "Test API Key" untuk memastikan keaktifannya.',
        },
      }));
    } catch {
      setSaveNotice((prev) => ({
        ...prev,
        [provider]: {
          type: 'error',
          text: 'Gagal menghubungi server aplikasi saat menyimpan API Key.',
        },
      }));
    } finally {
      setSaving((prev) => ({ ...prev, [provider]: false }));
    }
  };

  const handleClearKey = async (provider: ApiKeyProvider) => {
    setClearing((prev) => ({ ...prev, [provider]: true }));
    setSaveNotice((prev) => ({ ...prev, [provider]: null }));
    try {
      const response = await fetch('/api/system/api-keys/clear', {
        method: 'POST',
        headers: ADMIN_API_HEADERS,
        body: JSON.stringify({ provider }),
      });
      const data = await response.json();
      if (!response.ok || !data?.ok) {
        setSaveNotice((prev) => ({
          ...prev,
          [provider]: {
            type: 'error',
            text: data?.error || 'Gagal menghapus API Key tersimpan.',
          },
        }));
        return;
      }
      setStatuses((prev) => ({ ...prev, [provider]: data.keyStatus }));
      setTestFeedback((prev) => ({ ...prev, [provider]: null }));
      setSaveNotice((prev) => ({
        ...prev,
        [provider]: {
          type: 'success',
          text: data.message || 'API Key tersimpan telah dihapus.',
        },
      }));
    } catch {
      setSaveNotice((prev) => ({
        ...prev,
        [provider]: {
          type: 'error',
          text: 'Gagal menghubungi server aplikasi saat menghapus API Key.',
        },
      }));
    } finally {
      setClearing((prev) => ({ ...prev, [provider]: false }));
    }
  };

  const handleTestKey = async (provider: ApiKeyProvider) => {
    setTesting((prev) => ({ ...prev, [provider]: true }));
    setSaveNotice((prev) => ({ ...prev, [provider]: null }));
    try {
      const candidate = inputs[provider].trim();
      const response = await fetch('/api/system/api-keys/test', {
        method: 'POST',
        headers: ADMIN_API_HEADERS,
        body: JSON.stringify({
          provider,
          ...(candidate ? { apiKey: candidate } : {}),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setTestFeedback((prev) => ({
          ...prev,
          [provider]: {
            status: 'error',
            message: data?.error || 'Pengujian API Key tidak dapat dijalankan.',
            detail: 'Pastikan API Key sudah diisi pada kotak input atau telah tersimpan.',
            testedAt: new Date().toISOString(),
          },
        }));
        return;
      }

      if (data.keyStatus) {
        setStatuses((prev) => ({ ...prev, [provider]: data.keyStatus }));
      }
      setTestFeedback((prev) => ({
        ...prev,
        [provider]: {
          status: data.ok ? 'active' : 'error',
          message: data.message,
          detail: data.detail || '',
          testedAt: data.testedAt || new Date().toISOString(),
          latencyMs: typeof data.latencyMs === 'number' ? data.latencyMs : undefined,
          testedSource: data.testedSource,
        },
      }));
    } catch {
      setTestFeedback((prev) => ({
        ...prev,
        [provider]: {
          status: 'error',
          message: 'Gagal menghubungi server untuk menguji API Key.',
          detail: 'Periksa koneksi aplikasi lalu coba tekan tombol Test API Key kembali.',
          testedAt: new Date().toISOString(),
        },
      }));
    } finally {
      setTesting((prev) => ({ ...prev, [provider]: false }));
    }
  };

  const renderProviderCard = (config: {
    provider: ApiKeyProvider;
    numberLabel: string;
    title: string;
    subtitle: string;
    quotaText: string;
    placeholder: string;
    primaryLinkLabel: string;
    primaryLinkUrl: string;
    secondaryLinkLabel?: string;
    secondaryLinkUrl?: string;
    helperText: string;
  }) => {
    const status = statuses[config.provider];
    const currentInput = inputs[config.provider];
    const isRevealed = revealed[config.provider];
    const isSaving = saving[config.provider];
    const isTesting = testing[config.provider];
    const isClearing = clearing[config.provider];
    const notice = saveNotice[config.provider];

    const liveFeedback: TestFeedback | null =
      testFeedback[config.provider] ??
      (status?.lastTestStatus
        ? {
            status: status.lastTestStatus,
            message: status.lastTestMessage || '',
            detail: status.lastTestDetail || '',
            testedAt: status.lastTestedAt || '',
            latencyMs: status.lastLatencyMs ?? undefined,
          }
        : null);

    const statusLabel = status?.configured
      ? status.source === 'saved'
        ? 'Tersimpan di Server'
        : 'Aktif dari Konfigurasi Server'
      : 'Belum Dikonfigurasi';

    return (
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
        {/* Card Header */}
        <div className="px-6 py-5 border-b border-slate-200 bg-slate-50/70 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-[#0F4C4C]">
                {config.numberLabel}
              </div>
              <h2 className="text-lg font-bold text-slate-900">{config.title}</h2>
              <p className="text-xs text-slate-600 leading-relaxed max-w-xl">
                {config.subtitle}
              </p>
            </div>
            <div className="text-right shrink-0">
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  status?.configured ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    status?.configured ? 'bg-emerald-600' : 'bg-amber-500'
                  }`}
                />
                {statusLabel}
              </span>
              {status?.maskedPreview && (
                <div className="mt-1 text-xs font-mono text-slate-500">
                  {status.maskedPreview}
                </div>
              )}
            </div>
          </div>

          {/* Direct Links & Quota Info */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/80">
            <div className="text-xs font-medium text-slate-700">
              {config.quotaText}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={config.primaryLinkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F4C4C] hover:underline"
              >
                <span>{config.primaryLinkLabel}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
              {config.secondaryLinkLabel && config.secondaryLinkUrl && (
                <a
                  href={config.secondaryLinkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:underline"
                >
                  <span>{config.secondaryLinkLabel}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Card Body */}
        <div className="p-6 space-y-4 flex-1">
          <div className="space-y-1.5">
            <label
              htmlFor={`api-key-${config.provider}`}
              className="block text-xs font-semibold text-slate-700"
            >
              Masukkan / Perbarui {config.title}
            </label>
            <div className="relative">
              <input
                id={`api-key-${config.provider}`}
                type={isRevealed ? 'text' : 'password'}
                value={currentInput}
                onChange={(e) => {
                  setInputs((prev) => ({
                    ...prev,
                    [config.provider]: e.target.value,
                  }));
                  if (notice) {
                    setSaveNotice((prev) => ({ ...prev, [config.provider]: null }));
                  }
                }}
                placeholder={
                  status?.configured
                    ? `Key tersimpan (${status.maskedPreview}). Isi di sini untuk mengganti...`
                    : config.placeholder
                }
                autoComplete="off"
                spellCheck={false}
                className="w-full pl-3.5 pr-11 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
              />
              <button
                type="button"
                onClick={() =>
                  setRevealed((prev) => ({
                    ...prev,
                    [config.provider]: !prev[config.provider],
                  }))
                }
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700"
                title={isRevealed ? 'Sembunyikan API Key' : 'Tampilkan API Key'}
                aria-label={isRevealed ? 'Sembunyikan API Key' : 'Tampilkan API Key'}
              >
                {isRevealed ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
            <p className="text-xs text-slate-500">{config.helperText}</p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              disabled={isSaving || isTesting}
              onClick={() => void handleSaveKey(config.provider)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F4C4C] rounded-md hover:bg-[#0B3B3B] disabled:opacity-60 whitespace-nowrap"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>Simpan API Key</span>
            </button>

            <button
              type="button"
              disabled={isTesting || isSaving || (!currentInput.trim() && !status?.configured)}
              onClick={() => void handleTestKey(config.provider)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
            >
              {isTesting ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#0F4C4C]" />
              ) : (
                <Activity className="w-4 h-4 text-[#0F4C4C]" />
              )}
              <span>{isTesting ? 'Menguji API Key...' : 'Test API Key'}</span>
            </button>

            {status?.hasSavedKey && (
              <button
                type="button"
                disabled={isClearing || isSaving || isTesting}
                onClick={() => void handleClearKey(config.provider)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-700 bg-white border border-rose-200 rounded-md hover:bg-rose-50 disabled:opacity-50 ml-auto whitespace-nowrap"
              >
                {isClearing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>Hapus Key Tersimpan</span>
              </button>
            )}
          </div>

          {/* Save Notice */}
          {notice && (
            <div
              className={`px-3.5 py-2.5 text-xs rounded-md border flex items-start gap-2 ${
                notice.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {notice.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{notice.text}</span>
            </div>
          )}

          {/* Live Test Result Panel */}
          {liveFeedback && (
            <div
              className={`p-4 rounded-md border space-y-1.5 ${
                liveFeedback.status === 'active'
                  ? 'bg-emerald-50/70 border-emerald-200'
                  : 'bg-rose-50/70 border-rose-200'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  className={`inline-flex items-center gap-2 text-xs font-semibold ${
                    liveFeedback.status === 'active'
                      ? 'text-emerald-800'
                      : 'text-rose-800'
                  }`}
                >
                  {liveFeedback.status === 'active' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{liveFeedback.message}</span>
                </div>
                {typeof liveFeedback.latencyMs === 'number' && (
                  <span className="text-[11px] font-mono tabular-nums text-slate-600">
                    Respon {liveFeedback.latencyMs} ms
                  </span>
                )}
              </div>

              {liveFeedback.detail && (
                <p className="text-xs text-slate-700 leading-relaxed pl-6">
                  {liveFeedback.detail}
                </p>
              )}

              <div className="pl-6 pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 font-mono">
                <span>Diuji: {formatDateTimeId(liveFeedback.testedAt)}</span>
                {liveFeedback.testedSource === 'input' && (
                  <span className="text-amber-700 font-sans font-medium">
                    Diujikan dari kotak input (klik "Simpan API Key" untuk menyimpan).
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Stored Metadata Footer */}
          {status?.savedAt && (
            <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2 font-mono">
              <span>Terakhir disimpan: {formatDateTimeId(status.savedAt)}</span>
              <span>Key tersamar: {status.maskedPreview}</span>
            </div>
          )}
        </div>
      </section>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F4C4C]">
            <KeyRound className="w-3.5 h-3.5" />
            <span>Khusus Admin Utama · Pemilik & Pengembang Aplikasi</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Sistem API Keys
          </h1>
          <p className="text-sm text-slate-600 max-w-3xl">
            Kelola kunci integrasi layanan AI untuk aplikasi KawanRapor. Simpan API Key secara
            aman di server aplikasi dan gunakan tombol <strong>Test API Key</strong> untuk
            memastikan koneksi layanan aktif dan berjalan dengan sempurna.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchStatuses()}
          disabled={isLoadingStatus}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-60 shrink-0 whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoadingStatus ? 'animate-spin' : ''}`} />
          <span>Muat Ulang Status</span>
        </button>
      </div>

      {/* Security Notice Strip */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 flex items-start gap-3">
        <ShieldCheck className="w-4 h-4 text-[#0F4C4C] shrink-0 mt-0.5" />
        <p className="text-xs text-slate-600 leading-relaxed">
          Seluruh API Key diproses dan diverifikasi langsung melalui server aplikasi. Nilai kunci
          asli tidak pernah ditampilkan ulang secara terbuka di browser dan hanya pratinjau
          tersamar yang ditampilkan setelah disimpan.
        </p>
      </div>

      {loadError && (
        <div className="px-4 py-3 text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-md flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {/* Two API Key Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {renderProviderCard({
          provider: 'gemini',
          numberLabel: '01 · GOOGLE CLOUD CONSOLE',
          title: 'API Keys Gemini',
          subtitle:
            'Kunci API resmi Google Gemini dari Google Cloud Console untuk mendukung layanan AI aplikasi.',
          quotaText: 'Kuota Gratis: 10.000 unit/hari per key',
          placeholder: 'AIzaSy...',
          primaryLinkLabel: 'Buka Google Cloud Console',
          primaryLinkUrl: 'https://console.cloud.google.com/apis/credentials',
          secondaryLinkLabel: 'Google AI Studio',
          secondaryLinkUrl: 'https://aistudio.google.com/app/apikey',
          helperText:
            'Buat atau salin API Key dari Google Cloud Console (Credentials) atau Google AI Studio, lalu klik Simpan dan Test API Key.',
        })}

        {renderProviderCard({
          provider: 'openrouter',
          numberLabel: '02 · OPENROUTER AI',
          title: 'OpenRouter AI Keys',
          subtitle:
            'Kunci API OpenRouter sebagai jalur akses model AI lintas penyedia untuk aplikasi KawanRapor.',
          quotaText: 'Akses multi-model AI via OpenRouter',
          placeholder: 'sk-or-v1-...',
          primaryLinkLabel: 'Buka OpenRouter AI Keys',
          primaryLinkUrl: 'https://openrouter.ai/workspace-redirect/keys',
          helperText:
            'Salin kunci dari tautan resmi OpenRouter AI Keys di atas, simpan pada kotak ini, lalu klik Test API Key untuk memeriksa status aktif.',
        })}
      </div>
    </div>
  );
}
