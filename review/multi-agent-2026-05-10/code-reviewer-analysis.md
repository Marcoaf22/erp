# Code Review — Phase 1: Architecture & Documentation Analysis

**Reviewer**: code-reviewer  
**Date**: 2026-05-10  
**Scope**: Documentation (architecture/) + Backend (backend/src/) + Frontend (frontend/src/)

---

## Scope

### Documentation Reviewed

| Document | Status | Notes |
|----------|--------|-------|
| `docs/README.md` | ✅ Completo | Resumen ejecutivo, reglas de arquitectura, stack |
| `docs/architecture/architecture_decisions.md` | ✅ 9 ADs | AD-01 a AD-09 documentados |
| `docs/architecture/architectural_decisions.md` | ✅ 9 ADs | Duplicado de anterior (revisar) |
| `docs/architecture/database_design.md` | ✅ Parcial | ALS + Prisma $extends para tenant isolation |
| `docs/architecture/domain_events.md` | ✅ Completo | Non-blocking + DLQ, 9 eventos documentados |
| `docs/architecture/helpers.md` | ✅ BigInt | Factor 1_000_000 para dinero |
| `docs/architecture/repository-pattern.md` | ✅ Implementado | Admin module con interfaces |
| `docs/architecture/implementation_plan.md` | ⚠️ Outdated | Menciona RLS, contradice AD-01 |
| `docs/architecture/infrastructure.md` | ⚠️ Contradicción | Menciona RLS vs AD-01 ALS |
| `docs/architecture/siat_integration.md` | ✅ SIAT | CUF, firma, QR, retry |
| `docs/project_scope/*/` | ✅ 7 módulos | Documentación comprehensiva |

### Code Reviewed

| Module | Files | Status |
|--------|-------|--------|
| `backend/src/modules/admin/` | Repositories, Services, DTOs | ⚠️ Issues found |
| `backend/src/prisma/` | `prisma.service.ts` | ❌ CRITICAL: Missing $extends |
| `backend/src/common/cls/` | `cls.service.ts` | ✅ Correcto |
| `backend/src/common/middleware/` | `tenant.middleware.ts` | ⚠️ Header-based, sin JWT fallback |
| `frontend/src/app/core/` | Auth service, interceptors | ⚠️ Signal + direct assignment mixed |
| `frontend/src/app/pages/auth/` | Login component | ✅ OnPush, Signals |
| `frontend/src/app.config.ts` | Zoneless + PrimeNG | ✅ Correcto |

---

## Findings

### 1. CRITICAL: PrismaService Sin Tenant Isolation

**Location**: `backend/src/prisma/prisma.service.ts`

```typescript
@Injectable()
export class PrismaService extends PrismaClient { ... }
```

**Problema**: El `PrismaService` no tiene `$extends` para filtrar `tenantId` automáticamente.

**Documentación dice**: `database_design.md` y `architectural_decisions.md` especifican que ALS + Prisma Client Extensions filtra `tenantId` automáticamente en todas las queries.

**Realidad**: El código no implementa esto. Cada Repository debe manualmente incluir `tenantId` en el `where`.

**Riesgo**: Si un developer olvida `tenantId` en el `where`, expondrá datos cross-tenant.

**Recomendación**: Implementar `$extends` en `PrismaService.onModuleInit()`:

```typescript
async onModuleInit() {
  const tenantId = this.clsService.getTenantId();
  this.$extends({
    query: {
      $allModels: {
        findMany: ({ model, args, query }) => {
          args.where = {
            ...args.where,
            deletedAt: null,
            tenantId: tenantId, // injectado automáticamente
          };
          return query(args);
        },
        // ... otros métodos
      },
    },
  });
  await this.$connect();
}
```

---

### 2. ERROR: SoftDelete Incorreto en TenantRepository

**Location**: `backend/src/modules/admin/repositories/tenant.repository.ts:60-65`

```typescript
async softDelete(id: string): Promise<any> {
  return this.prisma.tenant.update({
    where: { id },
    data: { updatedAt: new Date() }, // ❌ WRONG
  });
}
```

