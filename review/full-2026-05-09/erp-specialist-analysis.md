# ERP Specialist Analysis — Full Documentation Review

**Date**: 2026-05-10  
**Scope**: All modules, architecture, domain logic  
**Agent**: erp-specialist

---

## CRITICAL Issues (Blocks Development)

### C-01: ALS vs RLS Contradiction

**Severity**: CRITICAL  
**Files**: `architecture/database_design.md` vs `architecture/infrastructure.md`

**Finding**: The documentation contradicts itself on multi-tenant isolation strategy.

- `database_design.md` §3 states: "Por qué NO RLS: RLS adds overhead, requires dedicated connection per tenant, Prisma doesn't natively support RLS"
- `infrastructure.md` §3 states: "Un solo clúster de DB para todos los tenants utilizando **Row-Level Security (RLS)** y particionamiento mensual"

**Impact**: Development team cannot implement correctly. Two different approaches are documented.

**Resolution Required**: Must decide ONE approach:
1. ALS-only (Prisma extensions, AsyncLocalStorage) — per `database_design.md`
2. RLS as backup security layer — per `infrastructure.md` (contradicts database_design)

**Recommendation**: ALS-only. RLS adds connection overhead incompatible with connection pooling for multi-tenant SaaS.

---

### C-02: AsyncLocalStorage vs nest-cls Contradiction

**Severity**: CRITICAL  
**Files**: `architecture/architecture_decisions.md` vs `architecture/implementation_plan.md`

**Finding**:
- `architecture_decisions.md` §2 says: "Inyección de Contexto: Uso de **nest-cls** para inyectar el tenant_id"
- `implementation_plan.md` §1 says: "Usaremos **AsyncLocalStorage (ALS)** nativo de Bun"

**Impact**: Two different tenant context propagation mechanisms documented. Implementation cannot proceed.

**Resolution Required**: Choose one:
1. `nest-cls` — library-based, well-integrated with NestJS
2. Native `AsyncLocalStorage` — Bun-native, lower overhead

**Recommendation**: Native `AsyncLocalStorage` (per `implementation_plan.md`). Bun is the runtime, native ALS is lighter and doesn't require external library dependency.

---

### C-03: Missing Cash Flow Forecast

**Severity**: HIGH (affects Business Intelligence)  
**Files**: `project_scope/cash_bank/index.md`, `project_scope/cash_bank/cash_flow.md`

**Finding**: The `cash_flow.md` file is listed in the module index but no documentation was provided. The index references it as a "Reporte de flujo de caja" but:
- No document exists in the repository with this path
- No definition of cash flow projection logic
- No accounts payable/receivable integration

**Impact**: Business cannot plan cash needs. Missing a core financial module.

**Resolution Required**: Document must be created covering:
- Cash flow statement structure (operating, investing, financing)
- Projection algorithm (future invoices, expected payments)
- Integration with accounts payable/receivable aging

---

### C-04: Kit Sale Atomicity Contradiction

**Severity**: CRITICAL  
**Files**: `project_scope/inventario/kits.md` vs `architecture/domain_events.md`

**Finding**:
- `kits.md` §5 states: "Si cualquier subscriber falla → Rollback: stock revertido"
- `domain_events.md` §"Non-blocking by default" states: "El publisher no espera confirmación de los subscribers"

**Conflict**: Kits are documented as having special atomicity (synchronous rollback) while all other events are non-blocking. This is a contradiction in the event architecture.

**Impact**: 
- Kit sales require synchronous commit (blocking)
- Other events are non-blocking
- Implementation pattern is inconsistent

**Resolution Required**: Clarify that `KitSaleCompleted` is a SPECIAL case of synchronous event with rollback capability, not subject to the non-blocking default rule.

---

## HIGH Issues

### H-01: Tax Calculation — IVA over ICE Ambiguous

**Severity**: HIGH  
**Files**: `project_scope/contabilidad/tax.md` lines 171-174

**Finding**: The tax document shows conflicting information about ICE tax base:

```
HABER: 2.1.05 ICE x Pagar        500000000n   // 500 BOB (50% de base)
HABER: 2.1.01 IVA Dédito         130000000n   // 130 BOB (13% de 1000 + 500? No — solo sobre base no ICE)
```

**Note says**: "El IVA aplica sobre el precio + ICE en algunos casos. Consultar normativa vigente."

