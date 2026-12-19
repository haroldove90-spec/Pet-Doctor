import {
  ChevronLeft,
  ChevronRight,
  LogOut,
  Trash2,
  WifiOff,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { usePetDoctor } from '../store/PetDoctorContext';
import type { UserRole } from '../types';
import { ClearDataModal } from './ClearDataModal';
import { ROLE_LABELS } from './labels';
import { PetDoctorLogo } from './PetDoctorLogo';
import { PWAInstallButton } from './PWAInstallButton';

export interface NavItem {
  id: string;
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
  badge?: number;
}

interface AppShellProps {
  role: UserRole;
  navItems: NavItem[];
  activeTab: string;
  onTabChange: (id: string) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

/**
 * Unified institutional shell:
 * - Single clean top header (56px) with unencapsulated logo, active role, install button, clear sample data, logout.
 * - Collapsible desktop sidebar (hidden on < lg).
 * - Touch-optimized fixed bottom bar on mobile/tablet (64px). Combined sticky height on mobile = 120px (< 15% of 844px).
 */
export function AppShell({
  role,
  navItems,
  activeTab,
  onTabChange,
  onLogout,
  children,
}: AppShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const isOnline = useOnlineStatus();
  const { toasts, dismissToast } = usePetDoctor();

  // Bottom bar shows up to 6 modules cleanly on mobile/tablet
  const bottomItems = navItems.slice(0, 6);

  return (
    <div className="min-h-dvh w-full bg-[#F6F9F8] flex flex-col">
      {/* Unified Institutional Header */}
      <header className="no-print sticky top-0 z-30 h-14 bg-white border-b border-[#E2EBE8] flex items-center justify-between gap-4 px-3 sm:px-5">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onLogout}
            className="shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00796B] rounded-lg cursor-pointer"
            title="Volver a selección de rol"
          >
            <PetDoctorLogo size={28} wordmarkSize="sm" />
          </button>
          <span className="hidden sm:inline text-[#C9D8D3]" aria-hidden="true">
            |
          </span>
          <span className="hidden sm:inline text-sm font-medium text-[#52676F] truncate whitespace-nowrap">
            {ROLE_LABELS[role]}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() => setClearModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 min-h-[38px] rounded-lg border border-[#E2EBE8] text-xs sm:text-sm font-medium text-[#52676F] hover:text-[#DC2626] hover:border-[#F5C6C6] hover:bg-[#FEF2F2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Borrar datos de muestra"
          >
            <Trash2 className="w-4 h-4 shrink-0" />
            <span className="hidden md:inline">Borrar datos de muestra</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 min-h-[38px] rounded-lg border border-[#E2EBE8] text-xs sm:text-sm font-medium text-[#102026] hover:bg-[#F1F6F4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Cerrar sesión"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Salir</span>
          </button>
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        {/* Collapsible Desktop Sidebar */}
        <aside
          className={`no-print hidden lg:flex flex-col justify-between bg-white border-r border-[#E2EBE8] transition-[width] duration-150 shrink-0 ${
            sidebarOpen ? 'w-64' : 'w-[72px]'
          }`}
        >
          <div className="p-3 space-y-1">
            <div className="flex items-center justify-between px-2 pb-2 mb-1 border-b border-[#EEF3F1]">
              {sidebarOpen && (
                <span className="text-xs font-semibold text-[#52676F] truncate">
                  {ROLE_LABELS[role]}
                </span>
              )}
              <button
                type="button"
                onClick={() => setSidebarOpen((v) => !v)}
                className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-[#52676F] hover:bg-[#F1F6F4] hover:text-[#102026] cursor-pointer ml-auto"
                aria-label={sidebarOpen ? 'Contraer menú lateral' : 'Expandir menú lateral'}
              >
                {sidebarOpen ? (
                  <ChevronLeft className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
              </button>
            </div>

            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  title={item.label}
                  className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 min-h-[42px] text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#EAF5F2] text-[#00796B]'
                      : 'text-[#3B5158] hover:bg-[#F6F9F8] hover:text-[#102026]'
                  } ${!sidebarOpen ? 'justify-center px-0' : ''}`}
                >
                  <Icon className="w-5 h-5 shrink-0" strokeWidth={active ? 2.2 : 1.8} />
                  {sidebarOpen && (
                    <>
                      <span className="truncate flex-1 text-left">{item.label}</span>
                      {typeof item.badge === 'number' && item.badge > 0 && (
                        <span className="font-mono text-xs tabular-nums text-[#00796B] font-semibold">
                          {item.badge}
                        </span>
                      )}
                    </>
                  )}
                </button>
              );
            })}
          </div>

          <div className="p-3 border-t border-[#EEF3F1] space-y-1.5">
            {sidebarOpen && <PWAInstallButton fullWidth />}
            <button
              type="button"
              onClick={() => setClearModalOpen(true)}
              title="Borrar datos de muestra"
              className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 min-h-[40px] text-xs font-medium text-[#52676F] hover:text-[#DC2626] hover:bg-[#FEF2F2] transition-colors cursor-pointer whitespace-nowrap ${
                !sidebarOpen ? 'justify-center px-0' : ''
              }`}
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              {sidebarOpen && <span>Borrar datos de muestra</span>}
            </button>
            <button
              type="button"
              onClick={onLogout}
              title="Cerrar sesión"
              className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 min-h-[40px] text-xs font-medium text-[#3B5158] hover:bg-[#F1F6F4] hover:text-[#102026] transition-colors cursor-pointer whitespace-nowrap ${
                !sidebarOpen ? 'justify-center px-0' : ''
              }`}
            >
              <LogOut className="w-4 h-4 shrink-0" />
              {sidebarOpen && <span>Cambiar de rol / Salir</span>}
            </button>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <main className="flex-1 min-w-0 pb-24 lg:pb-10">
          <div className="w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7">
            {children}
          </div>
        </main>
      </div>

      {/* Fixed Touch Bottom Bar (Mobile & Tablet) */}
      <nav
        className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E2EBE8] pb-safe"
        aria-label="Navegación principal"
      >
        <div
          className="grid h-16 items-center"
          style={{ gridTemplateColumns: `repeat(${bottomItems.length}, minmax(0, 1fr))` }}
        >
          {bottomItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`relative flex flex-col items-center justify-center h-full min-h-[48px] px-1 transition-colors cursor-pointer ${
                  active ? 'text-[#00796B]' : 'text-[#60757D]'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.3 : 1.75} />
                <span className={`mt-1 font-medium leading-none truncate max-w-full ${bottomItems.length >= 6 ? 'text-[10px]' : 'text-[11px]'}`}>
                  {item.shortLabel || item.label}
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="absolute top-2 right-3 text-[10px] font-mono font-bold text-[#DC2626] tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Offline Banner */}
      {!isOnline && (
        <div className="no-print fixed bottom-20 lg:bottom-5 left-4 z-40 flex items-center gap-2 rounded-xl bg-[#B45309] px-3.5 py-2 text-xs font-medium text-white shadow-lg">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>Sin conexión — mostrando datos guardados</span>
        </div>
      )}

      {/* Toasts */}
      <div className="no-print fixed bottom-20 lg:bottom-5 right-4 z-40 flex flex-col gap-2 max-w-xs w-full pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex items-center justify-between gap-3 rounded-xl bg-[#102026] text-white px-4 py-3 text-xs sm:text-sm shadow-lg"
          >
            <span>{t.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="text-white/70 hover:text-white cursor-pointer shrink-0"
              aria-label="Cerrar notificación"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      <ClearDataModal open={clearModalOpen} onClose={() => setClearModalOpen(false)} />
    </div>
  );
}