**Problema**: `softDelete` actualiza `updatedAt` en lugar de establecer `deletedAt`.

**Documentación dice**: `database_design.md` — "Soft Delete: Uso de `deleted_at` en tablas de negocio".

**Esperado**: `data: { deletedAt: new Date() }`

**Riesgo**: El registro nunca se marca como eliminado, soft delete no funciona.

---

### 3. ERROR: findByEmail Ignora tenantId Cuando Se Pasa

**Location**: `backend/src/modules/admin/repositories/user.repository.ts:36-40`

```typescript
async findByEmail(email: string, tenantId?: string): Promise<any> {
  return this.prisma.user.findUnique({
    where: { email },  // ❌ Ignora tenantId
    include: { tenant: true, role: true },
  });
}
```

**Problema**: El parámetro `tenantId` se recibe pero no se usa en el `where`.

**Impacto**: `findByEmail` puede retornar un usuario de tenant diferente si hay emails duplicados globalmente.

**Documentación dice**: `architectural_decisions.md` AD-01 — filtro por `tenantId` en todas las queries.

**Recomendación**:

```typescript
async findByEmail(email: string, tenantId?: string): Promise<any> {
  const where: any = { email };
  if (tenantId) {
    where.tenantId = tenantId;
  }
  return this.prisma.user.findFirst({
    where,
    include: { tenant: true, role: true },
  });
}
```

---

### 4. WARNING: TenantMiddleware Solo Header-Based

**Location**: `backend/src/common/middleware/tenant.middleware.ts:9`

```typescript
const tenantId = req.headers['x-tenant-id'] as string;
```

**Problema**: Extrae `tenantId` solo del header HTTP, no del JWT.

**Documentación dice**: `architecture_decisions.md` — "JWT con payload { sub, tenantId, roleId }".

**Riesgo**: Si el JWT tiene `tenantId` pero el header no se envía, el contexto queda sin tenant.

**Recomendación**: Extraer `tenantId` del JWTdecode del Bearer token:

```typescript
const authHeader = req.headers['authorization'];
if (authHeader?.startsWith('Bearer ')) {
  const token = authHeader.split(' ')[1];
  const decoded = this.jwtService.decode(token); // o JwtService.verify
  store.set('tenantId', decoded.tenantId);
}
```

---

### 5. WARNING: Contradicción Documental — RLS vs ALS

| Documento | Dice |
|-----------|------|
| `architectural_decisions.md` AD-01 | ALS + Prisma Client Extensions |
| `database_design.md` | ALS + Prisma Client Extensions |
| `implementation_plan.md` | "Row-Level Security (RLS)" |
| `infrastructure.md` | "Row-Level Security (RLS) y particionamiento mensual" |

**Problema**: `implementation_plan.md` e `infrastructure.md` contradicen las decisiones arquitectónicas firmadas.

**Recomendación**: Actualizar `implementation_plan.md` e `infrastructure.md` para alinearlos con AD-01.

---

### 6. WARNING: Frontend Login State Mixes Signals + Direct Assignment

**Location**: `frontend/src/app/pages/auth/login.ts:77-79`

```typescript
email: string = '';
password: string = '';
checked: boolean = false;
errorMessage = signal<string>('');
```

**Problema**: `email`, `password`, `checked` son propiedades directas, no signals. Solo `errorMessage` es signal.

**Documentación dice**: `ventas/pos.md` — "Estado con Angular Signals".

**Recomendación**: Si estos campos pueden cambiar durante la renderización, deberían ser signals para mantener consistencia con OnPush.

---

### 7. SUGGESTION: Repositorios Usan `any` en Return Types

**Location**: `backend/src/modules/admin/repositories/user.repository.ts:13`

```typescript
async create(dto: CreateUserDto): Promise<any> {
```

**Problema**: Usa `any` en lugar de tipos generados de Prisma.

**Recomendación**: Usar tipos de Prisma:

