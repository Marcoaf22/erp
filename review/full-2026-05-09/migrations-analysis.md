# Migrations Specialist — Full Documentation Analysis
**Date:** 2026-05-10
**Specialist:** migrations
**Scope:** Prisma migrations, data migrations, rollback procedures, schema evolution, seed patterns

---

## Executive Summary

Documentation reviewed across `docs/README.md`, `docs/architecture/database_design.md`, and `docs/devops/backup.md`. Additional context from existing migrations (`backend/prisma/migrations/`) and seed patterns.

**Overall Assessment:** Documentation has CRITICAL gaps in migration procedures and data migration scripts. Rollback procedures are mentioned but not detailed. No Prisma migration workflow documented.

---

## CRITICAL Issues (Migration Blockers)

### C-01: No Prisma Migration Workflow Documented

| Aspect | Finding |
|--------|---------|
| **Issue** | No documentation on `prisma migrate dev`, `prisma migrate deploy`, or `prisma migrate dev --create-only` |
| **Risk** | Team may use incorrect commands leading to schema drift or data loss |
| **Evidence** | `docs/devops/backup.md` mentions "Dump manual antes de migrations" but no Prisma workflow exists |
| **Location** | `docs/` — no migration workflow doc |

**Recommendation:** Create `docs/devops/migrations.md` covering:
- Development workflow (`migrate dev --create-only` → review SQL → `migrate dev`)
- Production workflow (`migrate deploy`)
- Pre-migration backup mandatory step
- Migration naming conventions

---

### C-02: No Data Migration Scripts Documented

| Aspect | Finding |
|--------|---------|
| **Issue** | Zero documentation on how to handle existing data during schema changes |
| **Risk** | Schema changes that require data transformation (e.g., type conversions, UUID v7 backfill) have no guidance |
| **Evidence** | `docs/preparing/openspec/changes/refactor-prisma-schema/proposal.md` mentions "Data migration scripts for existing records (deferred to implementation phase)" — but no standard pattern exists |
| **Location** | `docs/preparing/openspec/changes/refactor-prisma-schema/` |

**Example missing pattern:**
```sql
-- Data migration template not documented
-- How to backfill uuid_generate_v7() for existing records
-- How to handle BigInt conversion from legacy float/integer money fields
```

**Recommendation:** Document data migration script conventions:
- Location: `prisma/migrations/{timestamp}_data_migration/`
- Must be idempotent
- Must include rollback SQL
- Testing procedure with production data snapshot

---

### C-03: No Prisma $transaction Rollback Pattern for Migrations

| Aspect | Finding |
|--------|---------|
| **Issue** | Domain events doc mentions atomic rollback for Kits but no Prisma transaction pattern for schema migrations |
| **Risk** | Multi-step migrations may leave DB in inconsistent state if step fails |
| **Evidence** | `docs/architecture/domain_events.md` line 240: "atomicidad...si falla asiento → rollback stock" |
| **Location** | `docs/architecture/domain_events.md` |

**What's documented:**
- Business logic atomicity (KitSaleCompleted → rollback stock if accounting fails)
- Non-blocking events with DLQ

**What's missing:**
- Prisma migration transaction patterns (when to use `$transaction`, when not)
- Multi-statement migration safety (each statement should be independently reversible)

---

## HIGH Issues (Data Loss Risks)

### H-01: Soft Delete Via Prisma $extends — No Migration Guidance

| Aspect | Finding |
|--------|---------|
| **Issue** | Docs specify soft delete via `Prisma $extends` but no migration guidance for adding `deletedAt` to existing tables |
| **Risk** | Adding `deletedAt` column to large tables without proper index planning causes lock |
| **Evidence** | `docs/README.md` line 32: "Soft Delete: Solo via Prisma `$extends` — no usar `delete()`" |
| **Location** | `docs/architecture/database_design.md` line 83 |

