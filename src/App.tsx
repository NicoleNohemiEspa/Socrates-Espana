import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { LoginView } from './components/auth/LoginView';
import { AppShell } from './components/layout/AppShell';
import { AccessView } from './components/modules/AccessView';
import { BillingView } from './components/modules/BillingView';
import { CompaniesView } from './components/modules/CompaniesView';
import { ContractsView } from './components/modules/ContractsView';
import { DashboardView } from './components/modules/DashboardView';
import { EmployeesView } from './components/modules/EmployeesView';
import { FinanceView } from './components/modules/FinanceView';
import { ManualView } from './components/modules/ManualView';
import { ProjectsView } from './components/modules/ProjectsView';
import {
  SEED_COMPANIES,
  SEED_CONTRACTS,
  SEED_EMPLOYEES,
  SEED_INVOICES,
  SEED_MOVEMENTS,
  SEED_PROJECTS,
  SEED_USERS,
  SEED_WHATSAPP_CONFIG,
} from './data/seedData';
import {
  Company,
  Contract,
  Employee,
  FinancialMovement,
  GranularPermissions,
  Invoice,
  ModuleKey,
  NotificationLog,
  SystemUser,
  WhatsAppConfig,
  WorkProject,
} from './types/erp';
import {
  buildEscalatedAlerts,
  getComputedInvoiceState,
  getContractStatusInfo,
  REFERENCE_DATE_ISO,
} from './utils/formatters';

const STORAGE_KEY = 'socrates_espana_erp_v4';
const LEGACY_STORAGE_KEY_V3 = 'socrates_espana_erp_v3';

interface PersistedState {
  users: SystemUser[];
  companies: Company[];
  invoices: Invoice[];
  movements: FinancialMovement[];
  employees: Employee[];
  contracts: Contract[];
  projects: WorkProject[];
  notificationLogs: NotificationLog[];
  whatsappConfig: WhatsAppConfig;
  currentUserId: string | null;
}

const ADMIN_ALL_MODULES: ModuleKey[] = [
  'resumen',
  'empresas',
  'proyectos',
  'facturacion',
  'finanzas',
  'empleados',
  'contratos',
  'acceso',
  'manual',
];

const FULL_PERMISSIONS: GranularPermissions = {
  consultar: true,
  registrar: true,
  editar: true,
  eliminar: true,
};

function createInitialSeedState(): PersistedState {
  const initialLogs = buildEscalatedAlerts(
    SEED_CONTRACTS,
    SEED_EMPLOYEES,
    [],
    SEED_USERS[0].email,
    SEED_WHATSAPP_CONFIG.habilitado ? SEED_WHATSAPP_CONFIG.destinatarios : []
  );

  return {
    users: SEED_USERS,
    companies: SEED_COMPANIES,
    invoices: SEED_INVOICES,
    movements: SEED_MOVEMENTS,
    employees: SEED_EMPLOYEES,
    contracts: SEED_CONTRACTS,
    projects: SEED_PROJECTS,
    notificationLogs: initialLogs,
    whatsappConfig: SEED_WHATSAPP_CONFIG,
    currentUserId: SEED_USERS[0].id,
  };
}

function migrateLegacyUsersIfNeeded(users: SystemUser[]): SystemUser[] {
  const hasLegacyLabels = users.some(
    (u) => (u.perfilTipo as string) === 'Usuario 1' || (u.perfilTipo as string) === 'Usuario 2'
  );
  if (!hasLegacyLabels) return users;
  // Apply swapped Analista (Jessica Caicedo) and Asistente (Nicole España) profiles while preserving extra custom users
  const customUsers = users.filter((u) => !SEED_USERS.some((s) => s.id === u.id));
  return [...SEED_USERS, ...customUsers];
}

function loadInitialState(): PersistedState {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY_V3);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed.users && parsed.companies && parsed.invoices) {
        const seed = createInitialSeedState();
        return {
          users: migrateLegacyUsersIfNeeded(parsed.users),
          companies: parsed.companies,
          invoices: parsed.invoices,
          movements: parsed.movements ?? seed.movements,
          employees: parsed.employees ?? seed.employees,
          contracts: parsed.contracts ?? seed.contracts,
          projects: parsed.projects ?? seed.projects,
          notificationLogs: parsed.notificationLogs ?? seed.notificationLogs,
          whatsappConfig: parsed.whatsappConfig ?? seed.whatsappConfig,
          currentUserId:
            parsed.currentUserId !== undefined ? parsed.currentUserId : SEED_USERS[0].id,
        };
      }
    }
  } catch {
    // Fallback to seed data
  }
  return createInitialSeedState();
}

