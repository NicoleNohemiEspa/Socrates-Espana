import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  Eye,
  Plus,
  Search,
  Wrench,
} from 'lucide-react';
import {
  Company,
  GranularPermissions,
  IndustrialServiceCategory,
  ProjectPaymentMode,
  WorkProject,
} from '../../types/erp';
import { formatCurrency, formatDateES, REFERENCE_DATE_ISO } from '../../utils/formatters';
import { BrandLogo } from '../ui/BrandLogo';
import {
  DemoBanner,
  EmptyState,
  InfoTooltip,
  KpiCard,
  ModalDialog,
  StatusIndicator,
} from '../ui/Primitives';

interface ProjectsViewProps {
  projects: WorkProject[];
  companies: Company[];
  permissions: GranularPermissions;
  onSaveProject: (project: WorkProject) => void;
  onRegisterProjectPayment: (
    projectId: string,
    stage: 'anticipo' | 'saldo' | 'total'
  ) => void;
}

const SERVICE_CATALOG: IndustrialServiceCategory[] = [
  'Mantenimiento industrial',
  'Trabajos eléctricos',
  'Soldadura',
  'Pintura epóxica',
  'Mantenimiento de motores',
  'Grupos generadores',
  'Bombas de pozo profundo',
  'Cabezales de bombeo',
  'Anclaje de riego',
  'Drenajes',
];

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  projects,
  companies,
  permissions,
  onSaveProject,
  onRegisterProjectPayment,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'todas' | IndustrialServiceCategory>('todas');
  const [companyFilter, setCompanyFilter] = useState<string>('todas');
  const [previewProject, setPreviewProject] = useState<WorkProject | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Form state
  const [empresaId, setEmpresaId] = useState(companies.find((c) => !c.eliminado)?.id ?? '');
  const [titulo, setTitulo] = useState('');
  const [categoriaServicio, setCategoriaServicio] =
    useState<IndustrialServiceCategory>('Mantenimiento industrial');
  const [descripcion, setDescripcion] = useState('');
  const [detallesTexto, setDetallesTexto] = useState('');
  const [garantia, setGarantia] = useState('Garantía de 1 año (Demo)');
  const [durabilidad, setDurabilidad] = useState('');
  const [presupuestoTexto, setPresupuestoTexto] = useState('2800');
  const [modalidadPago, setModalidadPago] = useState<ProjectPaymentMode>(
    '50% inicio / 50% finalizar'
  );

  const getCompanyName = (project: WorkProject) => {
    const found = companies.find((c) => c.id === project.empresaId);
    return found ? found.razonSocial : project.empresaNombreFallback ?? 'Empresa demostrativa';
  };

  const filtered = useMemo(() => {
    return projects.filter((p) => {
      if (categoryFilter !== 'todas' && p.categoriaServicio !== categoryFilter) return false;
      if (companyFilter !== 'todas' && p.empresaId !== companyFilter) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        p.titulo.toLowerCase().includes(q) ||
        p.descripcion.toLowerCase().includes(q) ||
        p.proformaDemoNumero.toLowerCase().includes(q) ||
        getCompanyName(p).toLowerCase().includes(q)
      );
    });
  }, [projects, categoryFilter, companyFilter, search, companies]);

  const totalPresupuestadoDemo = projects.reduce((s, p) => s + (p.presupuestoDemo ?? 0), 0);
  const totalPendienteSaldo = projects.reduce((s, p) => s + p.saldoPendienteDemo, 0);
  const pendingConfirmCount = projects.filter(
    (p) => p.estadoPago === 'Pendiente de confirmar'
  ).length;

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!permissions.registrar) return;

    const isPendingQuote = modalidadPago === 'Pendiente de confirmar';
    const numericBudget = isPendingQuote ? null : parseFloat(presupuestoTexto) || 0;
    const ivaPct = 15;
    const impuestosDemo =
      numericBudget !== null ? Math.round(numericBudget * (ivaPct / 100) * 100) / 100 : null;
    const totalDemo =
      numericBudget !== null && impuestosDemo !== null
        ? Math.round((numericBudget + impuestosDemo) * 100) / 100
        : null;
    const anticipo =
      numericBudget !== null && modalidadPago === '50% inicio / 50% finalizar'
        ? Math.round(numericBudget * 0.5 * 100) / 100
        : 0;

    const newProject: WorkProject = {
      id: `pry-${Date.now()}`,
      empresaId,
      titulo: titulo.trim(),
      categoriaServicio,
      descripcion: descripcion.trim(),
      detallesTecnicos: detallesTexto
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      garantia: garantia.trim() || 'Por definir en acta técnica',
      durabilidad: durabilidad.trim() || undefined,
      notasCondiciones:
        'Presupuesto de demostración. No corresponde a una cotización aprobada real.',
      fecha: REFERENCE_DATE_ISO,
      presupuestoDemo: numericBudget,
      ivaPorcentaje: ivaPct,
      impuestosDemo,
      totalDemo,
      modalidadPago,
      anticipoDemo: anticipo,
      saldoPendienteDemo: numericBudget ?? 0,
      estadoPago: isPendingQuote ? 'Pendiente de confirmar' : 'Pendiente',
      proformaDemoNumero: `PRO-DEMO-2026-${String(projects.length + 1).padStart(3, '0')}`,
      esDemostracion: true,
    };

    onSaveProject(newProject);
    setTitulo('');
    setDescripcion('');
    setDetallesTexto('');
    setModalOpen(false);
  };

  const paymentTone = (state: WorkProject['estadoPago']) => {
    if (state === 'Pagado') return 'nominal' as const;
    if (state === 'Anticipo pagado (50%)') return 'accent' as const;
    if (state === 'Pendiente') return 'warning' as const;
    return 'neutral' as const;
  };

  return (
    <div className="space-y-5">
      <DemoBanner />

      <div className="bg-[#EBF2FE] border border-[#1D63ED]/30 rounded-xl px-4 py-3 flex items-start gap-2.5 text-xs text-[#0A192F]">
        <AlertTriangle className="w-4 h-4 text-[#1D63ED] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Módulo demostrativo de trabajos industriales y proformas:</strong> Los valores presentados son presupuestos simulados para demostración académica (incluyendo modalidad <strong>50% inicio / 50% finalizar</strong>) y los trabajos pendientes mantienen su importe como <em>Pendiente de confirmar</em>.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-display font-semibold text-[#0A192F] tracking-tight">
              Trabajos industriales y presupuestos demostrativos
            </h2>
            <InfoTooltip
              text="Vincula trabajos técnicos con empresas, proformas demo (PRO-DEMO-*), facturas demo y anticipos 50/50 sin duplicar ingresos."
              label="Información sobre trabajos y presupuestos"
            />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Catálogo de servicios industriales de Sócrates España, seguimiento de obra y control de anticipos en USD.
          </p>
        </div>

        {permissions.registrar && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1D63ED] hover:bg-[#1550C4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo trabajo demo</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard
          featured
          label="Presupuesto demo acumulado (USD)"
          value={formatCurrency(totalPresupuestadoDemo)}
          sublabel={`${projects.length} proyectos registrados (${pendingConfirmCount} por confirmar)`}
          tooltip="Suma de los presupuestos base simulados con importe confirmado para demostración."
        />
        <KpiCard
          label="Saldo pendiente de trabajos (USD)"
          value={formatCurrency(totalPendienteSaldo)}
          sublabel="Controlado por anticipo (50%) y saldo final (50%)"
          tooltip="Monto restante por cobrar en proyectos según los pagos registrados."
          tone={totalPendienteSaldo > 0 ? 'warning' : 'nominal'}
        />
        <KpiCard
          label="Especialidades técnicas activas"
          value={String(SERVICE_CATALOG.length)}
          sublabel="Mantenimiento, eléctrico, soldadura, bombas y drenajes"
          tone="default"
        />
      </div>

      {/* Catálogo de servicios industriales */}
      <section className="bg-white border border-[#DCE3EE] rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-[#0A192F] uppercase tracking-wider flex items-center gap-1.5">
            <Wrench className="w-3.5 h-3.5 text-[#1D63ED]" />
            <span>Catálogo de servicios industriales (filtrar por especialidad)</span>
          </h3>
          {categoryFilter !== 'todas' && (
            <button
              type="button"
              onClick={() => setCategoryFilter('todas')}
              className="text-xs text-[#1D63ED] hover:underline cursor-pointer"
            >
              Ver todas
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SERVICE_CATALOG.map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(active ? 'todas' : cat)}
                className={`px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#0A192F] text-white border-[#0A192F]'
                    : 'bg-[#F4F6FA] text-slate-700 border-[#DCE3EE] hover:border-[#1D63ED]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#DCE3EE]">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar trabajo, proforma o empresa..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#DCE3EE] rounded-lg focus:outline-none focus:border-[#1D63ED]"
            />
          </div>
          <select
            value={companyFilter}
            onChange={(e) => setCompanyFilter(e.target.value)}
            aria-label="Filtrar por empresa"
            className="px-3 py-2 text-sm bg-white border border-[#DCE3EE] rounded-lg focus:outline-none focus:border-[#1D63ED]"
          >
            <option value="todas">Todas las empresas</option>
            {companies
              .filter((c) => !c.eliminado)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.razonSocial}
                </option>
              ))}
          </select>
        </div>
      </section>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Briefcase className="w-5 h-5" />}
          title="Sin proyectos para este filtro"
          description="Seleccione otra categoría del catálogo industrial o registre un nuevo trabajo demostrativo."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filtered.map((project) => {
            const companyName = getCompanyName(project);
            const canPayAnticipo =
              permissions.editar &&
              project.modalidadPago === '50% inicio / 50% finalizar' &&
              project.estadoPago === 'Pendiente' &&
              (project.presupuestoDemo ?? 0) > 0;
            const canPaySaldo =
              permissions.editar &&
              project.modalidadPago === '50% inicio / 50% finalizar' &&
              project.estadoPago === 'Anticipo pagado (50%)';
            const canPayTotal =
              permissions.editar &&
              project.modalidadPago === '100% contra entrega' &&
              project.estadoPago === 'Pendiente' &&
              (project.presupuestoDemo ?? 0) > 0;

            return (
              <article
                key={project.id}
                className="bg-white border border-[#DCE3EE] rounded-xl p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-[#1D63ED]">
                          {project.proformaDemoNumero}
                        </span>
                        {project.facturaDemoNumero && (
                          <span className="font-mono text-slate-500">
                            · {project.facturaDemoNumero}
                          </span>
                        )}
                        <span className="text-slate-400">· {formatDateES(project.fecha)}</span>
                      </div>
                      <h3 className="mt-1 text-base font-semibold text-[#0A192F]">
                        {project.titulo}
                      </h3>
                      <p className="text-xs font-medium text-[#B4820A]">
                        {companyName} · {project.categoriaServicio}
                      </p>
                    </div>
                    <StatusIndicator
                      tone={paymentTone(project.estadoPago)}
                      label={project.estadoPago}
                    />
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">{project.descripcion}</p>

                  {project.detallesTecnicos.length > 0 && (
                    <ul className="space-y-1 text-xs text-slate-700 bg-[#F4F6FA] border border-[#DCE3EE] rounded-lg p-3">
                      {project.detallesTecnicos.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-[#1D63ED] font-bold">•</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                    <div>
                      <span className="text-slate-500 block">Garantía / Condición</span>
                      <span className="font-medium text-[#0A192F]">{project.garantia}</span>
                      {project.durabilidad && (
                        <span className="block text-[11px] text-slate-500 mt-0.5">
                          {project.durabilidad}
                        </span>
                      )}
                    </div>
                    <div>
                      <span className="text-slate-500 block">Modalidad de pago</span>
                      <span className="font-medium text-[#0A192F]">{project.modalidadPago}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#DCE3EE] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] text-slate-500 block">
                        Presupuesto demostrativo (base USD)
                      </span>
                      <span className="text-lg font-mono tabular-nums font-semibold text-[#0A192F]">
                        {project.presupuestoDemo !== null
                          ? formatCurrency(project.presupuestoDemo)
                          : 'Pendiente de confirmar'}
                      </span>
                      {project.modalidadPago === '50% inicio / 50% finalizar' &&
                        project.presupuestoDemo !== null && (
                          <span className="block text-[11px] font-mono text-slate-500">
                            Anticipo 50%: {formatCurrency(project.anticipoDemo)} · Saldo:{' '}
                            {formatCurrency(project.saldoPendienteDemo)}
                          </span>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewProject(project)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0A192F] bg-[#F4F6FA] hover:bg-slate-200 border border-[#DCE3EE] rounded-lg cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#1D63ED]" />
                        <span>Ver proforma</span>
                      </button>

                      {canPayAnticipo && (
                        <button
                          type="button"
                          onClick={() => onRegisterProjectPayment(project.id, 'anticipo')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1D63ED] hover:bg-[#1550C4] rounded-lg cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Registrar anticipo (50%)</span>
                        </button>
                      )}

                      {canPaySaldo && (
                        <button
                          type="button"
                          onClick={() => onRegisterProjectPayment(project.id, 'saldo')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Registrar saldo (50%)</span>
                        </button>
                      )}

                      {canPayTotal && (
                        <button
                          type="button"
                          onClick={() => onRegisterProjectPayment(project.id, 'total')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1D63ED] hover:bg-[#1550C4] rounded-lg cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Registrar cobro</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal Vista Previa Proforma Demostrativa con Logotipo Oficial */}
      <ModalDialog
        open={Boolean(previewProject)}
        onClose={() => setPreviewProject(null)}
        title={previewProject ? `Proforma ${previewProject.proformaDemoNumero}` : ''}
        subtitle="Documento administrativo demostrativo — No válido como comprobante tributario"
        maxWidth="max-w-2xl"
      >
        {previewProject && (
          <div className="space-y-5 text-xs">
            <div className="flex items-center justify-between gap-3 p-4 bg-socrates-hero text-white rounded-lg border border-[#881337]/40">
              <div className="flex items-center gap-3">
                <BrandLogo size="sm" />
                <div>
                  <p className="text-sm font-semibold">Sócrates España</p>
                  <p className="text-[11px] text-[#EAB308]">
                    PROFORMA DEMOSTRATIVA — SIN VALIDEZ TRIBUTARIA
                  </p>
                </div>
              </div>
              <div className="text-right font-mono">
                <p className="font-semibold">{previewProject.proformaDemoNumero}</p>
                <p className="text-slate-200">{formatDateES(previewProject.fecha)}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 bg-[#F4F6FA] border border-[#DCE3EE] rounded-lg p-4">
              <div>
                <p className="text-slate-500">Cliente / Empresa</p>
                <p className="font-semibold text-[#0A192F] mt-0.5">
                  {getCompanyName(previewProject)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Especialidad</p>
                <p className="font-semibold text-[#0A192F] mt-0.5">
                  {previewProject.categoriaServicio}
                </p>
              </div>
              <div className="col-span-2">
                <p className="text-slate-500">Trabajo</p>
                <p className="font-semibold text-[#0A192F] mt-0.5">{previewProject.titulo}</p>
                <p className="text-slate-600 mt-1">{previewProject.descripcion}</p>
              </div>
            </div>

            <div className="border border-[#DCE3EE] rounded-lg p-4 space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-600">Presupuesto base demostrativo (USD):</span>
                <span className="font-mono tabular-nums font-semibold text-[#0A192F]">
                  {previewProject.presupuestoDemo !== null
                    ? formatCurrency(previewProject.presupuestoDemo)
                    : 'Pendiente de confirmar'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">
                  IVA referencial ({previewProject.ivaPorcentaje}%):
                </span>
                <span className="font-mono tabular-nums text-[#0A192F]">
                  {previewProject.impuestosDemo !== null
                    ? formatCurrency(previewProject.impuestosDemo)
                    : 'Pendiente de confirmar'}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#DCE3EE] text-sm">
                <span className="font-semibold text-[#0A192F]">Total referencial (USD):</span>
                <span className="font-mono tabular-nums font-semibold text-[#1D63ED]">
                  {previewProject.totalDemo !== null
                    ? formatCurrency(previewProject.totalDemo)
                    : 'Pendiente de confirmar'}
                </span>
              </div>
            </div>

            {previewProject.notasCondiciones && (
              <p className="text-slate-500 italic">{previewProject.notasCondiciones}</p>
            )}
          </div>
        )}
      </ModalDialog>

      {/* Modal Nuevo Trabajo Demo */}
      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Registrar trabajo demostrativo"
        subtitle="Todos los presupuestos registrados aquí corresponden a ejercicios académicos de demostración."
      >
        <form onSubmit={handleCreateProject} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Empresa *</label>
              <select
                required
                value={empresaId}
                onChange={(e) => setEmpresaId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              >
                {companies
                  .filter((c) => !c.eliminado)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.razonSocial}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Especialidad industrial *
              </label>
              <select
                value={categoriaServicio}
                onChange={(e) =>
                  setCategoriaServicio(e.target.value as IndustrialServiceCategory)
                }
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              >
                {SERVICE_CATALOG.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Título del trabajo *
              </label>
              <input
                type="text"
                required
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Ej. Mantenimiento de bomba de pozo profundo"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Descripción técnica *
              </label>
              <textarea
                rows={2}
                required
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alcance técnico (una línea por ítem)
              </label>
              <textarea
                rows={2}
                value={detallesTexto}
                onChange={(e) => setDetallesTexto(e.target.value)}
                placeholder="Inspección inicial&#10;Reemplazo de sellos&#10;Pruebas hidráulicas"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Modalidad de pago
              </label>
              <select
                value={modalidadPago}
                onChange={(e) => setModalidadPago(e.target.value as ProjectPaymentMode)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              >
                <option value="50% inicio / 50% finalizar">50% inicio / 50% finalizar</option>
                <option value="100% contra entrega">100% contra entrega</option>
                <option value="Pendiente de confirmar">Pendiente de confirmar</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Presupuesto base demo (USD $)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                disabled={modalidadPago === 'Pendiente de confirmar'}
                value={modalidadPago === 'Pendiente de confirmar' ? '' : presupuestoTexto}
                onChange={(e) => setPresupuestoTexto(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED] disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Garantía</label>
              <input
                type="text"
                value={garantia}
                onChange={(e) => setGarantia(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Durabilidad / Plazo
              </label>
              <input
                type="text"
                value={durabilidad}
                onChange={(e) => setDurabilidad(e.target.value)}
                placeholder="Ej. 15 días de ejecución"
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
              Guardar trabajo demo
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};
