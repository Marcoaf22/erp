# Módulo de Administración: El Cerebro del ERP

Este módulo gestiona la infraestructura global de los clientes (Tenants), la seguridad de acceso y la configuración base del sistema.

---

## 1. Gestión de Empresas (Multi-Tenancy)
El sistema está diseñado para albergar múltiples empresas de forma aislada.
- **Configuración de Tenant:** 
    - Datos legales: Nombre fiscal, Registro tributario (NIT/RUC/SAT), Dirección.
    - Personalización: Logo de empresa y colores primarios (White-label básico).
    - Moneda Base: Definición de la moneda principal para la contabilidad.
- **Suscripción y Estado:** Control de activación/desactivación de empresas.

## 2. Seguridad y Gestión de Acceso (RBAC)
Control granular de quién puede entrar y qué puede hacer.
- **Roles Predefinidos:**
    - **Superadmin:** Acceso a todas las empresas (solo nosotros).
    - **Propietario/Gerente:** Control total de su propia empresa.
    - **Contador:** Acceso a reportes contables y fiscales.
    - **Vendedor/Cajero:** Acceso solo al POS y reporte de sus propias ventas.
    - **Almacenista:** Acceso solo a inventarios y movimientos de bodega.
- **Seguridad Avanzada:**
    - Autenticación de Dos Factores (2FA) vía App o Email.
    - Registro de sesiones activas (capacidad de cerrar sesión remotamente).
    - Bloqueo de cuentas por intentos fallidos.

## 3. Multimoneda e Impuestos Locales
Configuración base para que el ERP funcione en cualquier país.
- **Tabla de Divisas:** Conversión automática de moneda extranjera a moneda base para contabilidad.
- **Catálogo de Impuestos:** Configuración de IVA (IGV/ITBMS), Retenciones e impuestos específicos por rubro.

## 4. Auditoría y Logs de Actividad
Transparencia total para el dueño del negocio.
- **Trazabilidad:** Registro automático de quién creó, editó o eliminó cualquier registro (Cliente, Producto, Factura).
- **Control de Cambios:** Guardado del valor anterior y el valor nuevo en ediciones críticas.
- **Exportación de Logs:** Para revisión de seguridad externa.

---

> [!TIP]
> **Integración Técnica:**
> Este módulo se comunica directamente con **Prisma** para el aislamiento de datos y con **Nestia** para validar el acceso en milisegundos.
