# ERP Multi-Tenant Bolivia — Gentleman.Dots

> Sistema ERP modular con aislamiento estricto por tenant, precisión contable y cumplimiento fiscal Bolivia (SIAT).

---

## Resumen Ejecutivo

| Área             | Estado                                                            | Referencia                                |
| ---------------- | ----------------------------------------------------------------- | ----------------------------------------- |
| **Módulos**      | ✅ 7 módulos                                                      | `project_scope/{modulo}/`                 |
| **Arquitectura** | ✅ ALS, non-blocking events, DLQ, UUID v7, Soft delete            | `architecture/`                           |
| **Tech Stack**   | ✅ NestJS, Bun, Prisma, Angular 21+, PrimeNG, TailwindCSS, Docker | `architecture/`                           |
| **SIAT**         | ✅ CUF, firma digital, QR, QR verificable                          | `architecture/siat_integration.md`        |
| **Impuestos**    | ✅ IVA 13%, IT 3%, RC-IVA 12.5%, ICE                             | `project_scope/contabilidad/tax.md`        |
| **DevOps**       | ✅ CI/CD, Docker, Backup                                          | `devops/`                                 |

---

## Reglas de Arquitectura (Críticas)

> Ignorar estas reglas es **bug crítico multi-tenant**.

| Regla                      | Detalle                                         | Referencia                                      |
| -------------------------- | ----------------------------------------------- | ----------------------------------------------- |
| **Multi-tenancy**          | Toda query incluye `tenantId` explícito         | `architecture/database_design.md`               |
| **Dinero**                 | BigInt con factor `1_000_000` (6 decimales)    | `architecture/helpers.md`                       |
| **IDs**                    | UUID v7 (orden temporal, escalabilidad)         | `architecture/domain_events.md`                 |
| **Validación AOT**         | Nestia/Typia en backend (no runtime)           | `architecture/architectural_decisions.md`       |
| **Estado UI**              | Angular Signals (no polling)                   | `project_scope/ventas/pos.md`                   |
| **Transacciones atómicas** | Si falla venta → rollback stock + asientos      | `project_scope/inventario/kits.md`              |
| **Soft Delete**            | Solo via Prisma `$extends` — no usar `delete()` | `architecture/database_design.md`               |
| **Subdiarios**             | Tablas independientes (legal Bolivia)           | `project_scope/contabilidad/subdiarios.md`      |

---

## Tech Stack

```
Backend:     NestJS + Bun + Prisma + Nestia/Typia (AOT validation)
Frontend:    Angular 21+ (Standalone, Signals, OnPush) + PrimeNG 21+ + TailwindCSS 4.x
Database:    PostgreSQL 15
Container:   Docker + Docker Compose
Auth:        CASL + JWT + 2FA
```

---

## Módulos — Fuente de Verdad

### [Administración](./project_scope/administracion/index.md)

Gestión central: multi-tenant, RBAC, seguridad, notificaciones, exportación.

```
project_scope/administracion/
├── index.md          # Resumen del módulo
├── rbac.md           # Roles y permisos
├── security.md       # Auth, JWT, 2FA, auditoría
├── multisucursal.md  # Sucursales, jerarquía
├── siat_config.md    # Configuración SIAT por branch
├── notifications.md  # Sistema de notificaciones
└── data_export.md    # Exportación de datos
```

### [Inventario](./project_scope/inventario/index.md)

Gestión de stock, kits, transferencias con timeout, lotes, CAE por producto.

```
project_scope/inventario/
├── index.md          # Resumen del módulo
├── catalog.md        # Productos, categorías, CAE
├── stock.md          # Control de stock, movimientos
├── lots.md           # Seguimiento por lote
├── transfers.md      # Transferencias + timeout IN_TRANSIT
├── kits.md           # Kits atómicos (stock + asientos juntos)
└── cae.md            # Códigos de actividad económica
```

**Kits — Atomicidad**: Si falla contabilidad → rollback stock completo.
Ver [`inventario/kits.md`](./project_scope/inventario/kits.md).

**Transferencias — Timeout**: 48h default, job diario, estados: PENDING → IN_TRANSIT → COMPLETED/TIMEOUT/CANCELLED.
Ver [`inventario/transfers.md`](./project_scope/inventario/transfers.md).

### [Ventas](./project_scope/ventas/index.md)

POS offline-first, CRM, facturación SIAT, promociones, leasing.

```
project_scope/ventas/
├── index.md          # Resumen del módulo
├── pos.md            # Punto de venta (Angular + Signals + OnPush + offline)
├── crm.md            # Cliente, crédito, direcciones
├── invoicing.md      # Facturación (emitir)
├── fiscal.md         # SIAT (CUF, firma, validación)
└── promotions.md     # Promociones, descuentos
```

**POS — Performance**: Señales para estado local, OnPush para re-render mínimo, pre-validación server-side.
Ver [`ventas/pos.md`](./project_scope/ventas/pos.md).

### [Compras](./project_scope/compras/index.md)

Proveedores, órdenes de compra, recepción de mercadería, facturas de proveedor.

