import {
  AlertThresholdType,
  Contract,
  Employee,
  Invoice,
  NotificationLog,
} from '../types/erp';

// Reference baseline date aligned with the current system environment
export const REFERENCE_DATE_ISO = '2026-11-18';

export function getReferenceDate(): Date {
  return new Date(`${REFERENCE_DATE_ISO}T12:00:00`);
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDateES(isoDate: string | null | undefined): string {
  if (!isoDate) return 'Sin fecha fin';
  const date = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function daysBetweenReference(targetIso: string): number {
  const ref = getReferenceDate();
  const target = new Date(`${targetIso}T12:00:00`);
  const diffMs = target.getTime() - ref.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export type ComputedInvoiceState = 'Pagada' | 'Vencida' | 'Próxima a vencer' | 'Pendiente';

export function getComputedInvoiceState(invoice: Invoice): {
  state: ComputedInvoiceState;
  daysDelta: number;
  label: string;
} {
  if (invoice.estado === 'Pagada') {
    return {
      state: 'Pagada',
      daysDelta: 0,
      label: invoice.fechaPago ? `Pagada el ${formatDateES(invoice.fechaPago)}` : 'Pagada',
    };
  }

  const days = daysBetweenReference(invoice.fechaVencimiento);
  if (days < 0) {
    const overdueDays = Math.abs(days);
    return {
      state: 'Vencida',
      daysDelta: days,
      label: `Vencida hace ${overdueDays} ${overdueDays === 1 ? 'día' : 'días'}`,
    };
  }
  if (days <= 15) {
    return {
      state: 'Próxima a vencer',
      daysDelta: days,
      label: days === 0 ? 'Vence hoy' : `Vence en ${days} ${days === 1 ? 'día' : 'días'}`,
    };
  }
  return {
    state: 'Pendiente',
    daysDelta: days,
    label: `Vence en ${days} días`,
  };
}

export type ContractAlertLevel =
  | 'vencido'
  | 'alerta_3'
  | 'alerta_5_correo'
  | 'alerta_7'
  | 'alerta_15'
  | 'proximo_30'
  | 'vigente'
  | 'indefinido'
  | 'cerrado';

export function getContractStatusInfo(contract: Contract): {
  level: ContractAlertLevel;
  daysRemaining: number | null;
  progressPercent: number;
  label: string;
  thresholdStage: AlertThresholdType | null;
} {
  if (contract.estado === 'Finalizado' || contract.estado === 'Renovado') {
    return {
      level: 'cerrado',
      daysRemaining: null,
      progressPercent: 100,
      label: contract.estado,
      thresholdStage: null,
    };
  }

  if (!contract.fechaFin || contract.tipo === 'Indefinido') {
    return {
      level: 'indefinido',
      daysRemaining: null,
      progressPercent: 100,
      label: 'Vigente · Indefinido',
      thresholdStage: null,
    };
  }

  const daysRemaining = daysBetweenReference(contract.fechaFin);
  const start = new Date(`${contract.fechaInicio}T12:00:00`).getTime();
  const end = new Date(`${contract.fechaFin}T12:00:00`).getTime();
  const now = getReferenceDate().getTime();
  const total = Math.max(1, end - start);
  const elapsed = Math.min(total, Math.max(0, now - start));
  const progressPercent = Math.round((elapsed / total) * 100);

  if (daysRemaining < 0) {
    const overdue = Math.abs(daysRemaining);
    return {
      level: 'vencido',
      daysRemaining,
      progressPercent: 100,
      label: `Vencido hace ${overdue} ${overdue === 1 ? 'día' : 'días'}`,
      thresholdStage: 'Vencido',
    };
  }

  if (daysRemaining <= 3) {
    return {
      level: 'alerta_3',
      daysRemaining,
      progressPercent,
      label: daysRemaining === 0 ? 'Vence hoy (Alerta 3 días)' : `Alerta 3 días · ${daysRemaining}d restantes`,
      thresholdStage: '3 días',
    };
  }

  if (daysRemaining <= 5) {
    return {
      level: 'alerta_5_correo',
      daysRemaining,
      progressPercent,
      label:
        daysRemaining === 5
          ? 'Aviso especial correo · 5 días'
          : `Alerta 5 días · ${daysRemaining}d restantes`,
      thresholdStage: '5 días (Correo)',
    };
  }

  if (daysRemaining <= 7) {
    return {
      level: 'alerta_7',
      daysRemaining,
      progressPercent,
      label: `Alerta 7 días · ${daysRemaining}d restantes`,
      thresholdStage: '7 días',
    };
  }

  if (daysRemaining <= 15) {
    return {
      level: 'alerta_15',
      daysRemaining,
      progressPercent,
      label: `Alerta 15 días · ${daysRemaining}d restantes`,
      thresholdStage: '15 días',
    };
  }

  if (daysRemaining <= 30) {
    return {
      level: 'proximo_30',
      daysRemaining,
      progressPercent,
      label: `Próximo a vencer · ${daysRemaining}d`,
      thresholdStage: null,
    };
  }

  return {
    level: 'vigente',
    daysRemaining,
    progressPercent,
    label: `Vigente · ${daysRemaining} días restantes`,
    thresholdStage: null,
  };
}

export function isContractExpiringSoon(contract: Contract): boolean {
  const lvl = getContractStatusInfo(contract).level;
  return (
    lvl === 'alerta_3' ||
    lvl === 'alerta_5_correo' ||
    lvl === 'alerta_7' ||
    lvl === 'alerta_15' ||
    lvl === 'proximo_30'
  );
}

/**
 * Generates deduplicated escalated alert entries for contracts hitting 15, 7, 5 (special email), 3 days, or expired.
 * Never duplicates an existing claveUnica (${contratoId}:${tipoAlerta}:${canal}).
 */
export function buildEscalatedAlerts(
  contracts: Contract[],
  employees: Employee[],
  existingLogs: NotificationLog[],
  recipientEmail: string,
  whatsappRecipients: string[]
): NotificationLog[] {
  const existingKeys = new Set(existingLogs.map((l) => l.claveUnica));
  const generated: NotificationLog[] = [];

  for (const contract of contracts) {
    if (contract.estado !== 'Vigente' || !contract.fechaFin || contract.tipo === 'Indefinido') {
      continue;
    }

    const days = daysBetweenReference(contract.fechaFin);
    const emp = employees.find((e) => e.id === contract.empleadoId);
    const empleadoNombre = emp ? `${emp.nombre} ${emp.apellidos}` : 'Empleado registrado';

    const stagesToTrigger: { tipo: AlertThresholdType; canal: NotificationLog['canal']; destinatario: string; detalle: string }[] = [];

    if (days < 0) {
      stagesToTrigger.push({
        tipo: 'Vencido',
        canal: 'Sistema',
        destinatario: 'Administración Sócrates España',
        detalle: `Contrato vencido el ${formatDateES(contract.fechaFin)}. Requiere cierre o renovación.`,
      });
    } else {
      if (days <= 15) {
        stagesToTrigger.push({
          tipo: '15 días',
          canal: 'Sistema',
          destinatario: 'Administración Sócrates España',
          detalle: `Primera alerta preventiva (umbral 15 días). Faltan ${days} días para finalizar.`,
        });
      }
      if (days <= 7) {
        stagesToTrigger.push({
          tipo: '7 días',
          canal: 'Sistema',
          destinatario: 'Administración Sócrates España',
          detalle: `Segunda alerta de seguimiento (umbral 7 días). Faltan ${days} días.`,
        });
      }
      if (days === 5) {
        stagesToTrigger.push({
          tipo: '5 días (Correo)',
          canal: 'Correo electrónico',
          destinatario: recipientEmail,
          detalle: `Notificación especial por correo electrónico a 5 días del vencimiento (${formatDateES(contract.fechaFin)}).`,
        });
      }
      if (days <= 3) {
        stagesToTrigger.push({
          tipo: '3 días',
          canal: 'Sistema',
          destinatario: 'Administración Sócrates España',
          detalle: `Tercera alerta crítica (umbral 3 días). Faltan ${days} días para finalizar.`,
        });
        if (whatsappRecipients.length > 0) {
          stagesToTrigger.push({
            tipo: '3 días',
            canal: 'WhatsApp Business',
            destinatario: whatsappRecipients.join(', '),
            detalle: `Preparado para envío vía WhatsApp Cloud API (requiere token y autorización Meta en servidor).`,
          });
        }
      }
    }

    for (const item of stagesToTrigger) {
      const claveUnica = `${contract.id}:${item.tipo}:${item.canal}`;
      if (!existingKeys.has(claveUnica)) {
        existingKeys.add(claveUnica);
        generated.push({
          id: `notif-${contract.id}-${item.tipo.replace(/\s+/g, '')}-${item.canal.replace(/\s+/g, '')}`,
          claveUnica,
          contratoId: contract.id,
          codigoContrato: contract.codigo,
          empleadoNombre,
          tipoAlerta: item.tipo,
          diasRestantes: days,
          fechaEnvio: REFERENCE_DATE_ISO,
          destinatario: item.destinatario,
          canal: item.canal,
          estado: item.canal === 'Sistema' ? 'Generada' : 'Pendiente de configuración',
          detalle: item.detalle,
        });
      }
    }
  }

  return generated;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

export function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escapeCell = (value: string | number) => {
    const str = String(value ?? '');
    if (str.includes(';') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent =
    '\uFEFF' +
    [headers.map(escapeCell).join(';'), ...rows.map((r) => r.map(escapeCell).join(';'))].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
