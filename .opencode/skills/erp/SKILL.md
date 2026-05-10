---
name: erp
description: >
  Main entry point for Gentleman.Dots ERP development.
  Trigger: General ERP development questions, project overview, module navigation.
license: Apache-2.0
metadata:
  author: gentleman-programming
  version: "1.0"
  scope: [root]
  auto_invoke: "General ERP development questions"
allowed-tools: Read, Edit, Write, Glob, Grep, Bash, WebFetch, WebSearch, Task
---

## Project Overview

Gentleman.Dots is a **multi-tenant ERP** for the Bolivian market. Strict tenant isolation, financial precision, modular monolith architecture.

## Stack

| Layer | Technology |
|-------|------------|
| Backend | NestJS 11 + Bun + Fastify |
| ORM | Prisma 6 + PostgreSQL |
| Frontend | Angular 21 + PrimeNG + Signals |
| Auth | JWT + bcrypt |

## Quick Commands

```bash
# Backend
cd backend
bun install
bun run start:dev
bun run test

# Frontend
cd frontend
npm install
ng serve
ng test
```

## Modules

| Module | Status |
|--------|--------|
| Admin (Users, Roles, Tenants) | ✅ Done |
| Auth (JWT login) | ✅ Done |
| Inventory | 🔲 Pending |
| Sales | 🔲 Pending |
| Accounting | 🔲 Pending |
| Cash/Bank | 🔲 Pending |

## Key Conventions

- **Money**: `BigInt` with scale factor `1_000_000` (6 decimals)
- **IDs**: UUID v7 via `uuid_generate_v7()`
- **Soft Delete**: `deletedAt` (null = active)
- **Multi-tenancy**: `AsyncLocalStorage` + automatic filter in PrismaService
- **Repository Pattern**: Services → Repositories → Prisma (never direct access)

## References

- [Multi-agent analysis: Admin Module User Form](docs/backend/analisis-administracion.md)
- [Database migration guide](docs/backend/database-migration.md)
- [Architecture decisions](docs/architecture/architecture_decisions.md)
- [Project scope](docs/project_scope/)

## Related Skills

- `nest-multi-tenant-core` - Backend NestJS + Prisma patterns
- `ng-standalone-signals-v21` - Frontend Angular patterns
- `nest-performance-nestia` - NestJS AOT validation
