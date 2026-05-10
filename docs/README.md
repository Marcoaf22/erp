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
| [Contabilidad](./project_scope/contabilidad/) | `project_scope/contabilidad/` | Plan de cuentas, asientos, libros, impuestos |
| [Cash/Bank](./project_scope/cash_bank/) | `project_scope/cash_bank/` | Cajas, bancos, transacciones, conciliación |

---

## Arquitectura

| Documento | Ubicación | Descripción |
|-----------|-----------|-------------|
| [Domain Events](./architecture/domain_events.md) | `architecture/` | Contratos de eventos cross-módulo |
| [SIAT Integration](./architecture/siat_integration.md) | `architecture/` | Flujo CUF, firma, envío impuestos.gob.bo |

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
Backend:  NestJS + Bun + Prisma + Nestia/Typia
Frontend: Angular 20+ (Standalone, Signals, OnPush)
Database: PostgreSQL
Auth:     CASL + JWT + 2FA
```

---

## Estructura de Documentación

```
docs/
├── README.md
├── architecture/
│   ├── project_objective.md
│   ├── domain_events.md          # NUEVO
│   ├── siat_integration.md       # NUEVO
│   ├── backend_architecture_decision.md
│   ├── database_design.md
│   └── repository-pattern.md
└── project_scope/
    ├── administracion/           # NUEVA CARPETA
    │   ├── index.md
    │   ├── rbac.md
    │   ├── security.md
    │   ├── multisucursal.md
    │   ├── siat_config.md
    │   ├── notifications.md
    │   └── data_export.md
    ├── inventario/               # NUEVA CARPETA
    │   ├── index.md
    │   ├── catalog.md
    │   ├── stock.md
    │   ├── lots.md
    │   ├── transfers.md
    │   ├── kits.md
    │   └── cae.md
    ├── ventas/                   # NUEVA CARPETA
    │   ├── index.md
    │   ├── pos.md
    │   ├── crm.md
    │   ├── invoicing.md
    │   ├── fiscal.md
    │   └── promotions.md
    ├── contabilidad/            # NUEVA CARPETA
    │   ├── index.md
    │   ├── chart_of_accounts.md
    │   ├── entries.md
    │   ├── subdiarios.md
    │   ├── tax.md
    │   ├── reports.md
    │   └── closing.md
    └── cash_bank/              # NUEVA CARPETA
        ├── index.md
        ├── cash_boxes.md
        ├── bank_accounts.md
        ├── reconciliation.md
        └── payment_methods.md
```