# Decisiones Arquitectónicas

Este documento lista las decisiones clave del proyecto con su justificación. Ver README.md para el resumen ejecutivo.

---

## AD-01: ALS sobre RLS para Aislamiento Multi-Tenant

| Campo | Valor |
|-------|-------|
| **Decisión** | ALS (AsyncLocalStorage) + Prisma Client Extensions |
| **Descartado** | PostgreSQL Row Level Security (RLS) |
| **Fecha** | 2026-05-10 |
| **Proyecto** | Gentleman.Dots ERP |

### Contexto

El proyecto usa PostgreSQL con Prisma como ORM y necesita aislar datos entre tenants.

### Análisis

**ALS (AsyncLocalStorage):**
- Filtra por `tenantId` en cada query vía Prisma Extension
- Transparente para developers — no requiere configuración por tabla
- Funciona con connection pool compartido
- Más fácil de debuggear

**RLS (Row Level Security):**
- Evalúa policies en cada query — overhead de performance
- Requiere configuración por tabla
- Funciona mejor con conexión dedicada por tenant
- Prisma no soporta nativamente — requiere workarounds
- Debugging más complejo

### Decisión

Elegimos **ALS + Prisma Client Extensions**.

### Justificación

1. El proyecto ya usa Prisma Extensions para filtrar `tenantId` automáticamente
2. Connection pool compartido es la configuración estándar — RLS añadiría overhead
3. El equipo tiene la skill documentada en `nest-multi-tenant-core`
4. Defence in depth se logra con tests de aislamiento, no con RLS

### Consecuencias

- Si alguien hace query manual sin la extensión, expone datos — mitigate con tests
- Cron jobs y workers necesitan propagar el contexto CLS

### Archivos relacionados

- `docs/architecture/database_design.md`
- `docs/architecture/repository-pattern.md`

---

## AD-02: Eventos Non-Blocking con DLQ

| Campo | Valor |
|-------|-------|
| **Decisión** | Non-blocking events con Dead Letter Queue + alertas |
| **Descartado** | Transacciones atómicas blocking en todos los eventos |
| **Fecha** | 2026-05-10 |
| **Proyecto** | Gentleman.Dots ERP |

### Contexto

El sistema tiene múltiples módulos que publican y subscriben eventos (Inventario, Contabilidad, SIAT).

### Análisis

**Blocking (todos los subscribers atómicos):**
- Si cualquier subscriber falla, toda la operación retrocede
- Garantiza consistencia total
- Riesgo: si el subscriber de SIAT está lento, bloquea inventario

**Non-blocking con DLQ:**
- El publisher no espera acknowledgment de subscribers
- Si un subscriber falla, el evento va a DLQ
- Alerta al ops para reconciliación manual
- Movimientos de inventario quedan registrados siempre

### Decisión

Elegimos **Non-blocking con DLQ**.

### Justificación

1. Movimientos de inventario son la **fuente de verdad** — no deben retroceder
2. Contabilidad es **derived** — si falla, se puede reconciliar después
3. SIAT puede estar down o lento — no debe bloquear ventas
4. Escalabilidad: múltiples subscribers sin afectar performance del publisher

### Regla

- Inventario, Ventas, Compras: **non-blocking**
- SIAT: **non-blocking** (con retry a impuestos.gob.bo)
- Contabilidad: **non-blocking** (pero con alerta si falla)

### Archivos relacionados

- `docs/architecture/domain_events.md`

---

## AD-03: Subdiarios como Tablas Independientes

| Campo | Valor |
|-------|-------|
| **Decisión** | Tablas separadas para cada libro contable |
| **Descartado** | Una sola tabla JournalEntry con vistas |
| **Fecha** | 2026-05-10 |
| **Proyecto** | Gentleman.Dots ERP |

### Contexto

Bolivia requiere libros contables obligatorios: Diario, Mayor, Compras, Ventas, Caja, Bancos, IVA.

### Análisis

