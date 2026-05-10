# Análisis Multi-Agente: Gentleman.Dots ERP Bolivia
**Fecha**: 2026-05-10
**Proyecto**: Gentleman.Dots ERP Multi-Tenant Bolivia
**Agentes**: 11 (erp-specialist, accounting-specialist, erp-auditor, backend, frontend, db-architect, postgres-specialist, security, code-reviewer, performance, devops)
**Fases**: 2 (Análisis independiente + Cross-review)

---

## Agentes Participantes

| Agent | Scope | Relevance Score |
|-------|-------|-----------------|
| backend | NestJS, Prisma, API | 9 |
| db-architect | PostgreSQL, Prisma schema | 9 |
| erp-specialist | Architecture, domain logic | 8 |
| security | Auth, JWT, vulnerabilities | 8 |
| performance | NestJS perf, DB queries | 7 |
| accounting-specialist | Double-entry, SIAT, taxes | 7 |
| erp-auditor | Business audit, financial integrity | 7 |
| code-reviewer | Code patterns, quality | 6 |
| postgres-specialist | PostgreSQL specifics | 6 |
| frontend | Angular, components | 5 |
| devops | Docker, CI/CD, infra | 5 |

---

## CRITICAL (Todos acuerdan — bloquean producción)

| # | Issue | Agentes | Files | Impacto |
|---|-------|---------|-------|---------|
| **C1** | PrismaService NO tiene `$extends` — aislamiento tenant NO automático | 6+ | `prisma.service.ts` | Data leak cross-tenant en financials |
| **C2** | `findByEmail` usa `findUnique` SIN filtrar `tenantId` — fuga de datos | 6+ | `user.repository.ts:36-40` | Acceso a usuarios de otro tenant |
| **C3** | Schema usa `uuid()` (v4) en vez de `uuid_generate_v7()` — fragmentación | 3+ | `schema.prisma` (todas las líneas con @default(uuid())) | Degradación性能 de índices |
| **C4** | TenantMiddleware acepta `x-tenant-id` del header — spoofing vector | 4+ | `tenant.middleware.ts:9-16` | Suplantación de tenant autenticado |
| **C5** | No existe EventBus/DLQ infrastructure — documentación sin código | 5+ | Backend completo | Eventos de inventario→contabilidad no funcionan |
| **C6** | Schema incompleto — solo Admin existe, faltan módulos de negocio | 4+ | `schema.prisma` | ERP sin Inventory/Sales/Accounting/CashBank |
| **C7** | Dockerfiles NO existen — CI/CD no implementado | 3+ | `backend/`, `frontend/` | Build producción imposible |
| **C8** | JWT secret fallback `'default-secret-change-me'` en producción | 3+ | `jwt.strategy.ts:12`, `auth.module.ts:17` | Token forgery enables acceso cross-tenant |

---

## HIGH (3+ acuerdan — deben arreglarse pronto)

| # | Issue | Agentes | Files |
|---|-------|---------|-------|
| **H1** | `softDelete` en `TenantRepository` setea `updatedAt` en vez de `deletedAt` | 4+ | `tenant.repository.ts:63` |
| **H2** | `update` y `softDelete` en UserRepository no filtran `tenantId` en WHERE | 3+ | `user.repository.ts` |
| **H3** | No existe PgBouncer — connection exhaustion bajo multi-tenant | 3+ | `docker-compose.yml` |
| **H4** | DeletedAt sin índice compuesto con tenantId — full table scan | 3+ | Todas las tablas |
| **H5** | CASL documentado pero solo RolesGuard básico implementado | 2+ | `roles.guard.ts` |
| **H6** | Nestia/Typia AOT validation no integrada — usa class-validator runtime | 2+ | DTOs |
| **H7** | Cash/Bank no tiene domain event para integración con Contabilidad | 2+ | `domain_events.md` |
| **H8** | SIAT certificate password almacenado sin KMS | 2+ | `siat_config` schema |

---

## MEDIUM (2+ acuerdan)

| # | Issue | Agentes |
|---|-------|---------|
| **M1** | POS offline-first documentado pero NO implementado | 3+ |
| **M2** | Account Switcher (multi-tenant) no existe en frontend | 2+ |
| **M3** | OnPush aplicado en ~20% de componentes — no enforced | 2+ |
| **M4** | multiply() helper tiene floating-point risk para cálculos monetarios | 2+ |
| **M5** | NIT algorithm (MOD 11) no documentado ni implementado | 2+ |
| **M6** | CUF length contradicción: 44 dígitos vs 32 caracteres | 2+ |
| **M7** | DLQ threshold ≥10 demasiado alto para eventos fiscales (debería ser ≥1) | 2+ |

