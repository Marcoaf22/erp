# Multi-Agent Review: Full Documentation Analysis

**Fecha**: 2026-05-10
**Proyecto**: Gentleman.Dots ERP Multi-Tenant Bolivia
**Tarea**: Revisar TODA la documentación del proyecto
**Agentes**: 13 (erp-specialist, accounting-specialist, backend, frontend, db-architect, security, devops, performance, erp-auditor, qa, migrations, code-reviewer, orchestrator)

---

## Resumen Ejecutivo

| Severidad | Cantidad | Estado |
|------------|----------|--------|
| **CRITICAL** | 15 | ❌ Bloquea desarrollo |
| **HIGH** | 18 | ⚠️ Urgente |
| **MEDIUM** | 25 | 📋 Recomendado |
| **Total** | **58 issues** | |

---

## CRITICAL (P0 — Bloquea desarrollo)

### C-01: Contradicción ALS vs RLS en documentación
**Agentes**: erp-specialist, db-architect, devops
**Archivos**:
- `architecture/database_design.md` dice ALS (correcto)
- `architecture/infrastructure.md` dice RLS (incorrecto)

```
 database_design.md → ALS: Prisma $extends filtra tenantId
 infrastructure.md → RLS: Row-Level Security en Postgres
```

**Decisión**: ALS es la estrategia del proyecto (confirmada en README.md AD-01).
**Acción**: Eliminar RLS de `infrastructure.md`.

---

### C-02: PrismaService sin $extends (aislamiento multi-tenant roto)
**Agente**: backend, security, db-architect
**Archivo**: `backend/src/prisma/prisma.service.ts`

```typescript
// ACTUAL (roto):
@Injectable()
export class PrismaService extends PrismaClient {}
// Sin $extends → cada query depende del developer recordar agregar tenantId

// CORRECTO:
const prisma = new PrismaClient().$extends({
  query: {
    $allModels: {
      findMany: async ({ args, query }) => {
        args.where = { ...args.where, tenantId: getTenantId() };
        return query(args);
      }
    }
  }
});
```

**Acción**: Implementar `$extends` en PrismaService antes de cualquier query.

---

### C-03: UserRepository.findByEmail() sin filtro tenantId
**Agente**: backend, security
**Severity**: CRITICAL — Fuga de datos entre tenants

```typescript
// ROTO — busca en TODOS los tenants:
async findByEmail(email: string) {
  return this.prisma.user.findUnique({ where: { email } });
  // ❌ Falta: where: { tenantId }
}
```

**Acción**: Agregar `tenantId` a todas las queries de usuario.

---

### C-04: Cash Flow Report no existe
**Agente**: erp-specialist, devops
**Archivo**: `cash_flow.md` referenciado en `cash_bank/index.md` pero no existe

**Acción**: Crear `project_scope/cash_bank/cash_flow.md`.

---

### C-05: CI/CD es placeholder total
**Agente**: devops, backend
**Archivo**: `devops/cicd.md`

```yaml
# ACTUAL (placeholder):
deploy-dev:
  steps:
    - run: echo "Deploying ${{ github.sha }} to DEV"
# Sin docker registry, sin SSH, sin docker compose up
```

**Acción**: Implementar CI/CD real con:
- Docker registry configurado
- SSH a servidores
- Comandos reales de deployment

---

### C-06: Event Bus / DLQ sin tests
**Agente**: qa, performance
**Severity**: CRITICAL — El flujo de eventos no tiene validación

**Acción**: Crear tests para:
- Retry con exponential backoff
- DLQ threshold alerts
- Event ordering guarantee

---

### C-07: Tenant Isolation sin coverage en tests
**Agente**: qa, security
**Severity**: CRITICAL — Data leak es el bug más peligroso del ERP

**Acción**: Coverage obligatorio para queries cross-tenant.

---

### C-08: Kits atomicity vs non-blocking conflict
**Agente**: erp-specialist, db-architect, performance
**Archivos**: `inventario/kits.md` vs `architecture/domain_events.md`

```
kits.md → "Si falla contabilidad → rollback stock" (sincrónico)
domain_events.md → "Non-blocking con DLQ" (asincrónico)
```

**Resolución**: Kits son la EXCEPCIÓN — sincronicos con rollback.
Documentar explícitamente: "Kits例外: rollback sincronico, no usa DLQ"

---

### C-09: Offline sync protocol NOT specified
**Agente**: frontend, performance, erp-auditor
**Archivo**: `ventas/pos.md`

