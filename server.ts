import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

type ApiKeyProvider = 'gemini' | 'openrouter';

interface StoredProviderRecord {
  apiKey: string | null;
  savedAt: string | null;
  lastTestedAt: string | null;
  lastTestStatus: 'active' | 'error' | null;
  lastTestMessage: string | null;
  lastTestDetail: string | null;
  lastLatencyMs: number | null;
}

export interface ProviderPublicStatus {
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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PLACEHOLDER_KEYS = new Set([
  '',
  'MY_GEMINI_API_KEY',
  'MY_OPENROUTER_API_KEY',
  'YOUR_API_KEY',
  'REPLACE_ME',
]);

const providerStore: Record<ApiKeyProvider, StoredProviderRecord> = {
  gemini: {
    apiKey: null,
    savedAt: null,
    lastTestedAt: null,
    lastTestStatus: null,
    lastTestMessage: null,
    lastTestDetail: null,
    lastLatencyMs: null,
  },
  openrouter: {
    apiKey: null,
    savedAt: null,
    lastTestedAt: null,
    lastTestStatus: null,
    lastTestMessage: null,
    lastTestDetail: null,
    lastLatencyMs: null,
  },
};

interface AppReleaseRecord {
  version: string;
  title: string;
  releasedAt: string;
  author: string;
  notes: string[];
}

interface HelpRequestRecord {
  id: string;
  createdAt: string;
  senderName: string;
  schoolOrRole: string;
  contact: string;
  category: string;
  message: string;
  targetEmail: string;
}

let latestAppRelease: AppReleaseRecord = {
  version: '2.6.0',
  title: 'Pembaruan KawanRapor Kurikulum Merdeka 2026',
  releasedAt: '2026-12-06T00:00:00.000Z',
  author: 'Yakob Lomang (Pemilik & Pengembang Aplikasi)',
  notes: [
    'Penyelarasan regulasi Kepka BKPDM No. 020 Tahun 2026 (6 Agama & 8 Dimensi Profil Lulusan).',
    'Format unduhan Word (.docx) Penilaian Kokurikuler KBC & P5 resmi 9 kolom beserta generator otomatis.',
    'Pemantauan Aspek Fisik terhubung langsung ke tabel Cetak Rapor A4 serta arsip link rapor Google Drive.',
    'Sistem API Keys (Gemini & OpenRouter), kontrol Kunci & Upgrade Paket 1/2 Semester, serta menu Help & Update otomatis aman tanpa mengubah data pengguna.',
  ],
};

const helpRequestsLog: HelpRequestRecord[] = [];

function isValidProvider(value: unknown): value is ApiKeyProvider {
  return value === 'gemini' || value === 'openrouter';
}

function getEnvApiKey(provider: ApiKeyProvider): string | null {
  const raw =
    provider === 'gemini'
      ? process.env.GEMINI_API_KEY
      : process.env.OPENROUTER_API_KEY;
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || PLACEHOLDER_KEYS.has(trimmed)) return null;
  return trimmed;
}

function resolveEffectiveKey(provider: ApiKeyProvider): {
  key: string | null;
  source: 'saved' | 'env' | 'none';
} {
  const saved = providerStore[provider].apiKey;
  if (saved) {
    return { key: saved, source: 'saved' };
  }
  const envKey = getEnvApiKey(provider);
  if (envKey) {
    return { key: envKey, source: 'env' };
  }
  return { key: null, source: 'none' };
}

function maskApiKey(key: string): string {
  const clean = key.trim();
  if (clean.length <= 8) {
    return '••••••••';
  }
  const prefix = clean.slice(0, 6);
  const suffix = clean.slice(-4);
  return `${prefix}••••••••${suffix}`;
}

