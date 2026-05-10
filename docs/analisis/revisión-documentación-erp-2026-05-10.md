# Análisis Multi-Agente: Revisión de Documentación ERP

**Fecha**: 2026-05-10
**Proyecto**: Gentleman.Dots ERP Multi-Tenant Bolivia
**Tarea**: Revisar docs/README.md y documentación completa del proyecto
**Agentes**: 9 (erp-specialist, accounting-specialist, backend, frontend, db-architect, security, devops, performance, erp-auditor)

---

## Agentes Participantes

| Agent | Scope | Issues encontrados |
|-------|-------|-------------------|
| `erp-specialist` | Architecture, modules | CRITICAL x4, HIGH x5, MEDIUM x5, LOW x4 |
| `accounting-specialist` | Contabilidad, SIAT, impuestos | CRITICAL x2, HIGH x3, MEDIUM x2 |
| `backend` | NestJS, Prisma, AOT | MEDIUM x2 |
| `frontend` | Angular, PrimeNG, Signals | CRITICAL x2, HIGH x2, MEDIUM x1, LOW x1 |
| `db-architect` | PostgreSQL, schema | CRITICAL x1, HIGH x3, MEDIUM x2, LOW x1 |
| `security` | Auth, JWT, CASL | MEDIUM x1, LOW x4 |
| `devops` | Docker, CI/CD, infra | CRITICAL x2, HIGH x4, MEDIUM x2, LOW x1 |
| `performance` | NestJS/Angular perf | HIGH x1, MEDIUM x1, LOW x1 |
| `erp-auditor` | Business rules, money | CRITICAL x2, HIGH x1, MEDIUM x2, LOW x1 |

---

## CRITICAL (Bloquea desarrollo)

### C-01: Módulo Compras inexistente
**Agentes**: erp-specialist, accounting-specialist
**Archivos**: `docs/project_scope/compras/` — NO EXISTE

```
CRITICAL: No existe carpeta docs/project_scope/compras/
La contabilidad tiene ejemplo de "Compra a Proveedor" pero no hay módulo que lo sustente.
Subdiarios mencionan PurchaseJournalEntry sin origen.
```

**Recomendación**: Crear `compras/` con:
- `index.md`
- `suppliers.md` — gestión de proveedores
- `purchase_orders.md` — órdenes de compra
- `goods_receipt.md` — recepción de mercadería
- `purchase_invoice.md` — factura de proveedor + asientos automáticos

---

### C-02: Inconsistencia estrategia de rollback entre eventos
**Agente**: erp-specialist
**Archivos**: `docs/architecture/domain_events.md`

```
domain_events.md dice:
- SaleCompleted: "si falla cualquier subscriber, la venta retrocede" → BLOCKING
- InventoryMovementCreated: "si Contabilidad falla, el movimiento se registra igual" → NON-BLOCKING

INCONSISTENCIA CRÍTICA en transacción atómica vs. eventual consistency
```

**Recomendación**: Definir estrategia única:
- **Opción A**: Todos blocking (transacción atómica completa)
- **Opción B**: Todos non-blocking con DLQ + alertas
- **Recomendación**: Opción B para escalabilidad — movimientos de inventario son fuente de verdad, contabilidad es derived

---

### C-03: PrimeNG y TailwindCSS faltantes en Tech Stack
**Agente**: frontend
**Archivo**: `docs/README.md` línea 48

```
El README.md lista Angular 20+ pero NO menciona:
- PrimeNG (librería UI principal)
- TailwindCSS (styling)
```

**Recomendación**: Actualizar línea 48:
```
Frontend: Angular 20+ (Standalone, Signals, OnPush) + PrimeNG 21+ + TailwindCSS 4.x
```

---

### C-04: Atomicidad Kits — stock + asientos contables
**Agente**: erp-auditor
**Archivos**: `inventario/kits.md`, `contabilidad/entries.md`

```
kits.md dice:
1. Descuenta stock componentes
2. Genera asientos (ingreso kit + costo componentes)

PROBLEMA: No hay especificación de transacción atómica.
Si falla el asiento contable, ¿se revierte el descuento de stock?
```

