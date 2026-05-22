# README — ERP Multi-Tenant Bolivia

> **Nota para agentes AI**: La fuente de verdad para instrucciones y conocimiento del proyecto es [`../AGENTS.md`](../AGENTS.md). Este archivo es la consolidación central de toda la arquitectura.

---

## Resumen Ejecutivo

| Área                  | Estado                                                            | Referencia                              |
| --------------------- | ----------------------------------------------------------------- | --------------------------------------- |
| **Módulos**           | ✅ 6 módulos core + 19 dominios identificados                     | `project_scope/{modulo}/`               |
| **Arquitectura**      | ✅ ALS, non-blocking events, DLQ, UUID v7, Soft delete           | `architecture/`                         |
| **Tech Stack**        | ✅ NestJS, Bun, Prisma, Angular 21+, PrimeNG, TailwindCSS, Docker | `architecture/`                         |
| **SIAT**              | ✅ CUF, firma digital, QR, QR verificable                         | `architecture/siat_integration.md`      |
| **Impuestos**         | ✅ IVA 13%, IT 3%, RC-IVA 12.5%, ICE                              | `project_scope/contabilidad/tax.md`     |
| **DevOps**            | ✅ CI/CD, Docker, PgBouncer, BullMQ, Redis                        | `architecture/infrastructure_production.md` |
| **AI-Native**         | ✅ AI Gateway, RAG, OCR, NL querying, Copilots                     | `architecture/ai_integration.md`        |
| **Platform Engines** | ✅ 12 engines reutilizables                                       | `architecture/platform_architecture.md` |

---

## Reglas de Arquitectura (Críticas)

> Ignorar estas reglas es **bug crítico multi-tenant**.

| Regla                       | Detalle                                         | Referencia                                      |
| --------------------------- | ----------------------------------------------- | ---------------------------------------------- |
| **Multi-tenancy**           | Prisma `$extends` filtra `tenantId` automáticamente | `architecture/database_design.md`           |
| **JWT-only tenant**         | NO usar `x-tenant-id` header — extraer de JWT  | `architecture/cross_domain_consolidation.md` (CRÍTICO)          |
| **Dinero**                  | BigInt con factor `1_000_000` (6 decimales)     | `architecture/helpers.md`                      |
| **IDs**                     | UUID v7 (orden temporal, escalabilidad)         | `architecture/domain_events.md`                |
| **Validación AOT**          | Nestia/Typia en backend (no runtime)            | `architecture/architectural_decisions.md`     |
| **Estado UI**               | Angular Signals + OnPush en todos los componentes | `architecture/frontend_architecture_redesign.md` |
| **Transacciones atómicas**  | Si falla venta → rollback stock + asientos      | `project_scope/inventario/kits.md`             |
| **Soft Delete**             | Solo via Prisma `$extends` — no usar `delete()` | `architecture/database_design.md`             |
| **Subdiarios**              | Tablas independientes (legal Bolivia)           | `project_scope/contabilidad/subdiarios.md`    |
| **Cross-Tenant Check**      | Validar `tenantId` en toda operación cross-entity | `architecture/cross_domain_consolidation.md`  |

---

## Tech Stack

```
Backend:     NestJS + Bun + Prisma + Nestia/Typia (AOT validation)
Frontend:    Angular 21+ (Standalone, Signals, OnPush) + PrimeNG 21+ + TailwindCSS 4.x
Database:    PostgreSQL 15 + PgBouncer (connection pooling)
Queue:       Redis + BullMQ (event processing, DLQ)
AI:          Qdrant (vector DB) + OpenAI/Anthropic gateway
Container:   Docker + Docker Compose
Auth:        CASL + JWT + 2FA
```

---

## Dominios de Negocio

### Core (6 módulos — implementados)

| Dominio | Descripción | Key Capabilities |
|---------|-------------|------------------|
| **Administración** | Tenant, users, RBAC, branches, notifications | Multi-tenancy, CASL permissions, SIAT config per branch |
| **Inventario** | Products, stock, kits, transfers, lots | FIFO/Average costing, Kit atomicity, Transfer timeout |
| **Ventas** | POS, CRM, invoicing, promotions | SIAT fiscal, offline-first POS, loyalty points |
| **Compras** | Suppliers, PO, goods receipt, purchase invoice | RC-IVA retention, auto journal entries |
| **Contabilidad** | Chart of accounts, entries, subdiarios | Double-entry, IVA/IT/RC-IVA, legal books |
| **Cash/Bank** | Cash boxes, bank accounts, reconciliation | CSV/OFX import, cash flow |

### Identificados (19 dominios — gaps)

