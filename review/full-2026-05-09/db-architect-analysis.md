# DB-Architect Analysis: Full Documentation Review

**Review Date:** 2026-05-10  
**Scope:** All docs in `docs/` (architecture + project_scope)  
**Focus:** PostgreSQL, Prisma schema, indexes, multi-tenant isolation

---

## CRITICAL Issues (Database Design Flaws)

### C1: Soft Delete Column Naming Inconsistency

**Files:** `architecture/database_design.md`, `architecture/architectural_decisions.md`, `preparing/openspec/specs/multi-tenant-isolation/spec.md`

- `database_design.md` line 84: "**Soft Delete:** Uso de `deleted_at` en tablas de negocio"
- `architectural_decisions.md` AD-06: "Soft delete via Prisma `$extends`"
- BUT: `preparing/openspec/specs/multi-tenant-isolation/spec.md` appears to reference different naming

**Issue:** The canonical column name must be explicitly defined in ONE place. `deleted_at` is mentioned in database_design.md but the Prisma schema conventions are not clearly documented for all engineers.

**Recommendation:** Add explicit rule: "Soft delete column MUST be named `deletedAt` (camelCase Prisma style) with `@db.Timestamp` mapping to `deleted_at` in Postgres."

---

### C2: Domain Events — UUID v7 vs ULID Ambiguity

**File:** `architecture/domain_events.md` line 378

```
// "Importante": Usar siempre `uuidv7()` para `eventId`. No usar ULID.
```

BUT earlier in the same file (line 50, 54) the payload examples show `eventId: string` without enforcing UUID v7 in the type system. The TypeScript interface does not enforce UUID v7 — it just says `string`.

**Issue:** Interface says `string` but docs say UUID v7. No runtime or compile-time enforcement. A developer could pass a ULID and it would compile fine.

**Recommendation:** Define `type EventId = string & { __brand: 'UUIDv7' }` or use a branded type to enforce UUID v7 at compile time.

---

### C3: ALS Validation — No Explicit Test Pattern Documented

**File:** `architecture/database_design.md` lines 51-55

```
**Validación**:
- Tests de integración verifican que Tenant A no puede ver datos de Tenant B
- El proyecto usa Prisma `$extends` para filtrado automático
```

**Issue:** The documentation states that tests exist but does not define the testing pattern. Without explicit test patterns, different developers will write isolation tests differently — or skip them.

**Recommendation:** Add a section in `database_design.md` with the required test pattern:
```typescript
it('should NOT allow cross-tenant access', async () => {
  // Tenant A creates data
  // Tenant B attempts to read
  // Must throw / return empty
});
```

---

## HIGH Issues (Performance/Migration Problems)

### H1: Partitioning Strategy — No Partition Key Defined

**File:** `architecture/database_design.md` lines 67-69

```
Implementaremos **Particionamiento por Rango (Range Partitioning)** mensual en las tablas que crecerán a millones de filas:
- **Tablas:** `invoices`, `stock_movements`, `journal_entries`, `audit_logs`.
```

**Issue:** Partitioning by month requires a `PARTITION BY RANGE (created_at)` key. BUT in a multi-tenant ERP, if we partition by `created_at` only, a cross-tenant query scanning a date range could hit ALL partitions. The tenant isolation filter would not prune partitions.

**Recommendation:** If ALS is the isolation mechanism, partitioning must still include `tenantId` as part of the partition key — or partitioning strategy must be reconsidered. Clarify: will tenantId be the partition key or will it be a subpartition after date?

---

### H2: Global Reference Tables — Soft Delete Strategy Unclear

**File:** `architecture/database_design.md` lines 57-62

```
Tablas de Referencia Global (Estandarización)
Para optimizar espacio, se mantendrán tablas compartidas sin `tenant_id`:
- **Geografía:** `countries`, `states`, `cities`.
- **Finanzas:** `currencies` (ISO), `exchange_rates_base`.
- **Logística:** `units_of_measure` (ISO/estándar).
- **Fiscal:** `tax_types`, `fiscal_regimes`.
```

**Issue:** Global tables without `tenantId` — what happens to soft delete? Can Tenant A delete a country that Tenant B is using? How does the soft delete extension handle global tables?

**Gap:** No documentation on whether global tables use soft delete or hard delete. If they use soft delete, a "deleted" country could break Tenant B.

**Recommendation:** Add explicit rule: Global reference tables use hard delete (or soft delete with Admin-only access), and document which tables fall into this category.

---

### H3: Kit Sale Atomicity — "Publish Response" Not Defined

**File:** `project_scope/inventario/kits.md` lines 33-59

