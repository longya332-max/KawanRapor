import { ChangeEvent, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpCircle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Lock,
  Mail,
  MessageCircle,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Search,
  Send,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { NewSchoolRegistrationInput } from '../data/defaults';
import {
  PlatformState,
  SchoolTenant,
  SubscriptionPackage,
  SuperAdminProfile,
  SuperAdminSection,
  TenantStatus,
} from '../types/rapor';
import { exportPlatformStateToJson } from '../utils/raporHelpers';
import { SuperAdminApiKeysPanel } from './SuperAdminApiKeysPanel';

interface SuperAdminViewProps {
  platform: PlatformState;
  activeSection: SuperAdminSection;
  onSelectSection: (section: SuperAdminSection) => void;
  onRegisterSchoolAdmin: (input: NewSchoolRegistrationInput) => void;
  onUpdateTenantMeta: (
    tenantId: string,
    patch: Partial<
      Pick<
        SchoolTenant,
        | 'status'
        | 'subscriptionPackage'
        | 'upgradeNoticeSentAt'
        | 'adminName'
        | 'adminEmail'
        | 'adminUsername'
        | 'adminPassword'
        | 'adminPhone'
        | 'adminNip'
      >
    > & { schoolName?: string; npsn?: string; city?: string; address?: string }
  ) => void;
  onDeleteTenant: (tenantId: string) => void;
  onEnterSchoolSession: (tenantId: string, userId?: string) => void;
  onUpdateSuperAdmin: (patch: Partial<SuperAdminProfile>) => void;
  onImportPlatform: (nextPlatform: PlatformState) => void;
  onResetPlatform: () => void;
}

export function SuperAdminView({
  platform,
  activeSection,
  onSelectSection,
  onRegisterSchoolAdmin,
  onUpdateTenantMeta,
  onDeleteTenant,
  onEnterSchoolSession,
  onUpdateSuperAdmin,
  onImportPlatform,
  onResetPlatform,
}: SuperAdminViewProps) {
  const { tenants, superAdmin } = platform;

  // Tenants table filter & edit modal state
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | TenantStatus>('all');
  const [editingTenant, setEditingTenant] = useState<SchoolTenant | null>(null);
  const [editError, setEditError] = useState('');
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [revealedPasswords, setRevealedPasswords] = useState<Record<string, boolean>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [tenantNotice, setTenantNotice] = useState<string | null>(null);

  // Upgrade modal state (Kirim jalur upgrade paket 1 semester / 2 semester ke WA & Email pendaftar)
  const [upgradeTenant, setUpgradeTenant] = useState<SchoolTenant | null>(null);
  const [upgradePackage, setUpgradePackage] = useState<SubscriptionPackage>('2_semester');
  const [upgradeNote, setUpgradeNote] = useState('');
  const [lockOnUpgradeSend, setLockOnUpgradeSend] = useState(false);
  const [upgradeSentInfo, setUpgradeSentInfo] = useState<{
    waUrl: string;
    mailtoUrl: string;
    gmailUrl: string;
    messageText: string;
    phoneDisplay: string;
    emailDisplay: string;
    packageLabel: string;
  } | null>(null);
  const [copiedUpgradeMsg, setCopiedUpgradeMsg] = useState(false);

  // App Update release publisher state (Admin Utama)
  const [releaseVersion, setReleaseVersion] = useState('2.6.0');
  const [releaseTitle, setReleaseTitle] = useState(
    'Pembaruan KawanRapor Kurikulum Merdeka 2026'
  );
  const [releaseNotesText, setReleaseNotesText] = useState(
    'Penyelarasan regulasi Kepka BKPDM No. 020 Tahun 2026 (6 Agama & 8 Dimensi Profil Lulusan).\nPembaruan fitur Kunci & Upgrade Paket 1/2 Semester Admin Sekolah.\nPenambahan tombol Help & Update otomatis tanpa mengubah data pengguna.'
  );
  const [isPublishingRelease, setIsPublishingRelease] = useState(false);

  // Blogspot Domain + Server Publik (.xml) generator state
  const [blogspotDeployUrl, setBlogspotDeployUrl] = useState(() => {
    if (typeof window !== 'undefined' && window.location?.origin) {
      const origin = window.location.origin;
      const isPreviewHost =
        /^https?:\/\/ais-(dev|pre)-/i.test(origin) ||
        /localhost|127\.0\.0\.1/i.test(origin);
      return isPreviewHost ? '' : origin;
    }
    return '';
  });
  const [blogspotSiteTitle, setBlogspotSiteTitle] = useState(
    'KawanRapor — Rapor Digital SD Kurikulum Merdeka'
  );
  const [blogspotSiteDesc, setBlogspotSiteDesc] = useState(
    'Aplikasi Rapor Digital SD Kurikulum Merdeka — Nilai Akademik, Kokurikuler KBC & P5, Aspek Fisik, Presensi, dan Cetak Rapor A4.'
  );
  const [copiedBlogspotXml, setCopiedBlogspotXml] = useState(false);
  const [blogspotFeedback, setBlogspotFeedback] = useState<string | null>(null);

  // Registration form state (Khusus Admin Sekolah)
  const [regForm, setRegForm] = useState<NewSchoolRegistrationInput>({
    schoolName: '',
    npsn: '',
    address: '',
    city: '',
    schoolYear: '2025/2026',
    adminName: '',
    adminEmail: '',
    adminUsername: '',
    adminPassword: '',
    adminPhone: '',
    adminNip: '',
    status: 'Aktif',
  });
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regError, setRegError] = useState('');

  // System backup & Super Admin profile/login form state
  const [saForm, setSaForm] = useState<SuperAdminProfile>(superAdmin);
  const [showSaPassword, setShowSaPassword] = useState(false);
  const [saFormError, setSaFormError] = useState('');
  const [sysFeedback, setSysFeedback] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setSaForm(superAdmin);
  }, [superAdmin]);

  const formatPackageLabel = (pkg?: SubscriptionPackage) =>
    pkg === '1_semester'
      ? 'Paket 1 Semester'
      : 'Paket 2 Semester (1 Tahun Pelajaran)';

  const normalizeIndonesianWhatsAppDigits = (phone: string): string => {
    const digits = phone.replace(/\D/g, '');
    if (!digits) return '';
    if (digits.startsWith('0')) return `62${digits.slice(1)}`;
    if (digits.startsWith('8')) return `62${digits}`;
    return digits;
  };

  const triggerSafeExternalLink = (href: string, newTab: boolean) => {
    const anchor = document.createElement('a');
    anchor.href = href;
    if (newTab) {
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
    }
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  };

  const handleToggleLockTenant = (tenant: SchoolTenant) => {
    const isCurrentlyActive = tenant.status === 'Aktif';
    const nextStatus: TenantStatus = isCurrentlyActive ? 'Nonaktif' : 'Aktif';
    const pkgLabel = formatPackageLabel(tenant.subscriptionPackage ?? '2_semester');
    onUpdateTenantMeta(tenant.id, { status: nextStatus });
    setTenantNotice(
      isCurrentlyActive
        ? `Akun Admin Sekolah "${tenant.school.name}" dikunci (Nonaktif) untuk proses upgrade ${pkgLabel}.`
        : `Akun Admin Sekolah "${tenant.school.name}" dibuka kuncinya dan diaktifkan (${pkgLabel}).`
    );
  };

  const handleOpenUpgradeModal = (tenant: SchoolTenant) => {
    setUpgradeTenant(tenant);
    setUpgradePackage(tenant.subscriptionPackage ?? '2_semester');
    setUpgradeNote('');
    setLockOnUpgradeSend(tenant.status !== 'Aktif');
    setUpgradeSentInfo(null);
    setCopiedUpgradeMsg(false);
  };

  const buildUpgradeMessage = (
    tenant: SchoolTenant,
    pkg: SubscriptionPackage,
    note: string
  ) => {
    const pkgLabel = formatPackageLabel(pkg);
    const lines = [
      `Yth. Bapak/Ibu ${tenant.adminName},`,
      `Admin Sekolah ${tenant.school.name} (NPSN: ${tenant.school.npsn})`,
      '',
      'Terima kasih telah mendaftar dan menggunakan aplikasi KawanRapor.',
      `Untuk menyelesaikan pendaftaran dan mengaktifkan penuh akun Admin Sekolah Anda melalui jalur upgrade, berikut rincian paket yang dipilih:`,
      `- Pilihan Paket: ${pkgLabel}`,
      `- Username Login: ${tenant.adminUsername}`,
      `- Email Terdaftar: ${tenant.adminEmail}`,
      ...(note.trim() ? [`- Catatan Admin Utama: ${note.trim()}`] : []),
      '',
      'Silakan membalas pesan ini atau mengonfirmasi penyelesaian upgrade kepada Admin Utama KawanRapor agar akun sekolah Anda segera diaktifkan.',
      '',
      'Hormat kami,',
      `${superAdmin.name} — Admin Utama KawanRapor`,
    ];
    return lines.join('\n');
  };

  const handleConfirmSendUpgrade = () => {
    if (!upgradeTenant) return;
    const pkgLabel = formatPackageLabel(upgradePackage);
    const messageText = buildUpgradeMessage(upgradeTenant, upgradePackage, upgradeNote);
    const subject = `[Upgrade Akun KawanRapor] ${pkgLabel} — ${upgradeTenant.school.name}`;

    const waDigits = normalizeIndonesianWhatsAppDigits(upgradeTenant.adminPhone || '');
    const waUrl = waDigits
      ? `https://wa.me/${waDigits}?text=${encodeURIComponent(messageText)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(messageText)}`;
    const mailtoUrl = `mailto:${encodeURIComponent(
      upgradeTenant.adminEmail
    )}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(messageText)}`;
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
      upgradeTenant.adminEmail
    )}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(messageText)}`;

    onUpdateTenantMeta(upgradeTenant.id, {
      subscriptionPackage: upgradePackage,
      upgradeNoticeSentAt: new Date().toISOString(),
      ...(lockOnUpgradeSend ? { status: 'Nonaktif' as TenantStatus } : {}),
    });

    setUpgradeSentInfo({
      waUrl,
      mailtoUrl,
      gmailUrl,
      messageText,
      phoneDisplay: upgradeTenant.adminPhone || 'Belum diisi',
      emailDisplay: upgradeTenant.adminEmail,
      packageLabel: pkgLabel,
    });
    setTenantNotice(
      `Instruksi upgrade (${pkgLabel}) untuk ${upgradeTenant.school.name} telah disiapkan & dikirim ke WA dan Email pendaftar.`
    );

    // Trigger safe handoff to registrant's WhatsApp and Email client
    triggerSafeExternalLink(waUrl, true);
    window.setTimeout(() => {
      triggerSafeExternalLink(mailtoUrl, false);
    }, 350);
  };

  const handlePublishAppRelease = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanVersion = releaseVersion.trim();
    const cleanTitle = releaseTitle.trim();
    if (!cleanVersion || !cleanTitle) {
      setSysFeedback('Versi dan judul update wajib diisi.');
      return;
    }
    const notes = releaseNotesText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    setIsPublishingRelease(true);
    try {
      const response = await fetch('/api/system/app-update', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'KawanRapor-SuperAdmin',
        },
        body: JSON.stringify({
          version: cleanVersion,
          title: cleanTitle,
          author: `${superAdmin.name} (Pemilik & Pengembang Aplikasi)`,
          notes,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data?.ok) {
        setSysFeedback(data?.error || 'Gagal mempublikasikan pembaruan aplikasi.');
        return;
      }
      setSysFeedback(
        data.message ||
          `Pembaruan versi ${cleanVersion} berhasil dipublikasikan untuk semua pengguna.`
      );
    } catch {
      setSysFeedback('Gagal menghubungi server saat mempublikasikan pembaruan.');
    } finally {
      setIsPublishingRelease(false);
    }
  };

  const escapeXmlAttr = (raw: string) =>
    raw
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');

  const trimmedBlogspotUrl = blogspotDeployUrl.trim();
  const isBlogspotUrlValid = /^https:\/\/[^\s/$.?#].[^\s]*$/i.test(trimmedBlogspotUrl);
  const isBlogspotPreviewUrl = /^https?:\/\/ais-(dev|pre)-/i.test(trimmedBlogspotUrl);

  const getSafeBlogspotTargetUrl = () => {
    if (/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(trimmedBlogspotUrl)) {
      return trimmedBlogspotUrl.replace(/\/+$/, '');
    }
    return 'https://kawanrapor-xxxx.a.run.app';
  };

  const buildBlogspotThemeXml = () => {
    const safeUrl = escapeXmlAttr(getSafeBlogspotTargetUrl());
    const safeTitle = escapeXmlAttr(
      blogspotSiteTitle.trim() || 'KawanRapor — Rapor Digital SD Kurikulum Merdeka'
    );
    const safeDesc = escapeXmlAttr(
      blogspotSiteDesc.trim() ||
        'Aplikasi Rapor Digital SD Kurikulum Merdeka — Pengelolaan Nilai, Kokurikuler, Presensi, dan Cetak Rapor A4.'
    );
    return `<?xml version="1.0" encoding="UTF-8" ?>