Falta:
- IndexedDB schema
- Queue structure
- Conflict detection algorithm
- "server wins for stock, merge for payments" — sin algoritmo

**Acción**: Especificar SyncService con protocolo completo.

---

### C-10: JWT refresh sin rotación (security)
**Agente**: security, erp-auditor
**Problema**: Refresh token sin rotación = 7 días de acceso si roban token

**Acción**: Implementar refresh token rotation + JWT blacklist.

---

### C-11: CASL en frontend sin verificación en backend
**Agente**: security
**Problema**: Frontend autoriza, backend no re-verifica → escalada de privilegios

**Acción**: Backend debe re-verificar CASL en cada request.

---

### C-12: RC-IVA flow incompleto
**Agente**: accounting-specialist, erp-auditor
**Archivo**: `contabilidad/tax.md`

Solo menciona "12.5%" pero falta:
- Asiento de retención al pagar
- Asiento de depósito a SIN
- Procedimiento de declaración

**Acción**: Completar RC-IVA flow con asientos paso a paso.

---

### C-13: DLQ threshold de 10 muy alto para eventos fiscales
**Agente**: performance
**Problema**: 1 `SaleCompleted` → SIAT fallido = factura fiscal faltante. Alertar en ≥1.

**Acción**: Cambiar threshold a 1 para eventos de SIAT.

---

### C-14: PEPS sin tie-breaker definido
**Agente**: erp-auditor, accounting-specialist
**Problema**: Si dos lotes vencen el mismo día Y entran el mismo día, ¿cómo se desempata?

**Acción**: Definir tie-breaker: `createdAt` más antiguo gana.

---

### C-15: Transfer timeout stock in limbo
**Agente**: erp-auditor
**Archivo**: `inventario/transfers.md`

Transferencia en TIMEOUT deja stock en tránsito sin procedimiento de reconciliación.

**Acción**: Agregar procedimiento de reconciliación manual.

---

## HIGH (P1 — Urgente)

| # | Issue | Agente | Archivo |
|---|-------|--------|---------|
| H-01 | IVA over ICE normativo ambiguo | erp-auditor | `tax.md` |
| H-02 | Credit Notes de períodos cerrados | erp-auditor | `invoicing.md` |
| H-03 | Exchange rates no documentados (multi-currency) | erp-specialist | — |
| H-04 | Transfer timeout sin reconciliación | erp-auditor | `transfers.md` |
| H-05 | Cross-branch transfers ignoran currency | erp-specialist | `transfers.md` |
| H-06 | Mixed-tax invoices (IVA+IT+ICE+exempt) sin algoritmo | erp-specialist | `tax.md` |
| H-07 | BigInt precision sin tests | qa | — |
| H-08 | Domain event payloads sin contract validation | qa | `domain_events.md` |
| H-09 | Transferencias timeout sin tests de estados | qa | `transfers.md` |
| H-10 | SIAT integration sin tests del flujo completo | qa | `siat_integration.md` |
| H-11 | Soft delete large-table lock risk | migrations | `database_design.md` |
| H-12 | UUID v7 backfill gap | migrations | — |
| H-13 | Seed idempotency roto | migrations | `seed.ts` |
| H-14 | Missing rollback procedures | migrations | — |
| H-15 | Partitioning path no documentado | migrations | — |
| H-16 | No Nestia/Typia AOT validation | backend | — |
| H-17 | Tipos `any` en repositories | backend | — |
| H-18 | 5 módulos documentados sin código | backend | — |

---

## MEDIUM (P2)

| # | Issue | Agente |
|---|-------|--------|
| M-01 | Kits nested validation | erp-specialist |
| M-02 | Partial kit returns | erp-specialist |
| M-03 | Loyalty module missing | erp-specialist |
| M-04 | Duplicate architecture files | erp-specialist |
| M-05 | SIAT offline sync logic absent | erp-specialist |
| M-06 | Catalog cache invalidation missing | frontend |
| M-07 | No terminal/cart isolation | frontend |
| M-08 | Debounce impl unspecified | frontend |
| M-09 | No component API contracts | frontend |
| M-10 | Signal cleanup missing | frontend |
| M-11 | BigInt→UI display gap | frontend |
| M-12 | Form validation gap | frontend |
| M-13 | CRM balance computation not specified | frontend |
| M-14 | Promotions engine not spec'd | frontend |
| M-15 | CI/CD sin coverage threshold | qa |
| M-16 | Soft delete sin tests | qa |
| M-17 | UUID v7 sin tests | qa |
| M-18 | Frontend 0% coverage | qa |
| M-19 | Bun no usado en Docker | devops |
| M-20 | Backup DLQ faltante | devops |
| M-21 | Sin límites de recursos Docker | devops |
| M-22 | Sin agregación de logs | devops |
| M-23 | Script backup sin error handling | devops |
| M-24 | Account lockout no invalida JWT | security |
| M-25 | Login/logout sin IP/User-Agent | security |