**Tablas independientes:**
- Cada libro tiene su propio lifecycle
-迁移 más simple si cambia requisito legal
- Auditoría más granular

**Vista única (JournalEntry + vistas):**
- Menos tablas
- Consistencia automática
- Menos灵活

### Decisión

Elegimos **tablas independientes**.

### Justificación

1. **Requisito legal Bolivia**: Libro IVA Compras/Ventas para envío electrónico a impuestos.gob.bo
2. Cada subdiario tiene campos específicos (IVA débito/crédito en Compras/Ventas)
3. Migración independiente si cambia formato de envío a SIAT
4. Performance: queries sobre Libro Caja no afectanJournalEntry

### Schema

```
JournalEntry          -- Principal
PurchaseJournalEntry  -- Facturas proveedor
SaleJournalEntry      -- Facturas cliente
CashJournalEntry      -- Movimientos de caja
BankJournalEntry      -- Movimientos bancarios
```

### Archivos relacionados

- `docs/project_scope/contabilidad/subdiarios.md`

---

## AD-04: CAE por Producto (No por Categoría)

| Campo | Valor |
|-------|-------|
| **Decisión** | Código de Actividad Económica asignado directamente al producto |
| **Descartado** | CAE por categoría con override por producto |
| **Fecha** | 2026-05-10 |
| **Proyecto** | Gentleman.Dots ERP |

### Contexto

Cada producto en Bolivia tiene un CAE que determina su tratamiento fiscal (IVA, IT, ICE, exento).

### Análisis

**Por Categoría:**
- Menos configuración inicial
- Override por producto cuando hay excepciones

**Por Producto:**
- Máxima granularidad
- Un producto puede tener CAE diferente a su categoría
- Para distribuidores con productos de múltiples actividades

### Decisión

Elegimos **CAE por producto sin herencia**.

### Justificación

1. Un distributor puede tener productos de完全不同 activities económicas
2. La flexibilidad de override no justifica la complejidad de implementación
3. Es más fácil de auditar: cada producto tiene su CAE, no hereda

### Schema

```typescript
Product {
  caeCode: String  // 5 dígitos, sin referencia a categoría
}
```

### Archivos relacionados

- `docs/project_scope/inventario/cae.md`
- `docs/project_scope/contabilidad/tax.md`

---

## AD-05: UUID v7 para Todos los IDs

| Campo | Valor |
|-------|-------|
| **Decisión** | UUID versión 7 para todos los identificadores |
| **Descartado** | UUID v4, ULID, secuenciales |
| **Fecha** | 2026-05-10 |
| **Proyecto** | Gentleman.Dots ERP |

### Análisis

| Tipo | Orden | Performance | Compatibilidad |
|------|-------|-------------|----------------|
| UUID v4 | Aleatorio | Índice fragmentado | Universal |
| UUID v7 | Cronológico | Índice optimizado | Universal |
| ULID | Cronológico | Bueno | Menos soporte |
| Secuencial | Ordenado | Excelente | No distribuido |

### Decisión

Elegimos **UUID v7**.

### Justificación

1. **Orden cronológico embedded** — timestamp + random
2. **Index performance** —不像 v4, no fragmenta el índice
3. **Escalabilidad** — puede generarse en cualquier nodo sin coordinación
4. **Compatibilidad** — formato estándar, todos los sistemas lo entienden

### Regla

```typescript
// Usar siempre uuidv7() para nuevos IDs
import { uuidv7 } from '@anthropic-ai/sdk/lib/uuid'

const id = uuidv7() // 0191a2b3-c4d5-7f89-0123-456789abcdef
```

### Archivos relacionados

- `docs/architecture/project_objective.md`

---

## AD-06: Soft Delete via Prisma $extends

| Campo | Valor |
|-------|-------|
| **Decisión** | Soft delete mediante Prisma Client Extensions |
| **Descartado** | Filtrado manual de `deletedAt` en cada repository |
| **Fecha** | 2026-05-10 |
| **Proyecto** | Gentleman.Dots ERP |