<!DOCTYPE html>
<html b:css='false' b:defaultwidgetversion='2' b:layoutsVersion='3' b:responsive='true' expr:dir='data:blog.languageDirection' xmlns='http://www.w3.org/1999/xhtml' xmlns:b='http://www.google.com/2005/gml/b' xmlns:data='http://www.google.com/2005/gml/data' xmlns:expr='http://www.google.com/2005/gml/expr'>
<head>
  <meta charset='UTF-8'/>
  <meta content='width=device-width, initial-scale=1.0, maximum-scale=1.0' name='viewport'/>
  <meta content='${safeDesc}' name='description'/>
  <meta content='${safeTitle}' property='og:title'/>
  <meta content='${safeDesc}' property='og:description'/>
  <title>${safeTitle}</title>
  <b:skin><![CDATA[
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: #0C3838;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    }
    #kawanrapor-app {
      position: fixed;
      inset: 0;
      width: 100vw;
      height: 100vh;
      height: 100dvh;
      border: 0;
      display: block;
      background: #F6F7F5;
    }
    #kawanrapor-hidden { display: none !important; }
  ]]></b:skin>
</head>
<body>
  <b:section id='kawanrapor-hidden' maxwidgets='1' showaddelement='no'/>
  <iframe
    allow='clipboard-read; clipboard-write; fullscreen'
    allowfullscreen='allowfullscreen'
    id='kawanrapor-app'
    loading='eager'
    src='${safeUrl}'
    title='${safeTitle}'>
  </iframe>
  <noscript>
    <p style='padding:24px;color:#fff;text-align:center;'>
      Buka aplikasi KawanRapor secara langsung di:
      <a href='${safeUrl}' style='color:#FCD34D;'>${safeUrl}</a>
    </p>
  </noscript>
