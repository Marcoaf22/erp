# Backend Analysis — Full Documentation Review

**Fecha**: 2026-05-10
**Scope**: NestJS, Prisma, API design, multi-tenant, AOT validation
**Agent**: backend

---

## Resumen Ejecutivo

La documentación describe una arquitectura sólida con ALS + Prisma Extensions para multi-tenant, BigInt para dinero, UUID v7, y AOT validation. Sin embargo, **el código implementado diverge significativamente de lo documentado** en puntos críticos.

---

## CRITICAL Issues (Bloqueantes)

### 1. PrismaService no implementa `$extends` para aislamiento

| Aspect | Documentación | Implementación |
|--------|---------------|----------------|
| Filtro `tenantId` | Automático via Prisma `$extends` | Manual en cada query del repository |
| Filtro `deletedAt` | Automático via `$extends` | NO se aplica en la mayoría de queries |
| Soft delete | Solo via `update({ deletedAt })` | Depende del developer recordar hacerlo |

**Documento**: `docs/architecture/database_design.md` — Sección 3
```
> Prisma Client Extensions para inyectar automáticamente WHERE tenantId = ?
> El proyecto usa Prisma `$extends` para filtrado automático
```

**Código real**: `backend/src/prisma/prisma.service.ts`
```typescript
// Es solo un PrismaClient básico — SIN extensiones
@Injectable()
export class PrismaService extends PrismaClient { ... }
```

**Riesgo**: Si un developer olvida agregar `tenantId` o `deletedAt` en una query, expone datos de otros tenants. No hay defensa en profundidad.

**Recomendación**: Implementar `$extends` según el patrón documentado.

---

### 2. UUID v4 en lugar de UUID v7

**Documento**: `docs/architecture/architectural_decisions.md` — AD-05
```
> UUID versión 7 para todos los identificadores
> Ventaja: orden cronológico embedded, índice optimizado
```

**Schema actual** (`backend/prisma/schema.prisma`):
```prisma
model tenant {
  id String @id @default(uuid())  // UUID v4 — no v7
}

model user {
  id String @id @default(uuid())  // UUID v4 — no v7
}
```

**Recomendación**: Usar `uuid_generate_v7()` via SQL migration o `@default(dbgenerated("uuid_generate_v7()"))`.

---

### 3. `findByEmail` filtra por email pero NO por tenantId

**Archivo**: `backend/src/modules/admin/repositories/user.repository.ts` (líneas 36-40)
```typescript
async findByEmail(email: string, tenantId?: string): Promise<any> {
  return this.prisma.user.findUnique({
    where: { email },  // ❌ Filtra solo por email
    include: { tenant: true, role: true },
  });
}
```

**Problema**: Un usuario podría obtener un usuario de OTRO tenant solo sabiendo su email.

**Recomendación**: Cambiar a `findFirst({ where: { email, tenantId } })`.

---

### 4. Soft delete no se aplica automáticamente

**Archivo**: `backend/src/modules/admin/repositories/user.repository.ts`

| Método | `deletedAt` filtrado |
|--------|---------------------|
| `findById` | ❌ No filtra deletedAt |
| `findByTenant` | ❌ No filtra deletedAt |
| `countByTenant` | ❌ No filtra deletedAt |
| `softDelete` | ✅ Sí actualiza |

El documento `docs/architecture/architectural_decisions.md` — AD-06 dice:
```
> **NO usar** `delete()` de Prisma
> **Usar** `update({ where: { id }, data: { deletedAt: new Date() } })`
```

Esto se cumple en `softDelete()` pero los demás métodos retornan registros eliminados.

---

## HIGH Issues

### 5. Sin Nestia/Typia para validación AOT

**Documento**: `docs/README.md` — Tech Stack
```
Backend: NestJS + Bun + Prisma + Nestia/Typia (AOT validation)
```

**Documento**: `docs/architecture/architectural_decisions.md` — Regla
```
> Validación AOT: Nestia/Typia en backend (no runtime)
```

**Código real**: `backend/src/main.ts`
```typescript
// Sin validación AOT — solo ValidationPipe básico
const app = await NestFactory.create<NestFastifyApplication>(...);
// No hay referencia a Nestia ni Typia
```

