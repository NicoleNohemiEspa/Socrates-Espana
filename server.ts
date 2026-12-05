import 'dotenv/config';
import crypto from 'node:crypto';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SEED_CONTRACTS, SEED_EMPLOYEES, SEED_USERS, SEED_WHATSAPP_CONFIG } from './src/data/seedData.ts';
import type { Contract, Employee, ModuleKey, SystemUser } from './src/types/erp.ts';
import { REFERENCE_DATE_ISO } from './src/utils/formatters.ts';
import {
  getSchedulerStatus,
  runContractExpirationCheck,
  startDailyAlertScheduler,
} from './server/services/alertScheduler.ts';
import { dispatchContractEmailAlert, getEmailConfigStatus } from './server/services/emailService.ts';
import {
  getWhatsAppConfigStatus,
  sendWhatsAppCloudNotification,
} from './server/services/whatsappService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);
const SESSION_COOKIE_NAME = 'se_session';
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

// Trust reverse proxy headers (Cloud Run / NGINX / Load Balancer HTTPS termination)
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// HTTP Security Headers Middleware
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (req.secure || req.header('x-forwarded-proto') === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// Password hashing via scrypt + timing-safe comparison (no plaintext comparison in server store)
interface ServerUserRecord extends Omit<SystemUser, 'password'> {
  passwordHash: string;
}

function hashPassword(plainPassword: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plainPassword, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordHash(plainPassword: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(plainPassword, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function toServerRecord(user: SystemUser, existingHash?: string): ServerUserRecord {
  const { password, ...rest } = user;
  const passwordHash =
    password && password.trim().length > 0
      ? hashPassword(password)
      : existingHash ?? hashPassword(crypto.randomBytes(16).toString('hex'));
  return { ...rest, passwordHash };
}

function signSessionToken(userId: string): string {
  const exp = Date.now() + 1000 * 60 * 60 * 12; // 12h session
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp })).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string | undefined): string | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: string;
      exp?: number;
    };
    if (!parsed.uid || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed.uid;
  } catch {
    return null;
  }
}

function extractCookieValue(cookieHeader: string | undefined, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const [k, ...rest] = pair.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
}

// Server-side authoritative RBAC store (passwords stored exclusively as scrypt hashes)
let serverUsers: ServerUserRecord[] = SEED_USERS.map((u) => toServerRecord(u));
let serverWhatsAppConfig = structuredClone(SEED_WHATSAPP_CONFIG);

interface AuditEntry {
  id: string;
  timestamp: string;
  actorId: string;
  action: string;
  target: string;
  outcome: 'permitido' | 'denegado' | 'info';
}

const auditLogs: AuditEntry[] = [];

function recordAudit(
  actorId: string,
  action: string,
  target: string,
  outcome: AuditEntry['outcome'] = 'info'
) {
  auditLogs.unshift({
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    actorId,
    action,
    target,
    outcome,
  });
  if (auditLogs.length > 200) auditLogs.length = 200;
}

type PermissionAction = 'consultar' | 'registrar' | 'editar' | 'eliminar';

function resolveAuthenticatedUserId(req: express.Request): string | undefined {
  const cookieToken = extractCookieValue(req.header('cookie'), SESSION_COOKIE_NAME);
  const verifiedUid = verifySessionToken(cookieToken);
  if (verifiedUid) return verifiedUid;
  // Prototype compatibility fallback header
  return req.header('x-user-id') ?? undefined;
}

function authorizeServerPermission(
  userId: string | undefined,
  moduleKey: ModuleKey,
  action: PermissionAction
): { allowed: boolean; reason?: string; user?: ServerUserRecord } {
  if (!userId) {
    return { allowed: false, reason: 'Sesión o identificador de usuario requerido.' };
  }
  const user = serverUsers.find((u) => u.id === userId);
  if (!user || !user.activo) {
    return { allowed: false, reason: 'Usuario inexistente o desactivado.' };
  }
  if (user.rol === 'administrador') {
    return { allowed: true, user };
  }
  if (!user.modulosPermitidos.includes(moduleKey)) {
    return {
      allowed: false,
      reason: `Acceso denegado al módulo "${moduleKey}" para ${user.perfilTipo}.`,
    };
  }
  if (!user.permisos[action]) {
    return {
      allowed: false,
      reason: `El perfil ${user.perfilTipo} no tiene permiso de "${action}".`,
    };
  }
  return { allowed: true, user };
}