**Migration risk:**
```sql
-- Adding deletedAt to a table with millions of rows without CONCURRENTLY
-- will lock the table
ALTER TABLE "Invoice" ADD COLUMN "deletedAt" TIMESTAMP;
```

**Recommendation:** Document `ALTER TABLE ... ADD COLUMN` pattern using `ALTER TABLE ... ADD COLUMN ... DEFAULT NULL` followed by backfill in batches.

---

### H-02: UUID v7 Migration — Existing Records Pattern Gap

| Aspect | Finding |
|--------|---------|
| **Issue** | Migration `20260101000000_init_uuidv7` creates function but doesn't address backfilling existing UUID v4 records |
| **Risk** | If schema refactor adds UUID v7 to tables with existing data, no backfill strategy exists |
| **Evidence** | `backend/prisma/migrations/20260101000000_init_uuidv7/migration.sql` only creates function, no data migration |
| **Location** | `backend/prisma/migrations/` |

**What's there:**
```sql
-- Creates uuid_generate_v7() function
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE OR REPLACE FUNCTION uuid_generate_v7() ...
```

**What's missing:** Backfill script for existing records:
```sql
-- Not documented
UPDATE "User" SET "id" = uuid_generate_v7() 
WHERE "id" NOT LIKE '0-%'; -- detect old format
```

---

### H-03: Seed Pattern — No Idempotency or Tenant Isolation

| Aspect | Finding |
|--------|---------|
| **Issue** | Seed script (`backend/prisma/seed.ts`) creates demo tenant/user without idempotency check |
| **Risk** | Re-running seed creates duplicates; no pattern for per-environment seeds |
| **Evidence** | `backend/prisma/seed.ts` — direct `create()` without `upsert()` or existence check |
| **Location** | `backend/prisma/seed.ts` lines 11-49 |

**Current code:**
```typescript
// ❌ Not idempotent — will fail on re-run
const tenant = await prisma.tenant.create({ data: {...} });
const role = await prisma.role.create({ data: {...} });
const user = await prisma.user.create({ data: {...} });
```

**Recommendation:** Document seed pattern with `upsert`:
```typescript
// ✅ Idempotent
const tenant = await prisma.tenant.upsert({
  where: { subdomain: 'demo' },
  update: {},
  create: {...}
});
```

---

## MEDIUM Issues (Process Gaps)

### M-01: Backup Strategy Not Integrated with Migration Flow

| Aspect | Finding |
|--------|---------|
| **Issue** | Backup doc (`backup.md`) mentions "Dump manual antes de migrations" but no enforcement mechanism |
| **Risk** | Migrations may run without validated backup |
| **Evidence** | `docs/devops/backup.md` line 96: "DEV: Dump manual antes de migrations" |
| **Location** | `docs/devops/backup.md` |

**Recommendation:** Document pre-migration checklist:
1. ✅ Full backup completed and verified
2. ✅ Restore tested in staging
3. ✅ Migration SQL reviewed
4. ✅ Rollback plan documented
5. ✅ Communication sent to team

---

### M-02: No Prisma Migration Naming Convention

| Aspect | Finding |
|--------|---------|
| **Issue** | Existing migrations use inconsistent naming |
| **Risk** | Hard to sort/identify migrations chronologically |
| **Evidence** | `20260101000000_init_uuidv7` vs `20260428044824_init` vs `20260428050202_use_uuid` |
| **Location** | `backend/prisma/migrations/` |

**Current inconsistencies:**
- `20260101000000_init_uuidv7` — timestamp format (valid)
- `20260428044824_init` — timestamp format (valid)
- `20260428050202_use_uuid` — timestamp format (valid)

**All follow timestamp pattern** but some are descriptive (`use_uuid`) vs generic (`init`).

**Recommendation:** Standardize format: `{timestamp}_{descriptive_name}` where timestamp is `YYYYMMDDHHMMSS`.

---

### M-03: Partitioning Strategy Documented But No Migration Path

