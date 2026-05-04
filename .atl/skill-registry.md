# Skill Registry

**Delegator use only.** Any agent that launches sub-agents reads this registry to resolve compact rules, then injects them directly into sub-agent prompts. Sub-agents do NOT read this registry or individual SKILL.md files.

See `_shared/skill-resolver.md` for the full resolution protocol.

## User Skills

| Trigger | Skill | Path |
|---------|-------|------|
| General ERP development questions | `erp` | C:\Users\Marco\Downloads\git\my\skills\erp\SKILL.md |
| Writing TypeScript types/interfaces | `typescript` | C:\Users\Marco\Downloads\git\my\skills\typescript\SKILL.md |
| Creating or modifying entities, services, or modules in NestJS/Prisma | `nest-multi-tenant-core` | C:\Users\Marco\Downloads\git\my\skills\nest-multi-tenant-core\SKILL.md |
| Adding NestJS controllers, DTOs, or validations | `nest-performance-nestia` | C:\Users\Marco\Downloads\git\my\skills\nest-performance-nestia\SKILL.md |
| Creating components, services, or pipes in Angular 20 | `ng-standalone-signals-v20` | C:\Users\Marco\Downloads\git\my\skills\ng-standalone-signals-v20\SKILL.md |
| Implementing feature, Fixing bug, Refactoring code, Working on task, Modifying component | `tdd` | C:\Users\Marco\Downloads\git\my\skills\tdd\SKILL.md |
| After creating or modifying a skill | `skill-sync` | C:\Users\Marco\Downloads\git\my\skills\skill-sync\SKILL.md |

## Compact Rules

Pre-digested rules per skill. Delegators copy matching blocks into sub-agent prompts as `## Project Standards (auto-resolved)`.

### typescript
- Const types pattern: `const STATUS = { ACTIVE: "active" } as const; type Status = (typeof STATUS)[keyof typeof STATUS];`
- Flat interfaces: one level depth only, nested objects → dedicated interface
- NEVER use `any` — use `unknown` for truly unknown types
- Coupled optional props: use discriminated unions with `never` to prevent invalid half-states
- BigInt for money: `unitPriceBigInt: bigint` with scale factor 1_000_000
- Always include `tenantId` in entity types

### tdd
- RED → GREEN → REFACTOR cycle: write failing test FIRST, then minimum code to pass
- Three laws: no production code until failing test, no more test than necessary to fail, no more code than necessary to pass
- ERP-critical test scenarios: tenant isolation, BigInt precision, soft delete, UUID v7 format, folio uniqueness
- Triangulation: multiple tests with different inputs break hardcoded fakes and force real logic
- NEVER test implementation details — test behavior, not internals

### erp
- Multi-tenant ERP for Bolivian market: strict tenant isolation, financial precision
- Stack: NestJS 11 + Bun + Fastify (backend), Angular 21 + PrimeNG + Signals (frontend), Prisma 6 + PostgreSQL
- Money: BigInt with scale factor 1_000_000 (6 decimals)
- IDs: UUID v7 via `uuid_generate_v7()`
- Soft delete: `deletedAt` (null = active)
- Repository Pattern: Services → Repositories → Prisma (never direct access)
- Modules done: Admin, Auth | Pending: Inventory, Sales, Accounting, Cash/Bank

### nest-multi-tenant-core
- Every business entity MUST have `tenantId` field
- Access tenantId ONLY via `ClsService.getTenantId()` — NEVER trust dto body
- Money fields: BigInt with scale 1_000_000 (6 decimals), naming: `amountBigInt`, `priceBigInt`
- UUID v7 mandatory for IDs (not v4)
- Soft delete: all business tables MUST have `deletedAt`
- Prisma interceptor applies `tenantId` + `deletedAt IS NULL` filters globally
- NEVER hardcode tenantId in queries

### nest-performance-nestia
- PROHIBITED: `class-validator` or `class-transformer` — use pure TypeScript interfaces for DTOs
- Use `@nestia/core` decorators: `@TypedBody<T>()`, `@TypedParam("id")`, `@TypedQuery<T>()`
- AOT validation: Typia generates validation code at compile time (zero runtime overhead)
- For manual validation: `typia.assert<T>(input)` or `typia.is<T>(input)`

### ng-standalone-signals-v20
- NEVER use `NgModule` — every component MUST be `standalone: true`
- Use `signal()`, `computed()`, `effect()` for local state — NEVER BehaviorSubject
- Input/output: use `input()` and `output()` (Angular 20+)
- All components MUST use `changeDetection: ChangeDetectionStrategy.OnPush`
- PROHIBITED: `*ngIf`, `*ngFor`, `*ngSwitch` — use `@if`, `@for`, `@switch`
- Inject services with `inject()` function

## Project Conventions

| File | Path | Notes |
|------|------|-------|
| AGENTS.MD | C:\Users\Marco\Downloads\git\my\AGENTS.MD | Root agent conventions |
| backend/AGENTS.md | C:\Users\Marco\Downloads\git\my\backend\AGENTS.md | Backend-specific conventions |
| frontend/AGENTS.md | C:\Users\Marco\Downloads\git\my\frontend\AGENTS.md | Frontend-specific conventions |
| backend/prisma/schema.prisma | C:\Users\Marco\Downloads\git\my\backend\prisma\schema.prisma | Database schema with 12 models |
| docs/project_scope/*.md | C:\Users\Marco\Downloads\git\my\docs\project_scope\ | Domain rules: inventario, contabilidad, ventas_fiscal, administracion |

Read the convention files listed above for project-specific patterns and rules. All referenced paths have been extracted — no need to read index files to discover more.
