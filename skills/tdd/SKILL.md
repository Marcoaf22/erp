---
name: tdd
description: >
  Test-Driven Development workflow for Gentleman.Dots ERP.
  Trigger: ALWAYS when implementing features, fixing bugs, or refactoring - regardless of component.
  This is a MANDATORY workflow, not optional.
license: Apache-2.0
metadata:
  author: gentleman-programming
  version: "1.0"
  scope: [root]
  auto_invoke:
    - "Implementing feature"
    - "Fixing bug"
    - "Refactoring code"
    - "Working on task"
    - "Modifying component"
allowed-tools: Read, Edit, Write, Glob, Grep, Bash, Task
---

## TDD Cycle (MANDATORY)

```
+-----------------------------------------+
|  RED -> GREEN -> REFACTOR               |
|     ^                        |          |
|     +------------------------+          |
+-----------------------------------------+
```

**The question is NOT "should I write tests?" but "what tests do I need?"**

---

## The Three Laws of TDD

1. **No production code** until you have a failing test
2. **No more test** than necessary to fail
3. **No more code** than necessary to pass

---

## Detect Your Stack

| Working in | Stack | Runner | Pattern |
|------------|-------|--------|----------|
| `backend/` | NestJS + Prisma | Jest | `*.spec.ts` (co-located) |
| `frontend/` | Angular + PrimeNG | Jasmine/Karma | `*.spec.ts` (co-located) |

---

## Phase 0: Assessment (ALWAYS FIRST)

### Backend (NestJS)

```bash
# 1. Find existing tests
fd -e spec.ts backend/src/modules/**

# 2. Run specific test
bun run test -- UserService

# 3. Read existing tests for patterns
```

### Frontend (Angular)

```bash
# 1. Find existing tests
fd -e spec.ts frontend/src/app/modules/**

# 2. Run specific test
ng test --include="**/user*.spec.ts"

# 3. Read existing tests for patterns
```

---

## Phase 1: RED - Write Failing Tests

### For NEW Functionality

**Backend (Jest)**

```typescript
describe('UserService', () => {
  let service: UserService;
  let mockRepo: IUserRepository;

  beforeEach(() => {
    mockRepo = {
      create: jest.fn(),
      findById: jest.fn(),
      // ...
    };
    service = new UserService(mockRepo, clsService);
  });

  it('should create a user with tenant isolation', async () => {
    // Given
    const dto = { email: 'test@test.com', tenantId: 'tenant-123' };

    // When
    const result = await service.create(dto);

    // Then
    expect(result.tenantId).toBe('tenant-123');
    expect(mockRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 'tenant-123' })
    );
  });
});
```

**Frontend (Angular)**

```typescript
describe('UserListComponent', () => {
  let component: UserListComponent;
  let mockUserService: jasmine.SpyObj<UserService>;

  beforeEach(async () => {
    mockUserService = jasmine.createSpyObj('UserService', ['getUsers']);
    mockUserService.getUsers.and.resolveTo([]);

    await TestBed.configureTestingModule({
      imports: [UserListComponent],
      providers: [{ provide: UserService, useValue: mockUserService }],
    }).compileComponents();

    component = TestBed.createComponent(UserListComponent).componentInstance;
  });

  it('should load users on init', async () => {
    // When
    await component.ngOnInit();

    // Then
    expect(mockUserService.getUsers).toHaveBeenCalled();
    expect(component.users()).toHaveSize(0);
  });
});
```

### For BUG FIXES

Write a test that **reproduces the bug** first:

**Backend:**

```typescript
it('should NOT allow cross-tenant access', async () => {
  // Given
  const attackerTenant = 'attacker-tenant';
  const victimUserId = 'victim-user-id';

  // When/Then
  await expect(
    service.findById(victimUserId, attackerTenant)
  ).rejects.toThrow(ForbiddenException);
});
```

**Frontend:**

```typescript
it('should display error on failed save', async () => {
  mockUserService.createUser.and.rejectWith(new Error('Server error'));

  await component.save();

  expect(component.hasError()).toBeTrue();
  expect(mockToast.add).toHaveBeenCalledWith(
    expect.objectContaining({ severity: 'error' })
  );
});
```

---

## Phase 2: GREEN - Minimum Code

Write the MINIMUM code to make the test pass. Hardcoding is valid for the first test.

**Backend:**