```
Flujo Transaccional:
...
4. Contabilidad suscriptor:
   - Genera asiento desgloseado
   - Publish response: OK o FAIL
...
6. Si cualquier subscriber falla:
   → Rollback: stock revertido
```

**Issue:** The document describes "Publish response: OK o FAIL" but does not define:
- What transport carries this response?
- How does the publisher know all subscribers confirmed before committing?
- This implies a synchronous request/response, which contradicts the non-blocking event philosophy in `domain_events.md`

**Conflict:** `domain_events.md` says events are non-blocking (publisher never waits). But `kits.md` says the publisher waits for subscriber responses to decide commit/rollback.

**Recommendation:** Clarify the architecture — either Kits are a special synchronous case (as noted: "excepto Kits" in domain_events.md line 207), or the flow needs redesign. Document this as an explicit exception to the non-blocking rule.

---

### H4: `multiply()` Function — Precision Loss Risk

**File:** `architecture/helpers.md` line 96-99

```typescript
function multiply(amount: MonetaryAmount, factor: number): MonetaryAmount {
  const result = (BigInt(amount.value) * BigInt(Math.round(factor * 1000))) / 1000n;
  return { value: result, currency: amount.currency };
}
```

**Issue:** `factor: number` is a JavaScript `number` (floating point). Multiplying a BigInt by a floating point number through conversion introduces the exact precision errors this system is designed to avoid.

**Example:** `multiply({ value: 1000000n, currency: 'BOB' }, 1.13)` — 1.13 cannot be represented exactly in binary floating point.

**Recommendation:** Change signature to accept `factor: bigint` with scale, or document that this function is ONLY for UI display calculations, not for persisted values.

---

## MEDIUM Issues (Missing Indexes / Incomplete Definitions)

### M1: No Index Strategy for `tenantId + soft delete` Composite

**File:** `architecture/database_design.md` line 77

```
**Índices Compuestos:** Toda búsqueda frecuente incluirá `(tenant_id, target_column)` para optimizar la segregación de datos.
```

**Gap:** The soft delete column (`deleted_at`) is NOT mentioned in index strategy. Queries filtering `WHERE tenantId = ? AND deletedAt IS NULL` need a composite index on `(tenantId, deletedAt)` for efficient active-record queries.

**Recommendation:** Add: "Composite indexes for active records: `(tenantId, deletedAt)` where deletedAt IS NULL is the common filter."

---

### M2: Stock Movement — No Index Strategy for PEPS Query

**File:** `project_scope/inventario/lots.md` lines 19-22

```
Método de Salida: PEPS
Cuando se vende o consume stock:
1. Se seleccionan primero los lotes con fecha de vencimiento más próxima
2. Si hay empate, se usa el lote con fecha de ingreso más antigua
```

**Gap:** PEPS (FIFO by expiry) requires finding the oldest non-expired lot for a product. The query pattern is: `WHERE productId = ? AND warehouseId = ? AND deletedAt IS NULL AND status = 'ACTIVE' ORDER BY expiryDate ASC, entryDate ASC LIMIT 1`. This needs a composite index on `(productId, warehouseId, expiryDate, entryDate)` with `deletedAt` filter.

**Recommendation:** Document the index requirement for lot-based inventory queries.

---

### M3: Transfer Timeout — No Index on `status + timeoutAt`

**File:** `project_scope/inventario/transfers.md` lines 60-75

```
Job diario (00:00):
   → Buscar transfers WHERE status = 'IN_TRANSIT' AND timeoutAt < NOW()
   → Marcar como TIMEOUT
```

**Gap:** The daily job query needs: `WHERE status = 'IN_TRANSIT' AND timeoutAt < NOW()`. This requires a composite index on `(status, timeoutAt)`.

**Recommendation:** Add to database_design.md: "Transfer timeout job index: `(status, timeoutAt)` for the cron job scanner."

---

### M4: Subdiarios — No Documented Index Strategy

**File:** `project_scope/contabilidad/subdiarios.md` lines 38-51

```
Cada subdiario es tabla independiente:
JournalEntry (principal)
PurchaseJournalEntry (compras)
SaleJournalEntry (ventas)
CashJournalEntry (caja)
BankJournalEntry (bancos)
```

**Gap:** No mention of indexes on these tables. `PurchaseJournalEntry` will need `(tenantId, date, supplierId)` for the legal Libro de Compras report. Same pattern for SaleJournalEntry with `(tenantId, date, customerId)`.

**Recommendation:** Document index requirements per subdiario table for the legal reporting queries.

---

## DB Edge Cases NOT Covered

### E1: Kit Component Deletion — What Happens When a Component Product is Deleted?

**File:** `project_scope/inventario/kits.md` lines 73-78

