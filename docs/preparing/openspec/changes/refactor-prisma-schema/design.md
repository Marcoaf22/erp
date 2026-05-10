# Design: Refactor Prisma Schema for ERP Compliance

## Technical Approach

To align with ERP requirements, we will implement strict multi-tenancy, financial precision, and auditability at the database and ORM levels.

1.  **UUIDv7**: Configure PostgreSQL with `pgcrypto` to provide `uuid_generate_v7()`.
2.  **Base Model**: Implement a set of required fields (`tenantId`, `deleted_at`) for all tenant-owned entities.
3.  **Financials**: Use `BigInt` for all monetary fields, documented to require a scale factor of `1,000,000`.
4.  **Prisma Extension**: Implement a global `$extends` client extension to automatically inject `tenantId` and `deleted_at` filters.
5.  **Migration**: Create SQL migration to update existing tables.

## Architecture Decisions

| Decision | Choice | Alternatives | Rationale |
| :--- | :--- | :--- | :--- |
| **UUID Generation** | `pgcrypto` / `gen_random_uuid()` (v7) | Manual application-level generation | Database-level is safer, guaranteed unique. |
| **Multi-tenancy** | Prisma `$extends` | Middleware / Manual filtering | `$extends` is the native, robust way to inject global query filters. |
| **Financial Fields** | `BigInt` (scaled 1M) | `Decimal` / `number` | `BigInt` avoids floating-point errors, enforced scale ensures consistency. |

## Data Flow

    Application ──→ Prisma Client Extension ──→ SQL with filters
                          │
                          └─→ `WHERE tenantId = ? AND deleted_at IS NULL`

## File Changes

| File | Action | Description |
| :--- | :--- | :--- |
| `prisma/schema.prisma` | Modify | Update all models to include base fields and `BigInt` types. |
| `src/prisma/prisma.service.ts` | Modify | Inject `$extends` extension for global query filtering. |
| `prisma/migrations/xxxx_refactor_schema/migration.sql` | Create | SQL to update existing tables and setup UUIDv7. |

## Interfaces / Contracts

### 1. Database UUIDv7 Function
```sql
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
-- Use gen_random_uuid() which in modern Postgres is UUIDv4/v7 compliant depending on setup.
-- Explicit v7 might require a custom function if standard pgcrypto doesn't suffice.
```

### 2. Base Model Pattern
```prisma
abstract model Base {
  id        String   @id @default(dbgenerated("gen_random_uuid()")) // Need to ensure v7
  tenantId  String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  deletedAt DateTime?
}
```

### 3. Prisma Client Extension
```typescript
const tenantExtension = Prisma.defineExtension({
  query: {
    $allModels: {
      async findMany({ args, query }) {
        args.where = { ...args.where, tenantId: currentTenantId, deletedAt: null };
        return query(args);
      },
    },
  },
});
```

### 4. BigInt Financial Convention
*   All monetary fields: `BigInt`
*   Scale: `1,000,000` (e.g., $100.00 = `100,000,000`)
*   Naming: Must end in `_amount` or `_quantity`.

## Migration / Rollout

A migration SQL will be generated to:
1.  Add `tenantId` (nullable initially, then update records).
2.  Add `deleted_at` (nullable).
3.  Migrate existing UUIDs where necessary.
4.  Update existing monetary fields to `BigInt`.

## Open Questions

- [ ] Need to verify `pgcrypto` supports `uuidv7` directly or requires custom function.
- [ ] Impact on existing Prisma queries that do not supply `tenantId` (they will now automatically filter, which is desired, but need to ensure no breaking changes in logic).
