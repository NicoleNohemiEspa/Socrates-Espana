import React from 'react';
import { ArrowRight, CalendarClock, FileWarning, UserX } from 'lucide-react';
import {
  Company,
  Contract,
  Employee,
  FinancialMovement,
  Invoice,
  ModuleKey,
} from '../../types/erp';
import {
  formatCurrency,
  formatDateES,
  getComputedInvoiceState,
  getContractStatusInfo,
  isContractExpiringSoon,
} from '../../utils/formatters';
import { BrandLogo } from '../ui/BrandLogo';
import { DemoBanner, InfoTooltip, KpiCard, StatusIndicator } from '../ui/Primitives';

interface DashboardViewProps {
  companies: Company[];
  invoices: Invoice[];
  movements: FinancialMovement[];
  employees: Employee[];
  contracts: Contract[];
  allowedModules: ModuleKey[];
  onNavigate: (module: ModuleKey) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  companies,
  invoices,
  movements,
  employees,
  contracts,
  allowedModules,
  onNavigate,
}) => {
  const canAccess = (m: ModuleKey) => allowedModules.includes(m);

  const totalIngresos = movements
    .filter((m) => m.tipo === 'Ingreso')
    .reduce((acc, m) => acc + m.importe, 0);
  const totalGastos = movements
    .filter((m) => m.tipo === 'Gasto')
    .reduce((acc, m) => acc + m.importe, 0);
  const saldoNeto = totalIngresos - totalGastos;

  const pendingInvoices = invoices.filter((i) => i.estado === 'Pendiente');
  const pendingAmount = pendingInvoices.reduce((acc, i) => acc + i.total, 0);
  const urgentInvoices = pendingInvoices
    .map((inv) => ({ inv, info: getComputedInvoiceState(inv) }))
    .filter((x) => x.info.state === 'Vencida' || x.info.state === 'Próxima a vencer')
    .sort((a, b) => a.info.daysDelta - b.info.daysDelta);

  // Automatic contract indicators (Section 3.2)
  const totalContracts = contracts.length;
  const activeContracts = contracts.filter((c) => c.estado === 'Vigente').length;
  const expiringSoonContracts = contracts.filter((c) => isContractExpiringSoon(c)).length;
  const expiredContractsList = contracts.filter(
    (c) => getContractStatusInfo(c).level === 'vencido'
  );
  const expiredContractsCount = expiredContractsList.length;
  const finishedContractsCount = contracts.filter(
    (c) => c.estado === 'Finalizado' || c.estado === 'Renovado'
  ).length;
  const peopleWithExpiredContracts = new Set(
    expiredContractsList.map((c) => c.empleadoId)
  ).size;

  const contractAlerts = contracts
    .map((c) => ({ contract: c, info: getContractStatusInfo(c) }))
    .filter(
      (x) =>
        x.info.level === 'vencido' ||
        x.info.level === 'alerta_3' ||
        x.info.level === 'alerta_5_correo' ||
        x.info.level === 'alerta_7' ||
        x.info.level === 'alerta_15' ||
        x.info.level === 'proximo_30'
    )
    .sort((a, b) => (a.info.daysRemaining ?? 999) - (b.info.daysRemaining ?? 999));

  const activeEmployeesCount = employees.filter((e) => e.estado === 'Activo').length;
  const activeCompaniesCount = companies.filter(
    (c) => !c.eliminado && c.estado === 'Activa'
  ).length;

  const months = [
    { key: '2026-08', label: 'Ago 2026' },
    { key: '2026-09', label: 'Sep 2026' },
    { key: '2026-10', label: 'Oct 2026' },
    { key: '2026-11', label: 'Nov 2026' },
  ];

  const monthlyData = months.map((m) => {
    const ingresos = movements
      .filter((mov) => mov.fecha.startsWith(m.key) && mov.tipo === 'Ingreso')
      .reduce((s, mov) => s + mov.importe, 0);
    const gastos = movements
      .filter((mov) => mov.fecha.startsWith(m.key) && mov.tipo === 'Gasto')
      .reduce((s, mov) => s + mov.importe, 0);
    return { ...m, ingresos, gastos };
  });

  const maxMonthlyVal = Math.max(
    1000,
    ...monthlyData.flatMap((d) => [d.ingresos, d.gastos])
  );

  const companyName = (id: string) =>
    companies.find((c) => c.id === id)?.razonSocial ?? 'Empresa no registrada';

  const employeeName = (id: string) => {
    const emp = employees.find((e) => e.id === id);
    return emp ? `${emp.nombre} ${emp.apellidos}` : 'Empleado';
  };

  return (
    <div className="space-y-6">
      <DemoBanner />

      {/* Encabezado del Panel General con Logotipo Oficial */}
      <div className="relative overflow-hidden bg-gradient-to-r from-white via-white to-[#FDF2F4]/80 border border-[#DCE3EE] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 w-44 h-44 rounded-full bg-[#881337]/10 blur-2xl"
        />
        <div className="relative z-10 flex items-center gap-4 min-w-0">
          <BrandLogo size="md" />
          <div className="min-w-0">
            <h2 className="text-xl sm:text-2xl font-display font-semibold text-[#0A192F] tracking-tight">
              Resumen operativo de Sócrates España
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">
              Control centralizado en dólares (USD) de vencimientos contractuales, facturación, proyectos y tesorería.
            </p>
          </div>
        </div>
        <div className="relative z-10 text-left sm:text-right shrink-0">
          <p className="text-xs font-medium text-[#6B0F2B]">Divisa operativa: USD ($)</p>
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            Fecha de corte · 18 nov 2026
          </p>
        </div>
      </div>

      {/* 4 Tarjetas KPI con Tooltips (i) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          featured
          label="Balance financiero neto (USD)"
          value={formatCurrency(saldoNeto)}
          sublabel={`Ingresos ${formatCurrency(totalIngresos)} · Gastos ${formatCurrency(totalGastos)}`}
          tooltip="Balance financiero: diferencia entre ingresos y gastos."
          onClick={canAccess('finanzas') ? () => onNavigate('finanzas') : undefined}
        />
        <KpiCard
          label="Facturación pendiente de cobro"
          value={formatCurrency(pendingAmount)}
          sublabel={`${pendingInvoices.length} facturas pendientes · ${urgentInvoices.length} prioritarias`}
          tooltip="Facturación pendiente: importe de facturas que todavía no se han cobrado."
          tone={urgentInvoices.some((u) => u.info.state === 'Vencida') ? 'critical' : 'default'}
          onClick={canAccess('facturacion') ? () => onNavigate('facturacion') : undefined}
        />
        <KpiCard
          label="Alertas de contratos"
          value={String(contractAlerts.length)}
          sublabel={`${expiringSoonContracts} próximos a vencer · ${expiredContractsCount} vencidos`}
          tooltip="Alertas de contratos: contratos que requieren seguimiento por vencimiento."
          tone={expiredContractsCount > 0 ? 'critical' : contractAlerts.length > 0 ? 'warning' : 'nominal'}
          onClick={canAccess('contratos') ? () => onNavigate('contratos') : undefined}
        />
        <KpiCard
          label="Estructura operativa"
          value={`${activeEmployeesCount} empleados`}
          sublabel={`${activeCompaniesCount} empresas activas registradas`}
          tooltip="Estructura operativa: cantidad de empleados y empresas registrados."
          onClick={canAccess('empleados') ? () => onNavigate('empleados') : undefined}
        />
      </div>

      {/* 3.2 Indicadores automáticos de contratos */}
      <section className="bg-white border border-[#DCE3EE] rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-[#0A192F]">
              Indicadores automáticos de contratos laborales
            </h3>
            <InfoTooltip
              text="Contadores calculados automáticamente a partir de los contratos registrados en el sistema."
              label="Información sobre indicadores de contratos"
            />
          </div>
          {canAccess('contratos') && (
            <button
              type="button"
              onClick={() => onNavigate('contratos')}
              className="text-xs font-medium text-[#1D63ED] hover:text-[#1550C4] cursor-pointer whitespace-nowrap"
            >
              Ver detalle contractual →
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="p-3 bg-[#F4F6FA] border border-[#DCE3EE] rounded-lg">
            <p className="text-[11px] font-medium text-slate-500">Total de contratos</p>
            <p className="mt-1 text-xl font-mono tabular-nums font-semibold text-[#0A192F]">
              {totalContracts}
            </p>
          </div>
          <div className="p-3 bg-[#F4F6FA] border border-[#DCE3EE] rounded-lg">
            <p className="text-[11px] font-medium text-slate-500">Contratos vigentes</p>
            <p className="mt-1 text-xl font-mono tabular-nums font-semibold text-emerald-800">
              {activeContracts}
            </p>
          </div>
          <div className="p-3 bg-[#FEF9E7] border border-[#E5C158] rounded-lg">
            <p className="text-[11px] font-medium text-[#6B4E06]">Próximos a vencer</p>
            <p className="mt-1 text-xl font-mono tabular-nums font-semibold text-[#B4820A]">
              {expiringSoonContracts}
            </p>
          </div>
          <div className="p-3 bg-red-50/70 border border-red-200 rounded-lg">
            <p className="text-[11px] font-medium text-red-800">Contratos vencidos</p>
            <p className="mt-1 text-xl font-mono tabular-nums font-semibold text-red-700">
              {expiredContractsCount}
            </p>
          </div>
          <div className="p-3 bg-[#F4F6FA] border border-[#DCE3EE] rounded-lg">
            <p className="text-[11px] font-medium text-slate-500">Contratos finalizados</p>
            <p className="mt-1 text-xl font-mono tabular-nums font-semibold text-slate-700">
              {finishedContractsCount}
            </p>
          </div>
          <div className="p-3 bg-gradient-to-br from-[#0A192F] to-[#4A081D] border border-[#881337]/50 rounded-lg text-white">
            <div className="flex items-center justify-between gap-1">
              <p className="text-[11px] font-medium text-slate-200">Personas con vencido</p>
              <UserX className="w-3.5 h-3.5 text-[#EAB308] shrink-0" />
            </div>
            <p className="mt-1 text-xl font-mono tabular-nums font-semibold text-[#EAB308]">
              {peopleWithExpiredContracts}
            </p>
          </div>
        </div>
      </section>

      {/* Colas de Seguimiento Prioritario */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-[#DCE3EE] rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#DCE3EE] bg-[#FAFBFD] flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 min-w-0">
              <CalendarClock className="w-4 h-4 text-[#881337] shrink-0" />
              <h3 className="text-sm font-semibold text-[#0A192F] truncate">
                Alertas de vencimiento de contratos
              </h3>
              <InfoTooltip
                text="Muestra contratos que alcanzan los umbrales de 15, 7, 5 y 3 días antes del vencimiento o que ya se encuentran vencidos."
                label="Información sobre alertas de vencimiento de contratos"
              />
            </div>
            {canAccess('contratos') && (
              <button
                type="button"
                onClick={() => onNavigate('contratos')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1D63ED] hover:text-[#1550C4] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Gestionar contratos</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-100 flex-1">
            {contractAlerts.length === 0 ? (
              <div className="p-6 text-sm text-slate-500">
                No hay contratos próximos a finalizar en los próximos 30 días.
              </div>
            ) : (
              contractAlerts.map(({ contract, info }) => (
                <div
                  key={contract.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[#F8FAFC] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#0A192F] truncate">
                      {employeeName(contract.empleadoId)}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      <span className="font-mono">{contract.codigo}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{contract.tipo}</span>
                      <span aria-hidden="true"> · </span>
                      <span>Fin: {formatDateES(contract.fechaFin)}</span>
                    </p>
                  </div>
                  <div className="shrink-0">
                    <StatusIndicator
                      tone={
                        info.level === 'vencido' || info.level === 'alerta_3'
                          ? 'critical'
                          : info.level === 'alerta_5_correo' || info.level === 'alerta_7'
                            ? 'warning'
                            : 'accent'
                      }
                      label={info.label}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="bg-white border border-[#DCE3EE] rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#DCE3EE] bg-[#FAFBFD] flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 min-w-0">
              <FileWarning className="w-4 h-4 text-[#1D63ED] shrink-0" />
              <h3 className="text-sm font-semibold text-[#0A192F] truncate">
                Seguimiento de vencimientos de facturas
              </h3>
              <InfoTooltip
                text="Listado prioritario de facturas vencidas o con vencimiento próximo (≤ 15 días) para agilizar su gestión de cobro."
                label="Información sobre seguimiento de vencimientos de facturas"
              />
            </div>
            {canAccess('facturacion') && (
              <button
                type="button"
                onClick={() => onNavigate('facturacion')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1D63ED] hover:text-[#1550C4] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Ir a facturación</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-100 flex-1">
            {urgentInvoices.length === 0 ? (
              <div className="p-6 text-sm text-slate-500">
                Todas las facturas pendientes se encuentran dentro de plazo normal.
              </div>
            ) : (
              urgentInvoices.map(({ inv, info }) => (
                <div
                  key={inv.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[#F8FAFC] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#0A192F] truncate">
                      {companyName(inv.empresaId)}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      <span className="font-mono">{inv.numero}</span>
                      <span aria-hidden="true"> · </span>
                      <span>Vence: {formatDateES(inv.fechaVencimiento)}</span>
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-semibold text-[#0A192F] font-mono tabular-nums">
                      {formatCurrency(inv.total)}
                    </p>
                    <StatusIndicator
                      tone={info.state === 'Vencida' ? 'critical' : 'warning'}
                      label={info.label}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Evolución de Ingresos y Gastos + Últimos Movimientos */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-[#DCE3EE] rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-[#0A192F]">
                  Evolución de ingresos y gastos (USD · 2026)
                </h3>
                <InfoTooltip
                  text="Gráfico dinámico en dólares que compara ingresos y gastos mensuales a partir de los movimientos reales registrados."
                  label="Información sobre evolución de ingresos y gastos"
                />
              </div>
              <p className="text-xs text-slate-500">
                Comparativa mensual actualizada automáticamente con cada nuevo movimiento o cobro
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#1D63ED] inline-block" />
                Ingresos
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#881337] inline-block" />
                Gastos
              </span>
            </div>
          </div>

          <div className="relative grid grid-cols-4 gap-4 items-end h-56 pt-4 border-b border-[#DCE3EE] pb-3">
            <div className="pointer-events-none absolute inset-x-0 top-6 bottom-12 flex flex-col justify-between">
              <div className="border-b border-dashed border-slate-200/80" />
              <div className="border-b border-dashed border-slate-200/80" />
              <div className="border-b border-dashed border-slate-200/80" />
            </div>

            {monthlyData.map((d) => {
              const incHeight = Math.max(6, Math.round((d.ingresos / maxMonthlyVal) * 145));
              const expHeight = Math.max(6, Math.round((d.gastos / maxMonthlyVal) * 145));
              const net = d.ingresos - d.gastos;
              return (
                <div
                  key={d.key}
                  className="relative z-10 flex flex-col items-center gap-2 h-full justify-end"
                >
                  <div className="flex items-end gap-2 h-40">
                    <div
                      title={`Ingresos: ${formatCurrency(d.ingresos)}`}
                      style={{ height: `${incHeight}px` }}
                      className="w-7 sm:w-9 bg-[#1D63ED] hover:bg-[#1550C4] rounded-t-sm transition-colors"
                    />
                    <div
                      title={`Gastos: ${formatCurrency(d.gastos)}`}
                      style={{ height: `${expHeight}px` }}
                      className="w-7 sm:w-9 bg-[#881337] hover:bg-[#6B0F2B] rounded-t-sm transition-colors"
                    />
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-medium text-[#0A192F]">{d.label}</p>
                    <p
                      className={`text-[11px] font-mono tabular-nums font-medium ${
                        net >= 0 ? 'text-[#1D63ED]' : 'text-[#881337]'
                      }`}
                    >
                      {net >= 0 ? '+' : ''}
                      {formatCurrency(net)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-[#DCE3EE] rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#DCE3EE] bg-[#FAFBFD] flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-[#0A192F]">Últimos movimientos</h3>
              <InfoTooltip
                text="Resumen de las últimas transacciones de ingreso y gasto registradas en Gestión Financiera."
                label="Información sobre últimos movimientos"
              />
            </div>
            {canAccess('finanzas') && (
              <button
                type="button"
                onClick={() => onNavigate('finanzas')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1D63ED] hover:text-[#1550C4] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Ver balances</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="divide-y divide-slate-100 flex-1">
            {movements.slice(0, 5).map((mov) => (
              <div key={mov.id} className="px-5 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#0A192F] truncate">{mov.concepto}</p>
                  <p className="text-xs text-slate-500 truncate">
                    {formatDateES(mov.fecha)}
                    <span aria-hidden="true"> · </span>
                    {mov.categoria}
                  </p>
                </div>
                <span
                  className={`text-xs font-mono tabular-nums font-semibold shrink-0 ${
                    mov.tipo === 'Ingreso' ? 'text-[#1D63ED]' : 'text-[#881337]'
                  }`}
                >
                  {mov.tipo === 'Ingreso' ? '+' : '-'}
                  {formatCurrency(mov.importe)}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
