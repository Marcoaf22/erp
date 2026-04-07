# Escenarios Estratégicos y Resoluciones (ERP Multi-Tenant)

Este documento sirve como bitácora de los desafíos críticos identificados para lograr un ERP completo, escalable y de bajo costo. Cada escenario ha sido analizado y resuelto estratégicamente.

---

## 1. Onboarding y Aislamiento de Datos (Multi-Tenancy)
**Desafío:** ¿Cómo automatizamos el registro de nuevos clientes y aseguramos que sus datos nunca se mezclen?

*   **Escenario 1.1: Registro Automatizado (Self-Service)**
    *   *Estado:* ✅ Resuelto.
    *   *Resolución:* Implementación de un proceso automatizado que asigna un `tenantId` único y precarga datos maestros mínimos.
*   **Escenario 1.2: Aislamiento en la Capa de Datos (Prisma/PostgreSQL)**
    *   *Estado:* ✅ Resuelto.
    *   *Resolución:* Uso de **Prisma Client Extensions** para filtrado automático por `tenantId` en la capa de aplicación + **RLS (Row Level Security)** en tablas críticas (Seguridad Proactiva).
*   **Escenario 1.3: Integridad de Referencias Cruzadas**
    *   *Estado:* ✅ Resuelto.
    *   *Resolución:* Validación estricta en la capa de negocio y filtros de `tenantId` en todas las relaciones de base de datos.

---

## 2. Gestión de Datos Masivos y Rendimiento
**Desafío:** Mantener un ERP rápido incluso con millones de registros y cientos de clientes en la misma BD.

*   **Escenario 2.1: Estrategia de Migraciones Non-Blocking**
    *   *Estado:* ✅ Resuelto.
    *   *Resolución:* Uso de migraciones controladas y diseño de esquemas compatibles hacia atrás para evitar bloqueos masivos de tablas.
*   **Escenario 2.2: Paginación y Búsqueda Global**
    *   *Estado:* ✅ Resuelto.
    *   *Resolución:* Uso mandatorio de **Cursor Pagination** (evitando OFFSET) y búsqueda con índices optimizados.
*   **Escenario 2.3: Tipos de Datos Financieros y IDs**
    *   *Estado:* ✅ Resuelto.
    *   *Resolución:* 
        *   **UUID v7** para todos los IDs (secuencial, amigable con índices y ordenado en el tiempo).
        *   **BigInt** con factor de escala 1,000,000 para dinero.

---

## 3. Optimización de Costos de Infraestructura
**Desafío:** Ejecutar el sistema completo en el hardware más económico posible.

*   **Escenario 3.1: Runtime y Consumo de RAM**
    *   *Estado:* ✅ Resuelto.
    *   *Resolución:* Uso de **Bun** como runtime y **NestJS + Fastify**. Prohibido el uso de `REQUEST_SCOPE`.
*   **Escenario 3.2: Estructura del Proyecto (Monolito vs Microservicios)**
    *   *Estado:* ✅ Resuelto.
    *   *Resolución:* **Monolito Modular.** Organización por dominios funcionales aislados en el código, pero ejecutados en un único proceso para optimizar RAM.

---

## 4. Evolución y Mantenimiento
**Desafío:** ¿Cómo actualizamos el sistema sin afectar a todos los clientes simultáneamente?

*   **Escenario 4.1: Anulación Lógica (Soft Deletes)**
    *   *Estado:* ✅ Resuelto.
    *   *Resolución:* Todas las tablas incluirán una columna `deleted_at`. La **Prisma Client Extension** filtrará automáticamente los registros anulados. 
    *   **Tip Técnico:** Usaremos **Índices Parciales** en PostgreSQL (`UNIQUE INDEX ... WHERE deleted_at IS NULL`) para permitir que un "Folio" o "Código" pueda volver a usarse si el registro anterior fue anulado.
*   **Escenario 4.2: Feature Flags por Tenant**
    *   *Estado:* 🟡 Pendiente de implementación técnica.
*   **Escenario 4.3: Backup e Importación/Exportación**
    *   *Estado:* 🟡 En diseño.

---

> [!IMPORTANT]
> **Plan Consolidado:** Todas las decisiones estratégicas están alineadas con la visión de **Escalabilidad Extrema y Bajo Costo**. La próxima fase técnica es la inicialización del backend siguiendo estos pilares.