---

## Edge Cases NO Cubiertos

| # | Edge Case | Agente |
|---|-----------|--------|
| E-01 | Browser tab sync (IndexedDB conflicts) | frontend |
| E-02 | Session JWT timeout during offline sale | frontend |
| E-03 | Printer/cash drawer hardware integration | frontend |
| E-04 | Large cart (500+ items) performance | frontend |
| E-05 | Partial payment failure compensation | frontend |
| E-06 | SIAT rejection post-confirmación offline (reversión asientos) | accounting-specialist |
| E-07 | Algorithm confusion attack en JWT | security |
| E-08 | CASL injection via input | security |
| E-09 | Rate limiting ausente | security |
| E-10 | Scanning rápido >5 items/sec | performance |
| E-11 | Cola offline >24h | performance |
| E-12 | Bulk DLQ replay thundering herd | performance |
| E-13 | Monotonicidad UUID v7 en bulk inserts | performance |
| E-14 | Kit component deletion | db-architect |
| E-15 | Orphaned stock | db-architect |
| E-16 | Tax BigInt examples | db-architect |
| E-17 | FX locking | db-architect |
| E-18 | Credit race condition | db-architect |
| E-19 | Kits con stock distribuido | erp-auditor |
| E-20 | Transferencias cross-branch | erp-auditor |
| E-21 | RC-IVA en cadena | erp-auditor |
| E-22 | Product cost changes post-sale | erp-specialist |
| E-23 | Kit with discontinued component | erp-specialist |
| E-24 | SIAT cancellation after APPROVED | erp-specialist |
| E-25 | Duplicate CUF prevention | erp-specialist |

---

## Conflictos Identificados y Resueltos

| Conflicto | Resolución |
|-----------|------------|
| ALS vs RLS | ALS gana — Prisma $extends es la implementación real |
| Kits synchronous vs non-blocking | Kits son EXCEPCIÓN — rollback sincronico, no DLQ |
| infrastructure.md vs database_design.md | database_design.md es la fuente de verdad |
| BigInt vs decimales literales | BigInt con factor 1_000_000 es el estándar |

---

## Recomendaciones Prioritarias

### P0 (Esta semana)

1. ✅ Implementar PrismaService con `$extends` (tenantId filter)
2. ✅ Corregir UserRepository.findByEmail() con filtro tenant
3. ✅ Resolver contradicción ALS vs RLS (eliminar RLS de infrastructure.md)
4. ✅ Crear cash_flow.md
5. ✅ Implementar CI/CD real (no placeholder)
6. ✅ Documentar RC-IVA flow completo
7. ✅ Especificar offline sync protocol
8. ✅ Implementar JWT refresh con rotación

### P1 (Esta iteración)

1. Definir tie-breaker PEPS
2. Documentar exchange rates (multi-currency)
3. Crear tests para Event Bus / DLQ
4. Crear tests de tenant isolation
5. Documentar transfer timeout reconciliation
6. Implementar Nestia/Typia AOT validation

### P2 (Próxima iteración)

1. Loyalty module spec
2. SIAT offline sync logic
3. Frontend test coverage (0% → 70%)
4. Catalog cache invalidation
5. Promotions engine spec

---

## Archivos por Crear

| Archivo | Prioridad | Descripción |
|---------|-----------|-------------|
| `project_scope/cash_bank/cash_flow.md` | P0 | Reporte de flujo de caja |
| `devops/migrations.md` | P1 | Prisma workflow + rollback |
| `architecture/offline_strategy.md` | P1 | SyncService spec |

## Archivos por Actualizar

| Archivo | Cambio | Prioridad |
|---------|--------|-----------|
| `architecture/infrastructure.md` | Eliminar RLS, confirmar ALS | P0 |
| `contabilidad/tax.md` | RC-IVA completo + asientos | P0 |
| `inventario/transfers.md` | Reconciliation procedure | P1 |
| `ventas/pos.md` | Offline sync protocol | P0 |
| `backend/src/prisma/prisma.service.ts` | Implementar $extends | P0 |

---

*Documento generado via multi-agent consensus workflow (v2.1 — 13 agentes)*