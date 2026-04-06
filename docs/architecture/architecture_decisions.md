# Decisiones de Arquitectura - ERP Multi-Tenant

Este documento resume las definiciones técnicas acordadas para garantizar un sistema de **bajo costo**, **alta eficiencia** y **mantenibilidad a largo plazo**.

---

## 1. Core del Backend (NestJS + Nestia)
- **Framework:** NestJS (v11).
- **Optimización:** **Nestia + Typia**.
  - **Por qué:** Validación AOT (Ahead of Time) hasta 20,000x más rápida que `class-validator`.
  - **Beneficio Extra:** Generación automática de SDK para el Frontend (Angular), manteniendo ambos sincronizados sin esfuerzo manual.

## 2. Estrategia de Base de Datos (PostgreSQL)
- **Modelo Multi-Tenant:** **Aislamiento a nivel de fila (Row-Level Isolation)**.
  - Todas las tablas tendrán una columna `tenantId`.
  - Una sola base de datos para minimizar costos de infraestructura.
- **Entorno Local:** **Docker Desktop** (con plan de migrar a **Podman** por ser más eficiente/seguro).
- **Proyeccción Nube:** **Neon.tech** (PostgreSQL Serverless) para pagar solo por uso real.

## 3. Gestión de Datos y Backups
La integridad de los datos es la máxima prioridad del ERP.
- **Backups en Desarrollo:** Los datos en Docker se guardan en el volumen persistente `pgdata`.
- **Estrategia en Producción (3-2-1):**
    - **Automático:** Backups diarios Point-in-Time (PITR) gestionados por el proveedor.
    - **Exportable:** Cada Tenant podrá solicitar una exportación manual de sus datos para respaldo externo.

## 4. Análisis de ORM (Criterios de Selección)

| ORM | Razón de Análisis | Estado |
| :--- | :--- | :--- |
| **Prisma** | Máxima velocidad de desarrollo y facilidad de uso. | *Candidato actual* |
| **Drizzle** | Máxima eficiencia de memoria y CPU (TypeScript Puro). | *Alternativa para bajo costo extremo* |
| **TypeORM** | Estilo clásico de NestJS (Decoradores). | *Descartado (obsoleto/lento)* |

> [!IMPORTANT]
> **Punto de Decisión:** Prisma consume más RAM (motor Rust), mientras que Drizzle es casi "gratis" en recursos. Para un ERP de bajo costo masivo, Drizzle tiene la ventaja técnica.

---

## 5. Frontend (Angular 19)
- **Estilo:** Angular 19 con nueva sintaxis (`@if`, `@for`, signals).
- **Integración:** Consumo del backend mediante el SDK generado por Nestia para tipado estricto en las llamadas API.