function buildPublicStatus(provider: ApiKeyProvider): ProviderPublicStatus {
  const record = providerStore[provider];
  const resolved = resolveEffectiveKey(provider);
  return {
    provider,
    configured: Boolean(resolved.key),
    hasSavedKey: Boolean(record.apiKey),
    source: resolved.source,
    maskedPreview: resolved.key ? maskApiKey(resolved.key) : null,
    savedAt: record.savedAt,
    lastTestedAt: record.lastTestedAt,
    lastTestStatus: record.lastTestStatus,
    lastTestMessage: record.lastTestMessage,
    lastTestDetail: record.lastTestDetail,
    lastLatencyMs: record.lastLatencyMs,
  };
}

function validateApiKeyFormat(
  rawKey: unknown
): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof rawKey !== 'string') {
    return { ok: false, error: 'API Key harus berupa teks yang valid.' };
  }
  const trimmed = rawKey.trim();
  if (trimmed.length < 10 || trimmed.length > 512) {
    return {
      ok: false,
      error: 'Panjang API Key tidak valid (minimal 10 dan maksimal 512 karakter).',
    };
  }
  if (/[\s\r\n\t\x00-\x1f\x7f]/.test(trimmed)) {
    return {
      ok: false,
      error: 'API Key tidak boleh mengandung spasi atau karakter baris baru.',
    };
  }
  return { ok: true, value: trimmed };
}

function requireSuperAdminApiGuard(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const requestedWith = req.get('x-requested-with');
  if (requestedWith !== 'KawanRapor-SuperAdmin') {
    res.status(403).json({
      ok: false,
      error: 'Akses ditolak. Permintaan harus berasal dari panel Admin Utama.',
    });
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const originHeader = req.get('origin');
    const hostHeader = req.get('x-forwarded-host') || req.get('host');
    if (originHeader && hostHeader) {
      try {
        const originHost = new URL(originHeader).host.toLowerCase();
        const expectedHost = hostHeader.split(',')[0].trim().toLowerCase();
        if (originHost !== expectedHost) {
          res.status(403).json({
            ok: false,
            error: 'Asal permintaan tidak sesuai dengan host aplikasi.',
          });
          return;
        }
      } catch {
        res.status(403).json({
          ok: false,
          error: 'Header asal permintaan tidak valid.',
        });
        return;
      }
    }
  }

  next();
}

function parseGeminiErrorMessage(err: unknown): {
  message: string;
  detail: string;
} {
  const rawMessage =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
        ? err
        : 'Terjadi kesalahan saat menghubungi layanan Gemini API.';
  const lower = rawMessage.toLowerCase();

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('invalid api key') ||
    lower.includes('400')
  ) {
    return {
      message: 'API Key Gemini tidak valid atau belum diaktifkan.',
      detail:
        'Periksa kembali kode API Key dari Google Cloud Console / AI Studio dan pastikan Generative Language API sudah aktif.',
    };
  }
  if (lower.includes('403') || lower.includes('permission_denied')) {
    return {
      message: 'API Key Gemini ditolak (Izin tidak mencukupi / 403).',
      detail:
        'Pastikan API Key memiliki akses ke Generative Language API dan pembatasan IP/referrer tidak memblokir server aplikasi.',
    };
  }
  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      message: 'API Key Gemini valid, tetapi kuota harian/menit sedang penuh (429).',
      detail:
        'Kunci dikenali oleh Google, namun batas pemakaian sementara telah tercapai. Coba kembali beberapa saat lagi.',
    };
  }
  if (lower.includes('abort') || lower.includes('timeout') || lower.includes('fetch failed')) {
    return {
      message: 'Koneksi ke server Gemini API melebihi batas waktu.',
      detail: 'Pastikan koneksi internet server stabil lalu coba ulangi pengujian.',
    };
  }
  return {
    message: 'Pengujian API Key Gemini gagal.',
    detail: rawMessage.slice(0, 220),
  };
}