### Análisis

**Manual (cada repository filtra):**
```typescript
// En cada query
where: { id, tenantId, deletedAt: null }
```
- Error humano: pueden olvidarlo
- Consistencia dependepende developer

**$extends (Prisma Extension):**
```typescript
// Filtro automático en todas las queries
prisma.$extends({
  query: {
    $allModels: {
      findMany: ({ query, args }) => {
        args.where = { ...args.where, deletedAt: null }
        return query(args)
      }
    }
  }
})
```
- Consistencia garantizada
- No hay manera de olvidarlo

### Decisión

Elegimos **Prisma $extends**.

### Justificación

1. **Consistencia** — no hay manera de olvidarse del filtro
2. **Mantenibilidad** — un solo lugar para cambiar la lógica
3. **Seguridad** — si alguien hace query manual, el filtro sigue activo

### Regla

- **NO usar** `delete()` de Prisma
- **Usar** `update({ where: { id }, data: { deletedAt: new Date() } })`
- **NO hacer** `deleteMany()` sin replaced por soft delete

### Archivos relacionados

- `backend/prisma/prisma.service.ts`
- `docs/README.md` (Reglas de Arquitectura)

---

## AD-07: Módulo Compras Completo

| Campo | Valor |
|-------|-------|
| **Decisión** | Crear módulo de Compras completo desde inicio |
| **Fecha** | 2026-05-10 |
| **Proyecto** | Gentleman.Dots ERP |

### Contexto

El análisis multi-agente reveló que faltante el módulo de compras, pero Contabilidad tiene referencias a "Compra a Proveedor" como ejemplo de asiento.

### Análisis

**Crear después (cuando se necesite):**
- Código sin spec clara
- Inconsistencias entre módulos
- Subdiarios PurchcaseJournalEntry sin origen

**Crear ahora:**
- Esfuerzo upfront pero evita refactors
- Contabilidad tiene origen claro
- Inventario tiene flujo completo (recepciones)

### Decisión

Elegimos **crear módulo Compras completo** (6 archivos).

### Contenido

```
compras/
├── index.md          -- Resumen del módulo
├── suppliers.md       -- Gestión de proveedores
├── purchase_orders.md -- Órdenes de compra
├── goods_receipt.md   -- Recepción de mercadería
├── purchase_invoice.md -- Facturas de proveedor
└── accounting.md      -- Asientos automáticos
```

### Archivos relacionados

- `docs/project_scope/compras/`

---

## AD-08: PrimeNG + TailwindCSS en Tech Stack

| Campo | Valor |
|-------|-------|
| **Decisión** | Angular 21+ + PrimeNG 21+ + TailwindCSS 4.x |
| **Fecha** | 2026-05-10 |
| **Proyecto** | Gentleman.Dots ERP |

### Contexto

El README.md original solo listaba "Angular 21+" sin mencionar las librerías UI.

### Análisis

**Solo Angular:**
- Minimalista
- Pero no refleja la realidad del proyecto

**Angular + PrimeNG + Tailwind:**
- Refleja stack real
- PrimeNG ya está en `frontend_architecture_decision.md`
- Un nuevo developer sabe qué instalar

### Decisión

Elegimos **Angular + PrimeNG + TailwindCSS completos**.

### Justificación

1. El proyecto usa PrimeNG como librería de componentes UI principal
2. TailwindCSS para styling custom
3. El README.md es la fuente de verdad del stack

### Archivos relacionados

- `docs/README.md`
- `docs/frontend/frontend_architecture_decision.md`

---

## AD-09: Docker en Tech Stack

| Campo | Valor |
|-------|-------|
| **Decisión** | Docker + Docker Compose en el Tech Stack |
| **Fecha** | 2026-05-10 |
| **Proyecto** | Gentleman.Dots ERP |

### Contexto

Producción sin contenedor no es viable. El README.md original omitía el runtime de producción.