</body>
</html>`;
  };

  const handleCopyBlogspotXml = async () => {
    if (!isBlogspotUrlValid) {
      setBlogspotFeedback(
        'Tempel URL Server Publik (diawali https://...a.run.app) terlebih dahulu sebelum menyalin kode.'
      );
      return;
    }
    try {
      await navigator.clipboard.writeText(buildBlogspotThemeXml());
      setCopiedBlogspotXml(true);
      setBlogspotFeedback(
        'Kode XML Tema Blogspot berhasil disalin. Anda dapat menempelkannya pada Blogger → Tema → ▾ → Edit HTML → Simpan.'
      );
      window.setTimeout(() => setCopiedBlogspotXml(false), 2500);
    } catch {
      setBlogspotFeedback(
        'Gagal menyalin otomatis. Silakan salin manual dari kotak pratinjau kode di bawah.'
      );
    }
  };

  const handleDownloadBlogspotXml = () => {
    if (!isBlogspotUrlValid) {
      setBlogspotFeedback(
        'Tempel URL Server Publik hasil Deploy (contoh: https://kawanrapor-xxxx.a.run.app) di kolom URL terlebih dahulu.'
      );
      return;
    }
    const xml = buildBlogspotThemeXml();
    const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tema-blogspot-kawanrapor.xml';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setBlogspotFeedback(
      'Berkas tema-blogspot-kawanrapor.xml berhasil diunduh! Lanjutkan ke Blogger.com → Tema → ▾ → Pulihkan → Upload file .xml.'
    );
  };

  const handleSaveSuperAdminProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = saForm.name.trim();
    const cleanEmail = saForm.email.trim();
    const cleanUsername = saForm.username.trim();
    if (!cleanName || !cleanEmail) {
      setSaFormError('Nama Admin Utama dan email wajib diisi.');
      return;
    }
    if (cleanUsername.length < 4 || /\s/.test(cleanUsername)) {
      setSaFormError('Username login minimal 4 karakter dan tidak boleh mengandung spasi.');
      return;
    }
    if (saForm.password.length < 6) {
      setSaFormError('Password login minimal 6 karakter.');
      return;
    }
    setSaFormError('');
    onUpdateSuperAdmin({
      name: cleanName,
      email: cleanEmail,
      title: saForm.title.trim() || 'Pemilik & Pengembang Aplikasi',
      username: cleanUsername,
      password: saForm.password,
    });
    setSysFeedback('Profil dan data login Admin Utama berhasil disimpan.');
  };

  // Aggregate Platform Metrics
  const activeTenantsCount = tenants.filter((t) => t.status === 'Aktif').length;
  const pendingTenants = tenants.filter((t) => t.status === 'Menunggu Verifikasi');
  const totalTeachersCount = tenants.reduce(
    (acc, t) => acc + t.users.filter((u) => u.role !== 'admin_kepsek').length,
    0
  );
  const totalStudentsCount = tenants.reduce(
    (acc, t) =>
      acc + t.students.filter((s) => s.placementStatus !== 'Mutasi Keluar').length,
    0
  );

  const filteredTenants = tenants.filter((t) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      t.school.name.toLowerCase().includes(q) ||
      t.school.npsn.toLowerCase().includes(q) ||
      t.adminName.toLowerCase().includes(q) ||
      t.adminEmail.toLowerCase().includes(q) ||
      t.adminUsername.toLowerCase().includes(q) ||
      t.school.city.toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'all' || t.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const toggleRevealPassword = (tenantId: string) => {
    setRevealedPasswords((prev) => ({ ...prev, [tenantId]: !prev[tenantId] }));
  };

  const openEditTenant = (tenant: SchoolTenant) => {
    setEditError('');
    setShowEditPassword(false);
    setEditingTenant({ ...tenant, school: { ...tenant.school } });
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!regForm.schoolName.trim() || !regForm.npsn.trim()) {
      setRegError('Nama satuan pendidikan dan NPSN wajib diisi.');
      return;
    }
    if (!regForm.adminName.trim() || !regForm.adminEmail.trim()) {
      setRegError('Nama lengkap dan email Admin Sekolah wajib diisi.');
      return;
    }
    const cleanUsername = regForm.adminUsername.trim();
    if (cleanUsername.length < 4 || /\s/.test(cleanUsername)) {
      setRegError('Username login minimal 4 karakter dan tidak boleh mengandung spasi.');
      return;
    }
    if (
      tenants.some(
        (t) => t.adminUsername.toLowerCase() === cleanUsername.toLowerCase()
      )
    ) {
      setRegError(`Username "${cleanUsername}" sudah digunakan sekolah lain.`);
      return;
    }
    if (regForm.adminPassword.length < 6) {
      setRegError('Password login minimal 6 karakter.');
      return;
    }
    setRegError('');
    onRegisterSchoolAdmin({ ...regForm, adminUsername: cleanUsername });
    setRegForm({
      schoolName: '',
      npsn: '',
      address: '',
      city: '',
      schoolYear: '2025/2026',
      adminName: '',
      adminEmail: '',
      adminUsername: '',
      adminPassword: '',
      adminPhone: '',
      adminNip: '',
      status: 'Aktif',
    });
    setShowRegPassword(false);
    onSelectSection('sa_tenants');
  };

  const handleEditTenantSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTenant) return;
    const cleanUsername = editingTenant.adminUsername.trim();
    if (cleanUsername.length < 4 || /\s/.test(cleanUsername)) {
      setEditError('Username login minimal 4 karakter dan tidak boleh mengandung spasi.');
      return;
    }
    if (
      tenants.some(
        (t) =>
          t.id !== editingTenant.id &&
          t.adminUsername.toLowerCase() === cleanUsername.toLowerCase()
      )
    ) {
      setEditError(`Username "${cleanUsername}" sudah digunakan sekolah lain.`);
      return;
    }
    if (editingTenant.adminPassword.length < 6) {
      setEditError('Password login minimal 6 karakter.');
      return;
    }
    setEditError('');
    onUpdateTenantMeta(editingTenant.id, {
      status: editingTenant.status,
      adminName: editingTenant.adminName,
      adminEmail: editingTenant.adminEmail,
      adminUsername: cleanUsername,
      adminPassword: editingTenant.adminPassword,
      adminPhone: editingTenant.adminPhone,
      adminNip: editingTenant.adminNip,
      schoolName: editingTenant.school.name,
      npsn: editingTenant.school.npsn,
      city: editingTenant.school.city,
      address: editingTenant.school.address,
    });
    setEditingTenant(null);
  };

  const handleImportPlatformFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const candidate: PlatformState = parsed?.data ?? parsed;
        if (
          !candidate ||
          !candidate.superAdmin ||
          !Array.isArray(candidate.tenants)
        ) {
          setSysFeedback('Format berkas backup global tidak valid.');
          return;
        }
        onImportPlatform(candidate);
        setSysFeedback('Seluruh data platform KawanRapor berhasil dipulihkan.');
      } catch {
        setSysFeedback('Gagal membaca berkas JSON cadangan.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-8">
      {/* SECTION 1: DASHBOARD ADMIN UTAMA */}
      {activeSection === 'sa_dashboard' && (
        <>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
            <div className="space-y-1">
              <div className="text-xs font-medium text-slate-500">
                Akun Pemilik & Pengembang Aplikasi · {superAdmin.email}
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Dashboard Admin Utama KawanRapor
              </h1>
              <p className="text-sm text-slate-600">
                Kelola seluruh sekolah dan akun Admin Sekolah yang terdaftar. Setiap Admin Sekolah
                mengelola ruang kerja sekolahnya serta menambah akun Guru dan Wali Kelas I–VI.
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onSelectSection('sa_tenants')}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
              >
                Kelola Admin Sekolah
              </button>
              <button
                type="button"
                onClick={() => onSelectSection('sa_register')}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F4C4C] rounded-lg hover:bg-[#0B3B3B] whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4" />
                <span>Daftarkan Admin Sekolah</span>
              </button>
            </div>
          </div>

          {/* 4-Column Platform KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="text-xs font-medium text-slate-500">Sekolah Terdaftar</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
                  {tenants.length}
                </span>
                <span className="text-xs text-slate-500">satuan pendidikan</span>
              </div>
              <div className="mt-2 text-xs text-slate-500">
                {activeTenantsCount} aktif · {pendingTenants.length} menunggu verifikasi
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="text-xs font-medium text-slate-500">Akun Admin Sekolah</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
                  {activeTenantsCount}
                </span>
                <span className="text-xs text-slate-500">admin aktif</span>
              </div>
              <div className="mt-2 text-xs text-slate-500">
                Pendaftaran khusus Admin Sekolah
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="text-xs font-medium text-slate-500">
                Guru & Wali Kelas (I–VI)
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
                  {totalTeachersCount}
                </span>
                <span className="text-xs text-slate-500">akun guru</span>
              </div>
              <div className="mt-2 text-xs text-slate-500">
                Ditambahkan oleh masing-masing Admin Sekolah
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="text-xs font-medium text-slate-500">
                Total Peserta Didik
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
                  {totalStudentsCount}
                </span>
                <span className="text-xs text-slate-500">siswa lintas sekolah</span>
              </div>
              <div className="mt-2 text-xs text-slate-500">
                Cakupan Kelas I – VI Kurikulum Merdeka
              </div>
            </div>
          </div>

          {/* Pending Approvals Banner */}
          {pendingTenants.length > 0 && (
            <div className="bg-white border border-amber-300 rounded-lg p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Pendaftaran Admin Sekolah Menunggu Verifikasi ({pendingTenants.length})
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Setujui pendaftaran berikut agar Admin Sekolah dapat mulai mengelola kelas
                    I–VI dan menambah akun guru sekolahnya.
                  </p>
                </div>
              </div>
              <div className="divide-y divide-slate-200 border-t border-slate-200 pt-2">
                {pendingTenants.map((t) => (
                  <div
                    key={t.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">
                        {t.school.name}{' '}
                        <span className="font-normal text-xs font-mono text-slate-500">
                          · NPSN {t.school.npsn}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500">
                        Admin: {t.adminName} · {t.adminEmail} · Daftar {t.registeredAt}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpdateTenantMeta(t.id, { status: 'Aktif' })}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#0F4C4C] rounded-md hover:bg-[#0B3B3B] whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Setujui & Aktifkan</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onEnterSchoolSession(t.id)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
                      >
                        Tinjau
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Registered Schools & School Admins Master Table */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Daftar Sekolah & Admin Sekolah Terdaftar
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Klik "Masuk Ruang Sekolah" untuk membuka aplikasi sebagai Admin Sekolah dan
                  mengelola kelas I–VI serta guru di sekolah tersebut.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectSection('sa_tenants')}
                className="text-xs font-semibold text-[#0F4C4C] hover:underline whitespace-nowrap"
              >
                Kelola Semua Admin Sekolah
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4 w-10 text-center">No</th>
                    <th className="py-3 px-4">Satuan Pendidikan & NPSN</th>
                    <th className="py-3 px-4">User Admin Sekolah</th>
                    <th className="py-3 px-4 text-right">Guru & Wali</th>
                    <th className="py-3 px-4 text-right">Siswa</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {tenants.map((tenant, idx) => {
                    const teacherCount = tenant.users.filter(
                      (u) => u.role !== 'admin_kepsek'
                    ).length;
                    const studentCount = tenant.students.filter(
                      (s) => s.placementStatus !== 'Mutasi Keluar'
                    ).length;

                    return (
                      <tr key={tenant.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-4 text-center text-xs font-mono tabular-nums text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900">
                            {tenant.school.name}
                          </div>
                          <div className="text-xs text-slate-500 font-mono tabular-nums">
                            NPSN {tenant.school.npsn} · {tenant.school.city} · TA{' '}
                            {tenant.config.schoolYear}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-slate-900">{tenant.adminName}</div>
                          <div className="text-xs text-slate-500">
                            <span className="font-mono text-slate-700">{tenant.adminUsername}</span> ·{' '}
                            {tenant.adminEmail}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                          {teacherCount} guru
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                          {studentCount} siswa
                        </td>
                        <td className="py-3.5 px-4 text-xs">
                          <span
                            className={`font-semibold ${
                              tenant.status === 'Aktif'
                                ? 'text-emerald-700'
                                : tenant.status === 'Menunggu Verifikasi'
                                  ? 'text-amber-700'
                                  : 'text-red-700'
                            }`}
                          >
                            {tenant.status}
                          </span>
                          <div className="text-slate-400 font-mono tabular-nums">
                            Sem {tenant.config.activeSemester}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onEnterSchoolSession(tenant.id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F4C4C] hover:underline"
                          >
                            <span>Masuk Ruang Sekolah</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* SECTION 2: DATA MASTER ADMIN SEKOLAH (CRUD & STATUS) */}
      {activeSection === 'sa_tenants' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Data Master Akun Admin Sekolah
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Daftar seluruh pengguna Admin Sekolah yang terdaftar pada platform KawanRapor.
                Kelola status verifikasi, ubah data, atau masuk ke ruang kerja sekolah.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectSection('sa_register')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0F4C4C] rounded-lg hover:bg-[#0B3B3B] whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Daftarkan Admin Sekolah</span>
            </button>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari sekolah, NPSN, nama admin, username, atau email..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
              />
            </div>

            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
              {(['all', 'Aktif', 'Menunggu Verifikasi', 'Nonaktif'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                    statusFilter === st
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st === 'all' ? `Semua (${tenants.length})` : st}
                </button>
              ))}
            </div>
          </div>

          {tenantNotice && (
            <div className="flex items-center justify-between gap-3 px-4 py-3 text-xs font-medium text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg">
              <span>{tenantNotice}</span>
              <button
                type="button"
                onClick={() => setTenantNotice(null)}
                className="text-emerald-700 hover:text-emerald-950 font-semibold shrink-0"
              >
                Tutup
              </button>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            {filteredTenants.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-slate-500">
                Tidak ada data Admin Sekolah yang sesuai dengan filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <th className="py-3 px-4">Admin Sekolah</th>
                      <th className="py-3 px-4">Sekolah &amp; NPSN</th>
                      <th className="py-3 px-4">Data Login</th>
                      <th className="py-3 px-4">Status &amp; Paket</th>
                      <th className="py-3 px-4 text-right">Akun / Siswa</th>
                      <th className="py-3 px-4 text-right">Kunci, Upgrade &amp; Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {filteredTenants.map((tenant) => {
                      const isRevealed = Boolean(revealedPasswords[tenant.id]);
                      const isLocked = tenant.status !== 'Aktif';
                      const currentPkg: SubscriptionPackage =
                        tenant.subscriptionPackage ?? '2_semester';

                      return (
                        <tr key={tenant.id} className="hover:bg-slate-50/70">
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-slate-900">{tenant.adminName}</div>
                            <div className="text-xs text-slate-500">
                              {tenant.adminEmail}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                              WA: {tenant.adminPhone || '-'} · NIP {tenant.adminNip || '-'}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-medium text-slate-900">{tenant.school.name}</div>
                            <div className="text-xs text-slate-500">
                              NPSN <span className="font-mono">{tenant.school.npsn}</span> ·{' '}
                              {tenant.school.city}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="text-xs font-mono font-medium text-slate-900">
                              {tenant.adminUsername}
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5 text-xs font-mono text-slate-500">
                              <span>
                                {isRevealed ? tenant.adminPassword : '••••••••'}
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleRevealPassword(tenant.id)}
                                className="p-0.5 text-slate-400 hover:text-slate-700"
                                title={isRevealed ? 'Sembunyikan password' : 'Tampilkan password'}
                                aria-label={isRevealed ? 'Sembunyikan password' : 'Tampilkan password'}
                              >
                                {isRevealed ? (
                                  <EyeOff className="w-3.5 h-3.5" />
                                ) : (
                                  <Eye className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="space-y-1.5">
                              <select
                                value={tenant.status}
                                onChange={(e) =>
                                  onUpdateTenantMeta(tenant.id, {
                                    status: e.target.value as TenantStatus,
                                  })
                                }
                                className={`w-full px-2 py-1 text-xs font-semibold border rounded-md bg-white ${
                                  tenant.status === 'Aktif'
                                    ? 'border-emerald-300 text-emerald-800'
                                    : tenant.status === 'Menunggu Verifikasi'
                                      ? 'border-amber-300 text-amber-800'
                                      : 'border-red-300 text-red-800'
                                }`}
                              >
                                <option value="Aktif">Aktif</option>
                                <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
                                <option value="Nonaktif">Nonaktif (Terkunci)</option>
                              </select>

                              <select
                                value={currentPkg}
                                onChange={(e) =>
                                  onUpdateTenantMeta(tenant.id, {
                                    subscriptionPackage: e.target.value as SubscriptionPackage,
                                  })
                                }
                                aria-label={`Pilih paket untuk ${tenant.school.name}`}
                                className="w-full px-2 py-1 text-[11px] font-medium border border-slate-200 rounded-md bg-slate-50 text-slate-700"
                              >
                                <option value="1_semester">Paket 1 Semester</option>
                                <option value="2_semester">Paket 2 Semester (1 TP)</option>
                              </select>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                            {tenant.users.length} akun · {tenant.students.length} siswa
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            {confirmDeleteId === tenant.id ? (
                              <div className="inline-flex items-center gap-2 text-xs">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteTenant(tenant.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="font-semibold text-red-700 hover:underline"
                                >
                                  Hapus Sekolah
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="text-slate-500 hover:underline"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleToggleLockTenant(tenant)}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md border transition-colors ${
                                    isLocked
                                      ? 'text-emerald-800 bg-emerald-50 border-emerald-300 hover:bg-emerald-100'
                                      : 'text-amber-800 bg-amber-50 border-amber-300 hover:bg-amber-100'
                                  }`}
                                  title={
                                    isLocked
                                      ? 'Buka kunci & aktifkan akun Admin Sekolah'
                                      : 'Kunci (nonaktifkan) akun Admin Sekolah untuk upgrade paket'
                                  }
                                >
                                  {isLocked ? (
                                    <>
                                      <Unlock className="w-3.5 h-3.5 shrink-0" />
                                      <span>Aktifkan</span>
                                    </>
                                  ) : (
                                    <>
                                      <Lock className="w-3.5 h-3.5 shrink-0" />
                                      <span>Kunci</span>
                                    </>
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleOpenUpgradeModal(tenant)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#0F4C4C] hover:bg-[#0B3B3B] rounded-md transition-colors"
                                  title="Kirim jalur upgrade paket 1 atau 2 semester ke WA & Email pendaftar"
                                >
                                  <ArrowUpCircle className="w-3.5 h-3.5 shrink-0" />
                                  <span>Upgrade</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => onEnterSchoolSession(tenant.id)}
                                  className="px-2 py-1 text-xs font-semibold text-[#0F4C4C] hover:underline"
                                >
                                  Masuk
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditTenant(tenant)}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                                  title="Edit data & akun login Admin Sekolah"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                  <span>Edit</span>
                                </button>
                                {tenants.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(tenant.id)}
                                    className="p-1.5 text-slate-400 hover:text-red-600 rounded-md"
                                    title="Hapus sekolah"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            )}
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
      )}

      {/* SECTION 3: FORM PENDAFTARAN KHUSUS ADMIN SEKOLAH */}
      {activeSection === 'sa_register' && (
        <div className="space-y-6 max-w-3xl">
          <div className="border-b border-slate-200 pb-5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Pendaftaran Akun Baru — Khusus Admin Sekolah
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Formulir pendaftaran ini khusus untuk mendaftarkan satuan pendidikan beserta akun
              Admin Sekolahnya. Akun Guru Kelas (Wali Kelas I–VI) dan Guru Mata Pelajaran
              ditambahkan langsung oleh Admin Sekolah setelah akun aktif.
            </p>
          </div>

          <form
            onSubmit={handleRegisterSubmit}
            className="bg-white border border-slate-200 rounded-lg p-6 space-y-6"
          >
            {regError && (
              <div className="px-4 py-3 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-md">
                {regError}
              </div>
            )}

            <div className="space-y-4">
              <div className="border-b border-slate-200 pb-2">
                <div className="text-xs font-semibold text-[#0F4C4C]">
                  01. Data Satuan Pendidikan
                </div>
                <div className="text-sm font-semibold text-slate-900">
                  Identitas Sekolah Dasar yang Mendaftar
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Nama Satuan Pendidikan
                  </label>
                  <input
                    type="text"
                    required
                    value={regForm.schoolName}
                    onChange={(e) =>
                      setRegForm({ ...regForm, schoolName: e.target.value })
                    }
                    placeholder="Contoh: SD Negeri 2 Baumata"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    NPSN (Nomor Pokok Sekolah Nasional)
                  </label>
                  <input
                    type="text"
                    required
                    value={regForm.npsn}
                    onChange={(e) =>
                      setRegForm({
                        ...regForm,
                        npsn: e.target.value.replace(/\D/g, '').slice(0, 10),
                      })
                    }
                    placeholder="50300891"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Tahun Pelajaran Awal
                  </label>
                  <input
                    type="text"
                    value={regForm.schoolYear}
                    onChange={(e) =>
                      setRegForm({ ...regForm, schoolYear: e.target.value })
                    }
                    placeholder="2025/2026"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Kota / Kabupaten (Titimangsa)
                  </label>
                  <input
                    type="text"
                    required
                    value={regForm.city}
                    onChange={(e) => setRegForm({ ...regForm, city: e.target.value })}
                    placeholder="Kupang"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Alamat Lengkap Sekolah
                  </label>
                  <input
                    type="text"
                    required
                    value={regForm.address}
                    onChange={(e) =>
                      setRegForm({ ...regForm, address: e.target.value })
                    }
                    placeholder="Jl. Raya Pendidikan No. 12"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4 pt-2">
              <div className="border-b border-slate-200 pb-2">
                <div className="text-xs font-semibold text-[#0F4C4C]">
                  02. Akun Penanggung Jawab (Khusus Admin Sekolah)
                </div>
                <div className="text-sm font-semibold text-slate-900">
                  Data Admin Sekolah / Kepala Sekolah Pengelola
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Nama Lengkap Admin Sekolah & Gelar
                  </label>
                  <input
                    type="text"
                    required
                    value={regForm.adminName}
                    onChange={(e) =>
                      setRegForm({ ...regForm, adminName: e.target.value })
                    }
                    placeholder="Contoh: Drs. Andreas Kolo"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    NIP / NUPTK
                  </label>
                  <input
                    type="text"
                    value={regForm.adminNip}
                    onChange={(e) =>
                      setRegForm({ ...regForm, adminNip: e.target.value })
                    }
                    placeholder="19760812 200312 1 002"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Email Login Admin Sekolah
                  </label>
                  <input
                    type="email"
                    required
                    value={regForm.adminEmail}
                    onChange={(e) =>
                      setRegForm({ ...regForm, adminEmail: e.target.value })
                    }
                    placeholder="admin@sdn2baumata.sch.id"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Nomor Telepon / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={regForm.adminPhone}
                    onChange={(e) =>
                      setRegForm({ ...regForm, adminPhone: e.target.value })
                    }
                    placeholder="0812-xxxx-xxxx"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Status Awal Akun Sekolah
                  </label>
                  <select
                    value={regForm.status}
                    onChange={(e) =>
                      setRegForm({
                        ...regForm,
                        status: e.target.value as TenantStatus,
                      })
                    }
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                  >
                    <option value="Aktif">Aktif Langsung</option>
                    <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="space-y-4 pt-2">
              <div className="border-b border-slate-200 pb-2">
                <div className="text-xs font-semibold text-[#0F4C4C]">
                  03. Akun Data Login Admin Sekolah
                </div>
                <div className="text-sm font-semibold text-slate-900">
                  Kredensial Username & Password untuk Masuk Aplikasi
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Username Login
                  </label>
                  <input
                    type="text"
                    required
                    value={regForm.adminUsername}
                    onChange={(e) =>
                      setRegForm({
                        ...regForm,
                        adminUsername: e.target.value.replace(/\s+/g, ''),
                      })
                    }
                    placeholder="Contoh: admin.sdn2baumata"
                    autoComplete="off"
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Minimal 4 karakter, tanpa spasi.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Password Login
                  </label>
                  <div className="relative">
                    <input
                      type={showRegPassword ? 'text' : 'password'}
                      required
                      value={regForm.adminPassword}
                      onChange={(e) =>
                        setRegForm({ ...regForm, adminPassword: e.target.value })
                      }
                      placeholder="Minimal 6 karakter"
                      autoComplete="new-password"
                      className="w-full pl-3 pr-10 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                      title={showRegPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                      aria-label={showRegPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    >
                      {showRegPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Gunakan kombinasi huruf dan angka untuk keamanan akun.
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
              <div className="text-xs text-slate-500">
                Ruang kerja Kelas I–VI & Master 7 Mapel SD otomatis dibuat saat pendaftaran
                disimpan.
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#0F4C4C] rounded-lg hover:bg-[#0B3B3B] whitespace-nowrap shrink-0"
              >
                <Save className="w-4 h-4" />
                <span>Simpan</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SECTION 4: SISTEM API KEYS */}
      {activeSection === 'sa_api_keys' && <SuperAdminApiKeysPanel />}

      {/* SECTION 5: DOMAIN BLOGSPOT + SERVER APLIKASI KAWANRAPOR */}
      {activeSection === 'sa_blogspot' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F4C4C]">
                <Globe className="w-3.5 h-3.5" />
                <span>Integrasi Domain Blogspot &amp; Domain Kustom</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Hubungkan Aplikasi ke Blogspot (.xml)
              </h1>
              <p className="text-sm text-slate-600 max-w-3xl">
                Jalankan KawanRapor secara penuh di alamat Blogspot atau domain khusus Anda
                menggunakan berkas Tema Blogger (<code>.xml</code>) siap unggah.
              </p>
            </div>
            <a
              href="https://www.blogger.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <span>Buka Blogger.com</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* 4-Step Guide: Cara Kerja Domain Blogspot + Server Aplikasi KawanRapor */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="text-sm font-bold text-slate-900">
              Cara Kerja Domain Blogspot + Server Aplikasi KawanRapor:
            </div>
            <ol className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-700">
              <li className="p-4 rounded-lg bg-[#F6F7F5] border border-slate-200 flex items-start gap-3">
                <span className="w-6 h-6 rounded-md bg-[#0F4C4C] text-white font-mono font-bold text-xs flex items-center justify-center shrink-0">
                  1
                </span>
                <p className="leading-relaxed">
                  <strong>Deploy Aplikasi KawanRapor sekali saja</strong> (klik tombol{' '}
                  <strong>Deploy</strong> di kanan atas untuk dapat alamat server publik{' '}
                  <code className="font-mono text-[#0F4C4C]">https://...a.run.app</code> yang
                  bisa dibuka di mode penyamaran tanpa login Google).
                </p>
              </li>

              <li className="p-4 rounded-lg bg-[#F6F7F5] border border-slate-200 flex items-start gap-3">
                <span className="w-6 h-6 rounded-md bg-[#0F4C4C] text-white font-mono font-bold text-xs flex items-center justify-center shrink-0">
                  2
                </span>
                <p className="leading-relaxed">
                  <strong>Tempel URL Server Publik</strong> tersebut di kolom bawah ini → klik{' '}
                  <strong>Unduh Tema Blogspot (.xml)</strong>.
                </p>
              </li>

              <li className="p-4 rounded-lg bg-[#F6F7F5] border border-slate-200 flex items-start gap-3">
                <span className="w-6 h-6 rounded-md bg-[#0F4C4C] text-white font-mono font-bold text-xs flex items-center justify-center shrink-0">
                  3
                </span>
                <p className="leading-relaxed">
                  Buka <strong>Blogger.com → Tema → panah (▾) di samping Sesuaikan → Pulihkan → Upload file .xml</strong>{' '}
                  (atau salin kode ke menu <strong>Edit HTML</strong>).
                </p>
              </li>

              <li className="p-4 rounded-lg bg-[#F6F7F5] border border-slate-200 flex items-start gap-3">
                <span className="w-6 h-6 rounded-md bg-[#0F4C4C] text-white font-mono font-bold text-xs flex items-center justify-center shrink-0">
                  4
                </span>
                <p className="leading-relaxed">
                  Atur <strong>Tema → ▾ → Setelan seluler → Desktop</strong>, lalu sambungkan
                  domain khusus Anda di <strong>Setelan → Memublikasikan → Domain kustom</strong>.
                  Pengunjung tetap membuka alamat Blogspot/Domain Khusus Anda, sementara aplikasi
                  berjalan mulus di dalamnya!
                </p>
              </li>
            </ol>
          </div>

          {blogspotFeedback && (
            <div className="flex items-center justify-between gap-3 px-4 py-3 text-xs font-medium text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg">
              <span>{blogspotFeedback}</span>
              <button
                type="button"
                onClick={() => setBlogspotFeedback(null)}
                className="text-emerald-700 hover:text-emerald-950 font-semibold shrink-0"
              >
                Tutup
              </button>
            </div>
          )}

          {/* Generator Form + Download CTA */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="blogspot-public-url"
                  className="block text-xs font-semibold text-slate-800 mb-1.5"
                >
                  URL Server Publik Aplikasi KawanRapor <span className="text-rose-600">*</span>
                </label>
                <input
                  id="blogspot-public-url"
                  type="url"
                  value={blogspotDeployUrl}
                  onChange={(e) => {
                    setBlogspotDeployUrl(e.target.value);
                    if (blogspotFeedback) setBlogspotFeedback(null);
                  }}
                  placeholder="https://kawanrapor-xxxx.a.run.app"
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                />

                {isBlogspotPreviewUrl ? (
                  <div className="mt-2 flex items-start gap-2 px-3 py-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-md">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      URL ini adalah tautan <strong>preview AI Studio</strong> yang masih
                      memerlukan login Google. Klik tombol <strong>Deploy</strong> di kanan atas
                      lalu tempel URL publik <code>https://...a.run.app</code> agar bisa dibuka
                      pengunjung di mode penyamaran.
                    </span>
                  </div>
                ) : isBlogspotUrlValid ? (
                  <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>URL Server Publik valid &amp; siap diunduh menjadi Tema Blogspot (.xml).</span>
                  </div>
                ) : (
                  <p className="mt-1.5 text-xs text-slate-500">
                    Tempel alamat server publik hasil Deploy yang diawali{' '}
                    <code className="font-mono">https://</code> (contoh:{' '}
                    <code className="font-mono">https://kawanrapor-xxxx.a.run.app</code>).
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="blogspot-site-title"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Judul Website / Tab Browser
                  </label>
                  <input
                    id="blogspot-site-title"
                    type="text"
                    value={blogspotSiteTitle}
                    onChange={(e) => setBlogspotSiteTitle(e.target.value)}
                    placeholder="KawanRapor — Rapor Digital SD Kurikulum Merdeka"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label
                    htmlFor="blogspot-site-desc"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Deskripsi Singkat (SEO Blogspot)
                  </label>
                  <input
                    id="blogspot-site-desc"
                    type="text"
                    value={blogspotSiteDesc}
                    onChange={(e) => setBlogspotSiteDesc(e.target.value)}
                    placeholder="Aplikasi Rapor Digital SD Kurikulum Merdeka"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleDownloadBlogspotXml}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F4C4C] hover:bg-[#0B3B3B] rounded-lg transition-colors"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>Unduh Tema Blogspot (.xml)</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleCopyBlogspotXml()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
                >
                  {copiedBlogspotXml ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-600" />
                      <span className="text-emerald-700">Kode XML Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Salin Kode XML (Edit HTML)</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Code2 className="w-3.5 h-3.5 text-[#0F4C4C]" />
                <span>Pratinjau Isi File tema-blogspot-kawanrapor.xml</span>
              </div>
              <pre className="text-[11px] font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-4 overflow-x-auto max-h-64 leading-relaxed">
                {buildBlogspotThemeXml()}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 6: PENGATURAN SISTEM, SIMULASI SESI & BACKUP GLOBAL */}
      {activeSection === 'sa_system' && (
        <div className="space-y-6">
          <div className="border-b border-slate-200 pb-5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Pengaturan Admin Utama & Pencadangan Global
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Kelola profil pemilik aplikasi, uji masuk ke akun sekolah atau guru mana pun, serta
              cadangkan seluruh basis data sekolah dalam satu berkas JSON.
            </p>
          </div>

          {sysFeedback && (
            <div className="flex items-center justify-between px-4 py-3 text-xs font-medium text-slate-900 bg-slate-100 border border-slate-300 rounded-lg">
              <span>{sysFeedback}</span>
              <button
                type="button"
                onClick={() => setSysFeedback(null)}
                className="text-slate-500 hover:text-slate-900"
              >
                Tutup
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Owner Profile & Login Credentials */}
            <form
              onSubmit={handleSaveSuperAdminProfile}
              className="bg-white border border-slate-200 rounded-lg p-6 space-y-5"
            >
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Profil &amp; Data Login Admin Utama
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Kelola identitas pemilik aplikasi serta Username dan Password untuk login
                  Admin Utama.
                </p>
              </div>

              {saFormError && (
                <div className="px-3.5 py-2.5 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-md">
                  {saFormError}
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Admin Utama
                  </label>
                  <input
                    type="text"
                    required
                    value={saForm.name}
                    onChange={(e) => setSaForm({ ...saForm, name: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Email Pemilik / Pengembang
                  </label>
                  <input
                    type="email"
                    required
                    value={saForm.email}
                    onChange={(e) => setSaForm({ ...saForm, email: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Jabatan / Peran Sistem
                  </label>
                  <input
                    type="text"
                    value={saForm.title}
                    onChange={(e) => setSaForm({ ...saForm, title: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              {/* Data Login Admin Utama */}
              <div className="pt-4 border-t border-slate-200 space-y-3">
                <div className="text-xs font-semibold text-[#0F4C4C]">
                  Data Login Admin Utama
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Username
                    </label>
                    <input
                      type="text"
                      required
                      autoComplete="off"
                      value={saForm.username}
                      onChange={(e) =>
                        setSaForm({
                          ...saForm,
                          username: e.target.value.replace(/\s+/g, ''),
                        })
                      }
                      placeholder="admin"
                      className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        type={showSaPassword ? 'text' : 'password'}
                        required
                        autoComplete="new-password"
                        value={saForm.password}
                        onChange={(e) =>
                          setSaForm({ ...saForm, password: e.target.value })
                        }
                        placeholder="Minimal 6 karakter"
                        className="w-full pl-3 pr-10 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C4C]/20 focus:border-[#0F4C4C]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSaPassword((prev) => !prev)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                        title={showSaPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                        aria-label={
                          showSaPassword ? 'Sembunyikan password' : 'Tampilkan password'
                        }
                      >
                        {showSaPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-3">
                <span className="text-xs text-slate-500">
                  Digunakan saat login pada halaman Masuk Sistem.
                </span>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C4C] rounded-md hover:bg-[#0B3B3B] whitespace-nowrap shrink-0"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Simpan</span>
                </button>
              </div>
            </form>

            {/* Global Backup & Restore */}
            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Pencadangan Global (Seluruh Sekolah)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ekspor seluruh data {tenants.length} sekolah terdaftar, akun guru, biodata
                  siswa, dan nilai rapor Semester 1–2 ke dalam satu berkas JSON.
                </p>
              </div>

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    exportPlatformStateToJson(platform);
                    setSysFeedback('Cadangan global seluruh sekolah berhasil diunduh.');
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0F4C4C] rounded-md hover:bg-[#0B3B3B]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh Backup Global (JSON)</span>
                </button>

                <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Pulihkan Backup Global</span>
                  <input
                    type="file"
                    accept="application/json"
                    onChange={handleImportPlatformFile}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="pt-4 border-t border-slate-200">
                {confirmReset ? (
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="text-red-700 font-medium">
                      Reset seluruh sekolah & data ke setelan contoh awal?
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onResetPlatform();
                          setConfirmReset(false);
                          setSysFeedback('Seluruh data platform berhasil direset.');
                        }}
                        className="px-3 py-1.5 font-semibold text-white bg-red-600 rounded-md hover:bg-red-700"
                      >
                        Ya, Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="px-3 py-1.5 text-slate-600 hover:underline"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-red-700"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Data Platform ke Contoh Awal</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Publikasi Update Aplikasi Terbaru oleh Admin Utama */}
          <form
            onSubmit={handlePublishAppRelease}
            className="bg-white border border-slate-200 rounded-lg p-6 space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F4C4C]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Distribusi Pembaruan Otomatis</span>
                </div>
                <h2 className="text-base font-semibold text-slate-900 mt-0.5">
                  Publikasi Update Aplikasi Terbaru
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pembaruan yang dipublikasikan di sini akan diterima otomatis saat pengguna
                  menekan tombol <strong>Update</strong> di Home atau Dashboard tanpa mengubah
                  data yang telah mereka input.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Versi Rilis Terbaru
                </label>
                <input
                  type="text"
                  required
                  value={releaseVersion}
                  onChange={(e) => setReleaseVersion(e.target.value)}
                  placeholder="2.6.1"
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Judul Pembaruan
                </label>
                <input
                  type="text"
                  required
                  value={releaseTitle}
                  onChange={(e) => setReleaseTitle(e.target.value)}
                  placeholder="Pembaruan KawanRapor Kurikulum Merdeka 2026"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Daftar Catatan Pembaruan (1 baris per poin)
              </label>
              <textarea
                rows={3}
                value={releaseNotesText}
                onChange={(e) => setReleaseNotesText(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isPublishingRelease}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C4C] hover:bg-[#0B3B3B] rounded-md disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {isPublishingRelease
                    ? 'Mempublikasikan...'
                    : 'Publikasikan Update Terbaru'}
                </span>
              </button>
            </div>
          </form>

          {/* Pintasan Integrasi Blogspot */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F4C4C]">
                <Globe className="w-3.5 h-3.5" />
                <span>Domain Blogspot + Server Aplikasi KawanRapor</span>
              </div>
              <p className="text-xs text-slate-600">
                Unduh berkas <strong>Tema Blogspot (.xml)</strong> siap unggah untuk menu{' '}
                <strong>Blogger → Tema → ▾ → Pulihkan</strong> atau <strong>Edit HTML</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectSection('sa_blogspot')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F4C4C] hover:bg-[#0B3B3B] rounded-lg whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Buka Generator Tema Blogspot (.xml)</span>
            </button>
          </div>
        </div>
      )}

      {/* Upgrade Package Modal (Kirim Otomatis ke WA & Email Admin Pendaftar) */}
      {upgradeTenant && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="upgrade-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl overflow-hidden shadow-2xl">
            <div className="bg-[#0C3838] text-white px-6 py-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-amber-400/20 border border-amber-300/30 text-amber-300 flex items-center justify-center shrink-0">
                  <ArrowUpCircle className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="upgrade-modal-title"
                    className="text-base font-bold tracking-tight truncate"
                  >
                    Upgrade Paket Admin Sekolah
                  </h2>
                  <p className="text-xs text-teal-100/85 truncate">
                    {upgradeTenant.school.name} · {upgradeTenant.adminName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setUpgradeTenant(null);
                  setUpgradeSentInfo(null);
                }}
                className="p-1.5 text-teal-100/80 hover:text-white hover:bg-white/10 rounded-md"
                aria-label="Tutup modal upgrade"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {upgradeSentInfo ? (
              <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
                <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-bold text-emerald-900">
                        Instruksi Upgrade ({upgradeSentInfo.packageLabel}) Dikirim
                      </div>
                      <p className="text-xs text-emerald-800/90 mt-0.5 leading-relaxed">
                        Sistem telah membuka jalur kirim otomatis ke WhatsApp pendaftar (
                        <span className="font-mono font-semibold">
                          {upgradeSentInfo.phoneDisplay}
                        </span>
                        ) dan email pendaftar (
                        <span className="font-mono font-semibold">
                          {upgradeSentInfo.emailDisplay}
                        </span>
                        ). Anda juga dapat menekan tombol di bawah bila diperlukan:
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                    <a
                      href={upgradeSentInfo.waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-md"
                    >
                      <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>Kirim WA</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                    <a
                      href={upgradeSentInfo.mailtoUrl}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0F4C4C] hover:bg-[#0B3B3B] rounded-md"
                    >
                      <Mail className="w-3.5 h-3.5 shrink-0" />
                      <span>Kirim Email</span>
                    </a>
                    <a
                      href={upgradeSentInfo.gmailUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
                    >
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      <span>Gmail Web</span>
                    </a>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700">
                      Isi Pesan Upgrade yang Dikirim
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(upgradeSentInfo.messageText);
                          setCopiedUpgradeMsg(true);
                          window.setTimeout(() => setCopiedUpgradeMsg(false), 2500);
                        } catch {
                          setCopiedUpgradeMsg(false);
                        }
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F4C4C] hover:underline"
                    >
                      {copiedUpgradeMsg ? (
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
                  <pre className="text-xs font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3.5 whitespace-pre-wrap leading-relaxed max-h-52 overflow-y-auto">
                    {upgradeSentInfo.messageText}
                  </pre>
                </div>

                <div className="flex justify-end pt-3 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => {
                      setUpgradeTenant(null);
                      setUpgradeSentInfo(null);
                    }}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#0F4C4C] hover:bg-[#0B3B3B] rounded-md"
                  >
                    Selesai &amp; Tutup
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
                {/* Tujuan Pengiriman */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs">
                  <div>
                    <div className="text-slate-500">Nomor WA Pendaftar</div>
                    <div className="font-mono font-semibold text-slate-900 mt-0.5">
                      {upgradeTenant.adminPhone || 'Belum diisi'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Email Pendaftar</div>
                    <div className="font-mono font-semibold text-slate-900 mt-0.5 break-all">
                      {upgradeTenant.adminEmail}
                    </div>
                  </div>
                </div>

                {/* Pilihan Paket */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-800">
                    Pilih Paket Upgrade untuk Admin Sekolah Ini
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setUpgradePackage('1_semester')}
                      className={`text-left p-3.5 rounded-lg border transition-all ${
                        upgradePackage === '1_semester'
                          ? 'border-[#0F4C4C] bg-[#E9F3F2] ring-1 ring-[#0F4C4C]'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="text-sm font-bold text-slate-900">
                        Paket 1 Semester
                      </div>
                      <div className="text-xs text-slate-600 mt-1">
                        Akses penuh pengolahan rapor &amp; cetak A4 selama 1 semester berjalan.
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setUpgradePackage('2_semester')}
                      className={`text-left p-3.5 rounded-lg border transition-all ${
                        upgradePackage === '2_semester'
                          ? 'border-[#0F4C4C] bg-[#E9F3F2] ring-1 ring-[#0F4C4C]'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="text-sm font-bold text-slate-900">
                        Paket 2 Semester (1 Tahun Pelajaran)
                      </div>
                      <div className="text-xs text-slate-600 mt-1">
                        Akses penuh Semester 1 &amp; Semester 2 lengkap dengan kenaikan kelas.
                      </div>
                    </button>
                  </div>
                </div>

                {/* Catatan Tambahan */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Catatan / Instruksi Penyelesaian Upgrade (Opsional)
                  </label>
                  <input
                    type="text"
                    value={upgradeNote}
                    onChange={(e) => setUpgradeNote(e.target.value)}
                    placeholder="Contoh: Silakan kirim bukti penyelesaian paket melalui WA ini."
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                  />
                </div>

                {/* Opsi Kunci Akun Sementara */}
                <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={lockOnUpgradeSend}
                    onChange={(e) => setLockOnUpgradeSend(e.target.checked)}
                    className="w-4 h-4 accent-[#0F4C4C] rounded"
                  />
                  <span>
                    Kunci (nonaktifkan) akun Admin Sekolah ini sementara hingga proses upgrade
                    selesai
                  </span>
                </label>

                {/* Pratinjau Pesan */}
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-700">
                    Pratinjau Pesan ke WA &amp; Email Pendaftar
                  </div>
                  <pre className="text-xs font-mono text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3 whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto">
                    {buildUpgradeMessage(upgradeTenant, upgradePackage, upgradeNote)}
                  </pre>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setUpgradeTenant(null)}
                    className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmSendUpgrade}
                    className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-[#0F4C4C] hover:bg-[#0B3B3B] rounded-md"
                  >
                    <Send className="w-4 h-4 shrink-0" />
                    <span>Yakin &amp; Kirim ke WA &amp; Email</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Edit Tenant Modal */}
      {editingTenant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-lg overflow-hidden shadow-lg">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Edit Data Sekolah & Admin Sekolah
              </h2>
              <button
                type="button"
                onClick={() => setEditingTenant(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditTenantSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
              {editError && (
                <div className="px-3.5 py-2.5 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-md">
                  {editError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Satuan Pendidikan
                  </label>
                  <input
                    type="text"
                    required
                    value={editingTenant.school.name}
                    onChange={(e) =>
                      setEditingTenant({
                        ...editingTenant,
                        school: { ...editingTenant.school, name: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    NPSN
                  </label>
                  <input
                    type="text"
                    required
                    value={editingTenant.school.npsn}
                    onChange={(e) =>
                      setEditingTenant({
                        ...editingTenant,
                        school: { ...editingTenant.school, npsn: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kota
                  </label>
                  <input
                    type="text"
                    value={editingTenant.school.city}
                    onChange={(e) =>
                      setEditingTenant({
                        ...editingTenant,
                        school: { ...editingTenant.school, city: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Admin Sekolah
                  </label>
                  <input
                    type="text"
                    required
                    value={editingTenant.adminName}
                    onChange={(e) =>
                      setEditingTenant({ ...editingTenant, adminName: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Email Admin Sekolah
                  </label>
                  <input
                    type="email"
                    required
                    value={editingTenant.adminEmail}
                    onChange={(e) =>
                      setEditingTenant({ ...editingTenant, adminEmail: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Telepon / WA
                  </label>
                  <input
                    type="text"
                    value={editingTenant.adminPhone}
                    onChange={(e) =>
                      setEditingTenant({ ...editingTenant, adminPhone: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              {/* Akun Data Login Admin Sekolah */}
              <div className="pt-3 border-t border-slate-200 space-y-3">
                <div className="text-xs font-semibold text-[#0F4C4C]">
                  Akun Data Login Admin Sekolah
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Username Login
                    </label>
                    <input
                      type="text"
                      required
                      value={editingTenant.adminUsername}
                      onChange={(e) =>
                        setEditingTenant({
                          ...editingTenant,
                          adminUsername: e.target.value.replace(/\s+/g, ''),
                        })
                      }
                      autoComplete="off"
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Password Login
                    </label>
                    <div className="relative">
                      <input
                        type={showEditPassword ? 'text' : 'password'}
                        required
                        value={editingTenant.adminPassword}
                        onChange={(e) =>
                          setEditingTenant({
                            ...editingTenant,
                            adminPassword: e.target.value,
                          })
                        }
                        autoComplete="new-password"
                        className="w-full pl-3 pr-10 py-2 text-sm font-mono border border-slate-300 rounded-md"
                      />
                      <button
                        type="button"
                        onClick={() => setShowEditPassword((prev) => !prev)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                        title={showEditPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                        aria-label={showEditPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                      >
                        {showEditPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingTenant(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0F4C4C] rounded-md hover:bg-[#0B3B3B]"
                >
                  <Save className="w-4 h-4" />
                  <span>Simpan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
