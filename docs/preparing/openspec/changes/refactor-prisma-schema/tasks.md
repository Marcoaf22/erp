# Tasks: Refactor Prisma Schema for ERP Compliance

## Phase 1: Database Infrastructure
- [x] 1.1 Create migration file `prisma/migrations/xxxx_init_uuidv7/migration.sql` to enable `pgcrypto` and create `uuid_generate_v7()` function.

## Phase 2: Schema Refactor
- [x] 2.1 Update `prisma/schema.prisma` to define abstract `Base` model with `id` (default uuidv7), `tenantId`, `createdAt`, `updatedAt`, and `deletedAt`.
- [x] 2.2 Update all tenant-owned models in `prisma/schema.prisma` to include/extend the `Base` model fields.
- [x] 2.3 Convert all monetary fields in `prisma/schema.prisma` to `BigInt` type; verify names end in `_amount` or `_quantity`.
- [ ] 2.4 Apply changes using `prisma migrate dev`.

## Phase 3: Prisma Extension Implementation
- [x] 3.1 Implement Prisma Client Extension in `src/prisma/prisma.service.ts` to globally inject `where: { tenantId: ..., deleted_at: null }` filters.
- [x] 3.2 Configure extension to utilize `AsyncLocalStorage` to retrieve `currentTenantId` safely for each request.

## Phase 4: Testing and Verification
- [x] 4.1 Write unit tests in `src/prisma/prisma.extension.spec.ts` to verify tenant isolation (queries only return data for the current `tenantId`).
- [x] 4.2 Write unit tests in `src/prisma/prisma.extension.spec.ts` to verify soft-delete functionality (queries only return records where `deleted_at` is `null`).
