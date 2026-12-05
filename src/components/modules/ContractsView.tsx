import React, { useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  FileSpreadsheet,
  Mail,
  MessageSquare,
  Play,
  Plus,
  RefreshCw,
  Search,
  Server,
} from 'lucide-react';
import {
  Contract,
  ContractType,
  Employee,
  GranularPermissions,
  NotificationLog,
  WhatsAppConfig,
} from '../../types/erp';
import {
  ContractAlertLevel,
  formatCurrency,
  formatDateES,
  getContractStatusInfo,
  REFERENCE_DATE_ISO,
} from '../../utils/formatters';
import {
  DemoBanner,
  EmptyState,
  InfoTooltip,
  KpiCard,
  ModalDialog,
  SegmentedFilter,
  StatusIndicator,
} from '../ui/Primitives';

interface IntegrationStatusPayload {
  email: {
    configured: boolean;
    hostSet: boolean;
    userSet: boolean;
    passSet: boolean;
    from: string;
    to: string;
    missingVars: string[];
  };
  whatsapp: {
    configured: boolean;
    apiVersion: string;
    phoneNumberIdSet: boolean;
    accessTokenSet: boolean;
    businessNumber: string;
    defaultRecipient: string;
    missingVars: string[];
  };
  scheduler: {
    active: boolean;
    intervalHours: number;
    lastRunTimestamp: string | null;
    trackedDeduplicationKeys: number;
    serverLogsCount: number;
  };
}

interface ContractsViewProps {
  contracts: Contract[];
  employees: Employee[];
  permissions: GranularPermissions;
  notificationLogs: NotificationLog[];
  whatsappConfig: WhatsAppConfig;
  currentUserId: string;
  preselectedEmployeeId?: string | null;
  onClearPreselectedEmployee?: () => void;
  onSaveContract: (contract: Contract) => void;
  onRenewContract: (oldContractId: string, newContract: Contract) => void;
  onRunDailyAlertCheck: () => Promise<{ generatedCount: number; message: string }>;
  onUpdateWhatsAppConfig: (cfg: WhatsAppConfig) => Promise<void>;
  onAddNotificationLog: (log: NotificationLog) => void;
}

type ContractFilterTab = 'todos' | 'alertas' | 'vigentes' | 'indefinidos' | 'cerrados';