```
project_scope/compras/
├── index.md          # Resumen del módulo
├── suppliers.md      # Gestión de proveedores
├── purchase_orders.md # Órdenes de compra
├── goods_receipt.md  # Recepción de mercadería
├── purchase_invoice.md # Facturas de proveedor + asientos
└── accounting.md     # Integración contable
```

**Integración Contable**: Cada factura de compra genera `PurchaseJournalEntry` automático.
Ver [`compras/accounting.md`](./project_scope/compras/accounting.md).

### [Contabilidad](./project_scope/contabilidad/index.md)

Plan de cuentas, asientos, subdiarios, impuestos (IVA, IT, RC-IVA), libros legales, cierre.

```
project_scope/contabilidad/
├── index.md          # Resumen del módulo
├── chart_of_accounts.md # Plan de cuentas
├── entries.md        # Asientos (double-entry)
├── subdiarios.md     # Libros: Diario, Compras, Ventas, Caja, Bancos
├── tax.md            # IVA 13%, IT 3%, RC-IVA 12.5%, ICE
├── reports.md        # Estados financieros
├── closing.md        # Cierre mensual/anual
└── libro_iva_cuenta_corriente.md # IVA por periodo
```

**RC-IVA**: Retención 12.5% sobre subtotal (no IVA) para Gran Contribuyente.
Ver [`contabilidad/tax.md`](./project_scope/contabilidad/tax.md).

### [Cash/Bank](./project_scope/cash_bank/index.md)

Cajas, cuentas bancarias, movimientos, conciliación, flujo de caja.

```
project_scope/cash_bank/
├── index.md          # Resumen del módulo
├── cash_boxes.md     # Cajas, movimientos
├── bank_accounts.md  # Cuentas bancarias
├── reconciliation.md # Conciliación + CSV/OFX import
├── payment_methods.md # Métodos de pago
└── cash_flow.md      # Reporte de flujo de caja
```

**Conciliación**: Importa extractos CSV (estándar + BCP) u OFX/QFX.
Ver [`cash_bank/reconciliation.md`](./project_scope/cash_bank/reconciliation.md).

**Flujo de Caja**: Reporte por categorías IN/OUT, períodos, estados de reconciliación.
Ver [`cash_bank/cash_flow.md`](./project_scope/cash_bank/cash_flow.md).

---

## Arquitectura

```
architecture/
├── project_objective.md           # Visión y objetivos del proyecto
├── architectural_decisions.md     # 9 decisiones con justificación
├── database_design.md             # ALS, soft delete, Prisma $extends
├── domain_events.md              # Contratos cross-módulo, non-blocking, DLQ
├── helpers.md                    # BigInt/Decimal para dinero
├── siat_integration.md           # SIAT completo (CUF, firma, QR)
├── repository-pattern.md          # Patrón repository
├── infrastructure.md             # Infraestructura (red, servicios)
├── project_features.md           # Features del proyecto
├── implementation_plan.md        # Plan de implementación
├── architecture_decisions.md     # Decisiones de arquitectura
└── STRATEGIC_SCENARIOS.md        # Escenarios estratégicos
```

### Decisiones Clave

| ID    | Decisión                                  | Justificación                                                               | Archivo                                    |
| ----- | ----------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------ |
| AD-01 | **ALS sobre RLS**                         | Connection pool compartido, Prisma Extensions ya filtra, RLS añade overhead | `architecture/database_design.md`          |
| AD-02 | **Events non-blocking con DLQ**           | Inventario fuente de verdad, Contabilidad derived, puede reconciliarse      | `architecture/domain_events.md`            |
| AD-03 | **Subdiarios como tablas independientes** | Requisito legal Bolivia para Libro IVA                                      | `project_scope/contabilidad/subdiarios.md` |
| AD-04 | **CAE por producto**                      | Máxima granularidad — un distributor puede tener múltiples CAE              | `project_scope/inventario/cae.md`          |
| AD-05 | **UUID v7**                               | Orden temporal para IDs, escalabilidad                                      | `architecture/domain_events.md`            |
| AD-06 | **Soft delete via Prisma $extends**       | No usar `delete()` directo                                                  | `architecture/database_design.md`          |
| AD-07 | **Kits atomicidad**                       | Si falla asiento → rollback stock                                           | `project_scope/inventario/kits.md`         |
| AD-08 | **Transferencias timeout**                | 48h default, job diario, ADMIN decide al timeout                            | `project_scope/inventario/transfers.md`    |

### Domain Events

> Non-blocking strategy con DLQ. Ver [`architecture/domain_events.md`](./architecture/domain_events.md).

```
InventoryMovementCreated   →  Contabilidad (genera costo)
KitSaleCompleted          →  Inventario (descuenta) + Contabilidad (asiento)
InventoryTransferCompleted →  Contabilidad (costo en tránsito)
PurchaseCompleted         →  Contabilidad (asiento compra)
SaleCompleted             →  Contabilidad (asiento venta)
LoyaltyPointsEarned       →  Lealtad
LoyaltyPointsRedeemed     →  Lealtad
```

Si falla subscriber → evento a DLQ + alerta. No rollback automático (excepto Kits).

---