```
## Restricciones
- Un kit no puede contener otro kit
- Todos los componentes deben tener stock disponible en momento de venta
- Si un componente no tiene stock, la venta del kit falla
```

**Gap:** What happens if a component product is soft-deleted (`deletedAt` set)? Does the kit become unsellable? Is there a validation that prevents deleting a product that is a kit component?

**Recommendation:** Add rule: "Products used as kit components cannot be soft-deleted. Must first remove from all kits."

---

### E2: Transfer Timeout — Stock Lost Detection

**File:** `project_scope/inventario/transfers.md` lines 106-136

```
Si una transferencia está en TIMEOUT:
...
Stock quedó en tránsito y requiere intervención manual.
```

**Gap:** When a transfer times out, the stock is in limbo — not in source warehouse, not in destination. The system alerts ADMIN but does not document how the reconciliation job detects this "phantom stock."

**Recommendation:** Add: Stock in `IN_TRANSIT` state with `timeoutAt < NOW()` should be flagged as "orphaned" in the reconciliation dashboard.

---

### E3: RC-IVA Calculation — Floating Point in Tax.md Examples

**File:** `project_scope/contabilidad/tax.md` lines 60-80

```
RC-IVA = 1000.00 × 12.5% = 125.00 BOB
```

**Issue:** The examples in tax.md use decimal numbers (1000.00, 125.00) for illustration. This is fine for documentation, but the actual code MUST use BigInt with scale 1_000_000. The helper functions in `helpers.md` define the correct approach, but tax.md does not reference them or show the BigInt representation.

**Gap:** Engineers referencing tax.md for implementation could incorrectly use `number` for tax calculations.

**Recommendation:** Add BigInt examples to tax.md: `subtotal: 1000000000n` (1000 BOB), `rcivaAmount: 125000000n` (125 BOB).

---

### E4: Multi-Currency — No Exchange Rate Locking Documented

**Files:** `project_scope/compras/purchase_invoice.md` lines 31-34, `architecture/helpers.md`

```
- `exchangeRate` — si es moneda diferente a BOB
```

**Gap:** When a purchase invoice is created in USD with an exchange rate, the rate can change. At what point is the rate locked? Is it locked at:
- Goods receipt creation?
- Purchase invoice creation?
- Payment?

**Recommendation:** Document the exchange rate locking behavior — suggest it should be locked at Purchase Invoice validation time, stored as `exchangeRate: bigint` and `exchangeRateDate: Date`.

---

### E5: Credit Limit Race Condition

**File:** `project_scope/ventas/crm.md` lines 13-20

```
Si `saldo > creditLimit`:
- Bloquea venta a crédito
- Notificaciones al ADMIN
```

**Gap:** "saldo > creditLimit" is a read-then-check operation. In concurrent scenario:
1. Customer A has credit limit 1000 BOB, current balance 900 BOB
2. Two sales of 100 BOB are processed simultaneously
3. Both read balance 900 (< 1000), both proceed
4. Result: balance = 1100, over limit

**Recommendation:** Add: "Credit limit check MUST use `UPDATE ... WHERE balance + amount <= creditLimit` (atomic check-and-increment) or use `SELECT ... FOR UPDATE` to prevent race conditions."

---

## Schema Inconsistencies

### S1: `cash_boxes.md` — `floatAmount` Naming vs BigInt Convention

**File:** `project_scope/cash_bank/cash_boxes.md` line 9

```
- `floatAmount` — monto inicial del día
```

**Issue:** Variable named `floatAmount` implies floating point (float, double). The BigInt convention says all monetary fields should use `amount: BigInt` with scale 1_000_000.

**Inconsistency:** `floatAmount` should be `initialAmount: BigInt` or `openingAmount: BigInt`.

**Recommendation:** Rename to `initialAmount: BigInt` to follow monetary conventions.

---

### S2: `stock.md` — No BigInt Mentioned for Quantity

**File:** `project_scope/inventario/stock.md` lines 14-19

```
Tabla de saldos: `ProductWarehouse { productId, warehouseId, quantity, minStock, maxStock }`
- `quantity`: stock actual
- `minStock`: umbral para alerta
- `maxStock`: capacidad máxima (opcional)
```

**Issue:** `quantity` is not documented as `BigInt`. Stock quantities could theoretically exceed `number` precision (2^53). While current business volume might not exceed this, it's against the project's BigInt-first policy.

**Recommendation:** Add: "All quantity fields use BigInt" to stock.md and ensure the Prisma schema reflects this.

---

### S3: Domain Events — `quantity: bigint` but ProductWarehouse.quantity Not Specified

**File:** `architecture/domain_events.md` line 64

```
quantity: bigint         // escala 1_000_000
```

