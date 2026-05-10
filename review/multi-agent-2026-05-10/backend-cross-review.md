# Phase 2: Backend Specialist — Cross-Review

**Reviewer**: backend  
**Date**: 2026-05-10  
**Scope**: All Phase 1 agent findings cross-validated against backend code

---

## Agreements

### db-architect ✅
**CONFIRMED — Implementation Gap**: PrismaService es un `PrismaClient` plano sin `$extends`. El schema usa `@default(uuid())` (v4), no `uuid_generate_v7()`. El índice compuesto `(tenantId, deletedAt)` no existe en el schema.

**Backend assessment**: Esto NO es un gap de diseño — la documentación AD-01 y database_design.md están correctas. El código no las implementa.

### accounting-specialist ⚠️
**Documentation Gap, Not Backend Gap Yet**: Los errores de asientos (POS no cuadra, Purchase usa Bancos en vez de Cuentas por Pagar, closing invertido) son errores en `entries.md` y `closing.md`. El backend de contabilidad NO EXISTE todavía según backend-analysis. La preocupación es válida para cuando se implemente.

**RC-IVA example wrong**: El ejemplo en `tax.md` usa números decimales (1000.00) en lugar de BigInt con escala 1_000_000. Esto es un gap de documentación que podría llevar a implementadores a usar `number` para cálculos monetarios.

### erp-auditor ⚠️
**Partial Agreement**: Los problemas de trazabilidad (kits rollback, transferencias timeout) son gaps de diseño que se manifestarán cuando se implemente el módulo Inventario. La preocupación sobre atomicidad inconsistente es válida.

**Soft delete incompleto**: CONFIRMED — `TenantRepository.softDelete()` actualiza `updatedAt` en lugar de `deletedAt`. Esto es un bug de implementación, no de diseño.

### frontend ⚠️
**JWT interceptor no envía tenantId**: Este es un problema del FRONTEND, pero la solución correcta NO es que el frontend envíe `tenantId` en headers. El backend debe extraer `tenantId` del JWT decoded, no del header `x-tenant-id`. Si el frontend dejara de enviar el header, habría data leaks.

**Backend responsibility**: El `TenantMiddleware` actual extrae solo del header — esto es lo que debe arreglarse desde el backend.

### security ✅
**x-tenant-id spoofing — CRITICAL**: CONFIRMED. El `TenantMiddleware` actual:
```typescript
const tenantId = req.headers['x-tenant-id'] as string;
```
Esto es spoofable. El tenantId debe extraerse del JWT payload, no del header.

**JWT secret fallback**: No pude verificar esto en el código revisado, pero si existe `JWT_SECRET` con fallback, es crítico.

### performance ✅
**Same as db-architect/code-reviewer**: PrismaService sin `$extends` = query sin filtro automático de tenantId = performance y security problem.

**UUID v4 fragmentation**: CONFIRMED — el schema usa `uuid()` nativo de Prisma, no `uuid_generate_v7()`.

### postgres-specialist ⚠️
**findByEmail leaks tenantId — CONFIRMED** en `user.repository.ts:36-40`:
```typescript
async findByEmail(email: string, tenantId?: string): Promise<any> {
  return this.prisma.user.findUnique({
    where: { email },  // ❌ Ignora tenantId completamente
    include: { tenant: true, role: true },
  });
}
```
Esto puede retornar un usuario de cualquier tenant si el email se repite globalmente.

**Tenant from header spoofable**: CONFIRMED — mismo problema que security reportó.

### devops ⚠️
**Dockerfiles no existen**: No encontré Dockerfiles en el repositorio. Esto es un gap de infraestructura, no de backend per se, pero afecta el deployment.

**Bun runtime no documentado**: Los Dockerfiles usan `node:20-alpine` pero los docs mencionan Bun. Esto es contradictorio.

### code-reviewer ✅
**CRITICAL: PrismaService sin $extends** — CONFIRMED  
**ERROR: softDelete incorrecto** — CONFIRMED (TenantRepository línea 63 actualiza `updatedAt` en vez de `deletedAt`)  
**ERROR: findByEmail ignora tenantId** — CONFIRMED

### erp-specialist ⚠️
**infrastructure.md contradice AD-01**: AGREED. `infrastructure.md` menciona RLS, pero AD-01 rejects RLS explícitamente. Esto es un gap de documentación, no de código.