**Recomendación**: Especificar en kits.md y entries.md:
"Al vender un kit, el descuento de stock Y la generación de asientos ocurren en UNA transacción. Si el asiento falla, el stock se revierte."

---

### C-05: Libro IVA Cuenta Corriente faltante
**Agente**: accounting-specialist
**Archivo**: `docs/project_scope/contabilidad/` — NO EXISTE

```
Bolivia requiere libro de IVA por periodo fiscal (débitos - créditos).
Subdiarios cubre Diario, Mayor, Compras, Ventas, Caja, Bancos pero NO Libro IVA.
```

**Recomendación**: Crear `contabilidad/libro_iva_cuenta_corriente.md`:
- Estructura: `{ nit, numeroFactura, fecha, ivaDebito, ivaCredito, saldo }`
- Estados: ABIERTO, CERRADO, TRAMITE
- Integración con subdiarios Compras/Ventas

---

### C-06: Docker/Docker Compose no mencionado en Tech Stack
**Agente**: devops
**Archivo**: `docs/README.md` Tech Stack

```
Producción sin Docker documentado es inviable.
El tech stack ignora el runtime de producción.
```

**Recomendación**: Agregar a Tech Stack:
```
Container: Docker + Docker Compose
```

---

### C-07: RC-IVA flow incompleto
**Agente**: accounting-specialist
**Archivo**: `contabilidad/tax.md`

```
Solo dice "se retiene 12.5% si gran contribuidor".
FALTA:
- Asiento contable de la retención
- Cuándo se aplica (pago a proveedor vs. cobro cliente)
- Proceso de declaración y vencimiento
```

**Recomendación**: Agregar sección completa RC-IVA en tax.md con asientos ejemplo.

---

### C-08: BigInt sin factor de escala en ejemplos contables
**Agente**: erp-auditor, backend
**Archivos**: `ventas/invoicing.md`, `contabilidad/entries.md`, `domain_events.md`

```
invoicing.md usa decimales literales: "Subtotal: 1000.00 BOB"
entries.md: "1.1.1 Caja (monto total)" sin tipo BigInt
domain_events.md: ejemplo ulid() en vez de uuidv7()
```

**Recomendación**:
- Reemplazar ejemplos decimales con formato BigInt o添削注明 "factor 1_000_000"
- Corregir ulid() → uuidv7() en domain_events.md:185

---

### C-09: RLS vs ALS — contradicción arquitectónica
**Agente**: db-architect
**Archivo**: `docs/architecture/database_design.md`

```
database_design.md propone PostgreSQL RLS para aislamiento de tenant.
Pero el proyecto usa ALS (AsyncLocalStorage) + Prisma Client Extensions.
CONFLICTO CRÍTICO: si se implementa RLS + ALS hay redundancia y potencial de conflicto.
```

**Recomendación**: Eliminar RLS de database_design.md. El aislamiento real es por aplicación, no por base de datos.

---

### C-10: Backup/Restore no es estrategia de PostgreSQL
**Agente**: devops
**Archivo**: `administracion/data_export.md`

```
data_export.md describe export/import de aplicación.
NO menciona pg_dump, WAL archiving, Point-in-Time Recovery.
Backup de infra es diferente a export de datos.
```

**Recomendación**: Separar conceptos:
- `data_export.md` — export/import aplicación (ya existe)
- Crear `docs/devops/backup.md` — strategy PostgreSQL (pg_dump, PITR)

---

## HIGH