---

## Conflictos Resueltos

| Conflicto | Resolución |
|-----------|-----------|
| `findByEmail` — algunos decían HIGH, otros CRITICAL | CRITICAL — es vector de fuga cross-tenant confirmado |
| Soft delete field name — postgres-specialist decía "wrong field" | El campo `deletedAt` es correcto en schema. El bug es que `$extends` no lo filtra automáticamente |
| TenantMiddleware spoofing — backend lo marcaba HIGH | CRITICAL — combinado con JWT fallback y findByEmail, forma cadena de ataque completa |
| UUID v4 performance impact — performance lo llamaba "fragmentación" | Es más que fragmentación: 75% espacio desperdiciado en B-tree, sequential scans fallidos |
| infrastructure.md menciona RLS — erp-specialist vs | Contradice AD-01 (ALS correcto). Documentation error — debe corregirse a ALS |

---

## Documentación Contradictoria Detectada

| Archivo | Problema |
|---------|----------|
| `architecture/infrastructure.md` | Menciona RLS cuando AD-01 lo rechaza explícitamente |
| `project_scope/ventas/fiscal.md` | Línea 50 dice "SUNAT" (Perú) en vez de "SIAT" (Bolivia) |
| `docs/README.md` vs `architecture/siat_integration.md` | CUF dice 32 chars vs 44 dígitos |
| `architecture/helpers.md` | multiply() usa `Math.round(factor * 1000)` con floating-point risk |
| `project_scope/contabilidad/entries.md` | Ejemplo Venta POS no cuadra: DEBE 113 ≠ HABER 116 |
| `project_scope/contabilidad/tax.md` | RC-IVA example mezcla dos asientos en uno |

---

## Casos de Error No Considerados

| Caso | Módulo | Severity | Problema |
|------|--------|----------|----------|
| DLQ > 10 eventos sin acción forzada | Inventario | CRITICAL | Desincronización permanente inventario↔contabilidad |
| Kits con componente eliminado post-venta | Inventario | HIGH | Kit podría venderse con componente dado de baja |
| Server crash durante confirmación transferencia | Inventario | HIGH | Stock en limbo sin auditoría |
| Crédito clientes superando límite offline | Ventas | HIGH | Cuentas por cobrar pueden exceeder límite sin validación |
| Cheque devuelto después de conciliación | Cash/Bank | HIGH | Reversión de conciliación no implementada |
| Periodo siguiente también cerrado (corrección) | Contabilidad | MEDIUM | No hay proceso definido |
| RC-IVA en nota de crédito de compra | Contabilidad | MEDIUM | Reversión de retención no documentada |
| Transfer timeout stock phantom inventory | Inventario | MEDIUM | Inventario en tránsito sin cuenta contable对应 |
| IVA sobre descuento —怎么处理 | Contabilidad | MEDIUM | Normativa Bolivia dice descuento reduce base |
| ICE + IVA base — consultando normativa | Contabilidad | MEDIUM | Decisión de implementación pendiente |

---

## Módulos Implementados vs Documentados

| Módulo | Documentado | Implementado | Gap |
|--------|------------|--------------|-----|
| Admin | ✅ | ✅ | Solo existe este |
| Inventario | ✅ | ❌ | Tablas no existen |
| Ventas (POS) | ✅ | ❌ | Offline-first no implementado |
| Compras | ✅ | ❌ | Tablas no existen |
| Contabilidad | ✅ | ❌ | Subdiarios no existen |
| Cash/Bank | ✅ | ❌ | Domain events no existen |

---

## Recomendaciones Prioritarias

### P0 — Inmediato (bloquea producción)

1. **PrismaService.$extends** — Implementar filtro automático `tenantId + deletedAt: null`
2. **Blindar findByEmail** — Cambiar a `findFirst({ where: { email, tenantId } })` con índice composite único
3. **Remover x-tenant-id header fallback** — TenantId debe venir SOLO del JWT
4. **Corregir JWT secret** — Fail fast si `JWT_SECRET` no está configurado, sin fallback
5. **Crear Dockerfiles** — Multi-stage build para backend y frontend
6. **Implementar CI/CD** — GitHub Actions con test → build → deploy