export default function App() {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [activeModule, setActiveModule] = useState<ModuleKey>('resumen');
  const [historyStack, setHistoryStack] = useState<ModuleKey[]>([]);
  const [preselectedCompanyId, setPreselectedCompanyId] = useState<string | null>(null);
  const [preselectedEmployeeId, setPreselectedEmployeeId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (msg: string) => setToast(msg);

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === state.currentUserId) ?? null,
    [state.users, state.currentUserId]
  );

  const currentPermissions: GranularPermissions = useMemo(() => {
    if (!currentUser) {
      return { consultar: false, registrar: false, editar: false, eliminar: false };
    }
    if (currentUser.rol === 'administrador') return FULL_PERMISSIONS;
    return currentUser.permisos ?? { consultar: true, registrar: false, editar: false, eliminar: false };
  }, [currentUser]);

  const allowedModules: ModuleKey[] = useMemo(() => {
    if (!currentUser) return [];
    return currentUser.rol === 'administrador'
      ? ADMIN_ALL_MODULES
      : currentUser.modulosPermitidos;
  }, [currentUser]);

  // Ensure activeModule is permitted for current user
  useEffect(() => {
    if (!currentUser) return;
    if (
      currentUser.rol !== 'administrador' &&
      !currentUser.modulosPermitidos.includes(activeModule)
    ) {
      setActiveModule(currentUser.modulosPermitidos[0] ?? 'resumen');
      setHistoryStack([]);
    }
  }, [currentUser, activeModule]);

  const navigateToModule = (nextModule: ModuleKey) => {
    if (nextModule === activeModule) return;
    setHistoryStack((prev) => [...prev.slice(-19), activeModule]);
    setActiveModule(nextModule);
  };

  const handleGoBack = () => {
    if (historyStack.length > 0) {
      const previous = historyStack[historyStack.length - 1];
      setHistoryStack((prev) => prev.slice(0, -1));
      if (allowedModules.includes(previous)) {
        setActiveModule(previous);
        return;
      }
    }
    setActiveModule(allowedModules.includes('resumen') ? 'resumen' : allowedModules[0] ?? 'resumen');
  };

  const verifyPermission = (
    moduleKey: ModuleKey,
    action: keyof GranularPermissions
  ): boolean => {
    if (!currentUser) return false;
    if (currentUser.rol === 'administrador') return true;
    if (!currentUser.modulosPermitidos.includes(moduleKey) || !currentPermissions[action]) {
      showToast(`Acción "${action}" no permitida para el perfil ${currentUser.perfilTipo}.`);
      return false;
    }
    // Non-blocking backend RBAC audit
    void fetch('/api/rbac/check', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-user-id': currentUser.id,
      },
      credentials: 'include',
      body: JSON.stringify({ moduleKey, action }),
    }).catch(() => undefined);
    return true;
  };

  const contractAlertCount = useMemo(
    () =>
      state.contracts.filter((c) => {
        const lvl = getContractStatusInfo(c).level;
        return (
          lvl === 'vencido' ||
          lvl === 'alerta_3' ||
          lvl === 'alerta_5_correo' ||
          lvl === 'alerta_7' ||
          lvl === 'alerta_15' ||
          lvl === 'proximo_30'
        );
      }).length,
    [state.contracts]
  );

  const overdueInvoiceCount = useMemo(
    () =>
      state.invoices.filter((inv) => {
        const st = getComputedInvoiceState(inv).state;
        return st === 'Vencida' || st === 'Próxima a vencer';
      }).length,
    [state.invoices]
  );

  const handleLogin = (user: SystemUser) => {
    setState((prev) => ({ ...prev, currentUserId: user.id }));
    setHistoryStack([]);
    setActiveModule(
      user.rol === 'administrador' ? 'resumen' : user.modulosPermitidos[0] ?? 'resumen'
    );
    showToast(`Sesión iniciada como ${user.nombre} (${user.perfilTipo})`);
  };

  const handleLogout = () => {
    setHistoryStack([]);
    setState((prev) => ({ ...prev, currentUserId: null }));
    void fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(
      () => undefined
    );
  };

  // Companies (RF_01 + logical delete)
  const handleSaveCompany = (company: Company) => {
    const exists = state.companies.some((c) => c.id === company.id);
    if (!verifyPermission('empresas', exists ? 'editar' : 'registrar')) return;
    setState((prev) => ({
      ...prev,
      companies: exists
        ? prev.companies.map((c) => (c.id === company.id ? company : c))
        : [company, ...prev.companies],
    }));
    showToast(`Empresa "${company.razonSocial}" guardada correctamente.`);
  };

  const handleSoftDeleteCompany = (companyId: string) => {
    if (!verifyPermission('empresas', 'eliminar')) return;
    const target = state.companies.find((c) => c.id === companyId);
    setState((prev) => ({
      ...prev,
      companies: prev.companies.map((c) =>
        c.id === companyId
          ? { ...c, eliminado: true, fechaEliminacion: REFERENCE_DATE_ISO }
          : c
      ),
    }));
    showToast(
      `Empresa "${target?.razonSocial ?? ''}" retirada de activos (historial conservado).`
    );
  };

  const handleRestoreCompany = (companyId: string) => {
    if (!verifyPermission('empresas', 'editar')) return;
    const target = state.companies.find((c) => c.id === companyId);
    setState((prev) => ({
      ...prev,
      companies: prev.companies.map((c) =>
        c.id === companyId ? { ...c, eliminado: false, fechaEliminacion: undefined } : c
      ),
    }));
    showToast(`Empresa "${target?.razonSocial ?? ''}" restaurada al listado vigente.`);
  };

  // Billing (RF_02 - RF_03 + duplicate prevention)
  const handleSaveInvoice = (invoice: Invoice) => {
    const exists = state.invoices.some((i) => i.id === invoice.id);
    if (!verifyPermission('facturacion', exists ? 'editar' : 'registrar')) return;

    const duplicateNumber = state.invoices.some(
      (i) => i.numero.toUpperCase() === invoice.numero.toUpperCase() && i.id !== invoice.id
    );
    if (duplicateNumber) {
      showToast(`Código ${invoice.numero} duplicado. No se registró.`);
      return;
    }

    setState((prev) => ({
      ...prev,
      invoices: exists
        ? prev.invoices.map((i) => (i.id === invoice.id ? invoice : i))
        : [invoice, ...prev.invoices],
    }));
    showToast(`Factura ${invoice.numero} registrada correctamente.`);
  };

  const handleMarkInvoicePaid = (invoiceId: string) => {
    if (!verifyPermission('facturacion', 'editar')) return;
    const target = state.invoices.find((i) => i.id === invoiceId);
    if (!target) return;

    // Duplicate collection prevention
    if (target.estado === 'Pagada') {
      showToast(`La factura ${target.numero} ya fue cobrada anteriormente.`);
      return;
    }
    const alreadyRecordedMovement = state.movements.some(
      (m) => m.categoria === 'Cobro de facturas' && m.referencia === target.numero
    );
    if (alreadyRecordedMovement) {
      showToast(`El cobro de ${target.numero} ya existe en Gestión Financiera.`);
      return;
    }

    const companyName =
      state.companies.find((c) => c.id === target.empresaId)?.razonSocial ?? 'Empresa';

    const linkedProject = target.proyectoId
      ? state.projects.find((p) => p.id === target.proyectoId)
      : undefined;

    // Prevent double counting if a 50% project advance was already collected
    const alreadyPaidProjectAmount =
      linkedProject && linkedProject.estadoPago === 'Anticipo pagado (50%)'
        ? linkedProject.anticipoDemo
        : 0;
    const amountToPost = Math.max(0, Math.round((target.total - alreadyPaidProjectAmount) * 100) / 100);

    const newMovement: FinancialMovement | null =
      amountToPost > 0
        ? {
            id: `mov-${Date.now()}`,
            fecha: REFERENCE_DATE_ISO,
            concepto: `Cobro factura ${target.numero} — ${companyName}`,
            categoria: 'Cobro de facturas',
            tipo: 'Ingreso',
            importe: amountToPost,
            referencia: target.numero,
            empresaId: target.empresaId,
            proyectoId: target.proyectoId,
          }
        : null;

    setState((prev) => ({
      ...prev,
      invoices: prev.invoices.map((inv) =>
        inv.id === invoiceId
          ? { ...inv, estado: 'Pagada', fechaPago: REFERENCE_DATE_ISO }
          : inv
      ),
      projects: prev.projects.map((p) =>
        p.id === target.proyectoId
          ? { ...p, saldoPendienteDemo: 0, estadoPago: 'Pagado' }
          : p
      ),
      movements: newMovement ? [newMovement, ...prev.movements] : prev.movements,
    }));
    showToast(`Cobro de ${target.numero} registrado sin duplicados en Gestión Financiera.`);
  };

  // Finance (RF_04)
  const handleAddMovement = (movement: FinancialMovement) => {
    if (!verifyPermission('finanzas', 'registrar')) return;
    setState((prev) => ({
      ...prev,
      movements: [movement, ...prev.movements],
    }));
    showToast(`Movimiento financiero registrado (${movement.tipo}).`);
  };

  // Projects (Section 13)
  const handleSaveProject = (project: WorkProject) => {
    const exists = state.projects.some((p) => p.id === project.id);
    if (!verifyPermission('proyectos', exists ? 'editar' : 'registrar')) return;
    setState((prev) => ({
      ...prev,
      projects: exists
        ? prev.projects.map((p) => (p.id === project.id ? project : p))
        : [project, ...prev.projects],
    }));
    showToast(`Trabajo "${project.titulo}" guardado en la bitácora demostrativa.`);
  };

  const handleRegisterProjectPayment = (
    projectId: string,
    stage: 'anticipo' | 'saldo' | 'total'
  ) => {
    if (!verifyPermission('proyectos', 'editar')) return;
    const project = state.projects.find((p) => p.id === projectId);
    if (!project || project.presupuestoDemo === null) return;

    if (project.estadoPago === 'Pagado') {
      showToast(`El trabajo ${project.proformaDemoNumero} ya está pagado en su totalidad.`);
      return;
    }
    if (stage === 'anticipo' && project.estadoPago === 'Anticipo pagado (50%)') {
      showToast(`El anticipo del 50% ya fue registrado para ${project.proformaDemoNumero}.`);
      return;
    }

    const companyName =
      state.companies.find((c) => c.id === project.empresaId)?.razonSocial ??
      project.empresaNombreFallback ??
      'Empresa';

    const amount =
      stage === 'anticipo'
        ? project.anticipoDemo || Math.round(project.presupuestoDemo * 0.5 * 100) / 100
        : stage === 'saldo'
          ? project.saldoPendienteDemo
          : project.presupuestoDemo;

    const movementRef = `${project.proformaDemoNumero}-${stage.toUpperCase()}`;
    if (state.movements.some((m) => m.referencia === movementRef)) {
      showToast(`Este pago (${movementRef}) ya fue contabilizado.`);
      return;
    }

    const newMovement: FinancialMovement = {
      id: `mov-pry-${Date.now()}`,
      fecha: REFERENCE_DATE_ISO,
      concepto:
        stage === 'anticipo'
          ? `Anticipo 50% ${project.proformaDemoNumero} — ${companyName}`
          : stage === 'saldo'
            ? `Saldo final 50% ${project.proformaDemoNumero} — ${companyName}`
            : `Cobro proyecto ${project.proformaDemoNumero} — ${companyName}`,
      categoria:
        stage === 'anticipo'
          ? 'Anticipo de proyecto (50%)'
          : stage === 'saldo'
            ? 'Saldo de proyecto (50%)'
            : 'Servicios profesionales',
      tipo: 'Ingreso',
      importe: amount,
      referencia: movementRef,
      empresaId: project.empresaId,
      proyectoId: project.id,
    };

    const nextSaldo =
      stage === 'anticipo'
        ? Math.max(0, Math.round((project.presupuestoDemo - amount) * 100) / 100)
        : 0;
    const nextState: WorkProject['estadoPago'] =
      stage === 'anticipo' ? 'Anticipo pagado (50%)' : 'Pagado';

    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === projectId
          ? { ...p, saldoPendienteDemo: nextSaldo, estadoPago: nextState }
          : p
      ),
      // When full project balance is paid, close linked demo invoice without duplicating movement
      invoices:
        nextState === 'Pagado'
          ? prev.invoices.map((inv) =>
              inv.proyectoId === projectId || inv.proformaDemo === project.proformaDemoNumero
                ? { ...inv, estado: 'Pagada', fechaPago: REFERENCE_DATE_ISO }
                : inv
            )
          : prev.invoices,
      movements: [newMovement, ...prev.movements],
    }));

    showToast(
      stage === 'anticipo'
        ? `Anticipo 50% registrado para ${project.proformaDemoNumero}.`
        : `Pago final registrado para ${project.proformaDemoNumero}.`
    );
  };

  // Employees (RF_05 + logical delete)
  const handleSaveEmployee = (employee: Employee) => {
    const exists = state.employees.some((e) => e.id === employee.id);
    if (!verifyPermission('empleados', exists ? 'editar' : 'registrar')) return;
    setState((prev) => ({
      ...prev,
      employees: exists
        ? prev.employees.map((e) => (e.id === employee.id ? employee : e))
        : [employee, ...prev.employees],
    }));
    showToast(`Ficha de ${employee.nombre} ${employee.apellidos} actualizada.`);
  };

  const handleSoftDeleteEmployee = (employeeId: string) => {
    if (!verifyPermission('empleados', 'eliminar')) return;
    const target = state.employees.find((e) => e.id === employeeId);
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((e) =>
        e.id === employeeId
          ? { ...e, estado: 'Inactivo', fechaBaja: REFERENCE_DATE_ISO }
          : e
      ),
    }));
    showToast(
      `Empleado ${target ? `${target.nombre} ${target.apellidos}` : ''} pasado a estado Inactivo (borrado lógico).`
    );
  };

  const handleRestoreEmployee = (employeeId: string) => {
    if (!verifyPermission('empleados', 'editar')) return;
    const target = state.employees.find((e) => e.id === employeeId);
    setState((prev) => ({
      ...prev,
      employees: prev.employees.map((e) =>
        e.id === employeeId ? { ...e, estado: 'Activo', fechaBaja: undefined } : e
      ),
    }));
    showToast(
      `Empleado ${target ? `${target.nombre} ${target.apellidos}` : ''} reactivado.`
    );
  };

  // Contracts & Escalated Alerts (RF_06 - RF_08)
  const handleSaveContract = (contract: Contract) => {
    const exists = state.contracts.some((c) => c.id === contract.id);
    if (!verifyPermission('contratos', exists ? 'editar' : 'registrar')) return;
    setState((prev) => {
      const nextContracts = exists
        ? prev.contracts.map((c) => (c.id === contract.id ? contract : c))
        : [contract, ...prev.contracts];
      const adminEmail =
        prev.users.find((u) => u.rol === 'administrador')?.email ?? 'npilca@socrates-espana.es';
      const newAlerts = buildEscalatedAlerts(
        nextContracts,
        prev.employees,
        prev.notificationLogs,
        adminEmail,
        prev.whatsappConfig.habilitado ? prev.whatsappConfig.destinatarios : []
      );
      return {
        ...prev,
        contracts: nextContracts,
        notificationLogs: [...newAlerts, ...prev.notificationLogs],
      };
    });
    showToast(`Contrato ${contract.codigo} guardado correctamente.`);
  };

  const handleRenewContract = (oldContractId: string, newContract: Contract) => {
    if (!verifyPermission('contratos', 'editar')) return;
    setState((prev) => {
      const nextContracts = [
        newContract,
        ...prev.contracts.map((c) =>
          c.id === oldContractId ? { ...c, estado: 'Renovado' as const } : c
        ),
      ];
      const adminEmail =
        prev.users.find((u) => u.rol === 'administrador')?.email ?? 'npilca@socrates-espana.es';
      const newAlerts = buildEscalatedAlerts(
        nextContracts,
        prev.employees,
        prev.notificationLogs,
        adminEmail,
        prev.whatsappConfig.habilitado ? prev.whatsappConfig.destinatarios : []
      );
      return {
        ...prev,
        contracts: nextContracts,
        notificationLogs: [...newAlerts, ...prev.notificationLogs],
      };
    });
    showToast(`Contrato renovado correctamente (${newContract.codigo}).`);
  };

  const handleRunDailyAlertCheck = async (): Promise<{
    generatedCount: number;
    message: string;
  }> => {
    const existingKeys = state.notificationLogs.map((l) => l.claveUnica);
    const adminEmail =
      state.users.find((u) => u.rol === 'administrador')?.email ?? 'npilca@socrates-espana.es';

    try {
      const res = await fetch('/api/alerts/run-daily-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          contracts: state.contracts,
          employees: state.employees,
          existingKeys,
          recipientEmail: adminEmail,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          newAlertsGenerated: number;
          logs: NotificationLog[];
        };
        if (data.logs.length > 0) {
          setState((prev) => ({
            ...prev,
            notificationLogs: [...data.logs, ...prev.notificationLogs],
          }));
        }
        const message =
          data.newAlertsGenerated > 0
            ? `Verificación diaria completada: se registraron ${data.newAlertsGenerated} alerta(s) nueva(s) sin duplicados.`
            : 'Verificación diaria completada: todas las alertas escalonadas (15, 7, 5 y 3 días) ya se encontraban registradas sin duplicados.';
        showToast(message);
        return { generatedCount: data.newAlertsGenerated, message };
      }
    } catch {
      // Fallback to local deduplicated scanner
    }

    const localNew = buildEscalatedAlerts(
      state.contracts,
      state.employees,
      state.notificationLogs,
      adminEmail,
      state.whatsappConfig.habilitado ? state.whatsappConfig.destinatarios : []
    );
    if (localNew.length > 0) {
      setState((prev) => ({
        ...prev,
        notificationLogs: [...localNew, ...prev.notificationLogs],
      }));
    }
    const message =
      localNew.length > 0
        ? `Verificación completada: ${localNew.length} alerta(s) generada(s).`
        : 'Sin alertas nuevas por generar (control anti-duplicados activo).';
    showToast(message);
    return { generatedCount: localNew.length, message };
  };

  const handleUpdateWhatsAppConfig = async (cfg: WhatsAppConfig) => {
    if (!verifyPermission('contratos', 'editar')) return;
    setState((prev) => ({ ...prev, whatsappConfig: cfg }));
    try {
      await fetch('/api/notifications/whatsapp/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser?.id ?? '',
        },
        credentials: 'include',
        body: JSON.stringify(cfg),
      });
    } catch {
      // Saved locally even if server is offline
    }
    showToast('Configuración de WhatsApp Business actualizada.');
  };

  const handleAddNotificationLog = (log: NotificationLog) => {
    setState((prev) => ({
      ...prev,
      notificationLogs: [log, ...prev.notificationLogs],
    }));
  };

  // Users & RBAC
  const handleSaveUser = (user: SystemUser) => {
    const exists = state.users.some((u) => u.id === user.id);
    if (!verifyPermission('acceso', exists ? 'editar' : 'registrar')) return;
    const nextUsers = exists
      ? state.users.map((u) => (u.id === user.id ? user : u))
      : [...state.users, user];

    setState((prev) => ({ ...prev, users: nextUsers }));

    void fetch('/api/rbac/sync-users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-user-id': currentUser?.id ?? '',
      },
      credentials: 'include',
      body: JSON.stringify({ users: nextUsers }),
    }).catch(() => undefined);

    showToast(`Permisos de ${user.nombre} actualizados.`);
  };

  const handleResetDemoData = () => {
    const fresh = createInitialSeedState();
    setState(fresh);
    setHistoryStack([]);
    setActiveModule('resumen');
    showToast('Datos de demostración restablecidos al estado inicial.');
  };

  if (!currentUser) {
    return <LoginView users={state.users} onLogin={handleLogin} />;
  }

  const headerAction =
    activeModule === 'resumen' && allowedModules.includes('contratos') && contractAlertCount > 0 ? (
      <button
        type="button"
        onClick={() => navigateToModule('contratos')}
        className="px-3.5 py-2 text-xs font-medium text-[#6B4E06] bg-[#FEF9E7] hover:bg-[#FDF2CE] border border-[#E5C158] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        {contractAlertCount} alertas contractuales
      </button>
    ) : undefined;

  return (
    <>
      <AppShell
        currentUser={currentUser}
        activeModule={activeModule}
        canGoBack={historyStack.length > 0}
        onGoBack={handleGoBack}
        onSelectModule={navigateToModule}
        onLogout={handleLogout}
        alertCount={contractAlertCount}
        overdueInvoiceCount={overdueInvoiceCount}
        headerAction={headerAction}
      >
        {activeModule === 'resumen' && (
          <DashboardView
            companies={state.companies}
            invoices={state.invoices}
            movements={state.movements}
            employees={state.employees}
            contracts={state.contracts}
            allowedModules={allowedModules}
            onNavigate={navigateToModule}
          />
        )}

        {activeModule === 'empresas' && (
          <CompaniesView
            companies={state.companies}
            invoices={state.invoices}
            permissions={currentPermissions}
            onSaveCompany={handleSaveCompany}
            onSoftDeleteCompany={handleSoftDeleteCompany}
            onRestoreCompany={handleRestoreCompany}
            onCreateInvoiceForCompany={(companyId) => {
              setPreselectedCompanyId(companyId);
              navigateToModule('facturacion');
            }}
          />
        )}

        {activeModule === 'proyectos' && (
          <ProjectsView
            projects={state.projects}
            companies={state.companies}
            permissions={currentPermissions}
            onSaveProject={handleSaveProject}
            onRegisterProjectPayment={handleRegisterProjectPayment}
          />
        )}

        {activeModule === 'facturacion' && (
          <BillingView
            invoices={state.invoices}
            companies={state.companies}
            permissions={currentPermissions}
            preselectedCompanyId={preselectedCompanyId}
            onClearPreselectedCompany={() => setPreselectedCompanyId(null)}
            onSaveInvoice={handleSaveInvoice}
            onMarkPaid={handleMarkInvoicePaid}
          />
        )}

        {activeModule === 'finanzas' && (
          <FinanceView
            movements={state.movements}
            companies={state.companies}
            permissions={currentPermissions}
            onAddMovement={handleAddMovement}
          />
        )}

        {activeModule === 'empleados' && (
          <EmployeesView
            employees={state.employees}
            contracts={state.contracts}
            permissions={currentPermissions}
            onSaveEmployee={handleSaveEmployee}
            onSoftDeleteEmployee={handleSoftDeleteEmployee}
            onRestoreEmployee={handleRestoreEmployee}
            onCreateContractForEmployee={(employeeId) => {
              setPreselectedEmployeeId(employeeId);
              navigateToModule('contratos');
            }}
          />
        )}

        {activeModule === 'contratos' && (
          <ContractsView
            contracts={state.contracts}
            employees={state.employees}
            permissions={currentPermissions}
            notificationLogs={state.notificationLogs}
            whatsappConfig={state.whatsappConfig}
            currentUserId={currentUser.id}
            preselectedEmployeeId={preselectedEmployeeId}
            onClearPreselectedEmployee={() => setPreselectedEmployeeId(null)}
            onSaveContract={handleSaveContract}
            onRenewContract={handleRenewContract}
            onRunDailyAlertCheck={handleRunDailyAlertCheck}
            onUpdateWhatsAppConfig={handleUpdateWhatsAppConfig}
            onAddNotificationLog={handleAddNotificationLog}
          />
        )}

        {activeModule === 'acceso' && (
          <AccessView
            users={state.users}
            currentUser={currentUser}
            permissions={currentPermissions}
            onSaveUser={handleSaveUser}
            onSwitchUser={handleLogin}
            onResetDemoData={handleResetDemoData}
          />
        )}

        {activeModule === 'manual' && <ManualView />}
      </AppShell>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 bg-[#0A192F] text-white text-xs font-medium px-4 py-3 rounded-lg shadow-lg border border-[#1D63ED]/50 max-w-md"
        >
          <CheckCircle2 className="w-4 h-4 text-[#D4A017] shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </>
  );
}
