# Decisiones de Arquitectura - ERP Multi-Tenant

Este documento resume las definiciones técnicas acordadas para garantizar un sistema de **bajo costo**, **alta eficiencia** y **mantenibilidad a largo plazo**.

---

## 1. Core del Backend (NestJS + Nestia)

- **Framework:** NestJS (v11).
- **Adaptador:** **Fastify** por velocidad.
- **Motor de Ejecución:** **Bun** por eficiencia de RAM.
- **Optimización:** **Nestia + Typia**.
  - **AOT Validation:** Validación 20,000x más rápida.
  - **Auto-SDK:** Tipado compartido automático con Angular.

## 2. Estrategia de Base de Datos y Optimización

- **Base de Datos:** PostgreSQL 15+.
- **Modelo Multi-Tenant:** **Row-Level Isolation** mediante `tenant_id`.
- **Tipos de Datos Pro:** **BIGINT** (en céntimos x10,000) para dinero y **UUID v7** (secuencial) para IDs.
- **Indexación Masiva:** Índices **BRIN** para fechas y **GIN** para búsquedas de texto.
- **Particionamiento:** Tablas de alta carga (Facturas/Contabilidad) separadas **MENSUALMENTE**.
- **Inyección de Contexto:** Uso de `nest-cls` para inyectar el `tenant_id` sin romper el rendimiento.

## 3. Seguridad y Permisos Granulares (Dynamic RBAC)

El sistema ha evolucionado de roles fijos a un sistema de permisos dinámicos:

- **Librería Core:** **CASL** (`@casl/prisma`).
- **Lógica de Permisos:**
  - Los permisos son acciones atómicas (ej: `read:inventory`, `create:sale`).
  - Los Roles son contenedores de permisos creados por cada Tenant.
- **Rendimiento:** Los permisos se calculan al iniciar sesión y se cachean para evitar consultas costosas a la DB en cada petición.

## 4. Gestión de Datos y Backups

- **Respaldo Local:** Volúmenes persistentes en Docker.
- **Respaldo Nube:** Backups automáticos PITR (Point-in-Time Recovery).
- **Exportación:** Capacidad de exportación de datos maestros por empresa.

## 5. Frontend (Angular 21)

- **Arquitectura:** Angular 21 con Signals (Zoneless).
- **Consumo API:** SDK generado por Nestia para sincronización total de tipos.

---

## 6. Roles de Plantilla (Soporte al Usuario)

Al crearse un nuevo Tenant, el sistema ejecutará un "Seeder" automático que proveerá estos roles base editables:

- `ADMIN`: Acceso total (clonable por el OWNER).
- `MANAGER`: Gestión administrativa y aprobación.
- `ACCOUNTANT`: Solo lectura financiera y fiscalidad.
- `CLERK`: Operación de Punto de Venta (POS).
