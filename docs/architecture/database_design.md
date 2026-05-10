# Diseño de Base de Datos (Alta Escala y Optimización Absoluta)

Este documento define la arquitectura de persistencia para el ERP, diseñada para manejar decenas de millones de registros con un consumo mínimo de recursos y máxima escalabilidad.

---

## 1. Identidad y Claves Primarias (PK)

### Estrategia de UUID v7
Todas las tablas del sistema utilizarán **UUID v7** como clave primaria única.
- **Tipo de Dato:** `UUID` nativo de PostgreSQL (16-byte binario). No se usará `TEXT`.
- **Ventaja de Rendimiento:** Al ser cronológicamente ordenables, no fragmentan los índices B-Tree, permitiendo inserciones masivas a la misma velocidad que un Integer.
- **Escalabilidad:** Permite generar IDs en el Backend (NestJS) y facilita el Sharding o la migración de datos entre servidores sin colisiones.

### Identidad de Negocio (Doble ID)
Se separa la identidad técnica (UUID) de la identidad legible por el usuario (Folio/Código).
- **Folio Fiscal/Comercial:** Columna de tipo `VARCHAR` o `TEXT` con un formato amigable (ej: `VEN-001`).
- **Desacoplamiento:** Permite cambiar formatos de numeración sin romper las relaciones de la base de datos.
- **Estado de Borrador:** Permite que un registro tenga identidad (UUID) antes de que se le asigne un folio definitivo.

---

## 2. Manejo de Dinero (Precisión Extrema)

- **Tipo de Dato:** `BIGINT`.
- **Estrategia:** Factor de escala de **6 decimales** (multiplicado por 1,000,000).
    - Ejemplo: `$10.50` se guarda como `10500000`.
- **Razón:** Las matemáticas de enteros en la CPU son nativas y extraordinariamente más rápidas que los tipos `NUMERIC`/`DECIMAL`, eliminando errores de redondeo de punto flotante y ahorrando ciclos de CPU en cálculos masivos.

---

## 3. Estructura Multi-Tenant

### Aislamiento por Aplicación (ALS)

El aislamiento de tenant se maneja **a nivel de aplicación**, no a nivel de base de datos.

**Mecanismo**:
- `AsyncLocalStorage` (CLS) para propagar `tenantId` en el contexto de la request
- `Prisma Client Extensions` para inyectar automáticamente `WHERE tenantId = ?` en todas las queries
- Cada request tiene su `tenantId` en el contexto

**Por qué NO RLS**:
- RLS (Row Level Security) añade overhead en cada query
- Requiere conexión dedicada por tenant (no compatible con connection pool)
- Prisma no soporta nativamente RLS
- El aislamiento por aplicación es suficiente y más performante

**Regla**:
> Toda query Prisma DEBE incluir `tenantId`. La extensión lo garantiza automáticamente.

**Validación**:
- Tests de integración verifican que Tenant A no puede ver datos de Tenant B
- El proyecto usa Prisma `$extends` para filtrado automático

### Tablas de Referencia Global (Estandarización)
Para optimizar espacio, se mantendrán tablas compartidas sin `tenant_id`:
- **Geografía:** `countries`, `states`, `cities`.
- **Finanzas:** `currencies` (ISO), `exchange_rates_base`.
- **Logística:** `units_of_measure` (ISO/estándar).
- **Fiscal:** `tax_types`, `fiscal_regimes`.

---

## 4. Estrategia de Particionamiento (Alta Carga)

Implementaremos **Particionamiento por Rango (Range Partitioning)** mensual en las tablas que crecerán a millones de filas:
- **Tablas:** `invoices`, `stock_movements`, `journal_entries`, `audit_logs`.
- **Beneficio:** PostgreSQL solo escaneará el segmento de tiempo relevante, agilizando reportes y búsquedas históricas.

---

## 5. Índices de Alto Rendimiento

- **BRIN (Block Range Index):** Para columnas de fecha/tiempo en tablas particionadas. Ocupan un 99% menos de espacio que los B-Tree normales.
- **GIN:** Para búsquedas de texto (Full Text Search) en catálogos de productos y clientes utilizando `tsvector`.
- **Índices Compuestos:** Toda búsqueda frecuente incluirá `(tenant_id, target_column)` para optimizar la segregación de datos.

---

## 6. Auditoría y Trazabilidad

- **Audit Log:** Tabla separada y particionada para registrar cambios en registros críticos.
- **Soft Delete:** Uso de `deleted_at` en tablas de negocio para evitar la re-organización costosa de índices al borrar físicamente registros masivos.
