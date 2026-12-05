# Manual de Usuario — Sistema Administrativo Web Sócrates España

> **AVISO IMPORTANTE:** Este sistema incluye registros y presupuestos de **demostración académica**. Los valores ficticios o pendientes no corresponden necesariamente a operaciones tributarias reales de Sócrates España. Toda la operación monetaria se expresa en **Dólares Estadounidenses (USD $)**.

---

## 1. Inicio de Sesión y Navegación General

- **Pantalla de acceso:** Ingrese su correo corporativo y contraseña o utilice los accesos rápidos según el perfil asignado:
  - **Administrador (`Noe Pilca`):** `npilca@socrates-espana.es`
  - **Analista (`Jessica Caicedo`):** `jcaicedo@socrates-espana.es`
  - **Asistente (`Nicole España`):** `nespana@socrates-espana.es`
- **Botón Volver:** Ubicado en la barra superior de todas las pantallas internas. Regresa a la vista visitada anteriormente o al **Panel General** si no existe historial previo.
- **Iconos de información `(i)`:** Muestran ayuda contextual al pasar el cursor o al pulsar en dispositivos táctiles.

---

## 2. Panel General (`RF_01`)

- **Propósito:** Centralizar los indicadores clave de la empresa en tiempo real.
- **Tarjetas principales:**
  1. **Balance financiero neto (USD):** Diferencia entre ingresos y gastos registrados.
  2. **Facturación pendiente de cobro:** Importe de facturas aún no cobradas.
  3. **Alertas de contratos:** Contratos que requieren seguimiento por vencimiento.
  4. **Estructura operativa:** Cantidad de empresas vigentes y empleados activos/en permiso.
- **Contadores automáticos de contratos:** Total, Vigentes, Próximos a vencer, Vencidos, Finalizados y Personas con contratos vencidos.
- **Gráfico Evolución de ingresos y gastos (USD · 2026):** Compara mensualmente ingresos frente a gastos en dólares.

---

## 3. Empresas (`RF_01`)

- **Propósito:** Administrar el directorio empresarial vinculado a facturas, trabajos y movimientos.
- **Campos:** Razón social, RUC/CIF, Sector, Contacto principal, Teléfono, Correo electrónico, Ciudad (selector agrupado por las **24 provincias de Ecuador**), Dirección, Estado (`Activa` / `Inactiva`) y Notas.
- **Registro y edición:** Pulse **Registrar empresa** para crear una nueva o **Editar** en la fila correspondiente.
- **Eliminación lógica:** El botón de papelera abre una ventana de confirmación con el nombre de la empresa. Al confirmar, se retira del listado vigente pero **conserva intactas sus facturas, movimientos y proyectos**, pudiendo consultarse o restaurarse desde la pestaña **Eliminadas (histórico)**.

---

## 4. Trabajos y Presupuestos Demostrativos

- **Propósito:** Vincular trabajos industriales demostrativos, catálogo de 10 especialidades técnicas, proformas (`PRO-DEMO-*`) y pagos fraccionados.
- **Modalidades de pago:** `50% inicio / 50% finalizar`, `100% contra entrega` y `Pendiente de confirmar`.
- **Botones:** **Nuevo trabajo demo**, **Ver proforma** (con logotipo oficial), **Registrar anticipo (50%)**, **Registrar saldo (50%)** y **Registrar cobro**. El sistema bloquea pagos duplicados y sincroniza cada abono con Facturación y Finanzas.

---

## 5. Facturación (`RF_02 · RF_03`)

- **Propósito:** Emitir facturas demostrativas en USD, calcular IVA y controlar cobros sin duplicados.
- **Validaciones:** Impide registrar dos facturas con el mismo código (`FAC-DEMO-*`) y evita registrar dos veces el cobro de una factura pagada.
- **Botones:** **Emitir factura**, **Exportar CSV**, **Editar** y **Registrar cobro** (abona automáticamente el ingreso en Gestión Financiera).
- **Estados:** `Pagada`, `Pendiente`, `Próxima a vencer` (≤ 15 días) y `Vencida`.

---

## 6. Gestión Financiera (`RF_04`)

- **Propósito:** Controlar los ingresos, gastos y el balance neto en USD.
- **Filtros simultáneos:** Seleccione **Fecha de inicio** y **Fecha de finalización**, pulse **Aplicar filtros** y combine con **Todos / Ingresos / Gastos** o el buscador. Use **Limpiar filtros** para restablecer.
- **Cálculo automático:** Los indicadores **Balance del período**, **Ingresos filtrados** y **Gastos filtrados** se recalculan al instante según los filtros activos sin modificar los registros guardados.

---

## 7. Empleados (`RF_05`)

- **Propósito:** Gestionar al personal de Sócrates España y su historial contractual.
- **Filtros:** Nombre/Cédula, Departamento, Cargo, Tipo de contrato, Situación contractual (próximos a vencer / vencidos) y Estado (`Vigentes`, `Activos`, `En permiso`, `Inactivos histórico`).
- **Borrado lógico:** El botón de papelera cambia al empleado a estado **Inactivo**, excluyéndolo de la lista activa pero conservando sus contratos históricos.

---

## 8. Contratos y Alertas (`RF_06 · RF_07 · RF_08`)

- **Alertas escalonadas:**
  - **15 días:** Primera alerta preventiva.
  - **7 días:** Segunda alerta de seguimiento.
  - **5 días (Correo):** Notificación administrativa especial por correo electrónico.
  - **3 días:** Tercera alerta crítica y preparación para WhatsApp Business.
  - **Vencido:** Requiere renovación o cierre inmediato.
- **Notificaciones y canales:** Incluye el botón **Ejecutar verificación diaria ahora**, la tabla de control sin duplicados (`NotificationLog`), pruebas de correo SMTP y configuración de WhatsApp Business Cloud API (requiere credenciales reales en `.env`).

---

## 9. Acceso y Usuarios (`RBAC`)

- **Perfiles:** **Administrador** (control total), **Analista** (`Jessica Caicedo` — gestión financiera y facturación) y **Asistente** (`Nicole España` — operaciones, empleados y contratos).
- **Permisos granulares:** Cada usuario autorizado posee casillas independientes para **Consultar**, **Registrar**, **Editar** y **Eliminar**, además de módulos asignados. Los permisos se validan tanto en la interfaz como en los endpoints del servidor (`/api/rbac/check` con cookie `HttpOnly` firmada).