**Impact**: Cannot implement tax calculation for ICE products correctly. Bolivia tax law is specific.

**Resolution Required**: Research and document exactly when IVA applies to ICE-included prices. Provide concrete examples for:
- Bebidas azucaradas (ICE + IVA)
- Cigarrillos (ICE + IVA or only ICE?)
- Electrodomésticos (ICE + IVA)

---

### H-02: Credit Note SIAT — Period Closure Edge Case

**Severity**: HIGH  
**Files**: `project_scope/ventas/fiscal.md`, `project_scope/contabilidad/closing.md`

**Finding**: No documentation covers what happens when a Credit Note must reference an invoice from a closed period.

**Scenario**:
1. Invoice emitted in January (period CLOSED)
2. Customer requests credit note in March
3. Credit note requires CUF and fiscal reference
4. January period is closed (locked for editing)

**Impact**: Cannot implement credit note flow correctly for real business scenarios.

**Resolution Required**: Document:
- Can a credit note be created for a closed period?
- What accounting entries are created?
- Is the original invoice unlocked temporarily?

---

### H-03: No Exchange Rate Documentation

**Severity**: HIGH  
**Files**: `architecture/domain_events.md` (mentions `ExchangeRateUpdated` event)

**Finding**: The `ExchangeRateUpdated` event is documented but no module documents:
- Where exchange rates are stored
- Who/when updates them
- What rate is used for a transaction (date of sale? date of payment?)
- Multi-currency support scope

**Impact**: Multi-currency cannot be implemented. USD and EUR support mentioned in stack but no business logic.

**Resolution Required**: Create `project_scope/common/exchange_rates.md` covering:
- Rate storage (currency pair, date, source)
- Update mechanism (manual? automatic?)
- Transaction rate determination (temporal rules)
- Currency conversion accounting (gain/loss on exchange)

---

### H-04: Transfer Timeout Stock Left in Limbo

**Severity**: HIGH  
**Files**: `project_scope/inventario/transfers.md` lines 106-136

**Finding**: When a transfer times out:
- Stock is "in transit" between warehouses
- No automatic resolution
- Manual intervention required
- **But**: No document explains how to detect orphaned in-transit stock or how to reconcile it

**Impact**: Real inventory discrepancy risk. Operations cannot handle timeouts systematically.

**Resolution Required**: Document:
- How to query all IN_TRANSIT stock across system
- Report of transfers past timeout
- Automatic alerts for orphaned stock
- Reconciliation procedure for accounting impact

---

### H-05: Multi-Branch Transfer — Cross-Currency Not Addressed

**Severity**: HIGH  
**Files**: `project_scope/inventario/transfers.md` (cross-branch section)

**Finding**: Cross-branch transfers are documented but not:
- What happens when branches have different functional currencies
- What exchange rate to use
- How to record the cost in destination branch's currency

**Impact**: Multi-branch multi-currency cannot be implemented.

**Resolution Required**: Document cross-branch currency handling rules.

---

### H-06: Invoice with Mixed Tax Products — Entry Generation

**Severity**: HIGH  
**Files**: `project_scope/contabilidad/entries.md`, `project_scope/ventas/invoicing.md`

**Finding**: No document covers how accounting entries are generated when a single invoice contains:
- Products with IVA (13%)
- Products with IT only (3%)
- Products with ICE (various %)
- Exempt products

**Impact**: Cannot generate correct accounting entries for real invoices with mixed tax products.

**Resolution Required**: Document entry generation algorithm for mixed-tax invoices with examples.

---

## MEDIUM Issues

### M-01: Kits Cannot Contain Kits — No Validation Documented

**Severity**: MEDIUM  
**Files**: `project_scope/inventario/kits.md` §"Restricciones"

**Finding**: Document states "Un kit no puede contener otro kit" but doesn't specify:
- Where this validation occurs (UI? API? DB?)
- What error message is returned
- Whether a kit with kit-components can still be sold if components were inserted before rule was added

**Resolution Required**: Document validation layer and error handling.

---

### M-02: Return/Stock of Partial Sale Not Documented

**Severity**: MEDIUM  
**Files**: `project_scope/ventas/index.md` (no returns section)

**Finding**: No document covers:
- How to handle partial returns
- What happens to loyalty points
- What happens to inventory
- Accounting entries for partial credit

**Resolution Required**: Document sales returns process.

