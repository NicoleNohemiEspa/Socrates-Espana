import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, Download, FileText, Plus, Search } from 'lucide-react';
import { Company, GranularPermissions, Invoice } from '../../types/erp';
import {
  ComputedInvoiceState,
  downloadCSV,
  formatCurrency,
  formatDateES,
  getComputedInvoiceState,
} from '../../utils/formatters';
import { BrandLogo } from '../ui/BrandLogo';
import {
  DemoBanner,
  EmptyState,
  InfoTooltip,
  KpiCard,
  ModalDialog,
  SegmentedFilter,
  SlideDrawer,
  StatusIndicator,
} from '../ui/Primitives';

interface BillingViewProps {
  invoices: Invoice[];
  companies: Company[];
  permissions: GranularPermissions;
  preselectedCompanyId?: string | null;
  onClearPreselectedCompany?: () => void;
  onSaveInvoice: (invoice: Invoice) => void;
  onMarkPaid: (invoiceId: string) => void;
}

type FilterTab = 'todas' | 'Vencida' | 'Próxima a vencer' | 'Pendiente' | 'Pagada';

export const BillingView: React.FC<BillingViewProps> = ({
  invoices,
  companies,
  permissions,
  preselectedCompanyId,
  onClearPreselectedCompany,
  onSaveInvoice,
  onMarkPaid,
}) => {
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<FilterTab>('todas');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [formError, setFormError] = useState('');

  const [numero, setNumero] = useState('');
  const [empresaId, setEmpresaId] = useState(companies[0]?.id ?? '');
  const [concepto, setConcepto] = useState('');
  const [fechaEmision, setFechaEmision] = useState('2026-11-18');
  const [fechaVencimiento, setFechaVencimiento] = useState('2026-12-18');
  const [baseImponible, setBaseImponible] = useState('1500');
  const [ivaPorcentaje, setIvaPorcentaje] = useState('15');
  const [metodoPago, setMetodoPago] = useState<Invoice['metodoPago']>('Transferencia bancaria');
  const [estado, setEstado] = useState<'Pendiente' | 'Pagada'>('Pendiente');
  const [proformaDemo, setProformaDemo] = useState('');

  useEffect(() => {
    if (preselectedCompanyId) {
      openCreateModal(preselectedCompanyId);
      onClearPreselectedCompany?.();
    }
  }, [preselectedCompanyId]);

  const enriched = useMemo(
    () =>
      invoices.map((inv) => ({
        invoice: inv,
        computed: getComputedInvoiceState(inv),
        companyName:
          companies.find((c) => c.id === inv.empresaId)?.razonSocial ?? 'Empresa registrada',
      })),
    [invoices, companies]
  );

  const counts: Record<FilterTab, number> = {
    todas: enriched.length,
    Vencida: enriched.filter((e) => e.computed.state === 'Vencida').length,
    'Próxima a vencer': enriched.filter((e) => e.computed.state === 'Próxima a vencer').length,
    Pendiente: enriched.filter((e) => e.computed.state === 'Pendiente').length,
    Pagada: enriched.filter((e) => e.computed.state === 'Pagada').length,
  };

  const filtered = useMemo(() => {
    return enriched
      .filter((item) => {
        if (tab !== 'todas' && item.computed.state !== tab) return false;
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return (
          item.invoice.numero.toLowerCase().includes(q) ||
          item.companyName.toLowerCase().includes(q) ||
          item.invoice.concepto.toLowerCase().includes(q) ||
          (item.invoice.proformaDemo ?? '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.invoice.fechaEmision.localeCompare(a.invoice.fechaEmision));
  }, [enriched, tab, search]);

  const totalCobrado = enriched
    .filter((e) => e.computed.state === 'Pagada')
    .reduce((s, e) => s + e.invoice.total, 0);
  const totalPendiente = enriched
    .filter((e) => e.computed.state !== 'Pagada')
    .reduce((s, e) => s + e.invoice.total, 0);
  const totalVencido = enriched
    .filter((e) => e.computed.state === 'Vencida')
    .reduce((s, e) => s + e.invoice.total, 0);

  const openCreateModal = (initialCompanyId?: string) => {
    if (!permissions.registrar) return;
    setFormError('');
    setEditingInvoice(null);
    const nextNumber = `FAC-DEMO-2026-${String(146 + invoices.length).padStart(4, '0')}`;
    setNumero(nextNumber);
    setEmpresaId(
      initialCompanyId ?? companies.find((c) => !c.eliminado)?.id ?? companies[0]?.id ?? ''
    );
    setConcepto('');
    setFechaEmision('2026-11-18');
    setFechaVencimiento('2026-12-18');
    setBaseImponible('2500');
    setIvaPorcentaje('15');
    setMetodoPago('Transferencia bancaria');
    setEstado('Pendiente');
    setProformaDemo('');
    setModalOpen(true);
  };

  const openEditModal = (inv: Invoice) => {
    if (!permissions.editar) return;
    setFormError('');
    setEditingInvoice(inv);
    setNumero(inv.numero);
    setEmpresaId(inv.empresaId);
    setConcepto(inv.concepto);
    setFechaEmision(inv.fechaEmision);
    setFechaVencimiento(inv.fechaVencimiento);
    setBaseImponible(String(inv.baseImponible));
    setIvaPorcentaje(String(inv.ivaPorcentaje));
    setMetodoPago(inv.metodoPago);
    setEstado(inv.estado);
    setProformaDemo(inv.proformaDemo ?? '');
    setModalOpen(true);
  };

  const calculatedTotal = useMemo(() => {
    const base = parseFloat(baseImponible) || 0;
    const iva = parseFloat(ivaPorcentaje) || 0;
    return Math.round(base * (1 + iva / 100) * 100) / 100;
  }, [baseImponible, ivaPorcentaje]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const normalizedNumero = numero.trim().toUpperCase();
    const duplicate = invoices.some(
      (i) => i.numero.toUpperCase() === normalizedNumero && i.id !== editingInvoice?.id
    );
    if (duplicate) {
      setFormError(
        `Ya existe una factura registrada con el código ${normalizedNumero}. Evite duplicar comprobantes.`
      );
      return;
    }

    const record: Invoice = {
      id: editingInvoice ? editingInvoice.id : `fac-${Date.now()}`,
      numero: normalizedNumero,
      empresaId,
      concepto: concepto.trim(),
      fechaEmision,
      fechaVencimiento,
      baseImponible: parseFloat(baseImponible) || 0,
      ivaPorcentaje: parseFloat(ivaPorcentaje) || 0,
      total: calculatedTotal,
      estado,
      fechaPago:
        estado === 'Pagada'
          ? editingInvoice?.fechaPago ?? '2026-11-18'
          : undefined,
      metodoPago,
      proformaDemo: proformaDemo.trim() || editingInvoice?.proformaDemo,
      proyectoId: editingInvoice?.proyectoId,
      esDemostracion: true,
    };
    onSaveInvoice(record);
    if (selectedInvoice?.id === record.id) {
      setSelectedInvoice(record);
    }
    setModalOpen(false);
  };

  const handleExport = () => {
    downloadCSV(
      'socrates-espana-facturas-usd.csv',
      [
        'Número (Demo)',
        'Empresa',
        'Proforma vinculada',
        'Concepto',
        'Emisión',
        'Vencimiento',
        'Base (USD)',
        'IVA (%)',
        'Total (USD)',
        'Estado',
      ],
      filtered.map((item) => [
        item.invoice.numero,
        item.companyName,
        item.invoice.proformaDemo ?? '—',
        item.invoice.concepto,
        item.invoice.fechaEmision,
        item.invoice.fechaVencimiento,
        item.invoice.baseImponible.toFixed(2),
        item.invoice.ivaPorcentaje,
        item.invoice.total.toFixed(2),
        item.computed.state,
      ])
    );
  };

  const stateToTone = (s: ComputedInvoiceState) => {
    if (s === 'Pagada') return 'nominal';
    if (s === 'Vencida') return 'critical';
    if (s === 'Próxima a vencer') return 'warning';
    return 'neutral';
  };

  const urgentCount = counts.Vencida + counts['Próxima a vencer'];

  return (
    <div className="space-y-5">
      <DemoBanner />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-display font-semibold text-[#0A192F] tracking-tight">
              Facturación y control de vencimientos (RF_02 · RF_03)
            </h2>
            <InfoTooltip
              text="Registro de documentos demostrativos en dólares con validación contra duplicados y seguimiento de vencimientos."
              label="Información sobre facturación"
            />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Registro en USD ($), cálculo de impuestos, alertas de seguimiento y prevención de cobros duplicados.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#0A192F] bg-white border border-[#DCE3EE] hover:bg-[#F4F6FA] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#1D63ED]" />
            <span>Exportar CSV</span>
          </button>
          {permissions.registrar && (
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1D63ED] hover:bg-[#1550C4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Emitir factura</span>
            </button>
          )}
        </div>
      </div>

      {/* Alerta de seguimiento de vencimientos */}
      {urgentCount > 0 && (
        <div className="bg-[#FEF9E7] border border-[#E5C158] rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-[#6B4E06]">
            <AlertTriangle className="w-4 h-4 text-[#B4820A] shrink-0" />
            <span>
              Seguimiento prioritario: <strong>{counts.Vencida}</strong> factura(s) vencida(s) y{' '}
              <strong>{counts['Próxima a vencer']}</strong> próxima(s) a vencer dentro de 15 días.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setTab(counts.Vencida > 0 ? 'Vencida' : 'Próxima a vencer')}
            className="px-3 py-1.5 text-xs font-medium text-[#0A192F] bg-white border border-[#E5C158] hover:bg-[#FFFDF5] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            Revisar urgentes
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard
          featured
          label="Total pendiente de cobro (USD)"
          value={formatCurrency(totalPendiente)}
          sublabel={`${counts.Vencida + counts['Próxima a vencer'] + counts.Pendiente} facturas abiertas`}
          tooltip="Suma total de las facturas cuyo pago aún no ha sido registrado."
        />
        <KpiCard
          label="Importe vencido"
          value={formatCurrency(totalVencido)}
          sublabel={`${counts.Vencida} facturas fuera de plazo`}
          tooltip="Facturas cuya fecha de vencimiento ya fue superada sin cobro."
          tone={counts.Vencida > 0 ? 'critical' : 'nominal'}
        />
        <KpiCard
          label="Total cobrado"
          value={formatCurrency(totalCobrado)}
          sublabel={`${counts.Pagada} facturas liquidadas`}
          tooltip="Total ingresado por facturas marcadas como pagadas."
          tone="nominal"
        />
      </div>

      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="relative w-full xl:max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar factura, proforma, empresa..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#DCE3EE] rounded-lg focus:outline-none focus:border-[#1D63ED]"
          />
        </div>

        <SegmentedFilter
          value={tab}
          onChange={setTab}
          options={[
            { value: 'todas', label: 'Todas', count: counts.todas },
            { value: 'Vencida', label: 'Vencidas', count: counts.Vencida },
            { value: 'Próxima a vencer', label: 'Próximas', count: counts['Próxima a vencer'] },
            { value: 'Pendiente', label: 'Pendientes', count: counts.Pendiente },
            { value: 'Pagada', label: 'Pagadas', count: counts.Pagada },
          ]}
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<FileText className="w-5 h-5" />}
          title="No hay facturas en esta vista"
          description="Cambie el filtro de estado o emita una nueva factura para comenzar su seguimiento."
          actionLabel={permissions.registrar ? 'Emitir factura' : undefined}
          onAction={permissions.registrar ? () => openCreateModal() : undefined}
        />
      ) : (
        <div className="bg-white border border-[#DCE3EE] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DCE3EE] bg-[#F4F6FA] text-xs font-medium text-slate-600">
                  <th className="py-3 px-4">N.º Factura (Demo)</th>
                  <th className="py-3 px-4">Empresa / Concepto</th>
                  <th className="py-3 px-4">Emisión</th>
                  <th className="py-3 px-4">Vencimiento</th>
                  <th className="py-3 px-4 text-right">Total (USD)</th>
                  <th className="py-3 px-4">Estado de plazo</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map(({ invoice, computed, companyName }) => (
                  <tr
                    key={invoice.id}
                    onClick={() => setSelectedInvoice(invoice)}
                    className="hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-mono text-xs font-semibold text-[#0A192F] block">
                        {invoice.numero}
                      </span>
                      {invoice.proformaDemo && (
                        <span className="font-mono text-[11px] text-[#1D63ED]">
                          {invoice.proformaDemo}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <p className="font-medium text-[#0A192F] truncate">{companyName}</p>
                      <p className="text-xs text-slate-500 truncate">{invoice.concepto}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 font-mono whitespace-nowrap">
                      {formatDateES(invoice.fechaEmision)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-800 font-mono whitespace-nowrap">
                      {formatDateES(invoice.fechaVencimiento)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#0A192F] whitespace-nowrap">
                      {formatCurrency(invoice.total)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusIndicator
                        tone={stateToTone(computed.state)}
                        label={computed.state}
                        detail={computed.state !== 'Pagada' ? computed.label : undefined}
                      />
                    </td>
                    <td
                      className="py-3 px-4 text-right whitespace-nowrap space-x-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {invoice.estado === 'Pendiente' && permissions.editar && (
                        <button
                          type="button"
                          onClick={() => onMarkPaid(invoice.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1D63ED] bg-[#EBF2FE] hover:bg-[#DCE8FD] rounded-md transition-colors cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Registrar cobro</span>
                        </button>
                      )}
                      {permissions.editar && (
                        <button
                          type="button"
                          onClick={() => openEditModal(invoice)}
                          className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-[#0A192F] hover:bg-slate-100 rounded-md cursor-pointer"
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

      {/* Drawer con Encabezado Administrativo y Logotipo Oficial */}
      <SlideDrawer
        open={Boolean(selectedInvoice)}
        onClose={() => setSelectedInvoice(null)}
        title={selectedInvoice?.numero ?? ''}
        subtitle={
          selectedInvoice
            ? companies.find((c) => c.id === selectedInvoice.empresaId)?.razonSocial
            : ''
        }
      >
        {selectedInvoice && (
          <div className="space-y-5 text-sm">
            <div className="flex items-center justify-between gap-3 p-3.5 bg-socrates-hero text-white rounded-lg border border-[#881337]/40">
              <div className="flex items-center gap-3">
                <BrandLogo size="sm" />
                <div>
                  <p className="text-xs font-semibold">Sócrates España</p>
                  <p className="text-[11px] text-[#EAB308]">
                    Comprobante de demostración administrativa
                  </p>
                </div>
              </div>
              <span className="font-mono text-xs text-slate-200">{selectedInvoice.numero}</span>
            </div>

            <div className="p-4 bg-[#F4F6FA] border border-[#DCE3EE] rounded-lg flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">Importe total (USD · IVA incl.)</p>
                <p className="mt-1 text-2xl font-mono tabular-nums font-semibold text-[#0A192F]">
                  {formatCurrency(selectedInvoice.total)}
                </p>
              </div>
              <StatusIndicator
                tone={stateToTone(getComputedInvoiceState(selectedInvoice).state)}
                label={getComputedInvoiceState(selectedInvoice).state}
              />
            </div>

            <dl className="grid grid-cols-2 gap-4 text-xs border-b border-[#DCE3EE] pb-5">
              <div className="col-span-2">
                <dt className="text-slate-500">Concepto</dt>
                <dd className="mt-0.5 font-medium text-[#0A192F]">{selectedInvoice.concepto}</dd>
              </div>
              {selectedInvoice.proformaDemo && (
                <div className="col-span-2">
                  <dt className="text-slate-500">Proforma demostrativa vinculada</dt>
                  <dd className="mt-0.5 font-mono text-[#1D63ED]">
                    {selectedInvoice.proformaDemo}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-slate-500">Fecha de emisión</dt>
                <dd className="mt-0.5 font-mono text-[#0A192F]">
                  {formatDateES(selectedInvoice.fechaEmision)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Fecha de vencimiento</dt>
                <dd className="mt-0.5 font-mono text-[#0A192F]">
                  {formatDateES(selectedInvoice.fechaVencimiento)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Base imponible (USD)</dt>
                <dd className="mt-0.5 font-mono tabular-nums text-[#0A192F]">
                  {formatCurrency(selectedInvoice.baseImponible)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">IVA ({selectedInvoice.ivaPorcentaje}%)</dt>
                <dd className="mt-0.5 font-mono tabular-nums text-[#0A192F]">
                  {formatCurrency(selectedInvoice.total - selectedInvoice.baseImponible)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Método de pago</dt>
                <dd className="mt-0.5 text-[#0A192F]">{selectedInvoice.metodoPago}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Situación</dt>
                <dd className="mt-0.5 text-[#0A192F]">
                  {getComputedInvoiceState(selectedInvoice).label}
                </dd>
              </div>
            </dl>

            <div className="flex items-center justify-end gap-3">
              {permissions.editar && (
                <button
                  type="button"
                  onClick={() => {
                    const inv = selectedInvoice;
                    setSelectedInvoice(null);
                    openEditModal(inv);
                  }}
                  className="px-4 py-2 text-xs font-medium text-[#1D63ED] border border-[#DCE3EE] hover:bg-[#F4F6FA] rounded-lg cursor-pointer"
                >
                  Editar factura
                </button>
              )}
              {selectedInvoice.estado === 'Pendiente' && permissions.editar && (
                <button
                  type="button"
                  onClick={() => {
                    onMarkPaid(selectedInvoice.id);
                    setSelectedInvoice(null);
                  }}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#1D63ED] hover:bg-[#1550C4] rounded-lg cursor-pointer"
                >
                  Registrar cobro y abonar a finanzas
                </button>
              )}
            </div>
          </div>
        )}
      </SlideDrawer>

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingInvoice ? `Editar ${editingInvoice.numero}` : 'Emitir factura demostrativa (USD)'}
        subtitle="Utilice identificadores de demostración (FAC-DEMO-...) para no confundir con documentos tributarios reales."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Código de factura (Demo) *
              </label>
              <input
                type="text"
                required
                value={numero}
                onChange={(e) => setNumero(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Empresa *</label>
              <select
                required
                value={empresaId}
                onChange={(e) => setEmpresaId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              >
                {companies
                  .filter((c) => !c.eliminado || c.id === empresaId)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.razonSocial}
                    </option>
                  ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Concepto *</label>
              <input
                type="text"
                required
                value={concepto}
                onChange={(e) => setConcepto(e.target.value)}
                placeholder="Descripción del servicio o trabajo facturado"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Fecha de emisión *
              </label>
              <input
                type="date"
                required
                value={fechaEmision}
                onChange={(e) => setFechaEmision(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Fecha de vencimiento *
              </label>
              <input
                type="date"
                required
                value={fechaVencimiento}
                onChange={(e) => setFechaVencimiento(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Base imponible (USD $) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={baseImponible}
                onChange={(e) => setBaseImponible(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">IVA (%) *</label>
              <select
                value={ivaPorcentaje}
                onChange={(e) => setIvaPorcentaje(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              >
                <option value="15">15% (Tarifa general)</option>
                <option value="21">21%</option>
                <option value="12">12%</option>
                <option value="0">0% (Exento)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Método de pago
              </label>
              <select
                value={metodoPago}
                onChange={(e) => setMetodoPago(e.target.value as Invoice['metodoPago'])}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              >
                <option value="Transferencia bancaria">Transferencia bancaria</option>
                <option value="Domiciliación bancaria">Domiciliación bancaria</option>
                <option value="Confirming">Confirming</option>
                <option value="Tarjeta corporativa">Tarjeta corporativa</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Proforma vinculada (opcional)
              </label>
              <input
                type="text"
                value={proformaDemo}
                onChange={(e) => setProformaDemo(e.target.value)}
                placeholder="PRO-DEMO-2026-001"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Estado</label>
              <select
                value={estado}
                onChange={(e) => setEstado(e.target.value as 'Pendiente' | 'Pagada')}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              >
                <option value="Pendiente">Pendiente</option>
                <option value="Pagada">Pagada</option>
              </select>
            </div>
          </div>

          {formError && (
            <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {formError}
            </div>
          )}

          <div className="p-3 bg-[#F4F6FA] border border-[#DCE3EE] rounded-lg flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600">
              Total calculado en USD (IVA incl.)
            </span>
            <span className="text-base font-mono tabular-nums font-semibold text-[#0A192F]">
              {formatCurrency(calculatedTotal)}
            </span>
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
              {editingInvoice ? 'Guardar cambios' : 'Registrar factura'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};
