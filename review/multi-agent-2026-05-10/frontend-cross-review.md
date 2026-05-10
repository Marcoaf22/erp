# Phase 2: Frontend Specialist — Cross-Review

**Review Date**: 2026-05-10
**Scope**: Cross-validating all Phase 1 findings from a frontend perspective

---

## Agreements

- **backend (CRITICAL: PrismaService sin $extends)**: Confirmed. This is the single most blocking issue for frontend. If the backend doesn't auto-inject `tenantId` via `$extends`, every frontend API call becomes a potential cross-tenant data leak vector. The frontend CANNOT trust the backend to protect tenant isolation — it must assume the worst and validate every response.

- **security (CRITICAL: JWT secret fallback)**: Confirmed. The frontend stores JWT in memory (via signal). If the backend has a weak secret fallback, tokens can be forged. Frontend CASL evaluations are UI-only (correct pattern), but if tokens are forgeable, even UI-level hiding is bypassed.

- **db-architect (HIGH: Schema incompleto — solo Admin existe)**: Confirmed. Frontend needs backend modules (Ventas, Inventario, Contabilidad) to implement anything meaningful. POS, invoicing, inventory queries — all blocked until modules exist.

- **performance (CRITICAL: PrismaService no filtra tenantId)**: Same root cause as backend finding. The frontend is MORE affected because OnPush + Signals means we render immediately on data arrival. If cross-tenant data arrives and we render it, we've had a data leak at the UI level too.

- **db-architect (CRITICAL: findByEmail leaks)**: Same as backend finding. For frontend, this means login with email could authenticate as the wrong tenant if email exists in multiple tenants. Frontend login flow must send `tenantId` in the body or header, not rely on email uniqueness.

---

## Disagreements

- **performance (HIGH: Nestia no configurado)**: Disagree on prioritization. From frontend perspective, Nestia AOT validation is a backend-internal optimization. It does NOT block frontend implementation — we can build forms and API calls with manual validation now and Nestia can be added later. The CRITICAL tenant isolation gap IS blocking.

- **accounting-specialist (HIGH: Venta POS no cuadra)**: The accounting-specialist says POS sale doesn't balance. But from frontend perspective, this is UNKNOWN — we can't verify until the backend module exists AND the EventBus is implemented. We agree the symptom (accounting desync) but frontend cannot diagnose the root cause without backend code.

- **erp-auditor (CRITICAL: Inventario vs Contabilidad desincronizado)**: This finding is correct. For frontend, the desync means ANY POS sale could produce a state where inventory is decremented but accounting never receives the event. The UI would show "sale completed" but the ledger would be incomplete. This is a data integrity issue that frontend CANNOT work around — it requires backend fixes.

- **code-reviewer (WARNING: Frontend Login State mixes Signals + Direct Assignment)**: Partially agree. The finding points out `email`, `password`, `checked` are not signals. However, this is a LOW concern because these are form field bindings, not derived state. They don't need to be signals unless they participate in computed logic. The REAL issue is that `errorMessage = signal('')` is correct but there's no guidance on when to promote field bindings to signals.

---

## Frontend Dependencies on Backend

| Dependency | Backend Status | Frontend Blocker |
|------------|---------------|------------------|
| Tenant isolation via `$extends` | MISSING | CRITICAL — Cannot trust API responses |
| EventBus + DLQ | MISSING | CRITICAL — POS offline sync impossible |
| Domain events implemented | MISSING | HIGH — Cross-module state updates fail silently |
| IndexedDB schema for offline queue | NOT SPECCED | CRITICAL — POS offline can't store ops |
| Conflict resolution protocol | NOT SPECCED | CRITICAL — POS concurrent edits unsolvable |
| BigInt JSON serialization helper | MISSING | HIGH — Angular decimal pipe breaks |
| JWT refresh token rotation | MISSING | HIGH — Offline session invalidation impossible |
| Nestia AOT validation | MISSING | MEDIUM — Slower validation, not blocking |
| Module code (Ventas, Inventario) | MISSING | CRITICAL — Nothing to build UI against |

**The most critical frontend dependency chain is:**

```
Backend needs:
  1. PrismaService.$extends (tenantId injection)
  2. EventBus + DLQ (domain event delivery)
  3. Module implementations (Ventas, Inventario, Contabilidad)

Frontend needs:
  1. Stable API contracts (Input/Output schemas)
  2. Conflict resolution protocol (for offline sync)
  3. BigInt serialization (for monetary display)
```