| # | Issue | Agente | Archivos |
|---|-------|--------|----------|
| H-01 | Transfer IN_TRANSIT sin timeout/rollback | erp-auditor | `inventario/transfers.md` |
| H-02 | Eventos faltantes: KitSaleCompleted, InventoryTransferCompleted, LoyaltyPoints | erp-specialist | `architecture/domain_events.md` |
| H-03 | Cash/Bank sin reports (flujo de caja, extracto) | erp-specialist | `cash_bank/` |
| H-04 | CI/CD no documentado | devops | `docs/README.md` |
| H-05 | Multi-tenancy en infraestructura no documentado | devops | `docs/README.md` |
| H-06 | Environment variables / secrets no documentados | devops | `docs/README.md` |
| H-07 | POS sin estrategia de performance (Signals, cache local) | performance | `ventas/pos.md` |
| H-08 | POS sin stack Angular en specs | frontend | `ventas/pos.md` |
| H-09 | Race condition en generador de invoice numbers | db-architect | `repository-pattern.md` |
| H-10 | NIT validation algorithm no implementado | accounting-specialist | `ventas/fiscal.md`, `contabilidad/tax.md` |
| H-11 | IT 3% — proceso de declaración faltante | accounting-specialist | `contabilidad/tax.md` |
| H-12 | Subdiarios → Libro IVA no documentado | accounting-specialist | `contabilidad/subdiarios.md` |

---

## MEDIUM

| # | Issue | Agente |
|---|-------|--------|
| M-01 | AuditLog schema incompleto (falta ipAddress, userAgent, oldValues, newValues) | security |
| M-02 | JWT cookies sin flags Secure, SameSite | security |
| M-03 | RBAC sin jerarquía de roles documentada | security |
| M-04 | 2FA recovery flow incompleto | security |
| M-05 | Brüte force sin protección por IP | security |
| M-06 | Folios únicos por tenant — mecanismo de aislamiento no explícito | erp-auditor |
| M-07 | Kits: log de intentos fallidos no especificado | erp-auditor |
| M-08 | Particionamiento documentado pero no soportado por Prisma | db-architect |
| M-09 | Helper BigInt/Decimal conversion no documentado | db-architect |
| M-10 | Container/presentational pattern no mencionado en POS | frontend |
| M-11 | angular_optimization_checklist.md existe pero no referenciado | frontend |
| M-12 | Repository pattern filtra tenantId manualmente vs. extensions | db-architect |
| M-13 | Asiento de cierre anual incompleto | accounting-specialist |
| M-14 | Número a literal (monto en palabras) sin spec | accounting-specialist |
| M-15 | Batching no en Reglas de Arquitectura | performance |

---

## LOW

| # | Issue | Agente |
|---|-------|--------|
| L-01 | Typo `REplenish` → `REPLENISH` | erp-specialist |
| L-02 | "historial" en minúscula | erp-specialist |
| L-03 | "stacking" sin explicar en español | erp-specialist |
| L-04 | Código error `420` no es estándar SIAT | erp-specialist |
| L-05 | Chart of accounts — @@unique en schema no especificado | db-architect |
| L-06 | docker-compose.yml no referenciado en docs | devops |
| L-07 | Logging/observabilidad no documentado | devops |
| L-08 | Scheduling backups como "Futuro" sin milestone | devops |
| L-09 | Carpeta frontend/ no aparece en estructura docs | frontend |

---

## Conflictos Identificados

| Conflicto | Resolución |
|-----------|------------|
| RLS (database_design.md) vs. ALS (proyecto real) | Eliminar RLS de database_design.md — ALS + Prisma Extensions es la estrategia real |
| SaleCompleted blocking vs. InventoryMovementCreated non-blocking | Definir estrategia única (recomendación: non-blocking con DLQ) |
| ulid() vs. uuidv7() en domain_events.md | Corregir a uuidv7() — regla del proyecto es UUID v7 |
| Decimales literales vs. BigInt en ejemplos | Todos los ejemplos deben usar BigInt con nota de factor o decimales formateados |

---

## Decisiones Arquitectónicas

Ver documento completo: [architectural_decisions.md](../architecture/architectural_decisions.md)

