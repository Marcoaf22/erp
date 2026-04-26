# Módulo de Administración: El Cerebro del ERP

Este módulo gestiona la infraestructura global de los clientes (Tenants), la seguridad de acceso y la configuración base del sistema.

---

## 1. Gestión de Empresas (Multi-Tenancy)
El sistema está diseñado para albergar múltiples empresas de forma aislada.
- **Configuración de Tenant:** Datos legales, logos, branding corporativo y moneda de reporte contable.
- **Suscripción y Estado:** Control de activación/desactivación de empresas.

## 2. Seguridad y Gestión de Acceso (Dynamic RBAC)
Sistema flexible de control de acceso por empresa:
- **Gestor de Roles:** El `OWNER` puede crear, editar o eliminar roles personalizados (ej: "Supervisor", "Vendedor Junior").
- **Matriz de Permisos:** Para cada rol, el administrador marcará checkboxes de acciones atómicas:
    - **Ventas:** `create:sale`, `void:invoice`, `read:reports`.
    - **Inventario:** `edit:stock`, `create:product`, `transfer:warehouse`.
    - **Contabilidad:** `read:ledger`, `create:entry`.
- **Roles de Plantilla (Seeding):** Al registrarse, cada empresa recibe automáticamente los roles base (`ADMIN`, `MANAGER`, `ACCOUNTANT`, `CLERK`) ya configurados pero totalmente editables.

---

## 3. Seguridad Avanzada
- **Seguridad Dinámica:**
    - Autenticación de Dos Factores (2FA).
    - Registro de sesiones activas con capacidad de cierre remoto.
    - **Bloqueo de cuentas:** configurable por empresa (Estándar: 5 intentos fallidos).
    
## 4. Gestión Monetaria (Bimonetaria + EUR)
- **Soporte de Monedas:** Registro principal en Bolivianos (BOB) con soporte paralelo para Dólares (USD) e incluso Euros (EUR).
- **Tasa de Cambio:** Gestión de tasas de cambio diarias centralizadas por Tenant.

## 5. Gestión Multisucursal (Estructura Geográfica)
- **Sucursales:** Posibilidad de crear múltiples puntos de venta y depósitos bajo un mismo Tenant.
- **Asignación de Personal:** Vinculación de usuarios a sucursales específicas.

## 6. Preparación Fiscal (Bolivia SIAT)
- **Configuración SIAT:** Gestión de Certificados Digitales, CUIS, CUFD y selección de modalidad de facturación (Electrónica/Computarizada).
- **Impuestos Dinámicos:** Configuración centralizada de alícuotas (IVA 13%, IT 3%, ICE, etc.).

## 7. Panel de Control y Auditoría Visual
- **Live Activity:** Visualización en tiempo real de usuarios conectados y sus acciones actuales.
- **Mapa de Anomalías:** Alertas visuales de actividad fuera de horarios comerciales o desde ubicaciones inusuales.

## 8. Soberanía y Respaldo de Datos (Data Takeout)
- **Botón de Pánico (Exportación Total):** Herramienta para descargar un archivo JSON/CSV con toda la base de datos de la empresa (en bruto, no resumida).
- **Diferencia con Reportes:** Un reporte es un resumen (ej: "Ventas por Mes"). La **Portabilidad (Punto 6)** es el "Alma" del negocio empaquetada para que el cliente sienta que su información le pertenece y puede llevársela cuando quiera.
- **Backups Manuales:** Capacidad del administrador de generar un respaldo manual de su información histórica.

## 9. Sistema de Notificaciones (Casos de Uso)
- **Seguridad:** "Inicio de sesión desde dispositivo nuevo".
- **Operaciones:** "Stock Crítico" (Cuando un producto baja de su nivel mínimo).
- **Financiero:** "Factura Anulada" (Aviso al dueño sobre anulaciones de alto valor).
- **Vencimientos:** "Suscripción por vencer" o "Documentos legales por expirar".

---

## 9. Seguridad Avanzada (Técnica)
> El sistema utiliza **CASL** para evaluar los permisos en milisegundos, asegurando que el rendimiento no se vea afectado a pesar de tener una estructura de roles dinámica.