| Aspect | Finding |
|--------|---------|
| **Issue** | DB design doc mentions partitioning for `invoices`, `stock_movements`, `journal_entries`, `audit_logs` but no migration to implement it |
| **Risk** | When table grows large, partitioning migration will be high-risk without prior preparation |
| **Evidence** | `docs/architecture/database_design.md` line 67-69: "Particionamiento por Rango (Range Partitioning) mensual" |
| **Location** | `docs/architecture/database_design.md` |

**Recommendation:** Document partitioning migration path:
- Step 1: Ensure all queries filter by date range
- Step 2: Add BRIN index on `createdAt` 
- Step 3: Plan partition creation for next month
- Step 4: Validate query performance post-partition

---

### M-04: No Rollback Resolution Pattern for Failed Migrations

| Aspect | Finding |
|--------|---------|
| **Issue** | `prisma migrate resolve --rolled-back` mentioned in AGENTS.md but not documented |
| **Risk** | Team may not know how to properly mark a migration as rolled back |
| **Evidence** | AGENTS.md "rollback" section shows command but no when/how to use it |
| **Location** | `AGENTS.md` |

**What's missing:** Decision tree for rollback:
```
Migration fails in production → 
  1. Assess: Can we fix forward or must we rollback?
  2. If rollback: `prisma migrate resolve --rolled-back "timestamp_name"`
  3. Restore from pre-migration backup
  4. Apply fix
  5. Re-migrate in staging first
```

---

## Edge Cases NOT Covered

### EC-01: Concurrent Schema Changes

| Scenario | Gap |
|----------|-----|
| **Issue** | No documentation on handling concurrent migrations (two developers running `migrate dev` simultaneously) |
| **Risk** | Schema drift, migration conflicts |
| **Mitigation** | Prisma Migrate's lock mechanism not documented |

---

### EC-02: Migration on Partitioned Tables

| Scenario | Gap |
|----------|-----|
| **Issue** | How to add columns/indexes to partitioned tables requires special handling |
| **Risk** | `ALTER TABLE` on parent doesn't propagate to partitions |
| **Evidence** | PostgreSQL requires `ALTER TABLE ... ATTACH PARTITION` for new columns |

---

### EC-03: Tenant Migration Isolation

| Scenario | Gap |
|----------|-----|
| **Issue** | No pattern for per-tenant data migration (e.g., migrating only affected tenants) |
| **Risk** | Large tenants may need different migration strategy |
| **Context** | Multi-tenant architecture may have tenants at different data volumes |

---

### EC-04: BigInt Money Fields — Legacy Decimal Conversion

| Scenario | Gap |
|----------|-----|
| **Issue** | If legacy data uses `NUMERIC` or `FLOAT` for money, no documented conversion path to BigInt |
| **Risk** | Rounding errors during conversion, business logic disruption |
| **Evidence** | Docs say BigInt with `1_000_000` scale but no migration from old schema |

---

### EC-05: Migration Dependency Management

| Scenario | Gap |
|----------|-----|
| **Issue** | No pattern for migration ordering when migrations depend on prior ones |
| **Risk** | Applying migrations in wrong order breaks schema |
| **Context** | Prisma handles this internally but "reset" scenario not documented |

---

## Missing Rollback Procedures

### RP-01: Production Migration Rollback Procedure

| Item | Missing |
|------|---------|
| **What** | Step-by-step procedure for rolling back a failed production migration |
| **Current** | Only `prisma migrate resolve --rolled-back` mentioned in AGENTS.md |
| **Needed** | Decision tree + commands |

**Required content:**
```
1. Detect failure (CI/CD failure, alerting)
2. Do NOT auto-resolve — assess first
3. If data not yet committed: safe to rollback
4. If data committed: restore from backup
5. Commands:
   - Check migration status
   - Mark as rolled back
   - Restore backup
   - Verify data integrity post-restore
```

---

### RP-02: Schema Drift Detection

| Item | Missing |
|------|---------|
| **What** | How to detect schema drift between environments |
| **Current** | Nothing documented |
| **Needed** | `prisma migrate status` usage + drift detection |