---

### M-03: Loyalty Points Module Missing

**Severity**: MEDIUM  
**Files**: `architecture/domain_events.md` (LoyaltyPointsEarned, LoyaltyPointsRedeemed), `project_scope/ventas/index.md`

**Finding**: Events for loyalty exist (`LoyaltyPointsEarned`, `LoyaltyPointsRedeemed`) but:
- No `project_scope/loyalty/` directory
- No document explaining point earning rules
- No document explaining redemption options
- No document for point expiration

**Resolution Required**: Create loyalty module documentation or integrate into existing CRM.

---

### M-04: Duplicate Architecture Document

**Severity**: MEDIUM  
**Files**: `architecture/architecture_decisions.md` vs `architecture/architectural_decisions.md`

**Finding**: Two files with nearly identical names:
- `architecture/architecture_decisions.md` (55 lines)
- `architecture/architectural_decisions.md` (referenced in README, 9 decisions)

**Content**: Both appear to contain architectural decisions but with different structures.

**Resolution Required**: Consolidate into single file. Remove or merge duplicates.

---

### M-05: SIAT Offline Mode — No Sync Logic Documented

**Severity**: MEDIUM  
**Files**: `architecture/siat_integration.md` §"OFFLINE (Computarizada)"

**Finding**: Document mentions offline mode but doesn't cover:
- How to queue invoices when offline
- What happens when connection is restored
- How to handle conflicts (duplicate CUF attempt)
- How the fallback queue is managed

**Resolution Required**: Document offline queue management and re-sync logic.

---

### M-06: Fiscal Credit Note vs Accounting Credit Note — Two Concepts

**Severity**: MEDIUM  
**Files**: `architecture/siat_integration.md` (Credit Notes), `project_scope/compras/accounting.md` (PurchaseCreditNote)

**Finding**: Two different credit note concepts:
1. **Fiscal Credit Note** (SIAT) — reverses a customer invoice (fiscal document)
2. **Accounting Credit Note** — reverses a supplier invoice (bookkeeping)

But no document explains the relationship between them or if they're ever used together.

**Resolution Required**: Document the relationship and when each type is used.

---

### M-07: RC-IVA Declaration Workflow — Partial

**Severity**: MEDIUM  
**Files**: `project_scope/contabilidad/tax.md`

**Finding**: Document explains RC-IVA calculation but not:
- How accumulated RC-IVA is tracked per supplier
- When a payment triggers RC-IVA withholding
- The workflow from purchase invoice to RC-IVA payment to SIN

**Resolution Required**: Document the full RC-IVA lifecycle from purchase to tax payment.

---

### M-08: No Mention of POS Concurrent Stock Modification

**Severity**: MEDIUM  
**Files**: `project_scope/ventas/pos.md`

**Finding**: POS handles offline but no document covers:
- What happens when two POS terminals sell the same product simultaneously
- Stock reservation mechanism
- Conflict resolution when stock goes negative

**Resolution Required**: Document concurrency handling for stock in multi-POS scenarios.

---

### M-09: Branch Closure — Inventory Handling Not Documented

**Severity**: MEDIUM  
**Files**: `project_scope/administracion/multisucursal.md`, `project_scope/inventario/stock.md`

**Finding**: No document covers:
- What happens to warehouse stock when a branch is closed
- Can a closed branch still have inventory?
- Are transfers forced?

**Resolution Required**: Document branch lifecycle including inventory handling at closure.

---

## Edge Cases NOT Covered

### E-01: Product Cost Change After Sale

**Finding**: What happens when:
1. Product X sold for 100 BOB (cost was 70)
2. Next month, cost updated to 80
3. Accounting recorded COGS at 70

The inventory module shows current cost but accounting entries are historical. No document reconciles this.

**Impact**: COGS in accounting doesn't reflect replacement cost.

---

### E-02: Kit with Discontinued Component

**Finding**: What happens to a Kit when one of its components becomes `DISCONTINUED`?
- Can the kit still be sold?
- Does the system prevent kit sale?
- What about kits already sold but not yet delivered?

**Resolution Required**: Document component discontinuation handling.

---

### E-03: Invoice Cancellation After SIAT APPROVED

**Finding**: SIAT invoice approved. Can user cancel it?
- What does SIAT allow?
- What accounting entries are needed?
- Is a Credit Note mandatory?