Without items 1-3 in the backend column, frontend cannot implement offline-first POS.

---

## New Frontend Insights

### 1. POS Offline-First is Currently Impossible (New)

Combining all findings reveals that POS offline-first is blocked at multiple layers:

- **Storage layer**: No IndexedDB schema defined (db-architect)
- **Sync layer**: No EventBus + DLQ (backend, erp-auditor)
- **Conflict layer**: No resolution protocol (performance)
- **Validation layer**: No Nestia AOT, manual validation only (backend)
- **Session layer**: No JWT refresh rotation, offline sessions expire (security)

The docs say "offline-first" but the infrastructure to support it doesn't exist.

### 2. CASL Frontend Evaluation is Safe IF Backend Fixes Are Made

The security agent correctly identified that CASL on frontend is UI-only. This is actually a GOOD pattern — the frontend uses CASL to hide UI elements the user can't access, but the backend re-evaluates every request. This pattern works ONLY if the backend's PrismaService has `$extends` filtering. Without `$extends`, a forged or misconfigured query bypasses CASL entirely.

**Frontend needs**: Backend MUST implement `@CaslAbility` guard that re-evaluates from DB on every request, not trust the frontend token.

### 3. BigInt Serialization Gap Breaks All Monetary UI

The backend agent noted BigInt JSON serialization causes "Do not know how to serialize a BigInt" errors. This is CRITICAL for frontend because:

- Angular's `DecimalPipe` expects `number`, not `BigInt`
- PrimeNG `p-inputNumber` doesn't handle `bigint` natively
- Signal-based monetary display (`computed(() => formatCurrency(cartTotal()))`) will throw if `cartTotal` is `bigint`

**Frontend needs**: Backend must return monetary values as strings (`"1500000"`) or numbers with clear scale documentation. Or provide a shared `MonetaryAmount` helper library.

### 4. Frontend State Management Gap for Multi-Terminal POS

The performance agent noted that POS signal state is per-service instance. In a multi-tab or multi-terminal scenario:

- Browser tabs: No `BroadcastChannel` spec, no cart isolation per tab
- Multiple POS terminals: No terminal session management
- Cart state in memory vs IndexedDB: No spec for what survives page reload

This is a NEW insight not covered by any single agent — it emerges from combining frontend-analysis (E1: Browser Tab Sync) with performance (multi-terminal concerns).

### 5. SIAT Offline Mode Requires More Than Queue

The erp-auditor noted SIAT integration is incomplete. From frontend perspective:

- SIAT "Computarizada" offline mode needs a defined file format for contingency
- The frontend must be able to generate valid fiscal XML even when disconnected
- On reconnect, the sync must handle partial failures (some invoices succeed, some fail)

**Frontend needs**: SIAT offline spec with file format, sync protocol, and user-facing conflict resolution.

### 6. TenantInterceptor is Missing from Frontend Spec

Multiple agents identified that `tenantId` must be injected in backend (via `$extends` or CLS). But the frontend also needs a mechanism to INJECT `tenantId` on every request. The security and backend agents both noted that `tenantId` shouldn't come from the client DTO — but the frontend also needs to SEND it.

**Frontend needs**: HTTP interceptor that reads `tenantId` from the authenticated session (NOT from user input) and injects it as a header. This must be spec'd regardless of backend ALS implementation.

---

## Consensus Points

Items agreed across multiple agents:

1. **PrismaService without `$extends` is the #1 blocker** — affects security, backend, performance, and frontend equally
2. **findByEmail ignores tenantId** — backend, code-reviewer, postgres-specialist all flagged this
3. **POS offline requirements are underspecified** — frontend, performance, erp-auditor all note missing specs
4. **BigInt handling not enforced** — db-architect, backend, frontend all identify serialization as a gap
5. **EventBus/DLQ not implemented** — backend, performance, erp-auditor all note this absence
6. **Module code (Ventas, Inventario) does not exist** — backend, db-architect confirm only Admin exists
7. **JWT refresh token rotation missing** — security, backend both flag this for offline sessions
8. **No tenantId HTTP injection spec on frontend** — all agents assume it works but frontend has no interceptor defined
