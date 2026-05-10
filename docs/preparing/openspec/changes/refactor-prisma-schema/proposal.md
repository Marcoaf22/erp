# Proposal: Refactor Prisma Schema for ERP Compliance

## Intent

Align the database schema with the established ERP architectural constraints: strict multi-tenancy, financial precision, and auditability. The current schema uses generic UUIDs and Decimal types, which do not meet the project requirements.

## Scope

### In Scope
- Define base model pattern (`tenantId`, `deleted_at`).
- Replace `Decimal` with `BigInt` (scaled `1_000_000`) for all monetary fields.
- Migrate `uuid()` to `uuid_generate_v7()` (Postgres level).
- Implement Prisma Client Extension for automated `tenantId` filtering and soft-delete enforcement.

### Out of Scope
- Data migration scripts for existing records (deferred to implementation phase).
- UI-level changes to support new data types (e.g., currency formatting).

## Capabilities

### New Capabilities
- `multi-tenant-isolation`: Enforced filtering by `tenantId` on all queries.
- `financial-precision`: `BigInt` scaling implementation for all monetary values.

### Modified Capabilities
- `audit-logging`: Enhancement to support soft-deleted records.

## Approach

1.  **DB Configuration**: Setup `pgcrypto` for UUIDv7 generation.
2.  **Base Pattern**: Introduce a standard set of fields (`tenantId`, `deleted_at`, `createdAt`, `updatedAt`) across all tenant-owned models.
3.  **Financials**: Update all monetary fields to `BigInt` with documentation on 1M scaling.
4.  **Prisma Extension**: Develop a custom extension to automatically inject `where: { tenantId: ..., deleted_at: null }` clauses to all model operations.

## Affected Areas

| Area | Impact | Description |
|------|--------|-------------|
| `backend/prisma/schema.prisma` | Modified | Massive schema update |
| `backend/src/prisma/prisma.service.ts` | Modified | Add client extension |

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Data inconsistency during migration | High | Run in isolated staging env, perform backup |
| Performance impact of extensions | Medium | Analyze query plans with `EXPLAIN ANALYZE` |

## Rollback Plan

Revert `schema.prisma` changes and restore database from backup.

## Dependencies

- None.

## Success Criteria

- [ ] All queries implicitly filtered by `tenantId`.
- [ ] Monetary operations use `BigInt` with scale factor 1,000,000.
- [ ] Soft delete is respected across the API.
