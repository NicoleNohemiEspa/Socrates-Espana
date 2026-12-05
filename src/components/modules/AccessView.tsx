import React, { useMemo, useState } from 'react';
import { Plus, RotateCcw, Search, ShieldCheck, UserCheck } from 'lucide-react';
import {
  GranularPermissions,
  ModuleKey,
  PerfilTipo,
  SystemUser,
  UserRole,
} from '../../types/erp';
import {
  DemoBanner,
  EmptyState,
  InfoTooltip,
  ModalDialog,
  StatusIndicator,
} from '../ui/Primitives';

interface AccessViewProps {
  users: SystemUser[];
  currentUser: SystemUser;
  permissions: GranularPermissions;
  onSaveUser: (user: SystemUser) => void;
  onSwitchUser: (user: SystemUser) => void;
  onResetDemoData: () => void;
}

const ASSIGNABLE_MODULES: { key: ModuleKey; label: string }[] = [
  { key: 'resumen', label: 'Panel General' },
  { key: 'empresas', label: 'Empresas' },
  { key: 'proyectos', label: 'Trabajos' },
  { key: 'facturacion', label: 'Facturación' },
  { key: 'finanzas', label: 'Finanzas' },
  { key: 'empleados', label: 'Empleados' },
  { key: 'contratos', label: 'Contratos' },
  { key: 'manual', label: 'Manual' },
];

const PERMISSION_KEYS: { key: keyof GranularPermissions; label: string }[] = [
  { key: 'consultar', label: 'Consultar' },
  { key: 'registrar', label: 'Registrar' },
  { key: 'editar', label: 'Editar' },
  { key: 'eliminar', label: 'Eliminar' },
];

