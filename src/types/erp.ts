export type UserRole = 'administrador' | 'autorizado';

export type PerfilTipo = 'Administrador' | 'Analista' | 'Asistente';

export type ModuleKey =
  | 'resumen'
  | 'empresas'
  | 'facturacion'
  | 'finanzas'
  | 'empleados'
  | 'contratos'
  | 'proyectos'
  | 'acceso'
  | 'manual';

export interface GranularPermissions {
  consultar: boolean;
  registrar: boolean;
  editar: boolean;
  eliminar: boolean;
}

export interface SystemUser {
  id: string;
  nombre: string;
  email: string;
  password: string;
  cargo: string;
  rol: UserRole;
  perfilTipo: PerfilTipo;
  activo: boolean;
  modulosPermitidos: ModuleKey[];
  permisos: GranularPermissions;
  ultimoAcceso: string;
}

export interface Company {
  id: string;
  razonSocial: string;
  cif: string;
  sector: string;
  contactoPrincipal: string;
  email: string;
  telefono: string;
  ciudad: string;
  direccion: string;
  estado: 'Activa' | 'Inactiva';
  fechaRegistro: string;
  notas?: string;
  eliminado?: boolean;
  fechaEliminacion?: string;
  esDemostracion?: boolean;
}

export type InvoiceStatus = 'Pagada' | 'Pendiente' | 'Vencida';

export interface Invoice {
  id: string;
  numero: string;
  empresaId: string;
  concepto: string;
  fechaEmision: string;
  fechaVencimiento: string;
  baseImponible: number;
  ivaPorcentaje: number;
  total: number;
  estado: 'Pagada' | 'Pendiente';
  fechaPago?: string;
  metodoPago:
    | 'Transferencia bancaria'
    | 'Domiciliación bancaria'
    | 'Confirming'
    | 'Tarjeta corporativa'
    | 'Transferencia SEPA';
  proformaDemo?: string;
  proyectoId?: string;
  esDemostracion?: boolean;
}

export type MovementType = 'Ingreso' | 'Gasto';

export interface FinancialMovement {
  id: string;
  fecha: string;
  concepto: string;
  categoria:
    | 'Cobro de facturas'
    | 'Anticipo de proyecto (50%)'
    | 'Saldo de proyecto (50%)'
    | 'Servicios profesionales'
    | 'Nóminas y Seguridad Social'
    | 'Alquiler e infraestructura'
    | 'Impuestos y tasas'
    | 'Suministros y software';
  tipo: MovementType;
  importe: number;
  referencia?: string;
  empresaId?: string;
  proyectoId?: string;
}

export interface Employee {
  id: string;
  nombre: string;
  apellidos: string;
  dni: string;
  puesto: string;
  departamento: 'Administración' | 'Operaciones' | 'Consultoría' | 'Finanzas' | 'Tecnología';
  email: string;
  telefono: string;
  fechaAlta: string;
  estado: 'Activo' | 'En permiso' | 'Inactivo';
  fechaBaja?: string;
}

export type ContractType = 'Indefinido' | 'Temporal' | 'Prácticas' | 'Obra y Servicio';

export interface Contract {
  id: string;
  codigo: string;
  empleadoId: string;
  tipo: ContractType;
  fechaInicio: string;
  fechaFin: string | null;
  salarioBrutoAnual: number;
  jornada: 'Completa' | 'Parcial';
  estado: 'Vigente' | 'Finalizado' | 'Renovado';
  observaciones?: string;
}

export type AlertThresholdType =
  | '15 días'
  | '7 días'
  | '5 días (Correo)'
  | '3 días'
  | 'Vencido';

export type NotificationChannel = 'Sistema' | 'Correo electrónico' | 'WhatsApp Business';

export type NotificationDeliveryState =
  | 'Generada'
  | 'Pendiente de configuración'
  | 'Enviada'
  | 'Error';

export interface NotificationLog {
  id: string;
  claveUnica: string;
  contratoId: string;
  codigoContrato: string;
  empleadoNombre: string;
  tipoAlerta: AlertThresholdType;
  diasRestantes: number;
  fechaEnvio: string;
  destinatario: string;
  canal: NotificationChannel;
  estado: NotificationDeliveryState;
  detalle?: string;
}

export interface WhatsAppConfig {
  numeroEmpresarial: string;
  destinatarios: string[];
  habilitado: boolean;
}

export type IndustrialServiceCategory =
  | 'Mantenimiento industrial'
  | 'Trabajos eléctricos'
  | 'Soldadura'
  | 'Pintura epóxica'
  | 'Mantenimiento de motores'
  | 'Grupos generadores'
  | 'Bombas de pozo profundo'
  | 'Cabezales de bombeo'
  | 'Anclaje de riego'
  | 'Drenajes';

export type ProjectPaymentMode =
  | '50% inicio / 50% finalizar'
  | '100% contra entrega'
  | 'Pendiente de confirmar';

export type ProjectPaymentState =
  | 'Pendiente de confirmar'
  | 'Pendiente'
  | 'Anticipo pagado (50%)'
  | 'Pagado';

export interface WorkProject {
  id: string;
  empresaId: string;
  empresaNombreFallback?: string;
  titulo: string;
  categoriaServicio: IndustrialServiceCategory;
  descripcion: string;
  detallesTecnicos: string[];
  garantia: string;
  durabilidad?: string;
  notasCondiciones?: string;
  fecha: string;
  presupuestoDemo: number | null;
  ivaPorcentaje: number;
  impuestosDemo: number | null;
  totalDemo: number | null;
  modalidadPago: ProjectPaymentMode;
  anticipoDemo: number;
  saldoPendienteDemo: number;
  estadoPago: ProjectPaymentState;
  proformaDemoNumero: string;
  facturaDemoNumero?: string;
  esDemostracion: true;
}
