import React, { useMemo, useState } from 'react';
import { Building2, Edit3, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import { ALL_ECUADOR_CITIES, ECUADOR_PROVINCES } from '../../data/ecuadorCities';
import { Company, GranularPermissions, Invoice } from '../../types/erp';
import { formatCurrency, formatDateES, getComputedInvoiceState } from '../../utils/formatters';
import {
  DemoBanner,
  EmptyState,
  InfoTooltip,
  ModalDialog,
  SegmentedFilter,
  SlideDrawer,
  StatusIndicator,
} from '../ui/Primitives';

interface CompaniesViewProps {
  companies: Company[];
  invoices: Invoice[];
  permissions: GranularPermissions;
  onSaveCompany: (company: Company) => void;
  onSoftDeleteCompany: (companyId: string) => void;
  onRestoreCompany: (companyId: string) => void;
  onCreateInvoiceForCompany: (companyId: string) => void;
}

const EMPTY_FORM: Omit<Company, 'id' | 'fechaRegistro'> = {
  razonSocial: '',
  cif: 'Pendiente (Demo)',
  sector: '',
  contactoPrincipal: 'Pendiente de confirmar',
  email: '',
  telefono: 'Pendiente de confirmar',
  ciudad: 'Quito',
  direccion: 'Pendiente de confirmar',
  estado: 'Activa',
  notas: '',
};

export const CompaniesView: React.FC<CompaniesViewProps> = ({
  companies,
  invoices,
  permissions,
  onSaveCompany,
  onSoftDeleteCompany,
  onRestoreCompany,
  onCreateInvoiceForCompany,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todas' | 'Activa' | 'Inactiva' | 'eliminadas'>('todas');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [companyToDelete, setCompanyToDelete] = useState<Company | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const nonDeleted = useMemo(() => companies.filter((c) => !c.eliminado), [companies]);
  const deletedList = useMemo(() => companies.filter((c) => Boolean(c.eliminado)), [companies]);

  const filtered = useMemo(() => {
    const source = statusFilter === 'eliminadas' ? deletedList : nonDeleted;
    return source.filter((c) => {
      if (statusFilter === 'Activa' && c.estado !== 'Activa') return false;
      if (statusFilter === 'Inactiva' && c.estado !== 'Inactiva') return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        c.razonSocial.toLowerCase().includes(q) ||
        c.cif.toLowerCase().includes(q) ||
        c.ciudad.toLowerCase().includes(q) ||
        c.contactoPrincipal.toLowerCase().includes(q)
      );
    });
  }, [nonDeleted, deletedList, search, statusFilter]);

  const openCreateModal = () => {
    if (!permissions.registrar) return;
    setEditingCompany(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (company: Company) => {
    if (!permissions.editar) return;
    setEditingCompany(company);
    setForm({
      razonSocial: company.razonSocial,
      cif: company.cif,
      sector: company.sector,
      contactoPrincipal: company.contactoPrincipal,
      email: company.email,
      telefono: company.telefono,
      ciudad: company.ciudad,
      direccion: company.direccion,
      estado: company.estado,
      notas: company.notas ?? '',
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const record: Company = {
      id: editingCompany ? editingCompany.id : `emp-${Date.now()}`,
      fechaRegistro: editingCompany ? editingCompany.fechaRegistro : '2026-11-18',
      esDemostracion: editingCompany?.esDemostracion ?? true,
      ...form,
    };
    onSaveCompany(record);
    if (selectedCompany?.id === record.id) {
      setSelectedCompany(record);
    }
    setModalOpen(false);
  };

  const confirmDelete = () => {
    if (!companyToDelete) return;
    onSoftDeleteCompany(companyToDelete.id);
    if (selectedCompany?.id === companyToDelete.id) {
      setSelectedCompany(null);
    }
    setCompanyToDelete(null);
  };

  const companyInvoices = (companyId: string) =>
    invoices.filter((inv) => inv.empresaId === companyId);

  const isLegacyCity = form.ciudad && !ALL_ECUADOR_CITIES.includes(form.ciudad);

  return (
    <div className="space-y-5">
      <DemoBanner />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-display font-semibold text-[#0A192F] tracking-tight">
              Directorio de empresas (RF_01)
            </h2>
            <InfoTooltip
              text="Registro empresarial con ciudades de Ecuador y borrado lógico que conserva el historial de facturas y movimientos."
              label="Información sobre directorio de empresas"
            />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Directorio empresarial de demostración (USD). Los campos desconocidos se mantienen como pendientes o ficticios.
          </p>
        </div>
        {permissions.registrar && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1D63ED] hover:bg-[#1550C4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Registrar empresa</span>
          </button>
        )}
      </div>

      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="relative w-full xl:max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por razón social, RUC/CIF, ciudad o contacto..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#DCE3EE] rounded-lg focus:outline-none focus:border-[#1D63ED] focus:ring-1 focus:ring-[#1D63ED]"
          />
        </div>

        <SegmentedFilter
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'todas', label: 'Vigentes', count: nonDeleted.length },
            {
              value: 'Activa',
              label: 'Activas',
              count: nonDeleted.filter((c) => c.estado === 'Activa').length,
            },
            {
              value: 'Inactiva',
              label: 'Inactivas',
              count: nonDeleted.filter((c) => c.estado === 'Inactiva').length,
            },
            {
              value: 'eliminadas',
              label: 'Eliminadas (histórico)',
              count: deletedList.length,
            },
          ]}
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Building2 className="w-5 h-5" />}
          title="No se encontraron empresas"
          description="Ajuste los criterios de búsqueda o registre una nueva empresa en el directorio."
          actionLabel={permissions.registrar ? 'Registrar empresa' : undefined}
          onAction={permissions.registrar ? openCreateModal : undefined}
        />
      ) : (
        <div className="bg-white border border-[#DCE3EE] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DCE3EE] bg-[#F4F6FA] text-xs font-medium text-slate-600">
                  <th className="py-3 px-4">Razón social</th>
                  <th className="py-3 px-4">RUC / CIF</th>
                  <th className="py-3 px-4">Contacto principal</th>
                  <th className="py-3 px-4">Ciudad (Ecuador)</th>
                  <th className="py-3 px-4 text-right">Facturas (USD)</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((company) => {
                  const linked = companyInvoices(company.id);
                  const pendingSum = linked
                    .filter((i) => i.estado === 'Pendiente')
                    .reduce((s, i) => s + i.total, 0);
                  return (
                    <tr
                      key={company.id}
                      onClick={() => setSelectedCompany(company)}
                      className="hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#0A192F]">{company.razonSocial}</p>
                        <p className="text-xs text-slate-500">{company.sector}</p>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {company.cif}
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-xs font-medium text-[#0A192F]">
                          {company.contactoPrincipal}
                        </p>
                        <p className="text-xs text-slate-500">{company.email}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {company.ciudad}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">
                        <span className="font-medium text-[#0A192F]">{linked.length}</span>
                        {pendingSum > 0 && (
                          <span className="block text-[11px] text-[#B4820A] font-medium">
                            Pdte: {formatCurrency(pendingSum)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <StatusIndicator
                          tone={
                            company.eliminado
                              ? 'neutral'
                              : company.estado === 'Activa'
                                ? 'nominal'
                                : 'neutral'
                          }
                          label={company.eliminado ? 'Eliminada (lógico)' : company.estado}
                        />
                      </td>
                      <td
                        className="py-3 px-4 text-right whitespace-nowrap space-x-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {!company.eliminado ? (
                          <>
                            {permissions.editar && (
                              <button
                                type="button"
                                onClick={() => openEditModal(company)}
                                title="Editar empresa"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1D63ED] hover:bg-[#EBF2FE] rounded-md transition-colors cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Editar</span>
                              </button>
                            )}
                            {permissions.eliminar && (
                              <button
                                type="button"
                                onClick={() => setCompanyToDelete(company)}
                                title="Eliminar empresa (borrado lógico)"
                                aria-label={`Eliminar ${company.razonSocial}`}
                                className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </>
                        ) : (
                          permissions.editar && (
                            <button
                              type="button"
                              onClick={() => onRestoreCompany(company.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1D63ED] hover:bg-[#EBF2FE] rounded-md transition-colors cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Restaurar</span>
                            </button>
                          )
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Drawer de Detalle con Facturas Vinculadas */}
      <SlideDrawer
        open={Boolean(selectedCompany)}
        onClose={() => setSelectedCompany(null)}
        title={selectedCompany?.razonSocial ?? ''}
        subtitle={
          selectedCompany
            ? `RUC/CIF: ${selectedCompany.cif} · Alta ${formatDateES(selectedCompany.fechaRegistro)}`
            : ''
        }
      >
        {selectedCompany && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 text-xs border-b border-[#DCE3EE] pb-5">
              <div>
                <p className="text-slate-500">Sector</p>
                <p className="mt-0.5 font-medium text-[#0A192F]">{selectedCompany.sector}</p>
              </div>
              <div>
                <p className="text-slate-500">Estado</p>
                <div className="mt-0.5">
                  <StatusIndicator
                    tone={
                      selectedCompany.eliminado
                        ? 'neutral'
                        : selectedCompany.estado === 'Activa'
                          ? 'nominal'
                          : 'neutral'
                    }
                    label={
                      selectedCompany.eliminado ? 'Eliminada (histórico)' : selectedCompany.estado
                    }
                  />
                </div>
              </div>
              <div>
                <p className="text-slate-500">Persona de contacto</p>
                <p className="mt-0.5 font-medium text-[#0A192F]">
                  {selectedCompany.contactoPrincipal}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Teléfono</p>
                <p className="mt-0.5 font-mono text-[#0A192F]">{selectedCompany.telefono}</p>
              </div>
              <div>
                <p className="text-slate-500">Ciudad (Ecuador)</p>
                <p className="mt-0.5 font-medium text-[#0A192F]">{selectedCompany.ciudad}</p>
              </div>
              <div>
                <p className="text-slate-500">Correo electrónico</p>
                <p className="mt-0.5 font-medium text-[#0A192F] break-all">
                  {selectedCompany.email}
                </p>
              </div>
              <div className="col-span-2">
                <p className="text-slate-500">Dirección</p>
                <p className="mt-0.5 text-slate-800">{selectedCompany.direccion}</p>
              </div>
              {selectedCompany.notas && (
                <div className="col-span-2">
                  <p className="text-slate-500">Observaciones administrativas</p>
                  <p className="mt-0.5 text-slate-700 leading-relaxed">{selectedCompany.notas}</p>
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-sm font-semibold text-[#0A192F]">
                  Facturas históricas vinculadas ({companyInvoices(selectedCompany.id).length})
                </h3>
                {!selectedCompany.eliminado && permissions.registrar && (
                  <button
                    type="button"
                    onClick={() => {
                      const id = selectedCompany.id;
                      setSelectedCompany(null);
                      onCreateInvoiceForCompany(id);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1D63ED] hover:bg-[#1550C4] rounded-lg transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Nueva factura</span>
                  </button>
                )}
              </div>

              {companyInvoices(selectedCompany.id).length === 0 ? (
                <p className="text-xs text-slate-500 py-4 border border-dashed border-[#DCE3EE] rounded-lg text-center">
                  Esta empresa aún no tiene facturas registradas.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 border border-[#DCE3EE] rounded-lg">
                  {companyInvoices(selectedCompany.id).map((inv) => {
                    const info = getComputedInvoiceState(inv);
                    return (
                      <div key={inv.id} className="p-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-mono font-semibold text-[#0A192F]">
                            {inv.numero}
                          </p>
                          <p className="text-xs text-slate-500 truncate">{inv.concepto}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-xs font-mono tabular-nums font-semibold text-[#0A192F]">
                            {formatCurrency(inv.total)}
                          </p>
                          <StatusIndicator
                            tone={
                              info.state === 'Pagada'
                                ? 'nominal'
                                : info.state === 'Vencida'
                                  ? 'critical'
                                  : 'warning'
                            }
                            label={info.state}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {!selectedCompany.eliminado && permissions.editar && (
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => openEditModal(selectedCompany)}
                  className="px-4 py-2 text-xs font-medium text-[#1D63ED] border border-[#DCE3EE] hover:bg-[#F4F6FA] rounded-lg cursor-pointer"
                >
                  Editar datos de empresa
                </button>
              </div>
            )}
          </div>
        )}
      </SlideDrawer>

      {/* Confirmación de Borrado Lógico */}
      <ModalDialog
        open={Boolean(companyToDelete)}
        onClose={() => setCompanyToDelete(null)}
        title="Confirmar eliminación lógica de empresa"
        subtitle="Esta acción preserva el historial de facturas y movimientos financieros asociados."
        maxWidth="max-w-md"
      >
        {companyToDelete && (
          <div className="space-y-4">
            <p className="text-sm text-slate-700 leading-relaxed">
              ¿Desea retirar del listado activo a la empresa{' '}
              <strong className="text-[#0A192F]">{companyToDelete.razonSocial}</strong>? Sus facturas y asientos contables permanecerán intactos para auditoría.
            </p>
            <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#DCE3EE]">
              <button
                type="button"
                onClick={() => setCompanyToDelete(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer"
              >
                Confirmar eliminación
              </button>
            </div>
          </div>
        )}
      </ModalDialog>

      {/* Modal Crear / Editar Empresa */}
      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingCompany ? 'Actualizar información de empresa' : 'Registrar nueva empresa'}
        subtitle="Seleccione la ciudad de Ecuador por provincia. Los campos sin confirmar pueden mantenerse como pendientes."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Razón social *
              </label>
              <input
                type="text"
                required
                value={form.razonSocial}
                onChange={(e) => setForm({ ...form, razonSocial: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
                placeholder="Nombre comercial o razón social"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">RUC / CIF *</label>
              <input
                type="text"
                required
                value={form.cif}
                onChange={(e) => setForm({ ...form, cif: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
                placeholder="Pendiente (Demo)"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Sector *</label>
              <input
                type="text"
                required
                value={form.sector}
                onChange={(e) => setForm({ ...form, sector: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
                placeholder="Farmacéutico, Industrial..."
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Contacto principal *
              </label>
              <input
                type="text"
                required
                value={form.contactoPrincipal}
                onChange={(e) => setForm({ ...form, contactoPrincipal: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Teléfono *</label>
              <input
                type="text"
                required
                value={form.telefono}
                onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Correo electrónico *
              </label>
              <input
                type="text"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="pendiente-demo@empresa.example"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <div>
              <label htmlFor="company-city-select" className="block text-xs font-medium text-slate-700 mb-1">
                Ciudad (Ecuador por provincia) *
              </label>
              <select
                id="company-city-select"
                required
                value={form.ciudad}
                onChange={(e) => setForm({ ...form, ciudad: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              >
                {isLegacyCity && (
                  <optgroup label="Valor registrado previamente">
                    <option value={form.ciudad}>{form.ciudad}</option>
                  </optgroup>
                )}
                {ECUADOR_PROVINCES.map((group) => (
                  <optgroup key={group.provincia} label={group.provincia}>
                    {group.ciudades.map((city) => (
                      <option key={`${group.provincia}-${city}`} value={city}>
                        {city}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Dirección *</label>
              <input
                type="text"
                required
                value={form.direccion}
                onChange={(e) => setForm({ ...form, direccion: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Estado</label>
              <select
                value={form.estado}
                onChange={(e) =>
                  setForm({ ...form, estado: e.target.value as 'Activa' | 'Inactiva' })
                }
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              >
                <option value="Activa">Activa</option>
                <option value="Inactiva">Inactiva</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Notas</label>
              <textarea
                rows={2}
                value={form.notas}
                onChange={(e) => setForm({ ...form, notas: e.target.value })}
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
              {editingCompany ? 'Guardar cambios' : 'Registrar empresa'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};