export const AccessView: React.FC<AccessViewProps> = ({
  users,
  currentUser,
  permissions,
  onSaveUser,
  onSwitchUser,
  onResetDemoData,
}) => {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'todos' | PerfilTipo>('todos');
  const [stateFilter, setStateFilter] = useState<'todos' | 'activo' | 'inactivo'>('todos');
  const [moduleFilter, setModuleFilter] = useState<'todos' | ModuleKey>('todos');

  const [modalOpen, setModalOpen] = useState(false);
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('Socrates2026!');
  const [cargo, setCargo] = useState('');
  const [rol, setRol] = useState<UserRole>('autorizado');
  const [perfilTipo, setPerfilTipo] = useState<PerfilTipo>('Analista');
  const [modulosPermitidos, setModulosPermitidos] = useState<ModuleKey[]>([
    'resumen',
    'empresas',
    'facturacion',
    'finanzas',
    'proyectos',
    'manual',
  ]);
  const [newPermisos, setNewPermisos] = useState<GranularPermissions>({
    consultar: true,
    registrar: true,
    editar: false,
    eliminar: false,
  });

  const adminUser = users.find((u) => u.rol === 'administrador') ?? users[0];

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== 'todos' && u.perfilTipo !== roleFilter) return false;
      if (stateFilter === 'activo' && !u.activo) return false;
      if (stateFilter === 'inactivo' && u.activo) return false;
      if (moduleFilter !== 'todos' && !u.modulosPermitidos.includes(moduleFilter)) return false;

      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        u.nombre.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.cargo.toLowerCase().includes(q)
      );
    });
  }, [users, search, roleFilter, stateFilter, moduleFilter]);

  const toggleModulePermission = (user: SystemUser, modKey: ModuleKey) => {
    if (user.rol === 'administrador' || !permissions.editar) return;
    const exists = user.modulosPermitidos.includes(modKey);
    const updatedModules = exists
      ? user.modulosPermitidos.filter((m) => m !== modKey)
      : [...user.modulosPermitidos, modKey];

    onSaveUser({
      ...user,
      modulosPermitidos: updatedModules.length > 0 ? updatedModules : ['resumen'],
    });
  };

  const toggleActionPermission = (user: SystemUser, key: keyof GranularPermissions) => {
    if (user.rol === 'administrador' || !permissions.editar) return;
    onSaveUser({
      ...user,
      permisos: {
        ...user.permisos,
        [key]: !user.permisos[key],
      },
    });
  };

  const changePerfilTipo = (user: SystemUser, nextPerfil: PerfilTipo) => {
    if (user.rol === 'administrador' || !permissions.editar) return;
    onSaveUser({
      ...user,
      perfilTipo: nextPerfil,
    });
  };

  const toggleUserActive = (user: SystemUser) => {
    if (user.id === currentUser.id || !permissions.editar) return;
    onSaveUser({ ...user, activo: !user.activo });
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!permissions.registrar) return;

    const effectiveRole = rol;
    const effectivePerfil: PerfilTipo =
      effectiveRole === 'administrador' ? 'Administrador' : perfilTipo;

    const newUser: SystemUser = {
      id: `usr-${Date.now()}`,
      nombre: nombre.trim(),
      email: email.trim().toLowerCase(),
      password: password.trim() || 'Socrates2026!',
      cargo: cargo.trim(),
      rol: effectiveRole,
      perfilTipo: effectivePerfil,
      activo: true,
      modulosPermitidos:
        effectiveRole === 'administrador'
          ? [
              'resumen',
              'empresas',
              'proyectos',
              'facturacion',
              'finanzas',
              'empleados',
              'contratos',
              'acceso',
              'manual',
            ]
          : modulosPermitidos,
      permisos:
        effectiveRole === 'administrador'
          ? { consultar: true, registrar: true, editar: true, eliminar: true }
          : newPermisos,
      ultimoAcceso: 'Pendiente de primer acceso',
    };
    onSaveUser(newUser);
    setNombre('');
    setEmail('');
    setPassword('Socrates2026!');
    setCargo('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <DemoBanner />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-display font-semibold text-[#0A192F] tracking-tight">
              Acceso, perfiles y permisos granulares (RBAC)
            </h2>
            <InfoTooltip
              text="Administra 3 perfiles independientes (Administrador, Analista y Asistente) con validación en interfaz y servidor."
              label="Información sobre control de acceso"
            />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Control por módulo y por acción (consultar, registrar, editar, eliminar) para Sócrates España.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onResetDemoData}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#0A192F] bg-white border border-[#DCE3EE] hover:bg-[#F4F6FA] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#1D63ED]" />
            <span>Restablecer datos demo</span>
          </button>
          {permissions.registrar && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1D63ED] hover:bg-[#1550C4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Alta de usuario</span>
            </button>
          )}
        </div>
      </div>

      {/* Tarjeta Mejorada del Administrador Principal + Tarjeta de Perfiles */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="relative overflow-hidden bg-socrates-hero text-white border border-[#881337]/45 rounded-xl p-5 space-y-3">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-10 -right-10 w-36 h-36 rounded-full bg-[#881337]/45 blur-2xl"
          />
          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-[#D4A017]/20 border border-[#D4A017]/50 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5 text-[#EAB308]" />
              </div>
              <div>
                <p className="text-xs text-[#EAB308] font-semibold uppercase tracking-wider">
                  Administrador Principal del Sistema
                </p>
                <h3 className="text-base font-semibold text-white">
                  {adminUser?.nombre ?? 'Noe Pilca'} — {adminUser?.cargo ?? 'Administrador General'}
                </h3>
              </div>
            </div>
            <StatusIndicator tone="nominal" label="Control total" />
          </div>
          <p className="relative z-10 text-xs text-slate-200/90 leading-relaxed">
            Cuenta rectora (<span className="font-mono text-white">{adminUser?.email}</span>) con acceso completo a los 9 módulos y permisos íntegros de consulta, registro, edición y eliminación lógica, además de gobierno sobre los perfiles Analista y Asistente.
          </p>
          <div className="relative z-10 flex flex-wrap gap-2 pt-1 text-[11px] font-mono">
            <span className="px-2 py-0.5 rounded bg-white/10 text-slate-200">Consultar: Sí</span>
            <span className="px-2 py-0.5 rounded bg-white/10 text-slate-200">Registrar: Sí</span>
            <span className="px-2 py-0.5 rounded bg-white/10 text-slate-200">Editar: Sí</span>
            <span className="px-2 py-0.5 rounded bg-white/10 text-slate-200">Eliminar: Sí</span>
          </div>
        </div>

        <div className="bg-white border border-[#DCE3EE] rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#0A192F]">
            <UserCheck className="w-4 h-4 text-[#881337]" />
            <span>Perfiles operativos diferenciados (Analista y Asistente)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 bg-[#FDF2F4]/60 border border-[#881337]/20 rounded-lg">
              <p className="font-semibold text-[#6B0F2B]">Analista — Jessica Caicedo</p>
              <p className="mt-1 text-slate-600">
                Responsable Financiera y Contable: consulta y registra empresas, facturación, finanzas y trabajos; sin edición ni eliminación administrativa.
              </p>
            </div>
            <div className="p-3 bg-[#F4F6FA] border border-[#DCE3EE] rounded-lg">
              <p className="font-semibold text-[#0A192F]">Asistente — Nicole España</p>
              <p className="mt-1 text-slate-600">
                Responsable de Operaciones y RR. HH.: consulta, registra y edita empresas, empleados, contratos y trabajos; sin permiso de eliminación.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Filtros de usuarios */}
      <section className="bg-white border border-[#DCE3EE] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar por nombre, correo o cargo..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#DCE3EE] rounded-lg focus:outline-none focus:border-[#1D63ED]"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as 'todos' | PerfilTipo)}
          aria-label="Filtrar por rol"
          className="px-3 py-2 text-sm bg-white border border-[#DCE3EE] rounded-lg focus:outline-none focus:border-[#1D63ED]"
        >
          <option value="todos">Todos los perfiles</option>
          <option value="Administrador">Administrador</option>
          <option value="Analista">Analista</option>
          <option value="Asistente">Asistente</option>
        </select>

        <select
          value={stateFilter}
          onChange={(e) => setStateFilter(e.target.value as 'todos' | 'activo' | 'inactivo')}
          aria-label="Filtrar por estado"
          className="px-3 py-2 text-sm bg-white border border-[#DCE3EE] rounded-lg focus:outline-none focus:border-[#1D63ED]"
        >
          <option value="todos">Todos los estados</option>
          <option value="activo">Activos</option>
          <option value="inactivo">Inactivos</option>
        </select>

        <select
          value={moduleFilter}
          onChange={(e) => setModuleFilter(e.target.value as 'todos' | ModuleKey)}
          aria-label="Filtrar por módulo asignado"
          className="px-3 py-2 text-sm bg-white border border-[#DCE3EE] rounded-lg focus:outline-none focus:border-[#1D63ED]"
        >
          <option value="todos">Todos los módulos asignados</option>
          {ASSIGNABLE_MODULES.map((m) => (
            <option key={m.key} value={m.key}>
              Con acceso a {m.label}
            </option>
          ))}
        </select>
      </section>

      {filteredUsers.length === 0 ? (
        <EmptyState
          icon={<UserCheck className="w-5 h-5" />}
          title="No hay usuarios para este filtro"
          description="Ajuste los filtros de rol, estado o módulos asignados."
        />
      ) : (
        <div className="bg-white border border-[#DCE3EE] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DCE3EE] bg-[#F4F6FA] text-xs font-medium text-slate-600">
                  <th className="py-3 px-4">Usuario</th>
                  <th className="py-3 px-4">Perfil / Rol</th>
                  <th className="py-3 px-4">Módulos asignados</th>
                  <th className="py-3 px-4">Acciones permitidas</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Gestión</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredUsers.map((user) => {
                  const isSelf = user.id === currentUser.id;
                  const isAdmin = user.rol === 'administrador';
                  return (
                    <tr key={user.id} className="hover:bg-[#F8FAFC] align-top">
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-[#0A192F]">
                          {user.nombre}{' '}
                          {isSelf && (
                            <span className="text-xs text-[#1D63ED] font-semibold">
                              (Sesión actual)
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500">
                          {user.cargo} · <span className="font-mono">{user.email}</span>
                        </p>
                        <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                          Último acceso: {user.ultimoAcceso}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                        {isAdmin ? (
                          <span className="font-semibold text-[#0A192F]">Administrador</span>
                        ) : (
                          <select
                            value={user.perfilTipo}
                            disabled={!permissions.editar}
                            onChange={(e) =>
                              changePerfilTipo(user, e.target.value as PerfilTipo)
                            }
                            aria-label={`Perfil de ${user.nombre}`}
                            className="px-2 py-1 text-xs bg-white border border-[#DCE3EE] rounded-md focus:outline-none focus:border-[#1D63ED]"
                          >
                            <option value="Analista">Analista</option>
                            <option value="Asistente">Asistente</option>
                          </select>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {isAdmin ? (
                          <span className="text-xs text-slate-500">
                            Acceso completo a todos los módulos
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5 max-w-xs">
                            {ASSIGNABLE_MODULES.map((mod) => {
                              const checked = user.modulosPermitidos.includes(mod.key);
                              return (
                                <button
                                  key={mod.key}
                                  type="button"
                                  disabled={!permissions.editar}
                                  onClick={() => toggleModulePermission(user, mod.key)}
                                  className={`px-2 py-1 text-[11px] rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                                    checked
                                      ? 'bg-[#EBF2FE] border-[#1D63ED]/40 text-[#1D63ED] font-medium'
                                      : 'bg-white border-slate-200 text-slate-400 hover:text-slate-700'
                                  }`}
                                >
                                  {mod.label}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {isAdmin ? (
                          <span className="text-xs text-slate-500">
                            Consultar · Registrar · Editar · Eliminar
                          </span>
                        ) : (
                          <div className="grid grid-cols-2 gap-1.5 text-xs">
                            {PERMISSION_KEYS.map((pk) => (
                              <label
                                key={pk.key}
                                className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  disabled={!permissions.editar}
                                  checked={user.permisos[pk.key]}
                                  onChange={() => toggleActionPermission(user, pk.key)}
                                />
                                <span>{pk.label}</span>
                              </label>
                            ))}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <StatusIndicator
                          tone={user.activo ? 'nominal' : 'neutral'}
                          label={user.activo ? 'Activo' : 'Inactivo'}
                        />
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1">
                        {!isSelf && user.activo && (
                          <button
                            type="button"
                            onClick={() => onSwitchUser(user)}
                            className="px-2.5 py-1.5 text-xs font-medium text-[#1D63ED] hover:bg-[#EBF2FE] rounded-md cursor-pointer"
                          >
                            Probar perfil
                          </button>
                        )}
                        {!isSelf && permissions.editar && (
                          <button
                            type="button"
                            onClick={() => toggleUserActive(user)}
                            className="px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-md cursor-pointer"
                          >
                            {user.activo ? 'Desactivar' : 'Activar'}
                          </button>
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

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Registrar usuario del sistema"
        subtitle="Defina el perfil (Analista / Asistente), los módulos accesibles y los permisos granulares."
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nombre completo *
              </label>
              <input
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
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
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nombre@socrates-espana.es"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Contraseña de acceso *
              </label>
              <input
                type="text"
                required
                minLength={4}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Cargo *</label>
                <input
                  type="text"
                  required
                  value={cargo}
                  onChange={(e) => setCargo(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Rol</label>
                <select
                  value={rol}
                  onChange={(e) => setRol(e.target.value as UserRole)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED]"
                >
                  <option value="autorizado">Usuario autorizado</option>
                  <option value="administrador">Administrador</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Perfil</label>
                <select
                  disabled={rol === 'administrador'}
                  value={rol === 'administrador' ? 'Administrador' : perfilTipo}
                  onChange={(e) => setPerfilTipo(e.target.value as PerfilTipo)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED] disabled:bg-slate-100"
                >
                  <option value="Analista">Analista</option>
                  <option value="Asistente">Asistente</option>
                </select>
              </div>
            </div>

            {rol === 'autorizado' && (
              <>
                <div>
                  <p className="text-xs font-medium text-slate-700 mb-2">Módulos habilitados</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {ASSIGNABLE_MODULES.map((m) => {
                      const checked = modulosPermitidos.includes(m.key);
                      return (
                        <label
                          key={m.key}
                          className="flex items-center gap-2 p-2 border border-slate-200 rounded-lg text-xs cursor-pointer hover:bg-slate-50"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              setModulosPermitidos((prev) =>
                                checked ? prev.filter((x) => x !== m.key) : [...prev, m.key]
                              );
                            }}
                          />
                          <span>{m.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-700 mb-2">Permisos por acción</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {PERMISSION_KEYS.map((pk) => (
                      <label
                        key={pk.key}
                        className="flex items-center gap-2 p-2 border border-slate-200 rounded-lg text-xs cursor-pointer hover:bg-slate-50"
                      >
                        <input
                          type="checkbox"
                          checked={newPermisos[pk.key]}
                          onChange={() =>
                            setNewPermisos((prev) => ({ ...prev, [pk.key]: !prev[pk.key] }))
                          }
                        />
                        <span>{pk.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </>
            )}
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
              Crear usuario
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};
