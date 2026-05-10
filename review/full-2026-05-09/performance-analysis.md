# Performance Analysis — 2026-05-10

**Reviewer**: performance  
**Scope**: NestJS performance, Angular bundle optimization, query efficiency, caching strategies

---

## CRITICAL Issues (Performance Blockers)

### 1. POS Offline-First: Conflict Resolution Undefined for Concurrent Edits
- **File**: `docs/project_scope/ventas/pos.md` (lines 62-85)
- **Issue**: Offline sync strategy says "server wins for stock, merge for payments" but **no Operational Transformation or CRDT** mechanism defined. Two POS terminals offline making concurrent sales on same product will both succeed locally, causing stock inconsistency on sync.
- **Impact**: **HIGH** — inventory integrity at risk
- **Remediation**: Define explicit conflict resolution protocol (last-write-wins with vector clocks, or OT/CRDT) before implementation
- **Priority**: P0

### 2. Domain Events: No Event Ordering Guarantee Across Subscribers
- **File**: `docs/architecture/domain_events.md`
- **Issue**: Events are non-blocking and DLQ handles failures, but there's **no ordering guarantee**. `SaleCompleted` could have `InventoryMovementCreated` from same sale arrive at Contabilidad in different order, causing accounting inconsistencies.
- **Impact**: **HIGH** — double-entry accounting integrity at risk
- **Remediation**: Add `correlationId` (saleId) and enforce ordering via `sequenceNumber` or partition by `saleId` in event bus
- **Priority**: P0

### 3. DLQ Alert Threshold Too High for Critical Events
- **File**: `docs/architecture/domain_events.md` (line 39)
- **Issue**: Alert triggers only when **DLQ > 10 events**. For `SaleCompleted` → SIAT, even 1 failed event means a missing fiscal invoice — a legal compliance issue.
- **Impact**: **HIGH** — SIAT compliance at risk
- **Remediation**: Separate alert thresholds per event type: critical events (SIAT, fiscal) alert at **≥1**, accounting at **≥5**, others at **≥10**
- **Priority**: P0

---

## HIGH Issues (Bottlenecks)

### 4. POS Product Search: No Cache Invalidation Strategy
- **File**: `docs/project_scope/ventas/pos.md` (line 58)
- **Issue**: "Cache catálogo de productos en Signals (invalidate on change)" is vague. No invalidation events defined, no TTL, no size bound. Product catalog could grow unbounded in memory.
- **Impact**: **MEDIUM** — memory growth, stale data risk
- **Remediation**: Define `ProductCacheInvalidationEvent` with TTL (suggest 5 min for POS) and max entries policy
- **Priority**: P1

### 5. POS Pre-validation: No Batching Strategy Defined
- **File**: `docs/project_scope/ventas/pos.md` (line 43-45)
- **Issue**: `effect()` triggers `preValidate()` on every cart change. Under rapid scanning (150ms debounce), this fires per-line instead of per-basket. No batch window or debounce on the effect itself.
- **Impact**: **MEDIUM** — potential N+1 pre-validation requests
- **Remediation**: Add `debounceTime(300)` around the effect or implement basket-level validation with 500ms window
- **Priority**: P1

### 6. CI/CD: Docker Multi-Stage Build Not Optimized
- **File**: `docs/devops/cicd.md` (lines 82-90)
- **Issue**: Build step just runs `docker build` without layer caching hints, parallel build for backend/frontend, or dev vs prod Dockerfile differentiation. No `cache_from` for incremental builds.
- **Impact**: **MEDIUM** — CI build time could be 3-5x slower than necessary
- **Remediation**: Use `docker buildx` with cache mounts, parallel backend/frontend builds, `--target` for dev vs prod
- **Priority**: P1

### 7. IndexedDB Offline Queue: No Size Limit or Prioritization
- **File**: `docs/project_scope/ventas/pos.md` (lines 64-68)
- **Issue**: "Cola de operaciones pendientes" has no max size, no eviction policy, no prioritization (e.g., payment ops before stock queries). Device storage could fill up.
- **Impact**: **MEDIUM** — storage exhaustion on long offline periods
- **Remediation**: Define max queue size (suggest 1000 ops), FIFO with prioritization flags, periodic cleanup of old failed ops
- **Priority**: P1

### 8. Non-Blocking Events: No Retry Budget Accounting
- **File**: `docs/architecture/domain_events.md` (lines 35-36)
- **Issue**: Retry uses exponential backoff (1s, 2s, 4s) but has **no jitter**. Load spikes after DLQ re-triggers could thundering-herd the event bus.
- **Impact**: **MEDIUM** — cascading failure risk on bulk DLQ replay
- **Remediation**: Add **jitter** to backoff: `delay = base * 2^attempt * random(0.5, 1.5)`
- **Priority**: P1

---

## MEDIUM Issues (Optimization Gaps)