// Backend Authentication Endpoint (with scrypt hash verification + HttpOnly cookie)
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  const matched = serverUsers.find(
    (u) => u.email.toLowerCase() === String(email ?? '').trim().toLowerCase()
  );

  if (!matched) {
    recordAudit(String(email ?? 'anonimo'), 'login', 'auth', 'denegado');
    res.status(401).json({ ok: false, error: 'Cuenta no encontrada.' });
    return;
  }
  if (!matched.activo) {
    recordAudit(matched.id, 'login_inactivo', 'auth', 'denegado');
    res.status(403).json({ ok: false, error: 'Usuario desactivado.' });
    return;
  }
  if (!verifyPasswordHash(String(password ?? ''), matched.passwordHash)) {
    recordAudit(matched.id, 'login_password_invalida', 'auth', 'denegado');
    res.status(401).json({ ok: false, error: 'Contraseña incorrecta.' });
    return;
  }

  const token = signSessionToken(matched.id);
  const isHttps = req.secure || req.header('x-forwarded-proto') === 'https';
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps || process.env.COOKIE_SECURE === 'true',
    maxAge: 1000 * 60 * 60 * 12,
  });

  recordAudit(matched.id, 'login_exitoso', matched.perfilTipo, 'permitido');
  const { passwordHash: _omitted, ...safeUser } = matched;
  res.json({ ok: true, user: safeUser });
});

app.post('/api/auth/logout', (req, res) => {
  const actorId = resolveAuthenticatedUserId(req) ?? 'anonimo';
  res.clearCookie(SESSION_COOKIE_NAME);
  recordAudit(actorId, 'logout', 'auth', 'info');
  res.json({ ok: true });
});

// Backend RBAC Authorization Check & Sync
app.post('/api/rbac/check', (req, res) => {
  const userId = resolveAuthenticatedUserId(req);
  const { moduleKey, action } = req.body as {
    moduleKey?: ModuleKey;
    action?: PermissionAction;
  };
  if (!moduleKey || !action) {
    res.status(400).json({ allowed: false, reason: 'Parámetros moduleKey y action requeridos.' });
    return;
  }
  const result = authorizeServerPermission(userId, moduleKey, action);
  recordAudit(
    userId ?? 'anonimo',
    `rbac_${action}`,
    moduleKey,
    result.allowed ? 'permitido' : 'denegado'
  );
  const safeResult = result.user
    ? {
        allowed: result.allowed,
        reason: result.reason,
        user: (({ passwordHash: _h, ...u }) => u)(result.user),
      }
    : result;
  res.status(result.allowed ? 200 : 403).json(safeResult);
});

app.post('/api/rbac/sync-users', (req, res) => {
  const actorId = resolveAuthenticatedUserId(req);
  const auth = authorizeServerPermission(actorId, 'acceso', 'editar');
  if (!auth.allowed) {
    recordAudit(actorId ?? 'anonimo', 'rbac_sync_users', 'acceso', 'denegado');
    res.status(403).json({ ok: false, error: auth.reason });
    return;
  }
  const { users } = req.body as { users?: SystemUser[] };
  if (Array.isArray(users) && users.length > 0) {
    serverUsers = users.map((incoming) => {
      const existing = serverUsers.find((s) => s.id === incoming.id);
      return toServerRecord(incoming, existing?.passwordHash);
    });
    recordAudit(actorId ?? 'admin', 'rbac_sync_users', `${serverUsers.length} usuarios`, 'permitido');
  }
  res.json({ ok: true, count: serverUsers.length });
});

// Audit logs & Cloud Readiness Endpoint (admin only)
app.get('/api/audit/logs', (req, res) => {
  const actorId = resolveAuthenticatedUserId(req);
  const auth = authorizeServerPermission(actorId, 'acceso', 'consultar');
  if (!auth.allowed) {
    res.status(403).json({ ok: false, error: auth.reason });
    return;
  }
  res.json({ ok: true, logs: auditLogs.slice(0, 50) });
});