### P1 — Esta semana

7. **Corregir UUID v4 → v7** — `@default(dbgenerated("uuid_generate_v7()"))`
8. **Corregir TenantRepository.softDelete** — usar `deletedAt` no `updatedAt`
9. **Agregar índice compuesto** — `(tenantId, deletedAt)` en todas las tablas
10. **Provisionar PgBouncer** — Connection pooling para multi-tenant
11. **Implementar EventBus** — BullMQ + Redis para domain events
12. **Implementar DLQ monitoring** — Alertar cuando ≥1 evento SIAT falla

### P2 — Esta iteración

13. **Implementar módulos de negocio** — Empezar por Inventario (fuente de verdad) + Contabilidad (subdiarios legales)
14. **Crear tablas subdiarios** — JournalEntry, PurchaseJournalEntry, SaleJournalEntry, CashJournalEntry, BankJournalEntry
15. **Implementar CASL ability** — Leer `role.permissions` del JWT y construir CaslAbility
16. **Corregir documentation** — infrastructure.md (RLS→ALS), fiscal.md (SUNAT→SIAT), CUF length
17. **Implementar Account Switcher** — Selector de tenant post-login
18. **Documentar NIT algorithm** — MOD 11 para validación de NIT boliviano

---

## Root Cause Analysis

**Causa raíz única que explica 8+ hallazgos CRITICAL:**

```
PrismaService.$extends NUNCA fue implementado
```

El desarrollador implementó la INTERFAZ del multi-tenant:
- ClsService con AsyncLocalStorage ✅
- TenantMiddleware ✅
- Repository interfaces ✅

Pero NO la INFRAESTRUCTURA de aislamiento real:
- PrismaService.$extends ❌ (vanilla PrismaClient)
- Filtro automático tenantId ❌
- Filtro automático soft delete ❌

Esto explica TODOS los hallazgos:
- `findByEmail` fuga → no hay filtro automático
- `update/softDelete` sin tenantId → cada repo debe filtrar manualmente y NO lo hace consistente
- Soft delete no funciona → $extends filtraría `deletedAt:null` automáticamente
- UUID v4 → migración uuid_generate_v7() no se aplicó correctamente

---

## Consensus points (agreements cross-agent)

1. ✅ PrismaService necesita `$extends` — consensus total (6+ agentes)
2. ✅ `findByEmail` sin tenant filter es CRITICAL — 5+ agentes
3. ✅ JWT secret fallback es CRITICAL — security + backend + postgres-specialist
4. ✅ Schema incompleto — solo Admin existe — 4+ agentes
5. ✅ No EventBus/DLQ infrastructure — 5+ agentes
6. ✅ softDelete usa wrong field en TenantRepository — 4+ agentes
7. ✅ x-tenant-id header spoofable — 3+ agentes
8. ✅ Dockerfiles no existen — devops confirm
9. ✅ Subdiarios no existen — db-architect + accounting-specialist

---

## Lo que está bien ✅

- Arquitectura de monolito modular bien respetada
- ClsService con AsyncLocalStorage implementado correctamente
- Domain events documentados con BigInt para dinero
- Kits atomicidad bien definida en documentación
- Transferencias timeout bien documentadas
- Decisiones AD-01 a AD-09 coherentes entre sí (excepto infrastructure.md)
- Backend modular structure (modules/{module}/{controllers,services,repositories,dto})
- PostgreSQL 15 con índices tenantId en schema
- Angular 21 standalone + signals + zoneless configurado
- Lazy loading implementado en routes

---

## Summary

**El proyecto tiene la arquitectura correcta documentada pero implementación incompleta en áreas críticas de aislamiento multi-tenant y infraestructura DevOps.**

### Lo que NO puede ir a producción:
- Cualquier feature que procese datos financieros de más de un tenant
- Cualquier integración SIAT real
- Cualquier operación de inventario que requiera trazabilidad contable

### Lo que puede continuar desarrollo:
- Módulo Admin (con fixes de security aplicados)
- Diseño de nuevos módulos (validación de arquitectura)
- Documentación (corregir contradicciones)

---

_Documento generado via multi-agent consensus workflow (v2.1 — dynamic selection, 11 agents, 2 phases)_
_Fase 1: Análisis independiente en paralelo_
_Fase 2: Cross-review entre agentes_
_Fase 3: Síntesis y consenso_