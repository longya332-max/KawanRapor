import {
  Building2,
  ClipboardList,
  Globe,
  Home,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Settings2,
  UserPlus,
  X,
} from 'lucide-react';
import { SuperAdminProfile, SuperAdminSection } from '../types/rapor';

interface SuperAdminSidebarProps {
  activeSection: SuperAdminSection;
  onSelectSection: (section: SuperAdminSection) => void;
  superAdmin: SuperAdminProfile;
  totalTenants: number;
  pendingCount: number;
  onGoToHome: () => void;
  onLogout: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const SA_NAV_ITEMS: {
  id: SuperAdminSection;
  label: string;
  icon: typeof LayoutDashboard;
  group: 'utama' | 'kelola';
}[] = [
  {
    id: 'sa_dashboard',
    label: 'Dashboard Admin Utama',
    icon: LayoutDashboard,
    group: 'utama',
  },
  {
    id: 'sa_tenants',
    label: 'Master Admin Sekolah',
    icon: Building2,
    group: 'utama',
  },
  {
    id: 'sa_register',
    label: 'Daftar Admin Sekolah',
    icon: UserPlus,
    group: 'utama',
  },
  {
    id: 'sa_api_keys',
    label: 'Sistem API Keys',
    icon: KeyRound,
    group: 'kelola',
  },
  {
    id: 'sa_blogspot',
    label: 'Domain Blogspot',
    icon: Globe,
    group: 'kelola',
  },
  {
    id: 'sa_system',
    label: 'Sistem & Uji Sesi',
    icon: Settings2,
    group: 'kelola',
  },
];

export function SuperAdminSidebar({
  activeSection,
  onSelectSection,
  superAdmin,
  totalTenants,
  pendingCount,
  onGoToHome,
  onLogout,
  mobileOpen,
  onCloseMobile,
}: SuperAdminSidebarProps) {
  const handleNavClick = (section: SuperAdminSection) => {
    onSelectSection(section);
    onCloseMobile();
  };

  const groups: { key: 'utama' | 'kelola'; title: string }[] = [
    { key: 'utama', title: 'Kontrol Pemilik Aplikasi' },
    { key: 'kelola', title: 'Pengawasan & Sistem' },
  ];

  const content = (
    <div className="flex h-full flex-col bg-[#0C3838] text-teal-50 w-64 border-r border-[#082929]">
      {/* Brand */}
      <div className="flex items-center justify-between px-5 h-16 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#D97706] text-white flex items-center justify-center shrink-0">
            <ClipboardList className="w-4 h-4" />
          </div>
          <span
            className="text-base font-bold tracking-tight text-white whitespace-nowrap"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            KawanRapor
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 text-teal-200 hover:text-white rounded-md"
          aria-label="Tutup menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Owner Role Context */}
      <div className="px-4 py-4 border-b border-white/10 space-y-2 shrink-0">
        <div className="text-xs font-semibold text-amber-300">
          Panel Admin Utama
        </div>
        <div className="text-xs text-teal-100/80 leading-relaxed">
          {superAdmin.title}
        </div>
        <div className="pt-1 flex items-center justify-between text-xs text-teal-200/75 font-mono tabular-nums">
          <span>{totalTenants} Sekolah</span>
          {pendingCount > 0 ? (
            <span className="text-amber-300 font-semibold">
              {pendingCount} Menunggu
            </span>
          ) : (
            <span>Semua Aktif</span>
          )}
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {groups.map((group) => {
          const items = SA_NAV_ITEMS.filter((i) => i.group === group.key);
          return (
            <div key={group.key}>
              <div className="px-2.5 mb-1.5 text-[11px] font-medium text-teal-200/55">
                {group.title}
              </div>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 text-sm rounded-md transition-colors text-left whitespace-nowrap ${
                        active
                          ? 'bg-white text-[#0C3838] font-semibold'
                          : 'text-teal-50/85 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            active ? 'text-[#0C3838]' : 'text-teal-200/70'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.id === 'sa_tenants' && pendingCount > 0 && (
                        <span
                          className={`text-xs font-mono tabular-nums font-semibold ${
                            active ? 'text-[#D97706]' : 'text-amber-300'
                          }`}
                        >
                          {pendingCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Owner Footer */}
      <div className="px-4 py-3.5 border-t border-white/10 bg-[#082828]/60 shrink-0 space-y-2.5">
        <div>
          <div className="text-xs font-semibold text-white truncate">
            {superAdmin.name}
          </div>
          <div className="text-xs text-teal-200/75 truncate mt-0.5 font-mono">
            {superAdmin.username} · {superAdmin.email}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onGoToHome();
            }}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-teal-100 bg-white/10 hover:bg-white/15 rounded-md transition-colors whitespace-nowrap"
          >
            <Home className="w-3.5 h-3.5 shrink-0" />
            <span>Home</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onLogout();
            }}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-rose-200 bg-rose-950/50 hover:bg-rose-900/60 border border-rose-400/20 rounded-md transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 no-print">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