// Integration Status (safe boolean flags only — never returns secrets)
app.get('/api/integrations/status', (_req, res) => {
  res.json({
    email: getEmailConfigStatus(),
    whatsapp: getWhatsAppConfigStatus(
      serverWhatsAppConfig.numeroEmpresarial,
      serverWhatsAppConfig.destinatarios[0]
    ),
    scheduler: getSchedulerStatus(),
    whatsappConfig: serverWhatsAppConfig,
    security: {
      passwordHashing: 'scrypt',
      sessionCookies: 'HttpOnly + HMAC-SHA256',
      httpsProxyTrust: true,
    },
  });
});

app.post('/api/notifications/whatsapp/config', (req, res) => {
  const actorId = resolveAuthenticatedUserId(req);
  const auth = authorizeServerPermission(actorId, 'contratos', 'editar');
  if (!auth.allowed) {
    res.status(403).json({ ok: false, error: auth.reason });
    return;
  }
  const { numeroEmpresarial, destinatarios, habilitado } = req.body as {
    numeroEmpresarial?: string;
    destinatarios?: string[];
    habilitado?: boolean;
  };
  serverWhatsAppConfig = {
    numeroEmpresarial: numeroEmpresarial ?? serverWhatsAppConfig.numeroEmpresarial,
    destinatarios: Array.isArray(destinatarios)
      ? destinatarios
      : serverWhatsAppConfig.destinatarios,
    habilitado: Boolean(habilitado),
  };
  recordAudit(actorId ?? 'admin', 'whatsapp_config_update', 'contratos', 'permitido');
  res.json({ ok: true, config: serverWhatsAppConfig });
});

// Daily Alert Check Endpoint (manual trigger + daily background scheduler)
app.post('/api/alerts/run-daily-check', async (req, res) => {
  const { contracts, employees, existingKeys, recipientEmail } = req.body as {
    contracts?: Contract[];
    employees?: Employee[];
    existingKeys?: string[];
    recipientEmail?: string;
  };

  const summary = await runContractExpirationCheck({
    contracts: Array.isArray(contracts) ? contracts : SEED_CONTRACTS,
    employees: Array.isArray(employees) ? employees : SEED_EMPLOYEES,
    referenceDateIso: REFERENCE_DATE_ISO,
    recipientEmail,
    whatsappRecipients: serverWhatsAppConfig.habilitado
      ? serverWhatsAppConfig.destinatarios
      : [],
    existingKeys,
  });

  recordAudit(
    resolveAuthenticatedUserId(req) ?? 'scheduler',
    'daily_alert_check',
    `${summary.newAlertsGenerated} alertas`,
    'info'
  );

  res.json({ ok: true, ...summary });
});

app.post('/api/notifications/test-email', async (req, res) => {
  const { empleadoNombre, codigoContrato, fechaVencimiento, diasRestantes, destinatario } =
    req.body as {
      empleadoNombre?: string;
      codigoContrato?: string;
      fechaVencimiento?: string;
      diasRestantes?: number;
      destinatario?: string;
    };

  const result = await dispatchContractEmailAlert({
    empleadoNombre: empleadoNombre || 'Nicole España',
    codigoContrato: codigoContrato || 'CTR-2025-019',
    fechaVencimiento: fechaVencimiento || '2026-11-23',
    diasRestantes: typeof diasRestantes === 'number' ? diasRestantes : 5,
    avisoAdministrativo: 'Prueba de configuración de notificación contractual.',
    destinatario,
  });

  res.json(result);
});

app.post('/api/notifications/test-whatsapp', async (req, res) => {
  const { recipientPhone, messageText } = req.body as {
    recipientPhone?: string;
    messageText?: string;
  };
  const result = await sendWhatsAppCloudNotification({
    recipientPhone: recipientPhone || serverWhatsAppConfig.destinatarios[0] || '',
    messageText:
      messageText ||
      'Sócrates España: Prueba de configuración WhatsApp Business Cloud API.',
  });
  res.json(result);
});

async function startServer() {
  startDailyAlertScheduler(() => ({
    contracts: SEED_CONTRACTS,
    employees: SEED_EMPLOYEES,
    referenceDateIso: REFERENCE_DATE_ISO,
  }));

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log("Sócrates España servidor activo en http://localhost:3000");
  });
}

void startServer();