## Impuestos

| Impuesto    | Tasa     | Base     | Cuenta | Notas                        | Referencia                        |
| ----------- | -------- | -------- | ------ | ---------------------------- | --------------------------------- |
| IVA Dédito  | 13%      | precio   | 2.1.01 | Cobra a cliente              | `contabilidad/tax.md`             |
| IVA Crédito | 13%      | precio   | 2.1.02 | Pago a proveedor             | `contabilidad/tax.md`             |
| IT          | 3%       | subtotal | 2.1.03 | No creditble en compras      | `contabilidad/tax.md`             |
| RC-IVA      | 12.5%    | subtotal | 2.1.04 | Retención Gran Contribuyente | `contabilidad/tax.md`             |
| ICE         | variable | base     | 2.1.05 | Por producto                 | `contabilidad/tax.md`             |

Ver [`contabilidad/tax.md`](./project_scope/contabilidad/tax.md) para asientos y procesos de declaración.

---

## SIAT — Facturación Electrónica

```
Emisión: CUF (32 chars) → Firmar → Enviar a impuestos.gob.bo → QR verificable
Validación: NIT emisor, NIT receptor, fecha, monto, CUF
```

Ver [`architecture/siat_integration.md`](./architecture/siat_integration.md) y [`ventas/fiscal.md`](./project_scope/ventas/fiscal.md).

---

## DevOps

```
devops/
├── cicd.md    # CI/CD pipeline (GitHub Actions)
├── docker.md  # Docker multi-stage build
└── backup.md  # Backup strategy
```

Ver [`devops/cicd.md`](./devops/cicd.md).

---

## Helpers — BigInt para Dinero

```typescript
// Factor: 1_000_000 (6 decimales)
const SCALE = 1_000_000n;

// "150.50 BOB" → { value: 150500000n, currency: 'BOB' }
toMonetary(150.5, "BOB"); // → { value: 150500000n, currency: 'BOB' }

// BigInt → string legible
formatMonetary({ value: 150500000n, currency: "BOB" }); // → '150.50 BOB'
```

Ver [`architecture/helpers.md`](./architecture/helpers.md) para todas las utilerías.

---

## Estructura de Documentación

```
docs/
├── README.md                          # Este archivo — fuente de verdad
├── architecture/                      # Arquitectura y decisiones técnicas
│   ├── project_objective.md
│   ├── architectural_decisions.md
│   ├── database_design.md
│   ├── domain_events.md
│   ├── helpers.md
│   ├── siat_integration.md
│   ├── repository-pattern.md
│   ├── infrastructure.md
│   ├── project_features.md
│   ├── implementation_plan.md
│   ├── architecture_decisions.md
│   └── STRATEGIC_SCENARIOS.md
├── project_scope/                     # Módulos de negocio (fuente de verdad)
│   ├── administracion/ (7 archivos)
│   ├── inventario/ (7 archivos)
│   ├── ventas/ (6 archivos)
│   ├── compras/ (6 archivos)
│   ├── contabilidad/ (8 archivos)
│   └── cash_bank/ (6 archivos)
├── devops/                            # CI/CD, Docker, Backup
│   ├── cicd.md
│   ├── docker.md
│   └── backup.md
└── preparing/                         # Archivos de preparación (NO son fuente de verdad)
    ├── analisis/                      # Análisis multi-agente
    │   ├── 2026-05-09-paginas-modulo-administracion.md
    │   ├── revisión-documentación-erp-2026-05-10.md
    │   └── revisión-módulos-erp-2026-05-10.md
    ├── analysis/                      # Análisis estratégicos
    │   └── market_strategy_bolivia.md
    ├── openspec/                      # Propuestas de cambio (SDD workflow)
    │   ├── changes/                   # Cambios propuestos
    │   │   ├── admin-shell-layout/
    │   │   └── refactor-prisma-schema/
    │   └── specs/                     # Especificaciones
    ├── ai/                            # AI_PARTNER_ROLE.md
    ├── backend-folder/                # Análisis backend (histórico)
    │   └── nestjs_optimization_checklist.md
    └── frontend-folder/               # Análisis frontend (histórico)
        └── frontend_vanguard_analysis.md
```

> **Archivos en `preparing/`** son productos de investigación, análisis o interacción con AI. NO deben considerarse fuente de verdad — pueden estar desactualizados o ser obsoletos.

---

## Glosario

| Término     | Significado                                        |
| ----------- | -------------------------------------------------- |
| ALS         | Application-Level Security — filtro en app, no RLS |
| CAE         | Código de Actividad Económica — por producto       |
| CUF         | Código Único de Facturación (SIAT)                 |
| DLQ         | Dead Letter Queue — eventos fallidos               |
| RC-IVA      | Régimen Complementario del IVA — retención 12.5%   |
| Soft delete | Registro marcado con `deleted_at`, no eliminado    |

---

> **Nota**: Esta documentación (`docs/` + `project_scope/`) es la fuente de verdad del proyecto. Los archivos en `preparing/` son вспомогательные — para referencia histórica, no como guía actual. Cualquier cambio en arquitectura debe reflejarse aquí primero.