### Decisión

Agregamos **Docker + Docker Compose** al Tech Stack.

### Justificación

1. Producción sin Docker no es práctica
2. README.md debe permitir a un nuevo developer deployar
3. La sección de infraestructura debe reflejar el stack completo

### Archivos relacionados

- `docs/README.md`

---

---

## AD-10: Unified Party Model with Role-Based Accounts

| Campo | Valor |
|-------|-------|
| **Decisión** | Party as central entity with CustomerAccount, SupplierAccount, EmployeeAccount |
| **Descartado** | Separate Customer/Supplier models with overlap |
| **Fecha** | 2026-05-10 |
| **Proyecto** | Gentleman.Dots ERP |

### Contexto

Cycle 1 review identified that Customer (Ventas) and Supplier (Compras) have duplicate fields (name, nit, email, phone, address). A supplier can also be a customer. An employee can also be a customer.

### Análisis

**Separate Models (Customer/Supplier):**
- Simpler initial design
- Duplication of fields
- No unified view of a person

**Unified Party + Role Tables:**
- One Party per person/org
- CustomerAccount, SupplierAccount, EmployeeAccount as separate tables
- Allows same NIT to be both Customer and Supplier with different data
- Clean queries per role

### Decisión

Elegimos **Party + Role tables**.

### Justificación

1. A person can be Customer AND Supplier AND Employee — same Party
2. Different data per role (credit limit for customer, payment terms for supplier)
3. Unified address model reusable across roles
4. Migration path exists: backfill existing Customer/Supplier to Party

### Schema

```prisma
Party {
  id, tenantId, type, identificationNumber, name
  // Links to CustomerAccount, SupplierAccount, EmployeeAccount
}

CustomerAccount { partyId, creditLimit, loyaltyPoints }
SupplierAccount { partyId, supplierType, paymentTermsDays }
EmployeeAccount { partyId, employeeCode, department }
```

---

## AD-11: NIT Validation via Módulo 11 Algorithm

| Campo | Valor |
|-------|-------|
| **Decisión** | Implement Módulo 11 digit verifier for Bolivia NIT |
| **Descartado** | No validation / Regex only |
| **Fecha** | 2026-05-10 |
| **Proyecto** | Gentleman.Dots ERP |

### Contexto

Cycle 1 identified NIT validation algorithm missing. Bolivia NIT format is 8 digits + hyphen + verifier digit.

### Algoritmo

1. NIT: `12345678-9`
2. Weights: 2, 3, 4, 5, 6, 7, 8, 9 (applied right to left to digits)
3. Sum = Σ(digit_i × weight_i)
4. Remainder = sum % 11
5. Expected verifier = (11 - remainder) % 11 (0 becomes '0', not '11')
6. Compare with last digit

### Implementación

```typescript
function validateNIT(nit: string): boolean {
  // Returns true if valid
}
```

---

## AD-12: Centralized Folio Service

| Campo | Valor |
|-------|-------|
| **Decisión** | FolioService as central atomic sequence manager |
| **Descartado** | Each module manages its own sequence |
| **Fecha** | 2026-05-10 |
| **Proyecto** | Gentleman.Dots ERP |

### Contexto

Each module currently manages document numbering. SIAT requires strict sequencing — race conditions across modules would cause SIAT rejections.

### Solución

FolioSequence model with atomic increment:

```sql
UPDATE folio_sequences SET current_number = current_number + 1
WHERE tenant_id = ? AND branch_id = ? AND document_type = ?
RETURNING current_number;
```

### Beneficios

1. Atomic, thread-safe numbering
2. Single source of truth for SIAT validation
3. Consistent format across all documents
4. Centralized audit trail

---

## AD-13: Inventory Costing Methods (FIFO, Average, Specific)

| Campo | Valor |
|-------|-------|
| **Decisión** | Support FIFO, Average, and Specific Identification costing |
| **Descartado** | Single method (FIFO only) |
| **Fecha** | 2026-05-10 |
| **Proyecto** | Gentleman.Dots ERP |

