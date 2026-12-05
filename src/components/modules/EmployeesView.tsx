import React, { useMemo, useState } from 'react';
import { Edit3, Plus, RotateCcw, Search, Trash2, Users } from 'lucide-react';
import { Contract, ContractType, Employee, GranularPermissions } from '../../types/erp';
import {
  formatCurrency,
  formatDateES,
  getContractStatusInfo,
  getInitials,
  isContractExpiringSoon,
  REFERENCE_DATE_ISO,
} from '../../utils/formatters';
import {
  DemoBanner,
  EmptyState,
  InfoTooltip,
  ModalDialog,
  SegmentedFilter,
  SlideDrawer,
  StatusIndicator,
} from '../ui/Primitives';

interface EmployeesViewProps {
  employees: Employee[];
  contracts: Contract[];
  permissions: GranularPermissions;
  onSaveEmployee: (employee: Employee) => void;
  onSoftDeleteEmployee: (employeeId: string) => void;
  onRestoreEmployee: (employeeId: string) => void;
  onCreateContractForEmployee: (employeeId: string) => void;
}

const EMPTY_EMP: Omit<Employee, 'id'> = {
  nombre: '',
  apellidos: '',
  dni: '',
  puesto: '',
  departamento: 'Administración',
  email: '',
  telefono: '',
  fechaAlta: REFERENCE_DATE_ISO,
  estado: 'Activo',
};