**Recomendación**: Integrar Nestia para validación AOT en Controllers.

---

### 6. Repository con tipos `any`

**Archivo**: `backend/src/modules/admin/repositories/user.repository.ts`
```typescript
async create(dto: CreateUserDto): Promise<any> { ... }
async findById(id: string, tenantId: string): Promise<any> { ... }
```

**Recomendación**: Usar tipos generados por Prisma en lugar de `any`.

---

### 7. Módulos documentados que no existen en código

| Módulo | Estado en Docs | Estado en Código |
|--------|----------------|------------------|
| Admin | ✅ | ✅ Implementado |
| Inventario | ✅ | ❌ No existe |
| Ventas | ✅ | ❌ No existe |
| Compras | ✅ | ❌ No existe |
| Contabilidad | ✅ | ❌ No existe |
| Cash/Bank | ✅ | ❌ No existe |

Los módulos descritos en `docs/project_scope/` no tienen código backend.

---

### 8. Sin Event Bus para Domain Events

**Documento**: `docs/architecture/domain_events.md`
```
> Non-blocking events con DLQ
> InventoryMovementCreated → Contabilidad
> KitSaleCompleted → Inventario + Contabilidad
```

**Código real**: No hay implementación de EventBus, DLQ, ni suscriptores de eventos.

---

## MEDIUM Issues

### 9. Factor de escala dinero documentado pero no verificado en código

**Documento**: `docs/architecture/helpers.md`
```
> Todo valor monetario usa BigInt con factor de escala 1_000_000
> 1000000 = 1.00 BOB
```

**Schema Prisma** tiene BigInt para `rateAmount` (exchange_rate), `tax`, pero no hay validación de que el factor de escala se respete en operaciones.

---

### 10. Docker multi-stage usa Node 20, docs dicen Bun

**Documento**: `docs/README.md`
```
Backend: NestJS + Bun + Prisma + Nestia/Typia
```

**Archivo**: `docs/devops/docker.md`
```dockerfile
FROM node:20-alpine AS builder
FROM node:20-alpine AS production
```

**Recomendación**: Documentar si Bun es solo para dev o también prod.

---

### 11. No hay validación de `tenantId` en create

**Archivo**: `backend/src/modules/admin/repositories/user.repository.ts`
```typescript
async create(dto: CreateUserDto): Promise<any> {
  const data: any = {
    tenantId: dto.tenantId,  // Usa el tenantId del DTO
    // ...
  };
```

**Problema**: El `tenantId` viene del cliente en el DTO — podría ser falsificado.

**Recomendación**: El `tenantId` debe obtenerse del contexto de seguridad (ClsService), no del DTO.

---

### 12. TenantMiddleware no seencontró

**Documento**: `docs/architecture/repository-pattern.md`
```
Flujo: Controller → Service → Repository → Prisma
                              ↑
               ClsService.getTenantId() → inyecta tenantId en queries
```

**Código real**: Hay `backend/src/common/middleware/tenant.middleware.ts` pero no se ve uso en `main.ts` ni `app.module.ts`.

---

## Edge Cases NO Cubiertos en Documentación

### 1. Reconciliation de DLQ
La documentación menciona DLQ pero no dice:
- Cómo el ops hace replay manual
- Qué pasa si el evento original ya no es válido (e.g., producto eliminado)
-dead LetterEvent store en qué tabla

### 2. Kit atomicity en código
`docs/project_scope/inventario/kits.md` dice:
```
> Si falla asiento → rollback stock completo
```

No hay especificación técnica de cómo implementar este rollback atómico.

### 3. Cron jobs y workers con CLS
AD-01 menciona:
```
> Cron jobs y workers necesitan propagar el contexto CLS
```

No hay documentación de cómo hacerlo.

### 4. Transferencias timeout
`docs/project_scope/inventario/transfers.md` dice:
```
> 48h default, job diario, estados: PENDING → IN_TRANSIT → COMPLETED/TIMEOUT/CANCELLED
```

No hay spec de cómo implementar el job de timeout.

### 5. Multi-branch transactions
No hay documentación de:
- Transacciones que cruzan branches
- Cómo el aislamiento de tenant aplica en ese caso

