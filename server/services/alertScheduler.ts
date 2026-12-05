import type { Contract, Employee, NotificationLog } from '../../src/types/erp.ts';
import { dispatchContractEmailAlert } from './emailService.ts';
import { sendWhatsAppCloudNotification } from './whatsappService.ts';

export interface SchedulerRunSummary {
  executedAt: string;
  contractsScanned: number;
  newAlertsGenerated: number;
  logs: NotificationLog[];
}

const sentKeyRegistry = new Set<string>();
const serverNotificationHistory: NotificationLog[] = [];
let lastRunTimestamp: string | null = null;
let dailyTimer: ReturnType<typeof setInterval> | null = null;

function diffDaysFromDate(targetIso: string, referenceIso: string): number {
  const ref = new Date(`${referenceIso}T12:00:00`);
  const target = new Date(`${targetIso}T12:00:00`);
  return Math.round((target.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24));
}

export async function runContractExpirationCheck(params: {
  contracts: Contract[];
  employees: Employee[];
  referenceDateIso: string;
  recipientEmail?: string;
  whatsappRecipients?: string[];
  existingKeys?: string[];
}): Promise<SchedulerRunSummary> {
  for (const key of params.existingKeys ?? []) {
    sentKeyRegistry.add(key);
  }

  const createdLogs: NotificationLog[] = [];
  const recipientEmail =
    params.recipientEmail?.trim() ||
    process.env.ALERT_EMAIL_TO?.trim() ||
    'administracion@socrates-espana.es';

  for (const contract of params.contracts) {
    if (contract.estado !== 'Vigente' || !contract.fechaFin || contract.tipo === 'Indefinido') {
      continue;
    }

    const days = diffDaysFromDate(contract.fechaFin, params.referenceDateIso);
    const emp = params.employees.find((e) => e.id === contract.empleadoId);
    const empleadoNombre = emp ? `${emp.nombre} ${emp.apellidos}` : 'Empleado';

    const tryRecord = async (
      tipoAlerta: NotificationLog['tipoAlerta'],
      canal: NotificationLog['canal'],
      destinatario: string,
      aviso: string
    ) => {
      const claveUnica = `${contract.id}:${tipoAlerta}:${canal}`;
      if (sentKeyRegistry.has(claveUnica)) return;
      sentKeyRegistry.add(claveUnica);

      let estado: NotificationLog['estado'] = 'Generada';
      let detalle = aviso;

      if (canal === 'Correo electrónico') {
        const res = await dispatchContractEmailAlert({
          empleadoNombre,
          codigoContrato: contract.codigo,
          fechaVencimiento: contract.fechaFin!,
          diasRestantes: days,
          avisoAdministrativo: aviso,
          destinatario,
        });
        estado = res.estado;
        detalle = res.detalle;
      } else if (canal === 'WhatsApp Business') {
        const res = await sendWhatsAppCloudNotification({
          recipientPhone: destinatario,
          messageText: `[Sócrates España] Alerta contractual ${contract.codigo} (${empleadoNombre}): vence el ${contract.fechaFin} (${days} días restantes).`,
        });
        estado = res.estado;
        detalle = res.detalle;
      }

      const log: NotificationLog = {
        id: `srv-notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        claveUnica,
        contratoId: contract.id,
        codigoContrato: contract.codigo,
        empleadoNombre,
        tipoAlerta,
        diasRestantes: days,
        fechaEnvio: params.referenceDateIso,
        destinatario,
        canal,
        estado,
        detalle,
      };
      serverNotificationHistory.unshift(log);
      createdLogs.push(log);
    };

    if (days < 0) {
      await tryRecord(
        'Vencido',
        'Sistema',
        'Administración Sócrates España',
        `Contrato vencido (${contract.fechaFin}). Requiere gestión inmediata.`
      );
    } else {
      if (days <= 15) {
        await tryRecord(
          '15 días',
          'Sistema',
          'Administración Sócrates España',
          `Primera alerta preventiva (15 días antes). Faltan ${days} días.`
        );
      }
      if (days <= 7) {
        await tryRecord(
          '7 días',
          'Sistema',
          'Administración Sócrates España',
          `Segunda alerta (7 días antes). Faltan ${days} días.`
        );
      }
      if (days === 5) {
        await tryRecord(
          '5 días (Correo)',
          'Correo electrónico',
          recipientEmail,
          `Notificación especial por correo electrónico a los 5 días del vencimiento.`
        );
      }
      if (days <= 3) {
        await tryRecord(
          '3 días',
          'Sistema',
          'Administración Sócrates España',
          `Tercera alerta crítica (3 días antes). Faltan ${days} días.`
        );
        for (const phone of params.whatsappRecipients ?? []) {
          await tryRecord(
            '3 días',
            'WhatsApp Business',
            phone,
            'Notificación de vencimiento crítico (3 días).'
          );
        }
      }
    }
  }

  lastRunTimestamp = new Date().toISOString();
  return {
    executedAt: lastRunTimestamp,
    contractsScanned: params.contracts.length,
    newAlertsGenerated: createdLogs.length,
    logs: createdLogs,
  };
}

export function startDailyAlertScheduler(getContractsAndEmployees: () => { contracts: Contract[]; employees: Employee[]; referenceDateIso: string }) {
  if (dailyTimer) return;
  const ONE_DAY_MS = 24 * 60 * 60 * 1000;

  // Initial check on server start
  const initial = getContractsAndEmployees();
  void runContractExpirationCheck(initial);

  // Automatic daily scheduled check independent of browser sessions
  dailyTimer = setInterval(() => {
    const data = getContractsAndEmployees();
    void runContractExpirationCheck(data);
  }, ONE_DAY_MS);
}

export function getSchedulerStatus() {
  return {
    active: Boolean(dailyTimer),
    intervalHours: 24,
    lastRunTimestamp,
    trackedDeduplicationKeys: sentKeyRegistry.size,
    serverLogsCount: serverNotificationHistory.length,
  };
}