export const EmployeesView: React.FC<EmployeesViewProps> = ({
  employees,
  contracts,
  permissions,
  onSaveEmployee,
  onSoftDeleteEmployee,
  onRestoreEmployee,
  onCreateContractForEmployee,
}) => {
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState<string>('todos');
  const [cargoFilter, setCargoFilter] = useState<string>('todos');
  const [contractTypeFilter, setContractTypeFilter] = useState<'todos' | ContractType>('todos');
  const [contractSituationFilter, setContractSituationFilter] = useState<
    'todos' | 'proximos_vencer' | 'vencidos'
  >('todos');
  const [statusFilter, setStatusFilter] = useState<
    'vigentes' | 'Activo' | 'En permiso' | 'Inactivo'
  >('vigentes');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [selected, setSelected] = useState<Employee | null>(null);
  const [employeeToDelete, setEmployeeToDelete] = useState<Employee | null>(null);
  const [form, setForm] = useState(EMPTY_EMP);

  const uniqueCargos = useMemo(
    () => Array.from(new Set(employees.map((e) => e.puesto).filter(Boolean))).sort(),
    [employees]
  );

  const employeeContracts = (employeeId: string) =>
    contracts.filter((c) => c.empleadoId === employeeId);

  const filtered = useMemo(() => {
    return employees.filter((emp) => {
      // Logical deletion rule: exclude Inactivo from active views unless explicitly filtered
      if (statusFilter === 'vigentes') {
        if (emp.estado === 'Inactivo') return false;
      } else if (emp.estado !== statusFilter) {
        return false;
      }

      if (deptFilter !== 'todos' && emp.departamento !== deptFilter) return false;
      if (cargoFilter !== 'todos' && emp.puesto !== cargoFilter) return false;

      const empCtrs = employeeContracts(emp.id);
      if (contractTypeFilter !== 'todos') {
        const hasType = empCtrs.some((c) => c.tipo === contractTypeFilter);
        if (!hasType) return false;
      }

      if (contractSituationFilter === 'proximos_vencer') {
        const hasExpiring = empCtrs.some((c) => isContractExpiringSoon(c));
        if (!hasExpiring) return false;
      } else if (contractSituationFilter === 'vencidos') {
        const hasExpired = empCtrs.some((c) => getContractStatusInfo(c).level === 'vencido');
        if (!hasExpired) return false;
      }

      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        `${emp.nombre} ${emp.apellidos}`.toLowerCase().includes(q) ||
        emp.dni.toLowerCase().includes(q) ||
        emp.puesto.toLowerCase().includes(q) ||
        emp.email.toLowerCase().includes(q)
      );
    });
  }, [
    employees,
    contracts,
    statusFilter,
    deptFilter,
    cargoFilter,
    contractTypeFilter,
    contractSituationFilter,
    search,
  ]);

  const activeOrLeaveCount = employees.filter((e) => e.estado !== 'Inactivo').length;
  const activeCount = employees.filter((e) => e.estado === 'Activo').length;
  const leaveCount = employees.filter((e) => e.estado === 'En permiso').length;
  const inactiveCount = employees.filter((e) => e.estado === 'Inactivo').length;

  const openCreate = () => {
    if (!permissions.registrar) return;
    setEditing(null);
    setForm(EMPTY_EMP);
    setModalOpen(true);
  };

  const openEdit = (emp: Employee) => {
    if (!permissions.editar) return;
    setEditing(emp);
    setForm({
      nombre: emp.nombre,
      apellidos: emp.apellidos,
      dni: emp.dni,
      puesto: emp.puesto,
      departamento: emp.departamento,
      email: emp.email,
      telefono: emp.telefono,
      fechaAlta: emp.fechaAlta,
      estado: emp.estado,
      fechaBaja: emp.fechaBaja,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const record: Employee = {
      id: editing ? editing.id : `tra-${Date.now()}`,
      ...form,
      fechaBaja:
        form.estado === 'Inactivo'
          ? form.fechaBaja ?? REFERENCE_DATE_ISO
          : undefined,
    };
    onSaveEmployee(record);
    if (selected?.id === record.id) setSelected(record);
    setModalOpen(false);
  };

  const confirmDelete = () => {
    if (!employeeToDelete) return;
    onSoftDeleteEmployee(employeeToDelete.id);
    if (selected?.id === employeeToDelete.id) setSelected(null);
    setEmployeeToDelete(null);
  };

  const clearFilters = () => {
    setSearch('');
    setDeptFilter('todos');
    setCargoFilter('todos');
    setContractTypeFilter('todos');
    setContractSituationFilter('todos');
    setStatusFilter('vigentes');
  };

  const contractTone = (lvl: ReturnType<typeof getContractStatusInfo>['level']) => {
    if (lvl === 'vencido' || lvl === 'alerta_3') return 'critical' as const;
    if (lvl === 'alerta_5_correo' || lvl === 'alerta_7' || lvl === 'alerta_15' || lvl === 'proximo_30')
      return 'warning' as const;
    if (lvl === 'indefinido' || lvl === 'vigente') return 'nominal' as const;
    return 'neutral' as const;
  };

  return (
    <div className="space-y-5">
      <DemoBanner />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-display font-semibold text-[#0A192F] tracking-tight">
              Gestión de empleados (RF_05)
            </h2>
            <InfoTooltip
              text="El borrado lógico marca al trabajador como Inactivo para conservar su historial contractual sin aparecer en la nómina activa."
              label="Información sobre empleados"
            />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Directorio de personal de Sócrates España vinculado con contratos vigentes, próximos a vencer e históricos.
          </p>
        </div>
        {permissions.registrar && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1D63ED] hover:bg-[#1550C4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Registrar empleado</span>
          </button>
        )}
      </div>

      {/* Filtros avanzados */}
      <section className="bg-white border border-[#DCE3EE] rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nombre, cédula/DNI..."
              aria-label="Buscar empleado por nombre o documento"
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#DCE3EE] rounded-lg focus:outline-none focus:border-[#1D63ED]"
            />
          </div>

          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            aria-label="Filtrar por departamento"
            className="px-3 py-2 text-sm bg-white border border-[#DCE3EE] rounded-lg focus:outline-none focus:border-[#1D63ED]"
          >
            <option value="todos">Todos los departamentos</option>
            <option value="Administración">Administración</option>
            <option value="Finanzas">Finanzas</option>
            <option value="Operaciones">Operaciones</option>
            <option value="Consultoría">Consultoría</option>
            <option value="Tecnología">Tecnología</option>
          </select>

          <select
            value={cargoFilter}
            onChange={(e) => setCargoFilter(e.target.value)}
            aria-label="Filtrar por cargo"
            className="px-3 py-2 text-sm bg-white border border-[#DCE3EE] rounded-lg focus:outline-none focus:border-[#1D63ED]"
          >
            <option value="todos">Todos los cargos</option>
            {uniqueCargos.map((cargo) => (
              <option key={cargo} value={cargo}>
                {cargo}
              </option>
            ))}
          </select>

          <select
            value={contractTypeFilter}
            onChange={(e) => setContractTypeFilter(e.target.value as 'todos' | ContractType)}
            aria-label="Filtrar por tipo de contrato"
            className="px-3 py-2 text-sm bg-white border border-[#DCE3EE] rounded-lg focus:outline-none focus:border-[#1D63ED]"
          >
            <option value="todos">Todos los tipos de contrato</option>
            <option value="Indefinido">Indefinido</option>
            <option value="Temporal">Temporal</option>
            <option value="Prácticas">Prácticas</option>
            <option value="Obra y Servicio">Obra y Servicio</option>
          </select>

          <select
            value={contractSituationFilter}
            onChange={(e) =>
              setContractSituationFilter(
                e.target.value as 'todos' | 'proximos_vencer' | 'vencidos'
              )
            }
            aria-label="Filtrar por vigencia contractual"
            className="px-3 py-2 text-sm bg-white border border-[#DCE3EE] rounded-lg focus:outline-none focus:border-[#1D63ED]"
          >
            <option value="todos">Cualquier vigencia contractual</option>
            <option value="proximos_vencer">Contratos próximos a vencer</option>
            <option value="vencidos">Contratos vencidos</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#DCE3EE]">
          <SegmentedFilter
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'vigentes', label: 'Vigentes', count: activeOrLeaveCount },
              { value: 'Activo', label: 'Activos', count: activeCount },
              { value: 'En permiso', label: 'En permiso', count: leaveCount },
              { value: 'Inactivo', label: 'Inactivos (histórico)', count: inactiveCount },
            ]}
          />
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-[#0A192F] hover:bg-[#F4F6FA] rounded-lg cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Limpiar filtros</span>
          </button>
        </div>
      </section>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="w-5 h-5" />}
          title="No se encontraron empleados"
          description="Modifique los filtros aplicados o registre un nuevo empleado en Sócrates España."
          actionLabel={permissions.registrar ? 'Registrar empleado' : undefined}
          onAction={permissions.registrar ? openCreate : undefined}
        />
      ) : (
        <div className="bg-white border border-[#DCE3EE] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DCE3EE] bg-[#F4F6FA] text-xs font-medium text-slate-600">
                  <th className="py-3 px-4">Empleado</th>
                  <th className="py-3 px-4">Identificación</th>
                  <th className="py-3 px-4">Departamento y cargo</th>
                  <th className="py-3 px-4">Contrato activo</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((emp) => {
                  const activeContract =
                    employeeContracts(emp.id).find((c) => c.estado === 'Vigente') ??
                    employeeContracts(emp.id)[0];
                  const contractInfo = activeContract
                    ? getContractStatusInfo(activeContract)
                    : null;

                  return (
                    <tr
                      key={emp.id}
                      onClick={() => setSelected(emp)}
                      className="hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-[#0A192F] text-white flex items-center justify-center text-xs font-semibold shrink-0">
                            {getInitials(`${emp.nombre} ${emp.apellidos}`)}
                          </div>
                          <div>
                            <p className="font-medium text-[#0A192F]">
                              {emp.nombre} {emp.apellidos}
                            </p>
                            <p className="text-xs text-slate-500">{emp.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {emp.dni}
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-xs font-medium text-[#0A192F]">{emp.puesto}</p>
                        <p className="text-xs text-slate-500">{emp.departamento}</p>
                      </td>
                      <td className="py-3 px-4">
                        {activeContract && contractInfo ? (
                          <div>
                            <p className="text-xs font-mono text-[#0A192F]">
                              {activeContract.codigo} · {activeContract.tipo}
                            </p>
                            <p className="text-[11px] text-slate-500">{contractInfo.label}</p>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Sin contratos registrados</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <StatusIndicator
                          tone={
                            emp.estado === 'Activo'
                              ? 'nominal'
                              : emp.estado === 'En permiso'
                                ? 'warning'
                                : 'neutral'
                          }
                          label={emp.estado}
                        />
                      </td>
                      <td
                        className="py-3 px-4 text-right whitespace-nowrap space-x-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {emp.estado !== 'Inactivo' ? (
                          <>
                            {permissions.editar && (
                              <button
                                type="button"
                                onClick={() => openEdit(emp)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1D63ED] hover:bg-[#EBF2FE] rounded-md cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Editar</span>
                              </button>
                            )}
                            {permissions.eliminar && (
                              <button
                                type="button"
                                onClick={() => setEmployeeToDelete(emp)}
                                title="Inactivar empleado (borrado lógico)"
                                aria-label={`Inactivar a ${emp.nombre} ${emp.apellidos}`}
                                className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-md cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </>
                        ) : (
                          permissions.editar && (
                            <button
                              type="button"
                              onClick={() => onRestoreEmployee(emp.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1D63ED] hover:bg-[#EBF2FE] rounded-md cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Reactivar</span>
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

      {/* Drawer de Detalle e Historial Contractual */}
      <SlideDrawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.nombre} ${selected.apellidos}` : ''}
        subtitle={selected ? `${selected.puesto} · ${selected.departamento}` : ''}
      >
        {selected && (
          <div className="space-y-6">
            <dl className="grid grid-cols-2 gap-4 text-xs border-b border-[#DCE3EE] pb-5">
              <div>
                <dt className="text-slate-500">Identificación</dt>
                <dd className="mt-0.5 font-mono text-[#0A192F]">{selected.dni}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Fecha de alta</dt>
                <dd className="mt-0.5 font-mono text-[#0A192F]">
                  {formatDateES(selected.fechaAlta)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Correo corporativo</dt>
                <dd className="mt-0.5 font-medium text-[#0A192F] break-all">{selected.email}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Teléfono</dt>
                <dd className="mt-0.5 font-mono text-[#0A192F]">{selected.telefono}</dd>
              </div>
              {selected.estado === 'Inactivo' && selected.fechaBaja && (
                <div className="col-span-2">
                  <dt className="text-slate-500">Fecha de baja lógica</dt>
                  <dd className="mt-0.5 font-mono text-red-700">
                    {formatDateES(selected.fechaBaja)}
                  </dd>
                </div>
              )}
            </dl>

            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-sm font-semibold text-[#0A192F]">
                  Historial contractual ({employeeContracts(selected.id).length})
                </h3>
                {selected.estado !== 'Inactivo' && permissions.registrar && (
                  <button
                    type="button"
                    onClick={() => {
                      const id = selected.id;
                      setSelected(null);
                      onCreateContractForEmployee(id);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1D63ED] hover:bg-[#1550C4] rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Nuevo contrato</span>
                  </button>
                )}
              </div>

              {employeeContracts(selected.id).length === 0 ? (
                <p className="text-xs text-slate-500 py-4 border border-dashed border-[#DCE3EE] rounded-lg text-center">
                  No existen contratos registrados para este empleado.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {employeeContracts(selected.id).map((ctr) => {
                    const info = getContractStatusInfo(ctr);
                    return (
                      <div
                        key={ctr.id}
                        className="p-3.5 border border-[#DCE3EE] rounded-lg space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-mono font-semibold text-[#0A192F]">
                            {ctr.codigo} · {ctr.tipo}
                          </span>
                          <StatusIndicator tone={contractTone(info.level)} label={info.label} />
                        </div>
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span>
                            {formatDateES(ctr.fechaInicio)} — {formatDateES(ctr.fechaFin)}
                          </span>
                          <span className="font-mono tabular-nums text-[#0A192F] font-medium">
                            {formatCurrency(ctr.salarioBrutoAnual)}/año
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {permissions.editar && (
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => openEdit(selected)}
                  className="px-4 py-2 text-xs font-medium text-[#1D63ED] border border-[#DCE3EE] hover:bg-[#F4F6FA] rounded-lg cursor-pointer"
                >
                  Editar ficha de empleado
                </button>
              </div>
            )}
          </div>
        )}
      </SlideDrawer>

      {/* Confirmación de Borrado Lógico */}
      <ModalDialog
        open={Boolean(employeeToDelete)}
        onClose={() => setEmployeeToDelete(null)}
        title="Confirmar inactivación de empleado"
        subtitle="Borrado lógico: el empleado pasa a estado Inactivo conservando su historial contractual."
        maxWidth="max-w-md"
      >
        {employeeToDelete && (
          <div className="space-y-4">
            <p className="text-sm text-slate-700 leading-relaxed">
              ¿Desea pasar a estado <strong>Inactivo</strong> a{' '}
              <strong className="text-[#0A192F]">
                {employeeToDelete.nombre} {employeeToDelete.apellidos}
              </strong>
              ? Saldrá de la lista activa pero sus contratos e historial permanecerán intactos.
            </p>
            <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#DCE3EE]">
              <button
                type="button"
                onClick={() => setEmployeeToDelete(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer"
              >
                Confirmar inactivación
              </button>
            </div>
          </div>
        )}
      </ModalDialog>

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Actualizar ficha de empleado' : 'Registrar nuevo empleado'}
        subtitle="Gestione la información laboral del trabajador en Sócrates España."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nombre *</label>
              <input
                type="text"
                required
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Apellidos *</label>
              <input
                type="text"
                required
                value={form.apellidos}
                onChange={(e) => setForm({ ...form, apellidos: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Cédula / DNI *
              </label>
              <input
                type="text"
                required
                value={form.dni}
                onChange={(e) => setForm({ ...form, dni: e.target.value.toUpperCase() })}
                placeholder="1700000000"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Departamento *
              </label>
              <select
                value={form.departamento}
                onChange={(e) =>
                  setForm({
                    ...form,
                    departamento: e.target.value as Employee['departamento'],
                  })
                }
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              >
                <option value="Administración">Administración</option>
                <option value="Finanzas">Finanzas</option>
                <option value="Operaciones">Operaciones</option>
                <option value="Consultoría">Consultoría</option>
                <option value="Tecnología">Tecnología</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Cargo / Puesto *
              </label>
              <input
                type="text"
                required
                value={form.puesto}
                onChange={(e) => setForm({ ...form, puesto: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Correo corporativo *
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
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
              <label className="block text-xs font-medium text-slate-700 mb-1">Fecha de alta</label>
              <input
                type="date"
                required
                value={form.fechaAlta}
                onChange={(e) => setForm({ ...form, fechaAlta: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Estado</label>
              <select
                value={form.estado}
                onChange={(e) =>
                  setForm({ ...form, estado: e.target.value as Employee['estado'] })
                }
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              >
                <option value="Activo">Activo</option>
                <option value="En permiso">En permiso</option>
                <option value="Inactivo">Inactivo (borrado lógico)</option>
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
              {editing ? 'Guardar cambios' : 'Registrar empleado'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};
