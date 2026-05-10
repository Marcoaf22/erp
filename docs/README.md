# ERP Multi-Tenant Bolivia

> Sistema ERP modular con aislamiento estricto por tenant, precisión contable y cumplimiento fiscal Bolivia (SIAT).

---

## Módulos

| Módulo | Directorio | Descripción |
|--------|------------|-------------|
| [Objetivos](./architecture/project_objective.md) | `architecture/` | Visión, eficiencia, estrategias técnicas |
| [Administración](./project_scope/administracion/) | `project_scope/administracion/` | Multi-tenant, RBAC, seguridad, multisucursal, SIAT |
| [Inventario](./project_scope/inventario/) | `project_scope/inventario/` | Catálogo, stock, lotes, traslados, kits |
| [Ventas](./project_scope/ventas/) | `project_scope/ventas/` | POS, CRM, facturación, promociones |
| [Compras](./project_scope/compras/) | `project_scope/compras/` | Proveedores, órdenes, recepción, facturas |
| [Contabilidad](./project_scope/contabilidad/) | `project_scope/contabilidad/` | Plan de cuentas, asientos, libros, impuestos |
| [Cash/Bank](./project_scope/cash_bank/) | `project_scope/cash_bank/` | Cajas, bancos, transacciones, conciliación |

---

## Arquitectura

| Documento | Ubicación | Descripción |
|-----------|-----------|-------------|
| [Decisiones Arquitectónicas](./architecture/architectural_decisions.md) | `architecture/` | 9 decisiones con justificación |
| [Domain Events](./architecture/domain_events.md) | `architecture/` | Contratos de eventos cross-módulo |
| [SIAT Integration](./architecture/siat_integration.md) | `architecture/` | Flujo CUF, firma, envío impuestos.gob.bo |

---

## Resumen Ejecutivo

| Área | Estado |
|------|--------|
| Módulos | ✅ 7 módulos documentados (Admin, Inventario, Ventas, Compras, Contabilidad, Cash/Bank) |
| Arquitectura | ✅ ALS, Events non-blocking, Subdiarios independientes, UUID v7, Soft delete via $extends |
| Tech Stack | ✅ NestJS, Bun, Prisma, Angular, PrimeNG, TailwindCSS, Docker |
| SIAT | ✅ CUF, firma digital, QR, envío a impuestos.gob.bo |
| Pending | ⚠️ 5 issues CRITICALs pendientes (ver análisis) |

Ver [análisis completo](./analisis/revisión-documentación-erp-2026-05-10.md) para detalle.

---

## Reglas de Arquitectura

| Área | Regla |
|------|-------|
| Multi-tenancy | Toda query incluye `tenantId` explícitamente |
| Dinero | BigInt con factor `1_000_000` (6 decimales) |
| IDs | UUID v7 para escalabilidad |
| Validación | Nestia/Typia AOT en backend |
| Estado | Angular Signals para minimizar requests |
| Transacciones | Atómicas: si falla la venta, no se crea el asiento |
| Soft Delete | Implementado via Prisma `$extends` — no usar `delete()` |
| Subdiarios | Libros independientes (Diario, Compras, Ventas, Caja, Bancos) |

---

## Tech Stack

```
Backend:     NestJS + Bun + Prisma + Nestia/Typia
Frontend:    Angular 20+ (Standalone, Signals, OnPush) + PrimeNG 21+ + TailwindCSS 4.x
Database:    PostgreSQL 15
Container:   Docker + Docker Compose
Auth:        CASL + JWT + 2FA
```

---

## Estructura de Documentación

```
docs/
├── README.md
├── analisis/
│   └── revisión-documentación-erp-2026-05-10.md
├── architecture/
│   ├── project_objective.md
│   ├── architectural_decisions.md    # Decisiones con justificación
│   ├── domain_events.md
│   ├── siat_integration.md
│   ├── backend_architecture_decision.md
│   ├── database_design.md
│   └── repository-pattern.md
└── project_scope/
    ├── administracion/
    │   ├── index.md
    │   ├── rbac.md
    │   ├── security.md
    │   ├── multisucursal.md
    │   ├── siat_config.md
    │   ├── notifications.md
    │   └── data_export.md
    ├── inventario/
    │   ├── index.md
    │   ├── catalog.md
    │   ├── stock.md
    │   ├── lots.md
    │   ├── transfers.md
    │   ├── kits.md
    │   └── cae.md
    ├── ventas/
    │   ├── index.md
    │   ├── pos.md
    │   ├── crm.md
    │   ├── invoicing.md
    │   ├── fiscal.md
    │   └── promotions.md
    ├── compras/                      # NUEVO
    │   ├── index.md
    │   ├── suppliers.md
    │   ├── purchase_orders.md
    │   ├── goods_receipt.md
    │   ├── purchase_invoice.md
    │   └── accounting.md
    ├── contabilidad/
    │   ├── index.md
    │   ├── chart_of_accounts.md
    │   ├── entries.md
    │   ├── subdiarios.md
    │   ├── tax.md
    │   ├── reports.md
    │   └── closing.md
    └── cash_bank/
        ├── index.md
        ├── cash_boxes.md
        ├── bank_accounts.md
        ├── reconciliation.md
        └── payment_methods.md
```