| Dominio | Prioridad | Estado |
|---------|-----------|--------|
| **Finance** | 🔴 P1 | Missing: treasury, budgeting, forecasting |
| **HR** | 🔴 P1 | Missing: employees, onboarding |
| **Payroll** | 🔴 P1 | Missing: pay periods, AFP integration |
| **CRM** (full) | 🟡 P2 | Partial: missing lead lifecycle, pipeline |
| **Manufacturing** | 🔴 P1 | Missing: BOM, work orders |
| **Asset Management** | 🟡 P2 | Missing: fixed assets, depreciation |
| **Customer Support** | 🟡 P2 | Missing: cases, tickets, SLA |
| **Projects** | 🟡 P2 | Missing: task tracking, billing |
| **Contracts** | 🟡 P2 | Missing: lifecycle, renewals |
| **Procurement** | 🟡 P2 | Missing: RFQ, vendor comparison |
| **Marketing** | 🟡 P3 | Missing: campaigns |
| **BI & Analytics** | 🟡 P3 | Missing: data warehouse |
| **Logistics** | 🟡 P3 | Missing: shipping, tracking |
| **Document Management** | 🟡 P3 | Missing: versioning, e-signatures |
| **Compliance & Audit** | 🔴 P1 | Missing: controls, audit trail review |

---

## Platform Engines (12 engines)

Los engines son componentes reutilizables queextienden funcionalidad cross-dominio.

| Engine | Responsabilidad | Key Metadata |
|--------|----------------|--------------|
| **Workflow** | State machines, approval chains | States, transitions, timeouts, escalations |
| **Automation** | Rule-based triggers, scheduled jobs | Triggers, conditions, actions, cron |
| **Audit** | Immutable log, entity change tracking | AuditEntry with diffs, compliance reports |
| **Permission** | RBAC hierarchical, field-level access | Roles, permissions matrix, scope (OWN/BRANCH/ALL) |
| **Notification** | Multi-channel (email/SMS/push/in-app) | Templates, preferences, delivery tracking |
| **AI** | Gateway abstraction, RAG, embeddings | Prompts, vectors, cost tracking per tenant |
| **Integration** | Connectors, webhooks, data mapping | Connections, OAuth, rate limits |
| **Form** | Dynamic form definitions | Fields, validation, conditional logic |
| **Table** | Configurable data grids | Columns, filters, sorting, pagination |
| **Search** | Full-text + vector search | Documents, facets, ranking |
| **Document** | Versioning, check-in/out, signatures | Versions, classification, retention |
| **Rule** | Business rule definitions | Conditions, actions, versioning |

### Interacciones entre Engines

```
Workflow ──────► Permission (resolve roles)
      │
      ├──► Notification (notify assignees)
      │
      └──► Audit (log transitions)

Automation ─────► Event Bus ─────► All Engines
                              │
                              ├──► AI (trigger inference)
                              │
                              └──► Notification (send alerts)

Permission ─────► Repository (filter data scope)
      │
      ├──► Form (field visibility)
      │
      └──► Table (column visibility)

AI ─────────────► Search (vector embeddings)
      │
      └──► RAG pipeline
```

---

## Cross-Domain Capabilities

### Party Model (AD-10)

Unified entity for Person/Organization with role-based accounts.

```
Party (identificación unificada)
├── CustomerAccount (crédito, loyalty)
├── SupplierAccount (payment terms, RC-IVA)
└── EmployeeAccount (empleado,-linked to User)
```

- Mismo NIT puede ser Customer Y Supplier con datos diferentes
- Migration path: Customer/Supplier → Party + role tables

### Address Model

Reusable address model linked to Party, Branch, o Warehouse.

```typescript
Address {
  partyId?, branchId?, warehouseId?  // Exactly one owner
  type: BILLING | SHIPPING | OFFICE | WAREHOUSE | DELIVERY
  street, city, department (LP/CB/SC/OR/PT/TJ/CH/BN/PD)
}
```

### Folio Service (AD-12)

Centralized atomic sequence manager para document numbering.

```typescript
FolioService.getNextFolio(tenantId, branchId, documentType)
// "FAC-000001" — thread-safe, no race conditions
```

### Bolivia Validators

| Validator | Algorithm | Reference |
|-----------|-----------|-----------|
| **NIT** | Módulo 11 con peso 2,3,4,5,6,7,8,9 | `architecture/validators.md` |
| **CUF** | MOD 11 con pesos 2,3,4,5,6,7 repetidos | `architecture/validators.md` |
| **CI** | Formato 7-8 dígitos | `architecture/validators.md` |

---

## Arquitectura de AI (AI-Native)

### AI Capability Map