### Métodos

| Método | Uso | Fórmula |
|--------|-----|---------|
| FIFO | Default for expiration-sensitive (pharma, food) | Oldest lot consumed first |
| AVERAGE | General merchandise | Weighted avg = Σ(qty × cost) / Σ(qty) |
| SPECIFIC | High-value items with lot tracking | User assigns lot to sale |

### Implementación

```typescript
// InventorySettings per tenant
defaultCostingMethod: 'FIFO' | 'AVERAGE' | 'SPECIFIC'
allowNegativeStock: boolean
```

---

## AD-14: Invoice State Machine with SIAT Integration

| Campo | Valor |
|-------|-------|
| **Decisión** | Explicit state machine for invoice lifecycle |
| **Descartado** | Simple boolean flags |
| **Fecha** | 2026-05-10 |
| **Proyecto** | Gentleman.Dots ERP |

### States

```
DRAFT → PENDING → VALIDATING → ISSUED
                    ↓
              REJECTED / RETRYING → EXPIRED_RETRY
```

### Transitions Validated

```typescript
const VALID_TRANSITIONS = {
  DRAFT: ['PENDING'],
  PENDING: ['VALIDATING', 'REJECTED', 'RETRYING'],
  VALIDATING: ['ISSUED', 'REJECTED'],
  REJECTED: ['PENDING', 'DRAFT'],
  RETRYING: ['PENDING', 'EXPIRED_RETRY', 'ISSUED', 'REJECTED'],
  ISSUED: ['ANNOUNCED'],
  ANNOUNCED: ['VOIDED'],
  EXPIRED_RETRY: ['PENDING']
};
```

---

## AD-15: Cross-Tenant Isolation Violation Pattern

| Campo | Valor |
|-------|-------|
| **Decisión** | Explicit CrossTenantIsolationViolation exception on all cross-entity operations |
| **Descartado** | Implicit checks / rely on tenantId filters only |
| **Fecha** | 2026-05-10 |
| **Proyecto** | Gentleman.Dots ERP |

### Validación Points

Every cross-domain operation validates tenantId equality:

```typescript
// Transfer
if (fromWarehouse.tenantId !== toWarehouse.tenantId)
  throw CrossTenantIsolationViolation()

// Sale  
if (customer.tenantId !== branch.tenantId)
  throw CrossTenantIsolationViolation()
```

### Error Response

- Log full details
- Alert security team
- Return 403 (no tenant info leaked)

---

## Resumen de Decisiones

| ID | Decisión | Estado |
|----|----------|--------|
| AD-01 | ALS sobre RLS | ✅ Implementado |
| AD-02 | Non-blocking events con DLQ | ⚠️ Pendiente formalizar |
| AD-03 | Subdiarios como tablas independientes | ✅ Implementado |
| AD-04 | CAE por producto (no por categoría) | ✅ Implementado |
| AD-05 | UUID v7 para IDs | ✅ Implementado |
| AD-06 | Soft delete via Prisma $extends | ✅ Implementado |
| AD-07 | Módulo Compras completo | ✅ Creado |
| AD-08 | PrimeNG + TailwindCSS en Tech Stack | ✅ Actualizado |
| AD-09 | Docker en Tech Stack | ✅ Actualizado |
| AD-10 | Unified Party Model | ✅ Documentado |
| AD-11 | NIT Validation (Módulo 11) | ✅ Documentado |
| AD-12 | Centralized Folio Service | ✅ Documentado |
| AD-13 | Inventory Costing Methods | ✅ Documentado |
| AD-14 | Invoice State Machine | ✅ Documentado |
| AD-15 | Cross-Tenant Validation | ✅ Documentado |

---

*Documento generado via análisis multi-agente — 2026-05-10*
*Agentes: erp-specialist, accounting-specialist, backend, frontend, db-architect, security, devops, performance, erp-auditor*