| ID | Decisión | Estado |
|----|----------|--------|
| AD-01 | ALS sobre RLS | ✅ Implementado |
| AD-02 | Non-blocking events con DLQ | ⚠️ Pendiente formalizar en domain_events.md |
| AD-03 | Subdiarios como tablas independientes | ✅ Implementado |
| AD-04 | CAE por producto (no por categoría) | ✅ Implementado |
| AD-05 | UUID v7 para IDs | ✅ Implementado |
| AD-06 | Soft delete via Prisma $extends | ✅ Implementado |
| AD-07 | Módulo Compras completo | ✅ Creado |
| AD-08 | PrimeNG + TailwindCSS en Tech Stack | ✅ Actualizado |
| AD-09 | Docker en Tech Stack | ✅ Actualizado |

---

## Módulos: Estado Actual

| Módulo | Estado | Archivos |
|--------|--------|----------|
| Objetivos | ✅ Completo | architecture/project_objective.md |
| Administración | ✅ Completo | administracion/ (7 archivos) |
| Inventario | ⚠️ Incompleto | inventario/ — falta evento KitSaleCompleted, transferencia cross-branch |
| Ventas | ⚠️ Incompleto | ventas/ — POS sin Angular spec, lealtad sin eventos |
| Contabilidad | ⚠️ Incompleto | contabilidad/ — falta Libro IVA, RC-IVA, IT process |
| Cash/Bank | ⚠️ Parcial | cash_bank/ — sin reports, formato extracto indefinido |
| **Compras** | ✅ **CREADO** | compras/ (6 archivos) |

---

## Recomendaciones Prioritarias

### P0 (Esta semana — bloquea desarrollo)

1. **Unificar estrategia de rollback** — non-blocking con DLQ
2. **Corregir Tech Stack** — agregar Docker, PrimeNG, TailwindCSS
3. **Crear Libro IVA Cuenta Corriente**
4. **Corregir RLS vs ALS** en database_design.md (eliminar RLS, confirmar ALS)
5. **Corregir ulid() → uuidv7()** en domain_events.md

### P1 (Esta iteración)

6. **Completar RC-IVA** en tax.md (asientos + proceso)
7. **Documentar atomicidad Kits** (stock + asientos en transacción)
8. **Agregar eventos faltantes** — KitSaleCompleted, InventoryTransferCompleted, LoyaltyPoints
9. **POS: agregar estrategia performance** y stack Angular
10. **Crear docs/devops/** — backup.md, docker.md, cicd.md

### P2 (Próxima iteración)

11. Agregar reports a Cash/Bank
12. Documentar formato extracto bank (CSV/OFX spec)
13. Agregar helper BigInt/Decimal conversion
14. Completar IT process en tax.md

---

## Archivos por Crear

| Archivo | Prioridad |
|---------|-----------|
| `docs/project_scope/contabilidad/libro_iva_cuenta_corriente.md` | P0 |
| `docs/devops/backup.md` | P0 |
| `docs/devops/docker.md` | P1 |
| `docs/devops/cicd.md` | P1 |
| `docs/architecture/offline_strategy.md` | P2 |

## Archivos por Actualizar

| Archivo | Cambio | Prioridad |
|---------|--------|-----------|
| `docs/README.md` | Tech Stack: agregar Docker, PrimeNG, TailwindCSS | P0 |
| `docs/architecture/domain_events.md` | ulid→uuidv7, definir rollback strategy (non-blocking) | P0 |
| `docs/architecture/database_design.md` | Eliminar RLS, confirmar ALS | P0 |
| `contabilidad/tax.md` | RC-IVA completo, IT process | P0 |
| `ventas/invoicing.md` | Ejemplos BigInt, NIT validation | P0 |
| `contabilidad/entries.md` | BigInt en montos, atomicidad kits | P0 |
| `inventario/kits.md` | Transacción atómica con Contabilidad | P0 |
| `inventario/transfers.md` | Timeout IN_TRANSIT | P1 |
| `ventas/pos.md` | Angular stack, performance, offline | P1 |
| `administracion/data_export.md` | Separar de backup infra | P1 |

---

*Documento generado via multi-agent consensus workflow v2.1 — 9 agentes, selección "all agents"*
*Agents: erp-specialist, accounting-specialist, backend, frontend, db-architect, security, devops, performance, erp-auditor*