export const ContractsView: React.FC<ContractsViewProps> = ({
  contracts,
  employees,
  permissions,
  notificationLogs,
  whatsappConfig,
  preselectedEmployeeId,
  onClearPreselectedEmployee,
  onSaveContract,
  onRenewContract,
  onRunDailyAlertCheck,
  onUpdateWhatsAppConfig,
  onAddNotificationLog,
}) => {
  const [subView, setSubView] = useState<'contratos' | 'notificaciones'>('contratos');
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<ContractFilterTab>('todos');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Contract | null>(null);
  const [renewingFrom, setRenewingFrom] = useState<Contract | null>(null);

  const [codigo, setCodigo] = useState('');
  const [empleadoId, setEmpleadoId] = useState(employees[0]?.id ?? '');
  const [tipo, setTipo] = useState<ContractType>('Temporal');
  const [fechaInicio, setFechaInicio] = useState(REFERENCE_DATE_ISO);
  const [fechaFin, setFechaFin] = useState('2027-05-18');
  const [salarioBrutoAnual, setSalarioBrutoAnual] = useState('28000');
  const [jornada, setJornada] = useState<'Completa' | 'Parcial'>('Completa');
  const [estado, setEstado] = useState<Contract['estado']>('Vigente');
  const [observaciones, setObservaciones] = useState('');

  // Integrations & testing feedback
  const [integrationStatus, setIntegrationStatus] = useState<IntegrationStatusPayload | null>(null);
  const [waNumber, setWaNumber] = useState(whatsappConfig.numeroEmpresarial);
  const [waRecipientsText, setWaRecipientsText] = useState(whatsappConfig.destinatarios.join(', '));
  const [waEnabled, setWaEnabled] = useState(whatsappConfig.habilitado);
  const [testEmailTarget, setTestEmailTarget] = useState('');
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [runningCheck, setRunningCheck] = useState(false);

  useEffect(() => {
    setWaNumber(whatsappConfig.numeroEmpresarial);
    setWaRecipientsText(whatsappConfig.destinatarios.join(', '));
    setWaEnabled(whatsappConfig.habilitado);
  }, [whatsappConfig]);

  useEffect(() => {
    if (preselectedEmployeeId) {
      openCreateModal(preselectedEmployeeId);
      onClearPreselectedEmployee?.();
    }
  }, [preselectedEmployeeId]);

  const fetchIntegrationStatus = async () => {
    try {
      const res = await fetch('/api/integrations/status');
      if (res.ok) {
        const data = (await res.json()) as IntegrationStatusPayload;
        setIntegrationStatus(data);
      }
    } catch {
      // Offline/static fallback
    }
  };

  useEffect(() => {
    if (subView === 'notificaciones') {
      void fetchIntegrationStatus();
    }
  }, [subView]);

  const enriched = useMemo(() => {
    return contracts.map((c) => {
      const emp = employees.find((e) => e.id === c.empleadoId);
      return {
        contract: c,
        employeeName: emp ? `${emp.nombre} ${emp.apellidos}` : 'Empleado no encontrado',
        employeeRole: emp?.puesto ?? '',
        info: getContractStatusInfo(c),
      };
    });
  }, [contracts, employees]);

  const isAlertLevel = (lvl: ContractAlertLevel) =>
    lvl === 'vencido' ||
    lvl === 'alerta_3' ||
    lvl === 'alerta_5_correo' ||
    lvl === 'alerta_7' ||
    lvl === 'alerta_15' ||
    lvl === 'proximo_30';

  const counts = {
    todos: enriched.length,
    alertas: enriched.filter((e) => isAlertLevel(e.info.level)).length,
    vigentes: enriched.filter((e) => e.info.level === 'vigente').length,
    indefinidos: enriched.filter((e) => e.info.level === 'indefinido').length,
    cerrados: enriched.filter((e) => e.info.level === 'cerrado').length,
  };

  const escalated15 = enriched.filter(
    (e) =>
      e.info.level === 'vencido' ||
      e.info.level === 'alerta_3' ||
      e.info.level === 'alerta_5_correo' ||
      e.info.level === 'alerta_7' ||
      e.info.level === 'alerta_15'
  );

  const email5DaysList = enriched.filter((e) => e.info.level === 'alerta_5_correo');

  const filtered = useMemo(() => {
    return enriched
      .filter((item) => {
        if (tab === 'alertas' && !isAlertLevel(item.info.level)) return false;
        if (tab === 'vigentes' && item.info.level !== 'vigente') return false;
        if (tab === 'indefinidos' && item.info.level !== 'indefinido') return false;
        if (tab === 'cerrados' && item.info.level !== 'cerrado') return false;

        const q = search.trim().toLowerCase();
        if (!q) return true;
        return (
          item.employeeName.toLowerCase().includes(q) ||
          item.contract.codigo.toLowerCase().includes(q) ||
          item.contract.tipo.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const da = a.info.daysRemaining ?? 9999;
        const db = b.info.daysRemaining ?? 9999;
        return da - db;
      });
  }, [enriched, tab, search]);

  const openCreateModal = (initialEmpId?: string) => {
    if (!permissions.registrar) return;
    setEditing(null);
    setRenewingFrom(null);
    setCodigo(`CTR-2026-${String(20 + contracts.length).padStart(3, '0')}`);
    setEmpleadoId(
      initialEmpId ?? employees.find((e) => e.estado !== 'Inactivo')?.id ?? employees[0]?.id ?? ''
    );
    setTipo('Temporal');
    setFechaInicio(REFERENCE_DATE_ISO);
    setFechaFin('2027-05-18');
    setSalarioBrutoAnual('28000');
    setJornada('Completa');
    setEstado('Vigente');
    setObservaciones('');
    setModalOpen(true);
  };

  const openEditModal = (ctr: Contract) => {
    if (!permissions.editar) return;
    setEditing(ctr);
    setRenewingFrom(null);
    setCodigo(ctr.codigo);
    setEmpleadoId(ctr.empleadoId);
    setTipo(ctr.tipo);
    setFechaInicio(ctr.fechaInicio);
    setFechaFin(ctr.fechaFin ?? '');
    setSalarioBrutoAnual(String(ctr.salarioBrutoAnual));
    setJornada(ctr.jornada);
    setEstado(ctr.estado);
    setObservaciones(ctr.observaciones ?? '');
    setModalOpen(true);
  };

  const openRenewModal = (ctr: Contract) => {
    if (!permissions.editar) return;
    setEditing(null);
    setRenewingFrom(ctr);
    setCodigo(`CTR-2026-${String(20 + contracts.length).padStart(3, '0')}`);
    setEmpleadoId(ctr.empleadoId);
    setTipo(ctr.tipo === 'Temporal' ? 'Indefinido' : ctr.tipo);
    setFechaInicio(REFERENCE_DATE_ISO);
    setFechaFin(ctr.tipo === 'Temporal' ? '' : '2027-11-18');
    setSalarioBrutoAnual(String(ctr.salarioBrutoAnual));
    setJornada(ctr.jornada);
    setEstado('Vigente');
    setObservaciones(`Renovación vinculada al contrato anterior ${ctr.codigo}.`);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const record: Contract = {
      id: editing ? editing.id : `ctr-${Date.now()}`,
      codigo: codigo.trim(),
      empleadoId,
      tipo,
      fechaInicio,
      fechaFin: tipo === 'Indefinido' ? null : fechaFin || null,
      salarioBrutoAnual: parseFloat(salarioBrutoAnual) || 0,
      jornada,
      estado,
      observaciones: observaciones.trim() || undefined,
    };

    if (renewingFrom) {
      onRenewContract(renewingFrom.id, record);
    } else {
      onSaveContract(record);
    }
    setModalOpen(false);
  };

  const levelToTone = (lvl: ContractAlertLevel) => {
    if (lvl === 'vencido' || lvl === 'alerta_3') return 'critical' as const;
    if (lvl === 'alerta_5_correo') return 'accent' as const;
    if (lvl === 'alerta_7' || lvl === 'alerta_15' || lvl === 'proximo_30')
      return 'warning' as const;
    if (lvl === 'vigente' || lvl === 'indefinido') return 'nominal' as const;
    return 'neutral' as const;
  };

  const handleTriggerDailyCheck = async () => {
    setRunningCheck(true);
    setActionFeedback(null);
    try {
      const result = await onRunDailyAlertCheck();
      setActionFeedback(result.message);
      await fetchIntegrationStatus();
    } finally {
      setRunningCheck(false);
    }
  };

  const handleTestEmail = async () => {
    setActionFeedback(null);
    const sample = email5DaysList[0] ?? escalated15[0];
    try {
      const res = await fetch('/api/notifications/test-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          empleadoNombre: sample?.employeeName ?? 'Jessica Caicedo',
          codigoContrato: sample?.contract.codigo ?? 'CTR-2025-019',
          fechaVencimiento: sample?.contract.fechaFin ?? '2026-11-23',
          diasRestantes: sample?.info.daysRemaining ?? 5,
          destinatario: testEmailTarget.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        configured: boolean;
        estado: NotificationLog['estado'];
        destinatario: string;
        detalle: string;
      };
      setActionFeedback(data.detalle);
      onAddNotificationLog({
        id: `notif-test-email-${Date.now()}`,
        claveUnica: `test-email-${Date.now()}`,
        contratoId: sample?.contract.id ?? 'test',
        codigoContrato: sample?.contract.codigo ?? 'CTR-2025-019',
        empleadoNombre: sample?.employeeName ?? 'Jessica Caicedo',
        tipoAlerta: '5 días (Correo)',
        diasRestantes: sample?.info.daysRemaining ?? 5,
        fechaEnvio: REFERENCE_DATE_ISO,
        destinatario: data.destinatario || integrationStatus?.email.to || 'No configurado',
        canal: 'Correo electrónico',
        estado: data.estado,
        detalle: data.detalle,
      });
    } catch {
      setActionFeedback(
        'No se pudo contactar con el servidor de correo. Verifique que server.ts esté activo.'
      );
    }
  };

  const handleSaveWhatsApp = async (e: React.FormEvent) => {
    e.preventDefault();
    const list = waRecipientsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    await onUpdateWhatsAppConfig({
      numeroEmpresarial: waNumber.trim(),
      destinatarios: list,
      habilitado: waEnabled,
    });
    setActionFeedback(
      'Configuración local de WhatsApp guardada. Para envíos reales se requieren credenciales de WhatsApp Cloud API en .env.'
    );
    await fetchIntegrationStatus();
  };

  const handleTestWhatsApp = async () => {
    setActionFeedback(null);
    const firstRecipient =
      waRecipientsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)[0] ?? '';
    try {
      const res = await fetch('/api/notifications/test-whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientPhone: firstRecipient,
          messageText:
            'Sócrates España: Prueba de verificación de integración WhatsApp Business Cloud API.',
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        configured: boolean;
        estado: NotificationLog['estado'];
        destinatario: string;
        detalle: string;
      };
      setActionFeedback(data.detalle);
      onAddNotificationLog({
        id: `notif-test-wa-${Date.now()}`,
        claveUnica: `test-wa-${Date.now()}`,
        contratoId: 'test',
        codigoContrato: 'SISTEMA',
        empleadoNombre: 'Prueba WhatsApp Cloud API',
        tipoAlerta: '3 días',
        diasRestantes: 3,
        fechaEnvio: REFERENCE_DATE_ISO,
        destinatario: data.destinatario || 'Sin destinatario',
        canal: 'WhatsApp Business',
        estado: data.estado,
        detalle: data.detalle,
      });
    } catch {
      setActionFeedback('No se pudo conectar con /api/notifications/test-whatsapp.');
    }
  };

  return (
    <div className="space-y-5">
      <DemoBanner />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-display font-semibold text-[#0A192F] tracking-tight">
              Contratos laborales y alertas escalonadas (RF_06 · RF_07 · RF_08)
            </h2>
            <InfoTooltip
              text="Alertas escalonadas a los 15, 7 y 3 días antes del vencimiento, más aviso especial por correo electrónico a los 5 días."
              label="Información sobre alertas contractuales"
            />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Seguimiento diario automatizado, control sin duplicados y canales de correo electrónico y WhatsApp Business.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <SegmentedFilter
            value={subView}
            onChange={setSubView}
            options={[
              { value: 'contratos', label: 'Contratos', count: contracts.length },
              {
                value: 'notificaciones',
                label: 'Notificaciones y canales',
                count: notificationLogs.length,
              },
            ]}
          />
          {permissions.registrar && (
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1D63ED] hover:bg-[#1550C4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Registrar contrato</span>
            </button>
          )}
        </div>
      </div>

      {subView === 'contratos' ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <KpiCard
              featured
              label="Alertas escalonadas (15d · 7d · 5d · 3d · Vencidos)"
              value={String(escalated15.length)}
              sublabel="Requieren seguimiento o renovación"
              tooltip="Contratos que alcanzaron los umbrales de 15, 7, 5, 3 días o están vencidos."
              onClick={() => setTab('alertas')}
            />
            <KpiCard
              label="Aviso especial correo (5 días)"
              value={String(email5DaysList.length)}
              sublabel="Notificación administrativa a 5 días"
              tooltip="Contratos a exactamente 5 días de vencer configurados para alerta especial por correo."
              tone={email5DaysList.length > 0 ? 'warning' : 'nominal'}
              onClick={() => setSubView('notificaciones')}
            />
            <KpiCard
              label="Contratos indefinidos vigentes"
              value={String(counts.indefinidos)}
              sublabel={`${contracts.filter((c) => c.estado === 'Vigente').length} contratos activos en total`}
              tone="nominal"
            />
          </div>

          {escalated15.length > 0 && (
            <section className="bg-[#FEF9E7] border border-[#E5C158] rounded-xl p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <BellRing className="w-4 h-4 text-[#B4820A] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-semibold text-[#6B4E06]">
                      Alertas escalonadas activas (15, 7, 5 y 3 días)
                    </h3>
                    <p className="text-xs text-[#6B4E06]/90 mt-0.5">
                      {escalated15
                        .map((u) => `${u.employeeName} (${u.info.label})`)
                        .join(' · ')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSubView('notificaciones')}
                    className="px-3 py-1.5 text-xs font-medium text-[#0A192F] bg-white border border-[#E5C158] hover:bg-[#FFFDF5] rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    Ver registro de notificaciones
                  </button>
                </div>
              </div>
            </section>
          )}

          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="relative w-full xl:max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar empleado, código o tipo..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#DCE3EE] rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <SegmentedFilter
              value={tab}
              onChange={setTab}
              options={[
                { value: 'todos', label: 'Todos', count: counts.todos },
                { value: 'alertas', label: 'Alertas', count: counts.alertas },
                { value: 'vigentes', label: 'Vigentes', count: counts.vigentes },
                { value: 'indefinidos', label: 'Indefinidos', count: counts.indefinidos },
                { value: 'cerrados', label: 'Cerrados', count: counts.cerrados },
              ]}
            />
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={<FileSpreadsheet className="w-5 h-5" />}
              title="No hay contratos en esta vista"
              description="Ajuste los filtros activos o registre un nuevo contrato laboral para un empleado."
              actionLabel={permissions.registrar ? 'Registrar contrato' : undefined}
              onAction={permissions.registrar ? () => openCreateModal() : undefined}
            />
          ) : (
            <div className="bg-white border border-[#DCE3EE] rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#DCE3EE] bg-[#F4F6FA] text-xs font-medium text-slate-600">
                      <th className="py-3 px-4">Código / Tipo</th>
                      <th className="py-3 px-4">Empleado</th>
                      <th className="py-3 px-4">Inicio — Fin</th>
                      <th className="py-3 px-4">Días restantes</th>
                      <th className="py-3 px-4 text-right">Salario anual (USD)</th>
                      <th className="py-3 px-4">Alerta / Estado</th>
                      <th className="py-3 px-4 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filtered.map(({ contract, employeeName, employeeRole, info }) => (
                      <tr key={contract.id} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <p className="font-mono text-xs font-semibold text-[#0A192F]">
                            {contract.codigo}
                          </p>
                          <p className="text-xs text-slate-500">
                            {contract.tipo} · {contract.jornada}
                          </p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-[#0A192F]">{employeeName}</p>
                          <p className="text-xs text-slate-500">{employeeRole}</p>
                        </td>
                        <td className="py-3 px-4 text-xs font-mono text-slate-700 whitespace-nowrap">
                          <span>{formatDateES(contract.fechaInicio)}</span>
                          <span className="text-slate-400"> → </span>
                          <span>{formatDateES(contract.fechaFin)}</span>
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                          {info.daysRemaining !== null ? `${info.daysRemaining} d` : 'Indefinido'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-semibold text-[#0A192F] whitespace-nowrap">
                          {formatCurrency(contract.salarioBrutoAnual)}
                        </td>
                        <td className="py-3 px-4">
                          <StatusIndicator tone={levelToTone(info.level)} label={info.label} />
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                          {isAlertLevel(info.level) && permissions.editar && (
                            <button
                              type="button"
                              onClick={() => openRenewModal(contract)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-[#881337] hover:bg-[#6B0F2B] rounded-md cursor-pointer"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>Renovar</span>
                            </button>
                          )}
                          {permissions.editar && (
                            <button
                              type="button"
                              onClick={() => openEditModal(contract)}
                              className="px-2.5 py-1.5 text-xs font-medium text-[#0A192F] hover:bg-[#F4F6FA] rounded-md cursor-pointer"
                            >
                              Editar
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="space-y-5">
          {actionFeedback && (
            <div className="bg-[#EBF2FE] border border-[#1D63ED]/40 rounded-xl px-4 py-3 flex items-center gap-2.5 text-xs text-[#0A192F]">
              <CheckCircle2 className="w-4 h-4 text-[#1D63ED] shrink-0" />
              <span>{actionFeedback}</span>
            </div>
          )}

          {/* Panel de integraciones y scheduler diario */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Scheduler diario automático */}
            <section className="bg-white border border-[#DCE3EE] rounded-xl p-5 flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#0A192F] flex items-center gap-2">
                    <Server className="w-4 h-4 text-[#1D63ED]" />
                    <span>Verificación diaria automática</span>
                  </h3>
                  <StatusIndicator
                    tone={integrationStatus?.scheduler.active ? 'nominal' : 'neutral'}
                    label={integrationStatus?.scheduler.active ? 'Activo (24h)' : 'Manual'}
                  />
                </div>
                <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                  Revisa contratos cada 24 horas en el servidor (`server/services/alertScheduler.ts`) y genera alertas sin duplicados para umbrales de 15, 7, 5 y 3 días.
                </p>
                {integrationStatus?.scheduler.lastRunTimestamp && (
                  <p className="mt-2 text-[11px] font-mono text-slate-500">
                    Última ejecución: {integrationStatus.scheduler.lastRunTimestamp}
                  </p>
                )}
              </div>
              <button
                type="button"
                disabled={runningCheck}
                onClick={handleTriggerDailyCheck}
                className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-[#0A192F] hover:bg-[#112A4E] rounded-lg cursor-pointer disabled:opacity-60"
              >
                <Play className="w-3.5 h-3.5 text-[#D4A017]" />
                <span>
                  {runningCheck ? 'Verificando contratos...' : 'Ejecutar verificación diaria ahora'}
                </span>
              </button>
            </section>

            {/* Correo electrónico (umbral especial 5 días) */}
            <section className="bg-white border border-[#DCE3EE] rounded-xl p-5 flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#0A192F] flex items-center gap-2">
                    <Mail className="w-4 h-4 text-[#1D63ED]" />
                    <span>Correo electrónico (5 días)</span>
                  </h3>
                  <StatusIndicator
                    tone={integrationStatus?.email.configured ? 'nominal' : 'warning'}
                    label={
                      integrationStatus?.email.configured
                        ? 'SMTP configurado'
                        : 'Pendiente .env'
                    }
                  />
                </div>
                <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                  Envía correo de aviso administrativo cuando un contrato alcanza exactamente 5 días antes de vencer. Requiere `SMTP_HOST`, `SMTP_USER` y `SMTP_PASS` en `.env`.
                </p>
                <input
                  type="email"
                  value={testEmailTarget}
                  onChange={(e) => setTestEmailTarget(e.target.value)}
                  placeholder="Destinatario de prueba (opcional)"
                  className="mt-3 w-full px-3 py-1.5 text-xs border border-[#DCE3EE] rounded-lg focus:outline-none focus:border-[#1D63ED]"
                />
              </div>
              <button
                type="button"
                onClick={handleTestEmail}
                className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-[#1D63ED] bg-[#EBF2FE] hover:bg-[#DCE8FD] rounded-lg cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Probar alerta de 5 días por correo</span>
              </button>
            </section>

            {/* WhatsApp Business Cloud API */}
            <section className="bg-white border border-[#DCE3EE] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#0A192F] flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-[#1D63ED]" />
                  <span>WhatsApp Business Cloud API</span>
                </h3>
                <StatusIndicator
                  tone={integrationStatus?.whatsapp.configured ? 'nominal' : 'warning'}
                  label={
                    integrationStatus?.whatsapp.configured ? 'Credenciales listas' : 'Sin token Meta'
                  }
                />
              </div>
              <form onSubmit={handleSaveWhatsApp} className="space-y-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Número empresarial remitente
                  </label>
                  <input
                    type="text"
                    value={waNumber}
                    onChange={(e) => setWaNumber(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-[#DCE3EE] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Destinatarios (separados por coma)
                  </label>
                  <input
                    type="text"
                    value={waRecipientsText}
                    onChange={(e) => setWaRecipientsText(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-[#DCE3EE] rounded-lg"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={waEnabled}
                    onChange={(e) => setWaEnabled(e.target.checked)}
                  />
                  <span>Habilitar canal WhatsApp al configurar credenciales</span>
                </label>
                <div className="flex items-center gap-2 pt-1">
                  {permissions.editar && (
                    <button
                      type="submit"
                      className="flex-1 px-3 py-1.5 text-xs font-medium text-white bg-[#1D63ED] hover:bg-[#1550C4] rounded-lg cursor-pointer"
                    >
                      Guardar config
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleTestWhatsApp}
                    className="flex-1 px-3 py-1.5 text-xs font-medium text-[#0A192F] bg-[#F4F6FA] hover:bg-slate-200 border border-[#DCE3EE] rounded-lg cursor-pointer"
                  >
                    Probar envío
                  </button>
                </div>
              </form>
            </section>
          </div>

          {/* Tabla de Control de Notificaciones sin duplicados */}
          <section className="bg-white border border-[#DCE3EE] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#DCE3EE] flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#0A192F]">
                  Historial y control de notificaciones (sin duplicados)
                </h3>
                <p className="text-xs text-slate-500">
                  Cada alerta se identifica por clave única (contrato + umbral + canal) para evitar reenvíos repetidos.
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {notificationLogs.length} registros
              </span>
            </div>

            {notificationLogs.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Aún no se han generado alertas en el historial. Pulse «Ejecutar verificación diaria ahora».
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#DCE3EE] bg-[#F4F6FA] text-xs font-medium text-slate-600">
                      <th className="py-3 px-4">Contrato / Empleado</th>
                      <th className="py-3 px-4">Tipo de alerta</th>
                      <th className="py-3 px-4">Fecha registro</th>
                      <th className="py-3 px-4">Canal</th>
                      <th className="py-3 px-4">Destinatario</th>
                      <th className="py-3 px-4">Estado</th>
                      <th className="py-3 px-4">Detalle</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {notificationLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <p className="font-mono font-semibold text-[#0A192F]">
                            {log.codigoContrato}
                          </p>
                          <p className="text-slate-500">{log.empleadoNombre}</p>
                        </td>
                        <td className="py-3 px-4 font-medium text-[#0A192F] whitespace-nowrap">
                          {log.tipoAlerta}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">
                          {formatDateES(log.fechaEnvio)}
                        </td>
                        <td className="py-3 px-4 text-slate-700 whitespace-nowrap">{log.canal}</td>
                        <td className="py-3 px-4 font-mono text-slate-600">{log.destinatario}</td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <StatusIndicator
                            tone={
                              log.estado === 'Enviada' || log.estado === 'Generada'
                                ? 'nominal'
                                : log.estado === 'Error'
                                  ? 'critical'
                                  : 'warning'
                            }
                            label={log.estado}
                          />
                        </td>
                        <td className="py-3 px-4 text-slate-600 max-w-xs">{log.detalle ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          renewingFrom
            ? `Renovar contrato ${renewingFrom.codigo}`
            : editing
              ? `Editar contrato ${editing.codigo}`
              : 'Registrar nuevo contrato laboral'
        }
        subtitle={
          renewingFrom
            ? 'Al guardar, el contrato anterior pasará automáticamente a estado Renovado.'
            : 'Configure las fechas para activar las alertas escalonadas de 15, 7, 5 y 3 días.'
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Código de contrato *
              </label>
              <input
                type="text"
                required
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Empleado *</label>
              <select
                required
                value={empleadoId}
                onChange={(e) => setEmpleadoId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              >
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nombre} {e.apellidos} {e.estado === 'Inactivo' ? '(Inactivo)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Modalidad contractual *
              </label>
              <select
                value={tipo}
                onChange={(e) => setTipo(e.target.value as ContractType)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              >
                <option value="Temporal">Temporal</option>
                <option value="Indefinido">Indefinido</option>
                <option value="Prácticas">Prácticas</option>
                <option value="Obra y Servicio">Obra y Servicio</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Jornada</label>
              <select
                value={jornada}
                onChange={(e) => setJornada(e.target.value as 'Completa' | 'Parcial')}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              >
                <option value="Completa">Completa</option>
                <option value="Parcial">Parcial</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Fecha de inicio *
              </label>
              <input
                type="date"
                required
                value={fechaInicio}
                onChange={(e) => setFechaInicio(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Fecha de finalización {tipo === 'Indefinido' ? '(No aplica)' : '*'}
              </label>
              <input
                type="date"
                disabled={tipo === 'Indefinido'}
                required={tipo !== 'Indefinido'}
                value={tipo === 'Indefinido' ? '' : fechaFin}
                onChange={(e) => setFechaFin(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED] disabled:bg-slate-100 disabled:text-slate-400"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Salario bruto anual (USD $) *
              </label>
              <input
                type="number"
                min="0"
                step="100"
                required
                value={salarioBrutoAnual}
                onChange={(e) => setSalarioBrutoAnual(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Estado</label>
              <select
                value={estado}
                onChange={(e) => setEstado(e.target.value as Contract['estado'])}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              >
                <option value="Vigente">Vigente</option>
                <option value="Finalizado">Finalizado</option>
                <option value="Renovado">Renovado</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Observaciones
              </label>
              <textarea
                rows={2}
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>
          </div>

          <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#DCE3EE]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-[#1D63ED] hover:bg-[#1550C4] rounded-lg cursor-pointer"
            >
              {renewingFrom
                ? 'Confirmar renovación'
                : editing
                  ? 'Guardar cambios'
                  : 'Registrar contrato'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};