```typescript
async create(dto: CreateUserDto): Promise<User> {
  return { id: 'fake-id', ...dto }; // FAKE IT
}
```

**Frontend:**

```typescript
async save() {
  this.error.set(true); // FAKE IT - shows error state
}
```

---

## Phase 3: Triangulation (CRITICAL)

**One test allows faking. Multiple tests FORCE real logic.**

Add tests with different inputs that break the hardcoded value:

| Scenario | Required? |
|----------|-----------|
| Happy path | YES |
| Zero/empty values | YES |
| Boundary values | YES |
| Different valid inputs | YES (breaks fake) |
| Error conditions | YES |

**Backend:**

```typescript
it('should hash password before create', async () => {
  // Different input -> breaks fake that doesn't hash
  const dto = { email: 'test@test.com', password: 'plain' };
  await service.create(dto);
  expect(mockRepo.create).toHaveBeenCalledWith(
    expect.not.objectContaining({ password: 'plain' })
  );
});

it('should reject invalid email format', async () => {
  const dto = { email: 'not-an-email', password: 'password123' };
  await expect(service.create(dto)).rejects.toThrow(BadRequestException);
});
```

**Frontend:**

```typescript
it('should format currency correctly', () => {
  const amounts = [0, 100_000_000, 1_500_000_000];
  const results = amounts.map(amount => formatMoney(amount));
  expect(results[0]).toBe('0.00');
  expect(results[1]).toBe('100.00');
  expect(results[2]).toBe('1,500.00');
});
```

---

## Phase 4: REFACTOR

Tests GREEN -> Improve code quality WITHOUT changing behavior.

**Run tests after EACH change -> Must stay GREEN**

---

## ERP-Critical Test Scenarios

For Gentleman.Dots ERP, these scenarios are MANDATORY:

| Scenario | Why |
|----------|-----|
| Tenant isolation | Cross-tenant data leaks are CRITICAL |
| BigInt precision | Money errors are CRITICAL |
| Soft delete | Deleted records must not appear |
| UUID v7 format | IDs must be valid v7 |
| Folio uniqueness | No duplicates per tenant |

```typescript
it('should filter out soft-deleted records', async () => {
  const deletedUser = await repo.create({ ...dto, deletedAt: new Date() });
  const users = await repo.findByTenant(tenantId);

  expect(users).not.toContain(deletedUser);
});

it('should enforce unique folio per tenant', async () => {
  await repo.create({ ...dto, folio: 'INV-001', tenantId });
  await expect(
    repo.create({ ...dto, folio: 'INV-001', tenantId })
  ).rejects.toThrow(ConflictException);
});
```

---

## Commands by Stack

### Backend

```bash
bun run test                          # Watch mode
bun run test -- --coverage            # With coverage
bun run test -- UserService           # Specific file
bun run test -- --testPathPattern=user  # Filter by name
```

### Frontend

```bash
ng test                               # Watch mode
ng test --no-watch                    # Single run
ng test --include="**/user*.spec.ts"  # Specific file
```

---

## Anti-Patterns (NEVER DO)

```
# 1. Code first, tests after
# Writing tests after code = USELESS for safety

# 2. Skip triangulation
# Single test allows faking forever

# 3. Test implementation details
assert(component['privateField'] === value)  # BAD - test behavior, not internals
assert(mockService.callCount === 3)          # BAD - brittle coupling

# 4. All tests at once before any code
# Write ONE test, make it pass, THEN write the next

# 5. Giant test methods
# Each test should verify ONE behavior

# 6. No assert on tenantId
# MUST always verify tenant isolation in ERP tests
```

---

## Quick Reference

```
+------------------------------------------------+
|                 TDD WORKFLOW                    |
+------------------------------------------------+
| 0. ASSESS: What tests exist? What's missing?   |
|                                                |
| 1. RED: Write ONE failing test                 |
|    +-- Run -> Must fail with clear error       |
|                                                |
| 2. GREEN: Write MINIMUM code to pass           |
|    +-- Fake It is valid for first test         |
|                                                |
| 3. TRIANGULATE: Add tests that break the fake  |
|    +-- Different inputs, edge cases            |
|                                                |
| 4. REFACTOR: Improve with confidence           |
|    +-- Tests stay green throughout             |
|                                                |
| 5. REPEAT: Next behavior/requirement           |
+------------------------------------------------+
```