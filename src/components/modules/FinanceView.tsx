import React, { useMemo, useState } from 'react';
import { Download, Filter, Landmark, Plus, RotateCcw, Search } from 'lucide-react';
import { Company, FinancialMovement, GranularPermissions, MovementType } from '../../types/erp';
import { downloadCSV, formatCurrency, formatDateES } from '../../utils/formatters';
import {
  DemoBanner,
  EmptyState,
  InfoTooltip,
  KpiCard,
  ModalDialog,
  SegmentedFilter,
  StatusIndicator,
} from '../ui/Primitives';

interface FinanceViewProps {
  movements: FinancialMovement[];
  companies: Company[];
  permissions: GranularPermissions;
  onAddMovement: (movement: FinancialMovement) => void;
}

export const FinanceView: React.FC<FinanceViewProps> = ({
  movements,
  companies,
  permissions,
  onAddMovement,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'todos' | MovementType>('todos');

  // Draft date inputs + applied date range (Sections 6.1 & 6.2)
  const [draftStartDate, setDraftStartDate] = useState('');
  const [draftEndDate, setDraftEndDate] = useState('');
  const [appliedStartDate, setAppliedStartDate] = useState('');
  const [appliedEndDate, setAppliedEndDate] = useState('');

  const [modalOpen, setModalOpen] = useState(false);

  const [fecha, setFecha] = useState('2026-11-18');
  const [tipo, setTipo] = useState<MovementType>('Ingreso');
  const [categoria, setCategoria] =
    useState<FinancialMovement['categoria']>('Servicios profesionales');
  const [concepto, setConcepto] = useState('');
  const [importe, setImporte] = useState('');
  const [referencia, setReferencia] = useState('');
  const [empresaId, setEmpresaId] = useState('');

  const handleApplyDateFilters = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedStartDate(draftStartDate);
    setAppliedEndDate(draftEndDate);
  };

  const handleClearFilters = () => {
    setSearch('');
    setTypeFilter('todos');
    setDraftStartDate('');
    setDraftEndDate('');
    setAppliedStartDate('');
    setAppliedEndDate('');
  };

  const filtered = useMemo(() => {
    return movements
      .filter((m) => {
        if (typeFilter !== 'todos' && m.tipo !== typeFilter) return false;
        if (appliedStartDate && m.fecha < appliedStartDate) return false;
        if (appliedEndDate && m.fecha > appliedEndDate) return false;

        const q = search.trim().toLowerCase();
        if (!q) return true;
        return (
          m.concepto.toLowerCase().includes(q) ||
          m.categoria.toLowerCase().includes(q) ||
          (m.referencia ?? '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.fecha.localeCompare(a.fecha));
  }, [movements, typeFilter, appliedStartDate, appliedEndDate, search]);

  // Automatic KPI calculation based strictly on filtered records (Section 6.3)
  const ingresos = filtered
    .filter((m) => m.tipo === 'Ingreso')
    .reduce((acc, m) => acc + m.importe, 0);
  const gastos = filtered
    .filter((m) => m.tipo === 'Gasto')
    .reduce((acc, m) => acc + m.importe, 0);
  const balance = ingresos - gastos;

  const expenseCategories = useMemo(() => {
    const map = new Map<string, number>();
    filtered
      .filter((m) => m.tipo === 'Gasto')
      .forEach((m) => {
        map.set(m.categoria, (map.get(m.categoria) ?? 0) + m.importe);
      });
    return Array.from(map.entries())
      .map(([name, total]) => ({
        name,
        total,
        pct: gastos > 0 ? Math.round((total / gastos) * 100) : 0,
      }))
      .sort((a, b) => b.total - a.total);
  }, [filtered, gastos]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!permissions.registrar) return;
    const numericAmount = parseFloat(importe) || 0;
    if (numericAmount <= 0) return;

    const movement: FinancialMovement = {
      id: `mov-${Date.now()}`,
      fecha,
      tipo,
      categoria,
      concepto: concepto.trim(),
      importe: numericAmount,
      referencia: referencia.trim() || undefined,
      empresaId: empresaId || undefined,
    };
    onAddMovement(movement);
    setConcepto('');
    setImporte('');
    setReferencia('');
    setModalOpen(false);
  };

  const handleExport = () => {
    downloadCSV(
      'socrates-espana-balances-usd.csv',
      ['Fecha', 'Referencia', 'Concepto', 'Categoría', 'Tipo', 'Importe (USD)'],
      filtered.map((m) => [
        m.fecha,
        m.referencia ?? '-',
        m.concepto,
        m.categoria,
        m.tipo,
        (m.tipo === 'Ingreso' ? m.importe : -m.importe).toFixed(2),
      ])
    );
  };

  const periodSummaryLabel =
    appliedStartDate || appliedEndDate
      ? `Del ${appliedStartDate || 'inicio'} al ${appliedEndDate || 'hoy'}`
      : 'Todos los períodos registrados';

  return (
    <div className="space-y-5">
      <DemoBanner />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-display font-semibold text-[#0A192F] tracking-tight">
              Gestión financiera y balances (RF_04)
            </h2>
            <InfoTooltip
              text="Filtre simultáneamente por rango de fechas y tipo de movimiento; los totales se recalculan al instante sin alterar los registros base."
              label="Información sobre gestión financiera"
            />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Control de ingresos, gastos y saldo neto del período en dólares (USD).
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#0A192F] bg-white border border-[#DCE3EE] hover:bg-[#F4F6FA] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#1D63ED]" />
            <span>Exportar balance</span>
          </button>
          {permissions.registrar && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1D63ED] hover:bg-[#1550C4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Registrar movimiento</span>
            </button>
          )}
        </div>
      </div>

      {/* Filtros por Fechas y Tipo de Movimiento Simultáneos */}
      <section className="bg-white border border-[#DCE3EE] rounded-xl p-4 space-y-4">
        <form
          onSubmit={handleApplyDateFilters}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end"
        >
          <div className="lg:col-span-3">
            <label htmlFor="fin-start" className="block text-xs font-medium text-slate-600 mb-1">
              Fecha de inicio
            </label>
            <input
              id="fin-start"
              type="date"
              value={draftStartDate}
              onChange={(e) => setDraftStartDate(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#DCE3EE] rounded-lg focus:outline-none focus:border-[#1D63ED]"
            />
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="fin-end" className="block text-xs font-medium text-slate-600 mb-1">
              Fecha de finalización
            </label>
            <input
              id="fin-end"
              type="date"
              value={draftEndDate}
              onChange={(e) => setDraftEndDate(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#DCE3EE] rounded-lg focus:outline-none focus:border-[#1D63ED]"
            />
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="fin-search" className="block text-xs font-medium text-slate-600 mb-1">
              Buscar concepto o referencia
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="fin-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Concepto, categoría, ref..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#DCE3EE] rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>
          </div>

          <div className="lg:col-span-3 flex items-center gap-2">
            <button
              type="submit"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#1D63ED] hover:bg-[#1550C4] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Aplicar filtros</span>
            </button>
            <button
              type="button"
              onClick={handleClearFilters}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-[#F4F6FA] hover:bg-slate-200 border border-[#DCE3EE] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Limpiar filtros</span>
            </button>
          </div>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#DCE3EE]">
          <span className="text-xs text-slate-500">
            Mostrando <strong className="text-[#0A192F]">{filtered.length}</strong> movimiento(s) ·{' '}
            {periodSummaryLabel}
          </span>

          <SegmentedFilter
            value={typeFilter}
            onChange={setTypeFilter}
            options={[
              { value: 'todos', label: 'Todos', count: movements.length },
              {
                value: 'Ingreso',
                label: 'Ingresos',
                count: movements.filter((m) => m.tipo === 'Ingreso').length,
              },
              {
                value: 'Gasto',
                label: 'Gastos',
                count: movements.filter((m) => m.tipo === 'Gasto').length,
              },
            ]}
          />
        </div>
      </section>

      {/* Indicadores Automáticos del Período Filtrado */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard
          featured
          label="Balance del período (USD)"
          value={formatCurrency(balance)}
          sublabel={periodSummaryLabel}
          tooltip="Diferencia neta entre ingresos y gastos dentro de los filtros aplicados."
        />
        <KpiCard
          label="Ingresos filtrados"
          value={formatCurrency(ingresos)}
          sublabel={`${filtered.filter((m) => m.tipo === 'Ingreso').length} asientos de ingreso`}
          tooltip="Suma de ingresos correspondientes a los movimientos visibles."
          tone="nominal"
        />
        <KpiCard
          label="Gastos filtrados"
          value={formatCurrency(gastos)}
          sublabel={`${filtered.filter((m) => m.tipo === 'Gasto').length} asientos de gasto`}
          tooltip="Suma de gastos correspondientes a los movimientos visibles."
          tone="warning"
        />
      </div>

      {expenseCategories.length > 0 && (
        <section className="bg-white border border-[#DCE3EE] rounded-xl p-5">
          <h3 className="text-sm font-semibold text-[#0A192F] mb-3">
            Distribución de gastos por partida (USD)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {expenseCategories.map((cat) => (
              <div key={cat.name} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="text-slate-700 font-medium truncate">{cat.name}</span>
                  <span className="font-mono tabular-nums text-[#881337] font-semibold shrink-0">
                    {cat.pct}%
                  </span>
                </div>
                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#881337] rounded-full"
                    style={{ width: `${cat.pct}%` }}
                  />
                </div>
                <p className="text-[11px] font-mono tabular-nums text-slate-500">
                  {formatCurrency(cat.total)}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Landmark className="w-5 h-5" />}
          title="Sin movimientos para este filtro"
          description="Pruebe limpiando los filtros de fechas o registre un nuevo ingreso o gasto financiero."
          actionLabel="Limpiar filtros"
          onAction={handleClearFilters}
        />
      ) : (
        <div className="bg-white border border-[#DCE3EE] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DCE3EE] bg-[#F4F6FA] text-xs font-medium text-slate-600">
                  <th className="py-3 px-4">Fecha</th>
                  <th className="py-3 px-4">Referencia</th>
                  <th className="py-3 px-4">Concepto y categoría</th>
                  <th className="py-3 px-4">Naturaleza</th>
                  <th className="py-3 px-4 text-right">Importe (USD)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((mov) => (
                  <tr key={mov.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3 px-4 text-xs font-mono text-slate-600 whitespace-nowrap">
                      {formatDateES(mov.fecha)}
                    </td>
                    <td className="py-3 px-4 text-xs font-mono text-slate-700 whitespace-nowrap">
                      {mov.referencia ?? '—'}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#0A192F]">{mov.concepto}</p>
                      <p className="text-xs text-slate-500">{mov.categoria}</p>
                    </td>
                    <td className="py-3 px-4">
                      <StatusIndicator
                        tone={mov.tipo === 'Ingreso' ? 'accent' : 'warning'}
                        label={mov.tipo}
                      />
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                        mov.tipo === 'Ingreso' ? 'text-[#1D63ED]' : 'text-[#881337]'
                      }`}
                    >
                      {mov.tipo === 'Ingreso' ? '+' : '-'}
                      {formatCurrency(mov.importe)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Registrar movimiento financiero (USD)"
        subtitle="El asiento actualizará automáticamente los balances del período correspondiente."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tipo *</label>
              <select
                value={tipo}
                onChange={(e) => setTipo(e.target.value as MovementType)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              >
                <option value="Ingreso">Ingreso</option>
                <option value="Gasto">Gasto</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Fecha *</label>
              <input
                type="date"
                required
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Categoría *</label>
              <select
                value={categoria}
                onChange={(e) =>
                  setCategoria(e.target.value as FinancialMovement['categoria'])
                }
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              >
                <option value="Cobro de facturas">Cobro de facturas</option>
                <option value="Anticipo de proyecto (50%)">Anticipo de proyecto (50%)</option>
                <option value="Saldo de proyecto (50%)">Saldo de proyecto (50%)</option>
                <option value="Servicios profesionales">Servicios profesionales</option>
                <option value="Nóminas y Seguridad Social">Nóminas y Seguridad Social</option>
                <option value="Alquiler e infraestructura">Alquiler e infraestructura</option>
                <option value="Impuestos y tasas">Impuestos y tasas</option>
                <option value="Suministros y software">Suministros y software</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Concepto *</label>
              <input
                type="text"
                required
                value={concepto}
                onChange={(e) => setConcepto(e.target.value)}
                placeholder="Descripción del movimiento contable"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Importe (USD $) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={importe}
                onChange={(e) => setImporte(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Referencia</label>
              <input
                type="text"
                value={referencia}
                onChange={(e) => setReferencia(e.target.value)}
                placeholder="Ej. MOV-DEMO-2026-11"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Empresa asociada (opcional)
              </label>
              <select
                value={empresaId}
                onChange={(e) => setEmpresaId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              >
                <option value="">Sin empresa vinculada</option>
                {companies
                  .filter((c) => !c.eliminado)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.razonSocial}
                    </option>
                  ))}
              </select>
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
              Registrar movimiento
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};