**Required content:**
```bash
# Detect drift
npx prisma migrate status

# If drift detected:
# 1. Compare schema.prisma with database
# 2. Generate shadow migration to sync
# 3. Review in staging before production
```

---

### RP-03: Emergency Migration Abort

| Item | Missing |
|------|---------|
| **What** | Procedure for aborting a running long migration |
| **Current** | Nothing documented |
| **Needed** | PostgreSQL `pg_cancel_backend` / `pg_terminate_backend` guidance |

---

## Recommended Documentation Additions

### 1. Create `docs/devops/migrations.md`

**Content:**
- Prisma migration workflow (dev/staging/prod)
- Pre-migration checklist with backup verification
- Data migration script conventions
- Rollback procedures
- Schema drift detection

### 2. Update `docs/architecture/database_design.md`

**Add sections:**
- Soft delete migration pattern for large tables
- Adding columns without table lock
- Partitioning migration path

### 3. Update `docs/devops/backup.md`

**Add sections:**
- Migration-specific backup (pre/post migration snapshots)
- Automated backup verification before migrations
- Point-in-time recovery testing post-migration

### 4. Create `docs/devops/seed.md`

**Content:**
- Seed idempotency patterns
- Per-environment seed strategy (dev/staging/prod)
- Tenant isolation in seeds
- Testing with seeded data

---

## Summary Table

| ID | Severity | Issue | Location |
|----|----------|-------|----------|
| C-01 | CRITICAL | No Prisma migration workflow documented | `docs/` |
| C-02 | CRITICAL | No data migration scripts documented | `docs/` |
| C-03 | CRITICAL | No Prisma transaction rollback pattern for migrations | `docs/architecture/domain_events.md` |
| H-01 | HIGH | Soft delete migration without lock guidance | `docs/architecture/database_design.md` |
| H-02 | HIGH | UUID v7 backfill strategy missing | `backend/prisma/migrations/` |
| H-03 | HIGH | Seed not idempotent, no tenant isolation | `backend/prisma/seed.ts` |
| M-01 | MEDIUM | Backup not integrated with migration flow | `docs/devops/backup.md` |
| M-02 | MEDIUM | Migration naming convention gap | `backend/prisma/migrations/` |
| M-03 | MEDIUM | Partitioning migration path missing | `docs/architecture/database_design.md` |
| M-04 | MEDIUM | Rollback resolution pattern not documented | `AGENTS.md` |
| EC-01 | EDGE | Concurrent schema changes not covered | `docs/` |
| EC-02 | EDGE | Partitioned table migrations not covered | `docs/` |
| EC-03 | EDGE | Per-tenant migration isolation not covered | `docs/` |
| EC-04 | EDGE | BigInt legacy conversion not covered | `docs/` |
| EC-05 | EDGE | Migration dependency management not covered | `docs/` |
| RP-01 | HIGH | Production migration rollback procedure missing | `docs/devops/` |
| RP-02 | HIGH | Schema drift detection missing | `docs/devops/` |
| RP-03 | MEDIUM | Emergency migration abort procedure missing | `docs/devops/` |

---

## Files Referenced

| File | Relevance |
|------|-----------|
| `docs/README.md` | Overall project docs — migration references scattered |
| `docs/architecture/database_design.md` | Schema conventions — no migration path |
| `docs/devops/backup.md` | Backup strategy — disconnected from migrations |
| `backend/prisma/migrations/20260101000000_init_uuidv7/migration.sql` | UUID v7 function creation |
| `backend/prisma/migrations/20260428044824_init/migration.sql` | Initial schema |
| `backend/prisma/migrations/20260428050202_use_uuid/migration.sql` | UUID column alterations |
| `backend/prisma/seed.ts` | Seed pattern — non-idempotent |
| `docs/preparing/openspec/changes/refactor-prisma-schema/` | Data migration mentioned as deferred |

---

**Analysis completed by: migrations specialist**