```typescript
import { User } from '@prisma/client';
async create(dto: CreateUserDto): Promise<User> {
```

---

## Issues Summary

| Severity | Count | Issues |
|----------|-------|--------|
| CRITICAL | 1 | PrismaService missing $extends for tenant isolation |
| ERROR | 2 | SoftDelete sets wrong field; findByEmail ignores tenantId |
| WARNING | 4 | TenantMiddleware header-only; doc contradictions (2); frontend state mismatch |
| SUGGESTION | 1 | Repository return types are `any` instead of Prisma types |
| QUESTION | 2 | Duplicate architectural_decisions.md; implementation_plan.md outdated |

---

## Recommendations

### Inmediatas

1. **Implementar `$extends` en PrismaService** para filtrado automático de `tenantId` y `deletedAt`
2. **Corregir `softDelete` en TenantRepository** para usar `deletedAt`
3. **Corregir `findByEmail`** para filtrar por `tenantId` cuando se provee

### Documentación

4. **Eliminar o fusionar** `architectural_decisions.md` duplicado
5. **Actualizar** `implementation_plan.md` e `infrastructure.md` para alinearlos con AD-01 (ALS, no RLS)
6. **Marcar** `implementation_plan.md` con nota de obsoleto si el contenido es histórico

### Arquitectura

7. **Migrar TenantMiddleware** para extraer `tenantId` del JWT
8. **Unificar estado del Login component** usando signals consistentes

---

## Code Smells

| Smell | Location | Description |
|-------|----------|-------------|
| Magic numbers | `auth.service.ts:66` | `bcrypt.hash(password, 12)` — el salt rounds debería ser config |
| Duplicate docs | `architecture_decisions.md` + `architectural_decisions.md` | Mismo contenido, confusión |
| Inconsistent naming | `ClsService.getTenantId()` vs `TenantMiddleware.setTenantId()` | Mezcla camelCase y diferentes patterns |
| Commented code | `login.ts` | No visible pero código obsoleto genera ruido |

---

## Pattern Violations

| Pattern | Violation | Location |
|---------|-----------|----------|
| **Repository Interface** | Return type `any` | `user.repository.ts:13` |
| **Soft Delete** | Updates `updatedAt` not `deletedAt` | `tenant.repository.ts:60-65` |
| **ALS Tenant Isolation** | Missing Prisma $extends | `prisma.service.ts` |
| **Non-blocking Events** | Documentado pero no implementado | N/A — pendiente |
| **BigInt Money** | No verificado en código — no hay implementación aún | N/A |

---

## Positive Findings

- ✅ **Documentación comprehensiva**: Los 7 módulos están documentados con reglas claras
- ✅ **Decisiones arquitectónicas firmadas**: AD-01 a AD-09 con justificación
- ✅ **Patrón Repository respetado**: Admin module sigue el patrón correctamente
- ✅ **ClsService bien implementado**: AsyncLocalStorage para contexto de tenant
- ✅ **Frontend OnPush strategy**: Login component usa `ChangeDetectionStrategy.OnPush`
- ✅ **Signals en AuthService**: Estado reactivo con signals
- ✅ **Separación de responsabilidades**: Controllers → Services → Repositories

---

## Conclusion

La documentación es sólida y las decisiones arquitectónicas están bien fundamentadas. SIN EMBARGO, la implementación del backend tiene brechas críticas:

1. **CRÍTICO**: PrismaService no filtra tenantId automáticamente — expone riesgo de data leak
2. **ERROR**: Soft delete no funciona — registros nunca se marcan como eliminados
3. **ERROR**: Búsqueda por email puede retornar usuario de tenant incorrecto

La documentación contradictoria sobre RLS vs ALS genera confusión y podría llevar a desarrolladores a implementar RLS cuando no corresponde.

**Recomendación**: Priorizar fixes CRITICAL y ERROR antes de continuar con nuevos features.

---

*Report generated: 2026-05-10*  
*Code Reviewer Agent — Phase 1 Complete*