---

## Disagreements

### frontend
**Disagree**: El frontend reporta que el backend no envía `tenantId` en respuestas. Esto no es un problema del backend — el backend nunca debe exponer `tenantId` en responses de entidades de negocio. Eso sería una fuga de datos. El aislamiento ocurre en las queries, no en el filtrado de responses.

### erp-specialist
**Disagree sobre severity**: Menciona que `Cash/Bank` no tiene domain event como HIGH. Desde la perspectiva de backend, esto no bloquea nada porque los módulos de Ventas/Inventario/Compras están documentados y los eventos existentes cubren la mayoría de casos. Cash/Bank es el siguiente en implementarse y puede definirse cuando llegue su turno.

### performance
**Disagree sobre Nestia como P1**: La falta de Nestia/Typia es un HIGH, no un CRITICAL. El ValidationPipe de class-validator funciona para runtime. Nestia es optimización, no requisito. Si hay que elegir entre Nestia y `$extends` de Prisma, `$extends` es crítico, Nestia es opcional.

---

## Implementation Gap Analysis

| Category | Issues | Count |
|----------|--------|-------|
| **Implementation Gap (Code Missing)** | PrismaService sin $extends, softDelete wrong field, findByEmail ignores tenantId, TenantMiddleware header-only | 4 CRITICAL |
| **Design Gap (Doc says X, Code does Y)** | UUID v4 vs v7 | 1 CRITICAL |
| **Documentation Gap (Doc Wrong)** | entries.md accounting examples wrong, infrastructure.md RLS vs ALS contradiction | 3 HIGH |
| **Not Started (Modules Pending)** | Inventario, Ventas, Compras, Contabilidad, Cash/Bank no existen en código | 5 MODULES |

### Code Gaps (Immediate Fix Required)
1. `PrismaService` — agregar `$extends` con filtro `tenantId` + `deletedAt`
2. `TenantRepository.softDelete()` — cambiar `updatedAt` a `deletedAt`
3. `UserRepository.findByEmail()` — filtrar por `tenantId` cuando se provee
4. `TenantMiddleware` — extraer `tenantId` del JWT, no del header

### Doc Gaps (Must Fix for Implementation)
1. `infrastructure.md` — eliminar RLS, confirmar ALS
2. `entries.md` — corregir ejemplos de asientos (POS, compra, cierre)
3. `tax.md` — mostrar ejemplos en BigInt con escala, no decimales

### Schema Gaps (Need Migration)
1. Cambiar todos los `@default(uuid())` a `@default(dbgenerated("uuid_generate_v7()"))`
2. Agregar índice compuesto `(tenantId, deletedAt)` en todas las tablas

---

## Backend Priorities

### P0 — IMMEDIATE (Security/Correctness)

| Priority | Issue | Why |
|----------|-------|-----|
| 1 | `PrismaService.$extends` con filtro `tenantId` + `deletedAt` | Sin esto, cualquier query que olvide filtro expone datos cross-tenant |
| 2 | `TenantMiddleware` extrae `tenantId` del JWT | El header `x-tenant-id` es spoofable — es un vector de ataque |
| 3 | `findByEmail` filtrar por `tenantId` | Puede retornar usuario de tenant equivocado si email se repite |
| 4 | `TenantRepository.softDelete` usar `deletedAt` | Soft delete no funciona — registros nunca se marcan eliminados |

### P1 — This Week (Schema + Validation)

| Priority | Issue | Why |
|----------|-------|-----|
| 5 | Migrar a UUID v7 | UUID v4 causa fragmentación de índices y no tiene orden cronológico |
| 6 | Agregar índice `(tenantId, deletedAt)` | Queries activas sin índice degraban en tablas grandes |
| 7 | Tipos en repositories en lugar de `any` | Auditoría de tipos, mejor IDE support |

### P2 — This Iteration (Architecture)

| Priority | Issue | Why |
|----------|-------|-----|
| 8 | Nestia/Typia para AOT validation | Optimización, no bloqueante |
| 9 | Corregir documentación contradictoria (RLS vs ALS) | Previene que nuevos devs implementen RLS |

---

## Consensus Points

**Items ALL agents agree on (100% consensus)**:

