import net from 'node:net';

export interface EmailConfigStatus {
  configured: boolean;
  hostSet: boolean;
  userSet: boolean;
  passSet: boolean;
  from: string;
  to: string;
  missingVars: string[];
}

export interface ContractEmailPayload {
  empleadoNombre: string;
  codigoContrato: string;
  fechaVencimiento: string;
  diasRestantes: number;
  avisoAdministrativo: string;
  destinatario?: string;
}

export interface EmailSendResult {
  ok: boolean;
  configured: boolean;
  estado: 'Enviada' | 'Pendiente de configuración' | 'Error';
  destinatario: string;
  asunto: string;
  detalle: string;
}

export function getEmailConfigStatus(): EmailConfigStatus {
  const host = process.env.SMTP_HOST?.trim() ?? '';
  const user = process.env.SMTP_USER?.trim() ?? '';
  const pass = process.env.SMTP_PASS?.trim() ?? '';
  const from = process.env.ALERT_EMAIL_FROM?.trim() || 'alertas@socrates-espana.es';
  const to = process.env.ALERT_EMAIL_TO?.trim() || 'administracion@socrates-espana.es';

  const missingVars: string[] = [];
  if (!host) missingVars.push('SMTP_HOST');
  if (!user) missingVars.push('SMTP_USER');
  if (!pass) missingVars.push('SMTP_PASS');

  return {
    configured: missingVars.length === 0,
    hostSet: Boolean(host),
    userSet: Boolean(user),
    passSet: Boolean(pass),
    from,
    to,
    missingVars,
  };
}

export function buildContractAlertEmailText(payload: ContractEmailPayload): {
  subject: string;
  body: string;
} {
  const subject = `[Sócrates España] Alerta contractual (${payload.diasRestantes} días) — ${payload.codigoContrato}`;
  const body = [
    'SÓCRATES ESPAÑA — SISTEMA ADMINISTRATIVO WEB',
    'Aviso automático de seguimiento contractual',
    '',
    `Empleado: ${payload.empleadoNombre}`,
    `Código de contrato: ${payload.codigoContrato}`,
    `Fecha de vencimiento: ${payload.fechaVencimiento}`,
    `Días restantes: ${payload.diasRestantes}`,
    `Aviso administrativo: ${payload.avisoAdministrativo}`,
    '',
    'Por favor, revise este contrato en el módulo Contratos y Alertas para gestionar su renovación o cierre.',
  ].join('\n');

  return { subject, body };
}

/**
 * Verifies SMTP TCP connectivity when environment credentials exist.
 * Never fabricates an external email send when SMTP variables are unconfigured.
 */
export async function dispatchContractEmailAlert(
  payload: ContractEmailPayload
): Promise<EmailSendResult> {
  const cfg = getEmailConfigStatus();
  const recipient = payload.destinatario?.trim() || cfg.to;
  const { subject } = buildContractAlertEmailText(payload);

  if (!cfg.configured) {
    return {
      ok: false,
      configured: false,
      estado: 'Pendiente de configuración',
      destinatario: recipient,
      asunto: subject,
      detalle: `Faltan variables de entorno SMTP (${cfg.missingVars.join(', ')}). Configure .env y agregue transporte SMTP (p. ej. nodemailer) para envío real.`,
    };
  }

  const host = process.env.SMTP_HOST!.trim();
  const port = Number(process.env.SMTP_PORT || '587');

  try {
    await new Promise<void>((resolve, reject) => {
      const socket = net.createConnection({ host, port, timeout: 4000 }, () => {
        socket.end();
        resolve();
      });
      socket.on('timeout', () => {
        socket.destroy();
        reject(new Error(`Tiempo de espera agotado al conectar con ${host}:${port}`));
      });
      socket.on('error', (err) => reject(err));
    });

    return {
      ok: false,
      configured: true,
      estado: 'Pendiente de configuración',
      destinatario: recipient,
      asunto: subject,
      detalle: `Servidor SMTP ${host}:${port} accesible. Instale e integre el cliente SMTP autenticado (nodemailer) en server/services/emailService.ts para completar el despacho TLS.`,
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      estado: 'Error',
      destinatario: recipient,
      asunto: subject,
      detalle: err instanceof Error ? err.message : 'Error de conexión con servidor SMTP',
    };
  }
}
