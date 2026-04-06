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
    - Bloqueo de cuentas por seguridad.

---

## 4. Auditoría y Logs de Actividad (Audit Logs)
Transparencia total e integridad del negocio.
- **Trazabilidad:** Registro automático de "quién hizo qué y cuándo" en la tabla `audit_logs`.
- **Detalle de Cambios:** Persistencia del valor anterior y nuevo en operaciones críticas.

---

> [!TIP]
> **Arquitectura de Seguridad:**
> El sistema utiliza **CASL** para evaluar los permisos en milisegundos, asegurando que el rendimiento no se vea afectado a pesar de tener una estructura de roles dinámica.