**Resolution Required**: Document SIAT cancellation rules post-approval.

---

### E-04: Duplicate CUF Prevention

**Finding**: Network issue causes duplicate CUF generation. What happens?
- CUF includes invoice number
- If retry uses same number, duplicate CUF
- How does system detect and prevent?

**Resolution Required**: Document CUF deduplication strategy.

---

### E-05: Partial Kit Stock Availability

**Finding**: Kit needs 5 component A and 10 component B.
- Only 3 of component A in stock
- System rejects kit sale (correct per docs)
- But: What if user wants to partially fulfill?

**Resolution Required**: Document partial fulfillment policy for kits.

---

### E-06: Cross-Warehouse Same-Branch Transfer

**Finding**: Transfer between two warehouses in the SAME branch.
- Is it considered a transfer (with timeout)?
- Or just an internal movement (no timeout)?
- Accounting entries?

**Resolution Required**: Document same-branch transfer treatment.

---

### E-07: Goods Receipt Without Purchase Order

**Finding**: Can a supplier deliver goods without a Purchase Order?
- In `goods_receipt.md` it references PO
- But what about emergency purchases?

**Resolution Required**: Document goods receipt without PO policy.

---

### E-08: Subdiary Period Mismatch with Journal Entry

**Finding**: Journal Entry dated January but must appear in Purchase Journal for February (late capture). How does this affect:
- Subdiary period assignment
- Closing rules
- Audit trail

**Resolution Required**: Document date vs period assignment rules.

---

## Missing Integration Points

### I-01: POS → Loyalty Points

**Finding**: No documented integration between POS sale completion and loyalty point earning.

**Expected Flow**:
1. SaleCompleted event published
2. Loyalty module subscribes
3. Points calculated based on rules
4. Customer notified

**Missing**: Rules document, notification mechanism.

---

### I-02: Inventory → Accounting (Cost Determination)

**Finding**: `InventoryMovementCreated` event triggers accounting entry (per `domain_events.md`) but:
- No document explains how cost per unit is determined at time of sale
- No document explains what happens to COGS when product cost changes post-sale

**Missing**: Cost determination algorithm at sale time.

---

### I-03: Cash/Bank → Accounts Payable/Receivable

**Finding**: `PaymentReceived` event exists but:
- No document explains relationship between cash movement and AR/AP aging
- No document explains how payment allocation works (which invoices get paid)

**Missing**: Payment allocation logic, AR/AP aging integration.

---

### I-04: Purchase Invoice → RC-IVA Withholding Tracking

**Finding**: Supplier invoices with RC-IVA require:
- Tracking retained amount per supplier
- Accumulation for monthly declaration
- Payment to SIN

**Missing**: Supplier RC-IVA balance tracking document.

---

### I-05: SIAT → Accounting (Credit Note Flow)

**Finding**: `InvoiceIssued` event (SIAT APPROVED) triggers accounting entry, but:
- No document for Credit Note accounting
- No document for what happens to original entry when credit note is approved

**Missing**: Credit note accounting flow.

---

## Summary

| Severity | Count | Blockers |
|----------|-------|----------|
| CRITICAL | 4 | C-01, C-02, C-04 |
| HIGH | 6 | H-01 through H-06 |
| MEDIUM | 9 | M-01 through M-09 |
| Edge Cases | 8 | E-01 through E-08 |
| Integration Gaps | 5 | I-01 through I-05 |

**Priority Resolution Order**:
1. Resolve C-01 (ALS vs RLS) and C-02 (ALS vs nest-cls) — cannot code without this
2. Document H-03 (Exchange Rates) — multi-currency is in the stack but undocumented
3. Document H-01 (Tax calculation) — fiscal compliance depends on correct tax
4. Document H-04 (Transfer timeout stock) — operations depend on this
5. Resolve C-04 (Kit atomicity contradiction) — event system is inconsistent

**Files Requiring Creation**:
- `project_scope/cash_bank/cash_flow.md` (referenced but missing)
- `project_scope/common/exchange_rates.md` (missing)
- `project_scope/ventas/returns.md` (missing)

**Files Requiring Consolidation**:
- `architecture/architecture_decisions.md` + `architecture/architectural_decisions.md`

---

*Analysis completed by erp-specialist. Recommended next step: invoke accounting-specialist for tax rules and backend for technical clarification on ALS vs RLS implementation decision.*