| Priority | Capability | Impact |
|----------|------------|--------|
| **Alta** | OCR Pipeline, RAG KB, NL Querying, Sales Copilot | Revenue en MVP |
| **Media** | Anomaly Detection, Predictive, Accounting Copilot | Risk + Efficiency |
| **Baja** | Content Gen, Churn Scoring, Inventory Copilot | Growth |

### AI Gateway Architecture

```
AI Request → Provider Abstraction (OpenAI/Anthropic/Ollama)
                      │
                      ├──► Prompt Registry (versioning, tenant overrides)
                      │
                      ├──► Cost Tracker (per-tenant, per-model)
                      │
                      └──► LLM Logger (observability)

RAG Pipeline:
Document → Parse → Chunk → Embed → Qdrant (per-tenant collection)
Query → Embed → Search → Rerank → Synthesize → Response
```

### Cost Model

| Plan | Tokens/mes | Overage | Features |
|------|-----------|---------|----------|
| STARTER | 100K | $0.00001/token | OCR 50pg, NL 20q |
| PROFESSIONAL | 500K | $0.000008/token | Full copilot, anomaly |
| ENTERPRISE | 2M | $0.000005/token | Unlimited + custom models |

---

## Infraestructura Production

### Connection Pool (PgBouncer)

```
App (pool=5) → PgBouncer (max=1000, pool=20) → PostgreSQL (max_conn=100)
```

Transaction mode, handles 500+ concurrent users.

### Event Queue (BullMQ)

| Queue | Purpose | Retry | Timeout |
|-------|---------|-------|---------|
| `events.siat` | SIAT API calls | 3x backoff | 60s |
| `events.accounting` | Async journal entries | 3x | 30s |
| `events.notifications` | Email/SMS delivery | 3x | 15s |
| `events.ai` | Embeddings, inference | 2x | 120s |
| `events.dlq` | Failed events (manual review) | — | — |

### Caching Strategy (Redis)

| Data | TTL | Invalidate |
|------|-----|------------|
| User permissions | 5 min | Role change |
| SIAT CUIS/CUFD | 24 hour | Config update |
| Session tokens | 24 hour | Logout |
| RAG embeddings | 1 hour | Document update |

### Database Partitioning

| Table | Threshold | Type |
|-------|-----------|------|
| `audit_logs` | > 1M rows | Monthly |
| `journal_entries` | > 5M rows | Monthly |
| `stock_movements` | > 10M rows | Monthly |

---

## Arquitectura de Documentos

### Invoice State Machine (AD-14)

```
DRAFT → PENDING → VALIDATING → ISSUED
                    ↓
              REJECTED / RETRYING → EXPIRED_RETRY
                                            ↓
                                      (admin force retry)
ISSUED → ANNOUNCED → VOIDED (via Credit Note)
```

### Inventory Costing Methods (AD-13)

| Method | Use Case | Formula |
|--------|----------|---------|
| FIFO | Pharma, food (expiration) | Oldest lot first |
| AVERAGE | General merchandise | Σ(qty × cost) / Σ(qty) |
| SPECIFIC | High-value items | User assigns lot |

### Cross-Tenant Validation (AD-15)

Every cross-entity operation validates tenant isolation:

```typescript
if (fromWarehouse.tenantId !== toWarehouse.tenantId)
  throw CrossTenantIsolationViolation()
```

---

## Arquitectura

```
architecture/
├── project_objective.md
├── architectural_decisions.md     # AD-01 a AD-15
├── database_design.md             # ALS, soft delete, Prisma $extends
├── domain_events.md              # Contracts cross-module
├── helpers.md                    # BigInt/Decimal for money
├── siat_integration.md           # CUF, firma, QR
├── cross_domain_consolidation.md # Party model, Folio, validators
├── frontend_architecture_redesign.md # OnPush, Signals, Dynamic UI
├── infrastructure_production.md   # PgBouncer, BullMQ, Redis, Qdrant
├── ai_integration.md             # AI Gateway, RAG, OCR
├── validators.md                 # NIT/CUF algorithms
└── platform_architecture.md       # (este archivo centraliza)
```

---

## Decisiones Clave (AD-01 a AD-15)

