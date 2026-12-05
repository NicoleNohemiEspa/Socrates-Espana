import React from 'react';
import {
  BellRing,
  BookOpen,
  Briefcase,
  Building2,
  FileText,
  Landmark,
  LayoutDashboard,
  Shield,
  Users,
} from 'lucide-react';
import { BrandLogo } from '../ui/BrandLogo';
import { DemoBanner } from '../ui/Primitives';

interface ManualModuleSection {
  title: string;
  icon: React.FC<{ className?: string }>;
  purpose: string;
  fields: string[];
  createAndEdit: string;
  filtersAndButtons: string;
  statuses: string;
}

const MANUAL_SECTIONS: ManualModuleSection[] = [
  {
    title: '1. Panel General (RF_01)',
    icon: LayoutDashboard,
    purpose:
      'Ofrece una visión ejecutiva en tiempo real del balance financiero neto en USD, facturación pendiente, alertas escalonadas de contratos y estructura operativa.',
    fields: [
      'Balance financiero neto (USD): Ingresos acumulados menos gastos registrados.',
      'Facturación pendiente de cobro: Suma de facturas con estado Pendiente o Vencida.',
      'Contadores contractuales: Total, Vigentes, Próximos a vencer, Vencidos, Finalizados y Personas con contratos vencidos.',
      'Gráfico dinámico mensual de Evolución de ingresos y gastos (USD).',
    ],
    createAndEdit:
      'Vista de monitoreo; los indicadores se recalculan automáticamente al registrar facturas, cobros, movimientos o contratos en los demás módulos.',
    filtersAndButtons:
      'Iconos informativos (i) con tooltip táctil y de ratón; botones de acceso directo hacia Contratos y Alertas y Facturación.',
    statuses:
      'Nominal (verde): saldo positivo o sin vencimientos. Aviso (dorado): vencimientos próximos. Crítico (rojo): facturas o contratos vencidos.',
  },
  {
    title: '2. Empresas (RF_01)',
    icon: Building2,
    purpose:
      'Centraliza el directorio de empresas clientes y aliadas de Sócrates España (incluidas las 10 empresas demostrativas de Ecuador), preservando su historial tributario y comercial.',
    fields: [
      'Razón social, RUC/CIF, Sector, Contacto principal, Teléfono, Correo electrónico, Ciudad (select agrupado por las 24 provincias de Ecuador), Dirección, Estado y Notas.',
    ],
    createAndEdit:
      'Botón «Registrar empresa» para nuevas altas y «Editar» en cada fila o dentro del panel lateral de detalle.',
    filtersAndButtons:
      'Buscador por nombre/RUC/ciudad/contacto, filtro segmentado (Vigentes, Activas, Inactivas, Eliminadas histórico), botón de papelera (borrado lógico con confirmación) y «Restaurar».',
    statuses:
      'Activa, Inactiva y Eliminada (lógico): al eliminar lógicamente, sale de la lista vigente pero conserva facturas, movimientos y proyectos.',
  },
  {
    title: '3. Trabajos y Presupuestos Demostrativos',
    icon: Briefcase,
    purpose:
      'Gestiona trabajos industriales demostrativos, catálogo de 10 especialidades técnicas, proformas (PRO-DEMO-*) y cobranza fraccionada 50% inicio / 50% finalizar.',
    fields: [
      'Empresa vinculada, Especialidad industrial, Título, Descripción técnica, Alcance técnico, Garantía, Durabilidad, Modalidad de pago y Presupuesto base demo (USD).',
    ],
    createAndEdit:
      'Botón «Nuevo trabajo demo» para registrar trabajos con presupuesto calculado o como «Pendiente de confirmar».',
    filtersAndButtons:
      'Filtro por catálogo de servicios, buscador y selector de empresa; botones «Ver proforma» (con logotipo oficial), «Registrar anticipo (50%)», «Registrar saldo (50%)» y «Registrar cobro».',
    statuses:
      'Pendiente de confirmar, Pendiente, Anticipo pagado (50%) y Pagado (bloquea cobros duplicados).',
  },
  {
    title: '4. Facturación (RF_02 · RF_03)',
    icon: FileText,
    purpose:
      'Emite comprobantes demostrativos en USD, calcula IVA automáticamente, previene números de factura o cobros duplicados y alerta sobre vencimientos.',
    fields: [
      'Código de factura (FAC-DEMO-*), Empresa, Concepto, Emisión, Vencimiento, Base imponible (USD), IVA (%), Método de pago, Proforma vinculada y Estado.',
    ],
    createAndEdit:
      'Botón «Emitir factura» (valida código único) y «Editar» por registro o desde el panel lateral.',
    filtersAndButtons:
      'Exportar CSV, filtro por estado (Todas, Vencidas, Próximas, Pendientes, Pagadas), botón «Registrar cobro» que abona automáticamente el ingreso en Finanzas.',
    statuses:
      'Pagada, Pendiente, Próxima a vencer (≤ 15 días) y Vencida (plazo superado).',
  },
  {
    title: '5. Gestión Financiera (RF_04)',
    icon: Landmark,
    purpose:
      'Controla todos los ingresos, gastos y el saldo neto del período en dólares estadounidenses (USD) sin alterar los registros históricos al filtrar.',
    fields: [
      'Fecha, Referencia, Categoría (Cobro de facturas, Anticipo 50%, Saldo 50%, Nóminas, Alquiler, Impuestos, Suministros), Tipo (Ingreso/Gasto), Concepto e Importe (USD).',
    ],
    createAndEdit:
      'Botón «Registrar movimiento» para asentar ingresos o gastos manuales.',
    filtersAndButtons:
      'Filtros simultáneos de «Fecha de inicio» y «Fecha de finalización» con botones «Aplicar filtros» y «Limpiar filtros», buscador y filtro «Todos / Ingresos / Gastos». Los KPIs se recalculan automáticamente.',
    statuses:
      'Ingreso (azul eléctrico, suma al balance) y Gasto (dorado, resta del balance).',
  },
  {
    title: '6. Empleados (RF_05)',
    icon: Users,
    purpose:
      'Administra el directorio del personal, su departamento, cargo y vinculación directa con su historial contractual.',
    fields: [
      'Nombre, Apellidos, Cédula/DNI, Departamento, Cargo/Puesto, Correo corporativo, Teléfono, Fecha de alta y Estado.',
    ],
    createAndEdit:
      'Botón «Registrar empleado» y «Editar» por trabajador. El borrado es exclusivamente lógico (pasa a estado Inactivo).',
    filtersAndButtons:
      'Filtros por Nombre, Departamento, Cargo, Tipo de contrato, Vigencia contractual (próximos a vencer / vencidos) y Estado (Vigentes, Activos, En permiso, Inactivos histórico).',
    statuses:
      'Activo, En permiso e Inactivo (excluido de la lista activa pero visible en el filtro histórico).',
  },
  {
    title: '7. Contratos y Alertas (RF_06 · RF_07 · RF_08)',
    icon: BellRing,
    purpose:
      'Controla la vigencia de contratos con alertas escalonadas a los 15, 7 y 3 días, más aviso especial por correo electrónico a los 5 días, tabla sin duplicados y canales de notificación.',
    fields: [
      'Código, Empleado, Modalidad (Indefinido, Temporal, Prácticas, Obra y Servicio), Jornada, Fecha inicio, Fecha fin, Salario anual (USD) y Estado.',
    ],
    createAndEdit:
      'Botón «Registrar contrato», «Editar» y «Renovar» (cierra el contrato previo como Renovado y crea el nuevo).',
    filtersAndButtons:
      'Subpestañas «Contratos» y «Notificaciones y canales»; botones «Ejecutar verificación diaria ahora», «Probar alerta de 5 días por correo» y configuración de WhatsApp Cloud API.',
    statuses:
      '15 días, 7 días, 5 días (Correo), 3 días, Vencido, Vigente, Indefinido, Renovado y Finalizado.',
  },
  {
    title: '8. Acceso y Usuarios (RBAC)',
    icon: Shield,
    purpose:
      'Gestiona los 3 perfiles del sistema (Administrador Noe Pilca, Analista Jessica Caicedo y Asistente Nicole España) y permisos granulares en frontend y backend.',
    fields: [
      'Nombre completo, Correo corporativo, Contraseña (con hash scrypt en servidor), Cargo, Rol, Perfil (Administrador / Analista / Asistente), Módulos permitidos y Permisos (Consultar, Registrar, Editar, Eliminar).',
    ],
    createAndEdit:
      'Botón «Alta de usuario», botones por módulo y casillas de verificación por acción en cada fila de usuario.',
    filtersAndButtons:
      'Filtros por Nombre, Perfil/Rol, Estado y Módulo asignado; botón «Probar perfil» y «Restablecer datos demo».',
    statuses:
      'Activo (puede iniciar sesión) e Inactivo (acceso bloqueado).',
  },
];