async function testGeminiApiKey(apiKey: string): Promise<{
  ok: boolean;
  latencyMs: number;
  message: string;
  detail: string;
}> {
  const startedAt = Date.now();
  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
        timeout: 12000,
      },
    });
    const pager = await ai.models.list({ config: { pageSize: 5 } });
    const sampleModels: string[] = [];
    for await (const model of pager) {
      if (model.name) {
        sampleModels.push(model.name.replace(/^models\//, ''));
      }
      if (sampleModels.length >= 3) break;
    }
    const latencyMs = Date.now() - startedAt;
    const modelPreview =
      sampleModels.length > 0
        ? `Model terdeteksi: ${sampleModels.join(', ')}`
        : 'Koneksi ke layanan Gemini API berhasil diverifikasi.';

    return {
      ok: true,
      latencyMs,
      message: 'API Key Gemini aktif dan terhubung dengan sempurna.',
      detail: `${modelPreview} (${latencyMs} ms).`,
    };
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    const parsed = parseGeminiErrorMessage(err);
    return {
      ok: false,
      latencyMs,
      message: parsed.message,
      detail: parsed.detail,
    };
  }
}

async function testOpenRouterApiKey(apiKey: string): Promise<{
  ok: boolean;
  latencyMs: number;
  message: string;
  detail: string;
}> {
  const startedAt = Date.now();
  try {
    const response = await fetch('https://openrouter.ai/api/v1/key', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'HTTP-Referer': process.env.APP_URL || 'http://localhost:3000',
        'X-Title': 'KawanRapor',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(12000),
    });

    const latencyMs = Date.now() - startedAt;
    let payload: Record<string, unknown> | null = null;
    try {
      payload = (await response.json()) as Record<string, unknown>;
    } catch {
      payload = null;
    }

    if (response.ok) {
      const data =
        payload && typeof payload.data === 'object' && payload.data !== null
          ? (payload.data as Record<string, unknown>)
          : null;
      const details: string[] = [];
      if (data && typeof data.label === 'string' && data.label.trim()) {
        details.push(`Label: ${data.label.trim()}`);
      }
      if (data && typeof data.is_free_tier === 'boolean') {
        details.push(data.is_free_tier ? 'Paket: Free Tier' : 'Paket: Berbayar/Kredit');
      }
      if (data && typeof data.limit === 'number') {
        details.push(`Batas kredit: $${data.limit}`);
      } else if (data && data.limit === null) {
        details.push('Batas kredit: Tanpa batas khusus');
      }
      if (data && typeof data.usage === 'number') {
        details.push(`Terpakai: $${data.usage.toFixed(4)}`);
      }
      details.push(`${latencyMs} ms`);

      return {
        ok: true,
        latencyMs,
        message: 'OpenRouter AI Key aktif dan berjalan dengan sempurna.',
        detail: details.join(' · '),
      };
    }

    if (response.status === 401 || response.status === 403) {
      return {
        ok: false,
        latencyMs,
        message: 'OpenRouter AI Key tidak valid atau telah dicabut.',
        detail:
          'Periksa kembali kode API Key di halaman OpenRouter Keys dan pastikan kunci masih aktif.',
      };
    }

    if (response.status === 429) {
      return {
        ok: false,
        latencyMs,
        message: 'Permintaan ke OpenRouter melebihi batas kecepatan (429).',
        detail: 'Tunggu beberapa detik lalu ulangi pengujian API Key.',
      };
    }

    const apiErrorMsg =
      payload &&
      typeof payload.error === 'object' &&
      payload.error !== null &&
      typeof (payload.error as Record<string, unknown>).message === 'string'
        ? String((payload.error as Record<string, unknown>).message)
        : `Status HTTP ${response.status}`;

    return {
      ok: false,
      latencyMs,
      message: 'Pengujian OpenRouter AI Key gagal.',
      detail: apiErrorMsg.slice(0, 220),
    };
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    const isTimeout =
      err instanceof Error &&
      (err.name === 'TimeoutError' || err.name === 'AbortError');
    return {
      ok: false,
      latencyMs,
      message: isTimeout
        ? 'Koneksi ke server OpenRouter melebihi batas waktu.'
        : 'Gagal terhubung ke layanan OpenRouter AI.',
      detail: 'Pastikan koneksi internet server tersedia lalu coba kembali.',
    };
  }
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const distDir = path.resolve(__dirname, 'dist');
  const isProduction =
    process.env.NODE_ENV !== 'development' &&
    existsSync(path.join(distDir, 'index.html'));

  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use('/api/system/api-keys', requireSuperAdminApiGuard);

  app.get('/api/system/api-keys/status', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      providers: {
        gemini: buildPublicStatus('gemini'),
        openrouter: buildPublicStatus('openrouter'),
      },
    });
  });

  app.post('/api/system/api-keys/save', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const { provider, apiKey } = (req.body ?? {}) as {
      provider?: unknown;
      apiKey?: unknown;
    };

    if (!isValidProvider(provider)) {
      res.status(400).json({
        ok: false,
        error: 'Penyedia API Key tidak dikenal.',
      });
      return;
    }

    const validation = validateApiKeyFormat(apiKey);
    if (!validation.ok) {
      res.status(400).json({ ok: false, error: validation.error });
      return;
    }

    const nowIso = new Date().toISOString();
    providerStore[provider] = {
      apiKey: validation.value,
      savedAt: nowIso,
      lastTestedAt: null,
      lastTestStatus: null,
      lastTestMessage: null,
      lastTestDetail: null,
      lastLatencyMs: null,
    };

    res.json({
      ok: true,
      message:
        provider === 'gemini'
          ? 'API Key Gemini berhasil disimpan di server aplikasi.'
          : 'OpenRouter AI Key berhasil disimpan di server aplikasi.',
      keyStatus: buildPublicStatus(provider),
    });
  });

  app.post('/api/system/api-keys/clear', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const { provider } = (req.body ?? {}) as { provider?: unknown };

    if (!isValidProvider(provider)) {
      res.status(400).json({
        ok: false,
        error: 'Penyedia API Key tidak dikenal.',
      });
      return;
    }

    providerStore[provider] = {
      apiKey: null,
      savedAt: null,
      lastTestedAt: null,
      lastTestStatus: null,
      lastTestMessage: null,
      lastTestDetail: null,
      lastLatencyMs: null,
    };

    res.json({
      ok: true,
      message:
        provider === 'gemini'
          ? 'API Key Gemini yang tersimpan berhasil dihapus.'
          : 'OpenRouter AI Key yang tersimpan berhasil dihapus.',
      keyStatus: buildPublicStatus(provider),
    });
  });

  app.post('/api/system/api-keys/test', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const { provider, apiKey } = (req.body ?? {}) as {
      provider?: unknown;
      apiKey?: unknown;
    };

    if (!isValidProvider(provider)) {
      res.status(400).json({
        ok: false,
        error: 'Penyedia API Key tidak dikenal.',
      });
      return;
    }

    let keyToTest: string | null = null;
    let testedSource: 'input' | 'saved' | 'env' = 'saved';

    if (typeof apiKey === 'string' && apiKey.trim().length > 0) {
      const validation = validateApiKeyFormat(apiKey);
      if (!validation.ok) {
        res.status(400).json({ ok: false, error: validation.error });
        return;
      }
      keyToTest = validation.value;
      testedSource = 'input';
    } else {
      const resolved = resolveEffectiveKey(provider);
      if (!resolved.key || resolved.source === 'none') {
        res.status(400).json({
          ok: false,
          error:
            provider === 'gemini'
              ? 'Belum ada API Key Gemini. Masukkan atau simpan API Key terlebih dahulu sebelum melakukan pengujian.'
              : 'Belum ada OpenRouter AI Key. Masukkan atau simpan API Key terlebih dahulu sebelum melakukan pengujian.',
        });
        return;
      }
      keyToTest = resolved.key;
      testedSource = resolved.source;
    }

    const result =
      provider === 'gemini'
        ? await testGeminiApiKey(keyToTest)
        : await testOpenRouterApiKey(keyToTest);

    const testedAt = new Date().toISOString();
    const resolvedCurrent = resolveEffectiveKey(provider);
    if (testedSource !== 'input' || resolvedCurrent.key === keyToTest) {
      providerStore[provider].lastTestedAt = testedAt;
      providerStore[provider].lastTestStatus = result.ok ? 'active' : 'error';
      providerStore[provider].lastTestMessage = result.message;
      providerStore[provider].lastTestDetail = result.detail;
      providerStore[provider].lastLatencyMs = result.latencyMs;
    }

    res.json({
      ok: result.ok,
      status: result.ok ? 'active' : 'error',
      testedSource,
      testedAt,
      latencyMs: result.latencyMs,
      message: result.message,
      detail: result.detail,
      keyStatus: buildPublicStatus(provider),
    });
  });

  // Public read of latest App Update manifest published by Admin Utama
  app.get('/api/system/app-update', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      release: latestAppRelease,
    });
  });

  // Super Admin publish updated App Release manifest
  app.post('/api/system/app-update', requireSuperAdminApiGuard, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const { version, title, notes, author } = (req.body ?? {}) as {
      version?: unknown;
      title?: unknown;
      notes?: unknown;
      author?: unknown;
    };

    const cleanVersion = typeof version === 'string' ? version.trim().slice(0, 32) : '';
    const cleanTitle = typeof title === 'string' ? title.trim().slice(0, 140) : '';
    const cleanAuthor =
      typeof author === 'string' && author.trim()
        ? author.trim().slice(0, 100)
        : 'Yakob Lomang (Pemilik & Pengembang Aplikasi)';
    const cleanNotes = Array.isArray(notes)
      ? notes
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .map((item) => item.trim().slice(0, 260))
          .slice(0, 12)
      : [];

    if (!cleanVersion || !cleanTitle) {
      res.status(400).json({
        ok: false,
        error: 'Versi dan judul pembaruan wajib diisi.',
      });
      return;
    }

    latestAppRelease = {
      version: cleanVersion,
      title: cleanTitle,
      releasedAt: new Date().toISOString(),
      author: cleanAuthor,
      notes:
        cleanNotes.length > 0
          ? cleanNotes
          : ['Pembaruan stabilitas sistem dan penyempurnaan fitur aplikasi KawanRapor.'],
    };

    res.json({
      ok: true,
      message: `Update versi ${latestAppRelease.version} berhasil dipublikasikan ke seluruh pengguna.`,
      release: latestAppRelease,
    });
  });

  // Help request submission endpoint (records ticket & prepares email to longya332@gmail.com)
  app.post('/api/system/help-request', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const { senderName, schoolOrRole, contact, category, message } = (req.body ?? {}) as {
      senderName?: unknown;
      schoolOrRole?: unknown;
      contact?: unknown;
      category?: unknown;
      message?: unknown;
    };

    const cleanName = typeof senderName === 'string' ? senderName.trim().slice(0, 120) : '';
    const cleanRole = typeof schoolOrRole === 'string' ? schoolOrRole.trim().slice(0, 140) : '';
    const cleanContact = typeof contact === 'string' ? contact.trim().slice(0, 120) : '';
    const cleanCategory =
      typeof category === 'string' && category.trim()
        ? category.trim().slice(0, 80)
        : 'Bantuan Umum';
    const cleanMessage = typeof message === 'string' ? message.trim().slice(0, 2000) : '';

    if (!cleanName || !cleanMessage) {
      res.status(400).json({
        ok: false,
        error: 'Nama lengkap dan isi pertanyaan/bantuan wajib diisi.',
      });
      return;
    }

    const ticket: HelpRequestRecord = {
      id: `HLP-${Date.now().toString(36).toUpperCase()}`,
      createdAt: new Date().toISOString(),
      senderName: cleanName,
      schoolOrRole: cleanRole,
      contact: cleanContact,
      category: cleanCategory,
      message: cleanMessage,
      targetEmail: 'longya332@gmail.com',
    };

    helpRequestsLog.unshift(ticket);
    if (helpRequestsLog.length > 100) {
      helpRequestsLog.length = 100;
    }

    res.json({
      ok: true,
      ticket,
    });
  });

  if (isProduction) {
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`KawanRapor server aktif pada http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Gagal menjalankan server KawanRapor:', err);
  process.exit(1);
});
