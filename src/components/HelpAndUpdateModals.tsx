import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  HelpCircle,
  Loader2,
  Mail,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { AppReleaseManifest } from '../types/rapor';

export const ADMIN_HELP_EMAIL = 'longya332@gmail.com';

function triggerSafeLink(href: string, newTab = false) {
  const anchor = document.createElement('a');
  anchor.href = href;
  if (newTab) {
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
  }
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

interface HelpSupportModalProps {
  open: boolean;
  onClose: () => void;
  defaultSenderName?: string;
  defaultSchoolOrRole?: string;
}

const HELP_CATEGORIES = [
  'Bantuan Login / Akun',
  'Pengisian Nilai & Rapor A4',
  'Upgrade Paket 1 / 2 Semester',
  'Kendala Teknis / Bug',
  'Saran & Pertanyaan Lainnya',
];

export function HelpSupportModal({
  open,
  onClose,
  defaultSenderName = '',
  defaultSchoolOrRole = '',
}: HelpSupportModalProps) {
  const [senderName, setSenderName] = useState(defaultSenderName);
  const [schoolOrRole, setSchoolOrRole] = useState(defaultSchoolOrRole);
  const [contact, setContact] = useState('');
  const [category, setCategory] = useState(HELP_CATEGORIES[0]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [submitted, setSubmitted] = useState<{
    ticketId: string;
    subject: string;
    body: string;
    mailtoUrl: string;
    gmailUrl: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setSenderName(defaultSenderName);
      setSchoolOrRole(defaultSchoolOrRole);
      setError(null);
    }
  }, [open, defaultSenderName, defaultSchoolOrRole]);

  if (!open) return null;

  const handleClose = () => {
    setSubmitted(null);
    setError(null);
    setMessage('');
    setCopied(false);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = senderName.trim();
    const cleanMessage = message.trim();
    if (!cleanName) {
      setError('Nama lengkap Anda wajib diisi.');
      return;
    }
    if (!cleanMessage) {
      setError('Tuliskan pertanyaan atau kendala yang ingin ditanyakan ke Admin.');
      return;
    }

    setError(null);
    setIsSending(true);

    let ticketId = `HLP-${Date.now().toString(36).toUpperCase()}`;
    try {
      const response = await fetch('/api/system/help-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderName: cleanName,
          schoolOrRole: schoolOrRole.trim(),
          contact: contact.trim(),
          category,
          message: cleanMessage,
        }),
      });
      const data = await response.json();
      if (response.ok && data?.ticket?.id) {
        ticketId = data.ticket.id;
      }
    } catch {
      // Fallback gracefully even if offline; email link still works
    } finally {
      setIsSending(false);
    }

    const subject = `[Bantuan KawanRapor - ${ticketId}] ${category} — ${cleanName}`;
    const body = [
      'Halo Admin KawanRapor,',
      '',
      `Kode Tiket: ${ticketId}`,
      `Nama Pengirim: ${cleanName}`,
      ...(schoolOrRole.trim() ? [`Sekolah / Peran: ${schoolOrRole.trim()}`] : []),
      ...(contact.trim() ? [`Kontak Balasan (Email/WA): ${contact.trim()}`] : []),
      `Topik Bantuan: ${category}`,
      '',
      'Isi Pertanyaan / Bantuan:',
      cleanMessage,
      '',
      'Dikirim melalui menu Help aplikasi KawanRapor.',
    ].join('\n');

    const mailtoUrl = `mailto:${ADMIN_HELP_EMAIL}?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(body)}`;
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
      ADMIN_HELP_EMAIL
    )}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    setSubmitted({ ticketId, subject, body, mailtoUrl, gmailUrl });
    // Trigger automatic email compose handoff to longya332@gmail.com
    triggerSafeLink(mailtoUrl, false);
  };

  const handleCopyMessage = async () => {
    if (!submitted) return;
    try {
      await navigator.clipboard.writeText(
        `Kepada: ${ADMIN_HELP_EMAIL}\nSubjek: ${submitted.subject}\n\n${submitted.body}`
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
    >
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#082D2E] via-[#0F4C4C] to-[#135A53] px-6 py-5 flex items-center justify-between gap-4 text-white">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/30 text-amber-300 flex items-center justify-center shrink-0">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="help-modal-title"
                className="text-base sm:text-lg font-bold tracking-tight"
              >
                Pusat Bantuan (Help) KawanRapor
              </h2>
              <p className="text-xs text-teal-100/85 mt-0.5 truncate">
                Kirim pertanyaan langsung ke email Admin: {ADMIN_HELP_EMAIL}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 text-teal-100/80 hover:text-white hover:bg-white/10 rounded-lg transition-colors shrink-0"
            aria-label="Tutup jendela bantuan"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        {submitted ? (
          <div className="p-6 space-y-5">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-emerald-900">
                    Permintaan Bantuan Siap Dikirim ke Email Admin
                  </div>
                  <p className="text-xs text-emerald-800/90 mt-0.5 leading-relaxed">
                    Nomor tiket <span className="font-mono font-bold">{submitted.ticketId}</span>{' '}
                    telah tercatat dan diarahkan otomatis ke{' '}
                    <strong className="font-mono">{ADMIN_HELP_EMAIL}</strong>. Jika aplikasi
                    email Anda belum terbuka otomatis, pilih salah satu tombol di bawah ini:
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <a
                  href={submitted.mailtoUrl}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0F4C4C] hover:bg-[#0B3B3B] rounded-lg transition-colors"
                >
                  <Mail className="w-4 h-4 shrink-0" />
                  <span>Buka Aplikasi Email</span>
                </a>
                <a
                  href={submitted.gmailUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-emerald-900 bg-white border border-emerald-300 hover:bg-emerald-100/60 rounded-lg transition-colors"
                >
                  <ExternalLink className="w-4 h-4 shrink-0" />
                  <span>Kirim via Gmail Web</span>
                </a>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700">
                  Ringkasan Pesan ke {ADMIN_HELP_EMAIL}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyMessage()}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F4C4C] hover:underline"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-700">Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin Pesan</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="text-xs font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3.5 whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto">
                {submitted.body}
              </pre>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Selesai &amp; Tutup
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <p className="text-xs text-slate-600 leading-relaxed">
              Ada pertanyaan, kendala pengisian rapor, atau butuh bantuan aktivasi akun? Isi
              formulir berikut lalu tekan <strong className="text-slate-800">Kirim</strong> untuk
              mengirim otomatis ke email Admin (
              <span className="font-mono font-semibold text-[#0F4C4C]">
                {ADMIN_HELP_EMAIL}
              </span>
              ).
            </p>

            {error && (
              <div
                role="alert"
                className="px-3.5 py-2.5 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg"
              >
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="help-name"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Nama Lengkap <span className="text-rose-600">*</span>
                </label>
                <input
                  id="help-name"
                  type="text"
                  required
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Nama lengkap Anda"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                />
              </div>

              <div>
                <label
                  htmlFor="help-role"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Nama Sekolah / Peran
                </label>
                <input
                  id="help-role"
                  type="text"
                  value={schoolOrRole}
                  onChange={(e) => setSchoolOrRole(e.target.value)}
                  placeholder="Contoh: Wali Kelas V / SDN Oelii"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="help-contact"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Email / No. WhatsApp Balasan
                </label>
                <input
                  id="help-contact"
                  type="text"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="0812-xxxx / email Anda"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                />
              </div>

              <div>
                <label
                  htmlFor="help-category"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Topik Bantuan
                </label>
                <select
                  id="help-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                >
                  {HELP_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="help-message"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Pertanyaan / Bantuan yang Dibutuhkan <span className="text-rose-600">*</span>
              </label>
              <textarea
                id="help-message"
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Jelaskan kendala atau pertanyaan Anda secara singkat dan jelas..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C] resize-y"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSending}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F4C4C] hover:bg-[#0B3B3B] rounded-lg disabled:opacity-60 transition-colors"
              >
                {isSending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span>Kirim</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

interface AppUpdateModalProps {
  open: boolean;
  onClose: () => void;
  isSyncing: boolean;
  release: AppReleaseManifest | null;
  appliedVersion: string;
  lastSyncedAt: string | null;
  syncError: string | null;
  onRetrySync: () => void;
}

export function AppUpdateModal({
  open,
  onClose,
  isSyncing,
  release,
  appliedVersion,
  lastSyncedAt,
  syncError,
  onRetrySync,
}: AppUpdateModalProps) {
  if (!open) return null;

  const formattedSyncTime = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : '-';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-modal-title"
    >
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#082D2E] via-[#0F4C4C] to-[#135A53] px-6 py-5 flex items-center justify-between gap-4 text-white">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/30 text-amber-300 flex items-center justify-center shrink-0">
              {isSyncing ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Sparkles className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h2
                id="update-modal-title"
                className="text-base sm:text-lg font-bold tracking-tight"
              >
                Update Aplikasi KawanRapor
              </h2>
              <p className="text-xs text-teal-100/85 mt-0.5">
                Pembaruan otomatis resmi dari Admin Utama · Data pengguna tetap aman
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-teal-100/80 hover:text-white hover:bg-white/10 rounded-lg transition-colors shrink-0"
            aria-label="Tutup jendela update"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {isSyncing ? (
            <div className="py-8 text-center space-y-3">
              <Loader2 className="w-8 h-8 text-[#0F4C4C] animate-spin mx-auto" />
              <div className="text-sm font-semibold text-slate-900">
                Memeriksa &amp; menerapkan pembaruan terbaru dari Admin Utama...
              </div>
              <p className="text-xs text-slate-500">
                Menyelaraskan komponen sistem tanpa mengubah data siswa, nilai, atau rapor Anda.
              </p>
            </div>
          ) : (
            <>
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="text-sm font-bold text-emerald-900">
                    Sistem Berhasil Diperbarui ke Versi {release?.version || appliedVersion}
                  </div>
                  <p className="text-xs text-emerald-800/90 leading-relaxed">
                    Seluruh data yang telah Anda input (data siswa, nilai akademik, kokurikuler,
                    aspek fisik, presensi, catatan wali kelas, profil sekolah, dan arsip link)
                    tetap utuh dan tidak berubah.
                  </p>
                </div>
              </div>

              {syncError && (
                <div className="px-3.5 py-2.5 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg">
                  {syncError}
                </div>
              )}

              {release && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                    <div>
                      <div className="text-xs font-semibold text-[#0F4C4C]">
                        Rilis Terbaru · v{release.version}
                      </div>
                      <div className="text-sm font-bold text-slate-900 mt-0.5">
                        {release.title}
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-slate-500">
                      Sinkron: {formattedSyncTime}
                    </span>
                  </div>

                  <ul className="space-y-2 text-xs text-slate-700">
                    {release.notes.map((note, idx) => (
                      <li key={idx} className="flex items-start gap-2 leading-relaxed">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#0F4C4C] shrink-0 mt-0.5" />
                        <span>{note}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                    Diterbitkan oleh: <strong className="text-slate-700">{release.author}</strong>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={onRetrySync}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F4C4C] bg-[#E9F3F2] hover:bg-[#d8ebe9] rounded-lg transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Cek Update Lagi</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0F4C4C] hover:bg-[#0B3B3B] rounded-lg transition-colors"
                >
                  Selesai
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
