import React, { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Briefcase,
  Building2,
  FileSpreadsheet,
  FileText,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { ModuleKey, SystemUser } from '../../types/erp';
import { getInitials } from '../../utils/formatters';
import { BrandLogo } from '../ui/BrandLogo';
import { InfoTooltip } from '../ui/Primitives';

interface NavItem {
  key: ModuleKey;
  label: string;
  icon: React.FC<{ className?: string }>;
  badge?: number;
}

interface AppShellProps {
  currentUser: SystemUser;
  activeModule: ModuleKey;
  canGoBack: boolean;
  onGoBack: () => void;
  onSelectModule: (module: ModuleKey) => void;
  onLogout: () => void;
  alertCount: number;
  overdueInvoiceCount: number;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  currentUser,
  activeModule,
  canGoBack,
  onGoBack,
  onSelectModule,
  onLogout,
  alertCount,
  overdueInvoiceCount,
  headerAction,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: NavItem[] = [
    { key: 'resumen', label: 'Panel General', icon: LayoutDashboard },
    { key: 'empresas', label: 'Empresas', icon: Building2 },
    { key: 'proyectos', label: 'Trabajos y Presupuestos', icon: Briefcase },
    {
      key: 'facturacion',
      label: 'Facturación',
      icon: FileText,
      badge: overdueInvoiceCount > 0 ? overdueInvoiceCount : undefined,
    },
    { key: 'finanzas', label: 'Gestión Financiera', icon: Landmark },
    { key: 'empleados', label: 'Empleados', icon: Users },
    {
      key: 'contratos',
      label: 'Contratos y Alertas',
      icon: FileSpreadsheet,
      badge: alertCount > 0 ? alertCount : undefined,
    },
    { key: 'acceso', label: 'Acceso y Usuarios', icon: Shield },
    { key: 'manual', label: 'Manual de Usuario', icon: BookOpen },
  ];

  const allowedNavItems = navItems.filter((item) =>
    currentUser.rol === 'administrador'
      ? true
      : currentUser.modulosPermitidos.includes(item.key)
  );

  const activeNav = navItems.find((n) => n.key === activeModule);

  const SidebarContent = (
    <div className="relative overflow-hidden flex flex-col h-full bg-gradient-to-b from-[#0A192F] via-[#0D1D38] to-[#2B0A1B] text-slate-100 border-r border-[#172D50]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-12 -right-12 w-44 h-44 rounded-full bg-[#881337]/40 blur-3xl"
      />
      <div className="h-[3px] w-full bg-gradient-to-r from-[#1D63ED] via-[#881337] to-[#D4A017] shrink-0 relative z-10" />
      <div className="px-4 h-16 flex items-center justify-between border-b border-[#172D50] shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <BrandLogo size="sm" />
          <div className="min-w-0">
            <span className="block text-sm font-display font-semibold text-white truncate whitespace-nowrap">
              Sócrates España
            </span>
            <span className="block text-[11px] text-[#EAB308] truncate">
              Operación USD ($)
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-md"
          aria-label="Cerrar menú"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Módulos del sistema">
        {allowedNavItems.map((item) => {
          const Icon = item.icon;
          const active = activeModule === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                onSelectModule(item.key);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#112A4E] text-white font-semibold border border-[#1D63ED]/60'
                  : 'text-slate-300 hover:bg-[#0F2342] hover:text-white font-medium border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-[#EAB308]' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.badge === 'number' && (
                <span
                  className={`text-xs font-mono tabular-nums shrink-0 px-1.5 py-0.5 rounded ${
                    active
                      ? 'bg-[#D4A017] text-[#061020] font-semibold'
                      : 'text-[#FACC15] font-semibold'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#172D50] space-y-3 shrink-0 bg-[#061020]/60">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#112A4E] border border-[#1D63ED]/40 text-white flex items-center justify-center text-xs font-semibold shrink-0">
            {getInitials(currentUser.nombre)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-white truncate">{currentUser.nombre}</p>
            <p className="text-xs text-slate-400 truncate">
              {currentUser.perfilTipo} · {currentUser.cargo}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 bg-[#112A4E] hover:bg-[#1D63ED] border border-[#234375] hover:border-[#1D63ED] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Cerrar sesión / Cambiar perfil</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-socrates-diffused flex">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#061020]/55"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{SidebarContent}</div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-[#DCE3EE] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir navegación"
              className="lg:hidden p-2 text-slate-600 hover:text-[#0A192F] hover:bg-[#F4F6FA] rounded-lg cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            {activeModule !== 'resumen' && (
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={onGoBack}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#0A192F] bg-[#F4F6FA] hover:bg-[#EBF0F7] border border-[#DCE3EE] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-[#1D63ED]" />
                  <span>{canGoBack ? 'Volver' : 'Panel General'}</span>
                </button>
                <InfoTooltip
                  text="Regresa al módulo visitado anteriormente o al Panel General si no existe historial previo."
                  label="Información del botón Volver"
                />
              </div>
            )}

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">
                Sócrates España
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-[#0A192F] truncate">
                {activeNav?.label ?? 'Panel General'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">{headerAction}</div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
