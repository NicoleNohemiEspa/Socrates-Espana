# Handoff Técnico — Sistema Administrativo Web Sócrates España

Este documento describe la arquitectura actual del **Sistema Administrativo Web de Sócrates España**, escrito 100 % en **TypeScript**, con servidor Express (`server.ts`), identidad corporativa oficial integrada con `Logo_SE`, operación en **Dólares Estadounidenses (USD $)** y control de acceso granular.

---

## 1. Stack Tecnológico (100 % TypeScript)

Todo el código fuente está escrito estrictamente en **TypeScript (`.ts` y `.tsx`)**, con `"allowJs": false` en `tsconfig.json`:

- **Frontend:** React 19 + TypeScript (`src/**/*.tsx`, `src/**/*.ts`)
- **Backend y Scheduler:** Node.js + Express (`server.ts`, `server/services/*.ts`)
- **Empaquetador:** Vite 8 (`vite.config.ts`) integrado como middleware en `server.ts`
- **Estilos:** Tailwind CSS v4 (`src/index.css`) con paleta corporativa **Azul Marino (`#0A192F`)**, **Azul Eléctrico (`#1D63ED`)**, **Vino / Bordó (`#881337` / `#6B0F2B`)**, **Dorado (`#D4A017`)**, **Blanco (`#FFFFFF`)** y **Gris Claro (`#F4F6FA`)**.
- **Logotipo Oficial:** Archivo oficial `public/assets/aistudio/Logo_SE_0db98896.png` integrado mediante `src/components/ui/BrandLogo.tsx` en Login, Sidebar, Panel General, Facturación, Proformas y Manual de Usuario.

---

## 2. Usuarios, Perfiles y Almacenamiento de Logins

### 2.1. Perfiles actuales (3 cuentas independientes)

| Nombre | Perfil / Rol | Correo (Login) | Contraseña inicial | Permisos por acción | Módulos asignados |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Noe Pilca** | `Administrador` (`administrador`) | `npilca@socrates-espana.es` | `Socrates2026!` | Consultar, Registrar, Editar, Eliminar | Todos los 9 módulos |
| **Jessica Caicedo** | `Analista` (`autorizado`) | `jcaicedo@socrates-espana.es` | `Jessica2026!` | Consultar, Registrar | `resumen`, `empresas`, `facturacion`, `finanzas`, `proyectos`, `manual` |
| **Nicole España** | `Asistente` (`autorizado`) | `nespana@socrates-espana.es` | `Nicole2026!` | Consultar, Registrar, Editar | `resumen`, `empresas`, `empleados`, `contratos`, `proyectos`, `manual` |

### 2.2. Dónde se guardan los logins y seguridad en servidor

1. **Modelo de datos:** `src/types/erp.ts` (`SystemUser`, `PerfilTipo`, `GranularPermissions`).
2. **Datos semilla iniciales:** `src/data/seedData.ts` (`SEED_USERS`).
3. **Persistencia en navegador:** `src/App.tsx` (`STORAGE_KEY = 'socrates_espana_erp_v4'` en `localStorage`, con migración automática desde `v3`).
4. **Seguridad y Validación en Backend (`server.ts`):**
   - Las contraseñas se almacenan en la memoria del servidor mediante **hash `scrypt` + salt aleatorio** y se verifican con `crypto.timingSafeEqual`.
   - `POST /api/auth/login` emite cookie `HttpOnly` (`se_session`) firmada con HMAC-SHA256 (`SESSION_SECRET`), y `POST /api/auth/logout` la invalida.
   - `POST /api/rbac/check`, `POST /api/rbac/sync-users` y `GET /api/audit/logs` validan sesión, rol y permiso por acción en backend y registran operaciones relevantes en `auditLogs`.

---

## 3. Despliegue Cloud y Seguridad

1. **HTTPS y SSL/TLS:** `server.ts` habilita `app.set('trust proxy', 1)` y cabeceras `Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options` y `Referrer-Policy`. En nube (Cloud Run, VPS con Nginx o AWS ALB) debe configurarse terminación SSL/TLS obligatoria.
2. **Variables de Entorno:** Configurar `SESSION_SECRET`, `COOKIE_SECURE=true`, `SMTP_*`, `WHATSAPP_*` y `DATABASE_URL` únicamente en el panel de secretos del proveedor cloud (nunca subir `.env` al repositorio).
3. **Base de Datos y Copias de Seguridad:** Conectar una instancia administrada (PostgreSQL / MySQL) con acceso restringido por red privada/VPC y respaldos automáticos diarios (`BACKUP_RETENTION_DAYS=30`).

---

## 4. Ejecución en Local y Producción

```bash
npm install
npm run dev      # Inicia server.ts + Vite en http://localhost:3000
npm run lint     # Verificación estricta TypeScript (tsc --noEmit)
npm run build    # Compila frontend en /dist
npm start        # Inicia servidor Node en producción (NODE_ENV=production node server.ts)
```