### 9. Angular Signals: No Memory Leak Prevention for `effect()`
- **File**: `docs/project_scope/ventas/pos.md` (lines 41-45)
- **Issue**: `effect()` with implicit cleanup dependency could retain closures. No explicit `untracked()` or cleanup pattern documented.
- **Impact**: **LOW** — subtle memory leak in long-running POS sessions
- **Remediation**: Document effect cleanup pattern: use `DestroyRef` or return cleanup function from `effect()`
- **Priority**: P2

### 10. CI/CD: No Test Execution Strategy
- **File**: `docs/devops/cicd.md` (lines 51-70)
- **Issue**: `npm run test:cov` runs all tests but no test splitting, parallelization, or test selection by changed modules. Full suite on every PR could be slow.
- **Impact**: **LOW** — CI feedback loop degradation
- **Remediation**: Use `turbo` or `nx` with affected test detection, parallel jest workers
- **Priority**: P2

### 11. POS OnPush: No Input Granularity Specified
- **File**: `docs/project_scope/ventas/pos.md` (line 11)
- **Issue**: "OnPush everywhere" stated but no guidance on signal-based input vs `ngOnChanges` vs `ChangeDetectorRef.markForCheck()`. Unclear what triggers re-render for complex objects.
- **Impact**: **LOW** — potential unnecessary re-renders if inputs are object references
- **Remediation**: Document that all `@Input()` should be primitives or immutable signals; objects require explicit `markForCheck()`
- **Priority**: P2

### 12. No Database Query Patterns Documented
- **File**: `docs/architecture/domain_events.md`, `docs/project_scope/ventas/pos.md`
- **Issue**: No mention of Prisma `include` vs `select` for avoiding N+1, no soft delete filter pattern (`where: { deletedAt: null }`), no hint on connection pool sizing for multi-tenant.
- **Impact**: **MEDIUM** — N+1 queries likely when developers implement without guidance
- **Remediation**: Add `architecture/query-patterns.md` covering: include/select, soft delete scoping, tenant isolation, and `EXPLAIN ANALYZE` workflow
- **Priority**: P2

### 13. No Caching Layer Defined Beyond Signals
- **File**: `docs/project_scope/ventas/pos.md` (line 58)
- **Issue**: POS mentions "Cache catálogo de productos" but entire system has **zero HTTP caching strategy**: no `Cache-Control` headers, no API response caching, no stale-while-revalidate for product catalog.
- **Impact**: **MEDIUM** — unnecessary backend load for frequently read data
- **Remediation**: Define cache strategy: product catalog = `stale-while-revalidate`, 5min TTL; user preferences = `cache-first` with 1h TTL; POST/PUT/DELETE = no cache
- **Priority**: P1

---

## Performance Edge Cases NOT Covered

| Edge Case | Risk | Missing From |
|-----------|------|--------------|
| **Two POS terminals same product offline** | Stock oversell on sync | `ventas/pos.md` |
| **Rapid barcode scanning (>5 items/sec)** | Effect pre-validation flooding | `ventas/pos.md` |
| **DLQ replay bulk events** | Thundering herd on event bus | `domain_events.md` |
| **Long offline period (>24h)** | IndexedDB queue explosion, stale pricing | `ventas/pos.md` |
| **Multiple branches, same customer** | Cross-branch loyalty points race condition | `domain_events.md` |
| **UUID v7 monotonicity on bulk inserts** | Event ordering within same millisecond | `domain_events.md` |
| **BigInt serialization across event bus** | JSON precision loss if not handled | `domain_events.md` (mentions bigint but no transport note) |
| **Hot reload in dev with large catalog** | Angular rebuild bundling full catalog each change | `devops/cicd.md` |

---

## Missing Caching Strategies

| Cache Target | Strategy | TTL | Invalidation | Status |
|-------------|----------|-----|--------------|--------|
| Product catalog (POS) | Signal + localStorage | 5min | `ProductUpdated` event | **Missing** |
| Customer data (POS) | Signal + localStorage | 1h | `CustomerUpdated` event | **Missing** |
| Exchange rates | Signal + HTTP cache | 1h | `ExchangeRateUpdated` event | **Missing** |
| Tax rates | Immutable config | Session | None | **Missing** |
| User session/JWT | HttpOnly cookie | 15min | Refresh token rotation | **Missing** |
| SQL query cache (Prisma) | — | — | — | **Not discussed** |
| CDN for static assets | `Cache-Control: 1y` | — | Versioned filenames | **Not discussed** |
| SIAT API responses | No cache | — | — | **Correct** (external) |

---

## Summary

| Severity | Count | Top Priority |
|----------|-------|--------------|
| CRITICAL | 3 | DLQ threshold per event type, event ordering, offline conflict resolution |
| HIGH | 5 | Cache invalidation strategy, pre-validation batching, Docker build optimization, offline queue limits, retry jitter |
| MEDIUM | 4 | Query patterns doc, HTTP caching strategy, test parallelization, OnPush input guidelines |
| P2 | 4 | Effect cleanup, test splitting, object input handling |

**Immediate Action Required**: Define offline conflict resolution protocol before POS implementation proceeds.