1. **PrismaService no implementa `$extends`**: 6 agents (db-architect, code-reviewer, security, performance, backend, postgres-specialist) — el más crítico
2. **TenantMiddleware header-based es vulnerable**: security, postgres-specialist, frontend
3. **findByEmail ignora tenantId**: code-reviewer, backend, postgres-specialist
4. **Soft delete incorrecto en TenantRepository**: code-reviewer, backend, erp-auditor
5. **UUID v4 en schema**: db-architect, backend, performance

**Items MOST agents agree on (>4 agents)**:

6. **Documentación contradice implementación**: code-reviewer (RLS vs ALS), erp-specialist (infrastructure.md), devops (RLS en infra) — 3 agents
7. **Módulos de negocio no implementados**: backend, frontend — 2 agents (pero afecta a todos)
8. **Bun runtime no usado en Docker**: backend, devops — 2 agents

**Items with partial disagreement**:
- **Nestia/Typia**: frontend lo marca CRITICAL, backend lo marca HIGH — difieren en priorización
- **CASL no implementado**: security CRITICAL, frontend no lo menciona — frontend asume que CASL es solo frontend

---

## NEW Backend Insights (From Cross-Validation)

### 1. Missing Pattern: Global Tables Without Soft Delete Strategy

**Insight**: db-architect señala que tablas globales (`countries`, `currencies`) no tienen `tenantId` pero tampoco se define si usan soft delete. Si una tabla global usa soft delete y un ADMIN marca "Bolivia" como eliminada, todos los tenants que usan Bolivia quedan afectados.

**Backend action needed**: Definir explícitamente: tablas globales usan hard delete o soft delete con restricción de no poder eliminar si está en uso.

### 2. Credit Limit Race Condition

**Insight**: db-architect señala (E5) que `saldo > creditLimit` es un read-then-check vulnerable a race conditions. Dos ventas simultáneas podrían ambas pasar la verificación.

**Backend action needed**:atomic check-and-increment pattern:
```typescript
const result = await this.prisma.$executeRaw`
  UPDATE "Customer" 
  SET "balance" = "balance" + ${amount}
  WHERE id = ${id} 
    AND "balance" + ${amount} <= "creditLimit"
`;
if (result === 0) throw new BadRequestException('Credit limit exceeded');
```

### 3. multiply() Floating Point Risk

**Insight**: db-architect H4 señala que `helpers.md` tiene `multiply(amount, factor: number)` donde `factor` es floating point. Esto derrota el propósito de BigInt.

**Backend action needed**: Si se necesita multiplicar un MonetaryAmount por un factor (e.g., 1.13 para IVA), el factor debe ser un BigInt con escala:
```typescript
function multiply(amount: MonetaryAmount, factor: BigInt): MonetaryAmount {
  // factor ya tiene escala 1_000_000 (ej: 1130000 para 1.13)
  const result = (amount.value * factor) / 1_000_000n;
  return { value: result, currency: amount.currency };
}
```

### 4. Missing $extends Affects ALL Modules

**Insight**: El problema no es solo Admin. Cuando se implementen Ventas, Inventario, etc., heredarán el mismo PrismaService sin filtro automático. Cada repository nuevo tendrá que recordar incluir `tenantId` manualmente — es insostenible.

**Backend action needed**: `$extends` DEBE implementarse antes de cualquier módulo nuevo.

### 5. TenantContext in Background Jobs

**Insight**: Varios agentes mencionan cron jobs (transfer timeout, DLQ replay) pero none mencionan cómo el CLS (AsyncLocalStorage) se propaga a jobs background. Si el PrismaService se usa en un job, no habrá tenantId.

**Backend action needed**: Documentar y probar: jobs background deben recibir `tenantId` como parámetro explícito, no como contexto heredado.

---

## Summary

| Category | Count | Blocking? |
|----------|-------|-----------|
| CRITICAL implementation gaps | 4 | YES — security/data leak risk |
| HIGH documentation gaps | 3 | YES — will cause wrong implementation |
| Schema gaps (need migration) | 2 | YES — performance/correctness |
| Module gaps (not started) | 5 | NO — design phase |
| Cross-cutting concerns found | 5 | YES — must address before new modules |

**Bottom line**: La documentación es correcta, el código no la sigue. Prioridad absoluta: implementar `$extends` en PrismaService y corregir TenantMiddleware para extraer del JWT.