| ID | Decisión | Justificación | Status |
|----|----------|--------------|--------|
| AD-01 | **ALS sobre RLS** | Connection pool compartido, Prisma Extensions ya filtra | ✅ |
| AD-02 | **Events non-blocking con DLQ** | Inventario fuente de verdad, Contabilidad derived | ✅ |
| AD-03 | **Subdiarios independientes** | Requisito legal Bolivia para Libro IVA | ✅ |
| AD-04 | **CAE por producto** | Máxima granularidad | ✅ |
| AD-05 | **UUID v7** | Orden temporal, escalabilidad | ✅ |
| AD-06 | **Soft delete via Prisma $extends** | No usar `delete()` directo | ✅ |
| AD-07 | **Kits atomicidad** | Si falla asiento → rollback stock | ✅ |
| AD-08 | **Transferencias timeout** | 48h default, ADMIN decide al timeout | ✅ |
| AD-09 | **Docker Compose** | Production viability | ✅ |
| AD-10 | **Unified Party Model** | Customer/Supplier/Employee como roles | ✅ |
| AD-11 | **NIT Módulo 11** | Algoritmo de validación Bolivia | ✅ |
| AD-12 | **Centralized Folio Service** | Atomic, thread-safe numbering | ✅ |
| AD-13 | **Inventory Costing** | FIFO/Average/Specific | ✅ |
| AD-14 | **Invoice State Machine** | Explicit states + transitions | ✅ |
| AD-15 | **Cross-Tenant Validation** | Explicit exception on violation | ✅ |

---

## Domain Events

```
SaleCompleted
  ├─► Inventario (stock decrement)
  ├─► Contabilidad (auto-entry: cash/debtor)
  ├─► SIAT (CUF → QR)
  └─► LoyaltyPointsEarned

KitSaleCompleted
  ├─► Inventario (component decrement)
  └─► Contabilidad (COGS entry per component)

PurchaseCompleted
  ├─► Contabilidad (supplier liability)
  ├─► Inventario (stock increment)

InventoryMovementCreated
  └─► Contabilidad (cost entry)

InventoryTransferCompleted
  └─► Contabilidad (cross-branch cost)
```

Si falla subscriber → evento a DLQ + alerta. No rollback automático (excepto Kits).

---

## Impuestos Bolivia

| Impuesto | Tasa | Base | Cuenta | Notas |
| -------- | ---- | ---- | ------ | ----- |
| IVA Dédito | 13% | precio | 2.1.01 | Cobra a cliente |
| IVA Crédito | 13% | precio | 2.1.02 | Pago a proveedor |
| IT | 3% | subtotal | 2.1.03 | No creditble en compras |
| RC-IVA | 12.5% | subtotal | 2.1.04 | Retención Gran Contribuyente |
| ICE | variable | base | 2.1.05 | Por producto |

---

## SIAT — Facturación Electrónica

```
Emisión: CUF (44 dígitos) → Firmar → Enviar a impuestos.gob.bo → QR verificable
Validación: NIT emisor, NIT receptor, fecha, monto, CUF
```

### Document Sector Codes

| Code | Document Type |
|------|--------------|
| 1 | Factura |
| 2 | Nota de Crédito |
| 3 | Nota de Débito |

---

## Glosario

| Término | Significado |
| ------- | ----------- |
| ALS | Application-Level Security — filtro en app, no RLS |
| CAE | Código de Actividad Económica — por producto |
| CUF | Código Único de Facturación (SIAT) |
| DLQ | Dead Letter Queue — eventos fallidos |
| RC-IVA | Régimen Complementario del IVA — retención 12.5% |
| Soft delete | Registro marcado con `deleted_at`, no eliminado |
| Party | Entidad unificada para person/org con roles |
| Folio | Número de documento (factura, receipt, etc.) |

---

## Implementación Roadmap

### Phase 1: Foundation (Security + Core)
- Implementar Prisma `$extends` para tenant isolation
- Eliminar `x-tenant-id` header — JWT-only
- Agregar OnPush a todos los componentes Angular
- Configurar PgBouncer + BullMQ

### Phase 2: Platform Engines
- Workflow Engine (approval chains)
- Automation Engine (event triggers)
- Audit Engine (immutable log)
- Permission Engine (RBAC + field-level)

### Phase 3: Domain Expansion
- Finance module (treasury, budgets)
- HR + Payroll (employees, AFP)
- Manufacturing (BOM, work orders)

### Phase 4: AI Integration
- AI Gateway + Provider abstraction
- RAG pipeline (Qdrant, chunking)
- OCR pipeline para facturas
- NL querying (intent → SQL)

### Phase 5: Scale
- Database partitioning (audit_logs, journal_entries)
- Read replicas para reporting
- Auto-scaling configuration

---

## Métricas de Escalabilidad

| Component | Target | Quantified |
|-----------|--------|------------|
| Concurrent users | 500 | API p95 < 200ms |
| Tenants | 200 | via PgBouncer pooling |
| DB connections | 1000 | max via pooler |
| Event processing | < 5s | from trigger to completion |
| Search latency | < 500ms | PostgreSQL FTS + BRIN |

---

> **Importante**: Si editás o creás archivos de documentación, actualizá [`../AGENTS.md`](../AGENTS.md) también. Este archivo puede no reflejar cambios recientes.