**Inconsistency:** The event payload uses bigint with scale for monetary quantities (correct). But the stock movement payload uses `quantity: bigint` which is for physical units, not monetary — but no scale is mentioned. Is stock quantity also using scale 1_000_000?

**Gap:** Stock quantities (units) should NOT use scale 1_000_000 — that's for monetary values. Physical inventory count uses integer units. The documentation conflates the two.

**Recommendation:** Clarify in domain_events.md: "Stock quantities (units) are plain BigInt (1 unit = 1n). Monetary amounts use scale 1_000_000n."

---

### S4: Entries Status — `VOIDED` vs `CANCELLED` vs `REVERSED`

**File:** `project_scope/contabilidad/entries.md` lines 60-65

```
| Estado | Descripción |
|--------|-------------|
| `DRAFT` | Creado, no confirmado |
| `CONFIRMED` | Validado, parte de libros |
| `REVERSED` | Reversado por nota de crédito |
| `VOIDED` | Eliminado (soft delete) |
```

**Inconsistency:** `VOIDED` described as "Eliminado (soft delete)" but soft delete is supposed to be handled by `deletedAt` column, not a status field. If `VOIDED` is a status, then soft delete is done through status change, not the `deletedAt` column.

**Conflict:** The project says soft delete via `deletedAt` column only, but here we have a `VOIDED` status that also acts as soft delete.

**Recommendation:** Clarify the intended pattern: Is `VOIDED` a status enum OR is soft delete ONLY through `deletedAt`? Pick one and document it consistently.

---

## Positive Findings (Correct Patterns)

### ✅ ALS Selection Justified

The decision to use Application-Level Security (ALS) over RLS is technically sound:
- Shared connection pool incompatible with per-tenant RLS
- Prisma Extensions provide automatic tenant filtering
- RLS would add overhead per query

### ✅ BigInt Monetary Convention

The scale factor 1_000_000 is correctly documented and applied consistently in helpers.md. The `MonetaryAmount` interface is well-designed.

### ✅ Non-Blocking Events with DLQ

Domain events strategy correctly handles the derived-nature of accounting. "Inventory is source of truth, accounting can reconcile" is the right mental model.

### ✅ Kit Atomicity Exception

Acknowledging that Kits are a special case requiring synchronous commit/rollback is honest about the complexity. The exception is documented.

### ✅ Subdiarios as Independent Tables

Legal requirement for separate books in Bolivia justifies the additional table complexity. This is a business-driven design decision, correctly identified.

---

## Summary Table

| ID | Severity | Area | Issue |
|----|----------|------|-------|
| C1 | CRITICAL | Schema | Soft delete column naming not enforced |
| C2 | CRITICAL | Domain Events | UUID v7 not enforced in type system |
| C3 | CRITICAL | ALS | No test pattern documented for tenant isolation |
| H1 | HIGH | Partitioning | Partition key strategy conflicts with tenant isolation |
| H2 | HIGH | Global Tables | Soft delete strategy for shared tables undefined |
| H3 | HIGH | Kits | Sync response vs non-blocking events conflict |
| H4 | HIGH | Helpers | multiply() accepts float factor, precision risk |
| M1 | MEDIUM | Indexes | Missing `(tenantId, deletedAt)` composite index spec |
| M2 | MEDIUM | Indexes | No PEPS lot query index documented |
| M3 | MEDIUM | Indexes | Transfer timeout job index missing |
| M4 | MEDIUM | Indexes | Subdiario query indexes not specified |
| E1 | EDGE CASE | Kits | Component product deletion not handled |
| E2 | EDGE CASE | Transfers | Orphaned stock detection gap |
| E3 | EDGE CASE | Tax | Tax examples don't show BigInt representation |
| E4 | EDGE CASE | FX | Exchange rate locking not documented |
| E5 | EDGE CASE | CRM | Credit limit race condition unmitigated |
| S1 | SCHEMA | Cash | `floatAmount` naming violates monetary convention |
| S2 | SCHEMA | Stock | Stock quantity BigInt not documented |
| S3 | SCHEMA | Events | Stock qty vs monetary scale confusion |
| S4 | SCHEMA | Entries | `VOIDED` status vs `deletedAt` soft delete conflict |

---

## Recommendations Priority

1. **Immediate (before next sprint):** C1, C2, C3 — These are cross-cutting issues that affect all data access
2. **This sprint:** H1, H3, H4 — Affects core transactional reliability
3. **Next sprint:** E5, S1, S4 — Affects financial accuracy
4. **Backlog:** M1-M4, E1-E4, S2, S3 — Important but can be addressed incrementally

---

*Analysis by db-architect agent — 2026-05-10*