export const ManualView: React.FC = () => {
  return (
    <div className="space-y-6">
      <DemoBanner />

      <div className="relative overflow-hidden bg-socrates-hero text-white border border-[#881337]/45 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-12 -right-12 w-48 h-48 rounded-full bg-[#881337]/45 blur-3xl"
        />
        <div className="relative z-10 flex items-center gap-4">
          <BrandLogo size="lg" />
          <div>
            <p className="text-xs font-semibold text-[#EAB308] uppercase tracking-wider">
              Documentación Operativa Oficial
            </p>
            <h2 className="text-xl font-display font-semibold text-white mt-0.5">
              Manual de Usuario — Sistema Administrativo Web Sócrates España
            </h2>
            <p className="text-xs text-slate-200/90 mt-1 max-w-2xl">
              Guía completa de uso por módulo: propósito, campos, registro, edición, filtros, botones, borrado lógico, notificaciones y significado de estados en USD ($).
            </p>
          </div>
        </div>
        <div className="relative z-10 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#112A4E]/80 border border-[#D4A017]/35 text-xs text-slate-200 shrink-0">
          <BookOpen className="w-4 h-4 text-[#EAB308]" />
          <span>Versión 2026 · USD</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {MANUAL_SECTIONS.map((sec) => {
          const Icon = sec.icon;
          return (
            <section
              key={sec.title}
              className="bg-white border border-[#DCE3EE] rounded-xl p-5 space-y-3"
            >
              <div className="flex items-center gap-2.5 border-b border-[#DCE3EE] pb-3">
                <div className="w-8 h-8 rounded-lg bg-[#EBF2FE] text-[#1D63ED] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <h3 className="text-base font-semibold text-[#0A192F]">{sec.title}</h3>
              </div>

              <div className="space-y-2.5 text-xs text-slate-700 leading-relaxed">
                <p>
                  <strong className="text-[#0A192F]">Propósito:</strong> {sec.purpose}
                </p>
                <div>
                  <strong className="text-[#0A192F] block mb-1">Campos e indicadores:</strong>
                  <ul className="list-disc pl-4 space-y-1">
                    {sec.fields.map((f, idx) => (
                      <li key={idx}>{f}</li>
                    ))}
                  </ul>
                </div>
                <p>
                  <strong className="text-[#0A192F]">Registro y edición:</strong>{' '}
                  {sec.createAndEdit}
                </p>
                <p>
                  <strong className="text-[#0A192F]">Filtros y botones:</strong>{' '}
                  {sec.filtersAndButtons}
                </p>
                <p>
                  <strong className="text-[#0A192F]">Significado de estados:</strong>{' '}
                  {sec.statuses}
                </p>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