---

## Missing Error Handling Scenarios

### 1. Prisma connection pool exhaustion
No hay manejo documentado para:
- `PrismaClientInitializationError` (can't connect)
- `PrismaClientKnownRequestError` para constraints

### 2. BigInt JSON serialization
Los `BigInt` en responses JSON causan errores en JavaScript:
```json
// Error: Do not know how to serialize a BigInt
{ "amount": 150500000n }
```
No hay helper documentado para convertir a string o number antes de enviar.

### 3. Offline POS sync
`docs/project_scope/ventas/pos.md` menciona "offline-first" pero no hay spec de:
- Cómo el servidor reconcilia cuando vuelve online
- Conflictos de duplicación
- Orden de eventos

### 4. SIAT unavailable
`docs/architecture/siat_integration.md` dice:
```
> Non-blocking con retry
> 3 intentos con backoff exponencial
```

Pero no hay spec de:
- Cuánto esperar antes de reintentar
- Qué hacer si SIAT está down por días
- Cómo afectan las facturas offline al bookkeeping

---

## Conflictos entre Documentos

### 1. Runtime: Bun vs Node

| Archivo | Dice |
|----------|------|
| `docs/README.md` | NestJS + **Bun** |
| `docs/devops/docker.md` | node:**20**-alpine |
| `docs/preparing/backend-folder/nestjs_optimization_checklist.md` | "Bun como Runtime (Opcional pero recomendado)" |

**Recomendación**: Aclarar si Bun es dev-only o prod.

---

### 2. UUID Generation

| Archivo | Dice |
|----------|------|
| `docs/architecture/domain_events.md` | `import { uuidv7 } from '@anthropic-ai/sdk/lib/uuid'` |
| `docs/architecture/architectural_decisions.md` | `import { uuidv7 } from '@anthropic-ai/sdk/lib/uuid'` |
| `backend/AGENTS.md` | `uuid_generate_v7()` en SQL migration |
| Schema Prisma actual | `@default(uuid())` (v4) |

**Recomendación**: Estandarizar en una sola estrategia de generación UUID v7.

---

### 3. Repository Pattern — quién toca Prisma

| Documento | Dice |
|-----------|------|
| `backend/AGENTS.md` | Services NUNCA tocan Prisma directamente |
| `docs/architecture/repository-pattern.md` | El Service usa Repository para todo |

**Pero** el código de `user.repository.ts` usa `this.prisma.user` directamente — el Repository SÍ toca Prisma, que es correcto. El problema es que los Services también deberían usar Repository en lugar de `this.prisma` directo.

---

## Resumen de Severidades

| Severidad | Count | Principales |
|-----------|-------|-------------|
| **CRITICAL** | 4 | Prisma sin $extends, UUID v4, findByEmail sin tenant, soft delete inconsistente |
| **HIGH** | 4 | Sin AOT validation, tipos any, módulos faltantes, sin EventBus |
| **MEDIUM** | 4 | Factor escala sin validación, Bun vs Node, tenantId del DTO, middleware no usado |
| **LOW** | 3 | Inconsistencias menores en documentación |

---

## Recomendaciones Prioritarias

### P0 — Inmediato (Bloqueantes)

1. **Implementar Prisma `$extends`** con filtro automático de `tenantId` y `deletedAt`
2. **Migrar a UUID v7** usando `uuid_generate_v7()`
3. **Corregir `findByEmail`** para filtrar por tenantId
4. **Aplicar soft delete en todos los métodos** del repository

### P1 — Esta semana

5. **Integrar Nestia/Typia** para validación AOT
6. **Obtener tenantId del contexto**, no del DTO
7. **Documentar y verificar** el TenantMiddleware
8. **Agregar tipos** en lugar de `any` en repositories

### P2 — Esta iteración

9. Implementar módulo Inventario (primero de los pendientes)
10. Implementar Event Bus con DLQ
11. Clarificar Bun vs Node en documentación
12. Especificar manejo de BigInt JSON serialization

---

*Análisis generado: 2026-05-10*
*Backend Agent — NestJS, Prisma, multi-tenant, API design*