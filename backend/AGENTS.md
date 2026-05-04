# Backend ERP — Agentes y Convenciones

## Available Skills

Use these skills for detailed patterns on-demand:

| Skill | Description |
|-------|-------------|
| `nest-multi-tenant-core` | NestJS + Prisma multi-tenant patterns |
| `nest-performance-nestia` | NestJS AOT validation with Nestia/Typia |
| `typescript` | Const types, flat interfaces, utility types |
| `tdd` | Test-Driven Development workflow |

---

## Auto-invoke Skills

When performing these actions, ALWAYS invoke the corresponding skill FIRST:

| Action | Skill |
|--------|-------|
| Creating or modifying entities, services, or modules in NestJS/Prisma | `nest-multi-tenant-core` |
| Adding NestJS controllers, DTOs, or validations | `nest-performance-nestia` |
| Writing TypeScript types/interfaces | `typescript` |
| Implementing features, fixing bugs, or refactoring | `tdd` |

---

## Propósito

Backend del ERP multi-tenant para el mercado boliviano. Construido con NestJS + Prisma + PostgreSQL, siguiendo arquitectura de monolito modular con patrón Repository.

---

## Stack Tecnológico

| Componente | Tecnología | Notas |
|------------|------------|-------|
| Framework | NestJS | Estructura modular, DI, Guards |
| Runtime | Bun / Node.js LTS | Bun para desarrollo, Node LTS para producción |
| HTTP Adapter | Fastify | Más performante que Express |
| ORM | Prisma | Con Repository Pattern para desacoplamiento |
| Base de Datos | PostgreSQL | UUIDv7 para IDs, BigInt para dinero |
| Validación | class-validator / Zod | DTOs tipados |
| Autenticación | JWT + bcrypt | Tokens en headers, passwords hasheados |

---

## Arquitectura de Capas

```
src/
├── modules/
│   └── {module}/
│       ├── controllers/     ← recibe requests, devuelve responses
│       ├── services/         ← lógica de negocio
│       ├── repositories/     ← acceso a datos (implementa interfaces)
│       │   ├── {entity}.repository.interface.ts
│       │   └── {entity}.repository.ts
│       └── dto/              ← Data Transfer Objects
├── prisma/
│   └── prisma.service.ts    ← cliente Prisma extendido
├── common/
│   ├── cls/                  ← AsyncLocalStorage para tenant context
│   └── middleware/           ← TenantMiddleware
└── app.module.ts
```

```
Flujo de una request:
HTTP Request → Controller → Service → Repository → Prisma → PostgreSQL
                      ↓
               ClsService.getTenantId() → inyecta tenantId en queries
```

---

## Patrón Repository

### Regla Fundamental

**Los Services NUNCA tocan Prisma directamente.** Siempre pasan por el Repository.

```typescript
// ❌ MAL — Service usa Prisma directo
async createUser(dto: CreateUserDto) {
  return this.prisma.user.create({ data: { ... } });
}

// ✅ BIEN — Service usa Repository
async createUser(dto: CreateUserDto) {
  return this.userRepo.create(dto);
}
```

### Por qué

Si mañana cambiamos de Prisma a Drizzle, solo reescribimos los Repositories. Los Services siguen intactos.

### Interfaces Obligatorias

Cada entidad debe tener su interfaz en `repositories/{entity}.repository.interface.ts`:

```typescript
export interface IUserRepository {
  create(dto: CreateUserDto): Promise<User>;
  findById(id: string, tenantId: string): Promise<User | null>;
  findByEmail(email: string, tenantId?: string): Promise<User | null>;
  findByTenant(tenantId: string, page: number, limit: number): Promise<User[]>;
  update(id: string, tenantId: string, dto: UpdateUserDto): Promise<User>;
  softDelete(id: string, tenantId: string): Promise<User>;
}
```

---

## Multi-Tenancy

### Aislamiento por Tenant

Toda query debe filtrar por `tenantId`. El `PrismaService` extendido inyecta automáticamente:

```typescript
// prisma.service.ts — filtro automático
args.where = {
  ...args.where,
  deletedAt: null,
  tenantId: currentTenantId,
};
```

### Cómo Funciona

1. `TenantMiddleware` extrae `tenantId` del JWT o subdomain
2. `ClsService.setTenantId()` guarda en AsyncLocalStorage
3. `PrismaService.$extends` lee de ClsService y filtra queries

### Reglas

- **Nunca confiar solo en frontend** para filtrar por tenant
- **Siempre usar `findFirst` con `tenantId`** en lugar de `findUnique` (excepto relaciones owned)
- **El tenantId viene del contexto**, no del usuario

---

## Schema Prisma — Convenciones

### Base Model

Todos los modelos tenant-owned extienden campos base:

```prisma
abstract model Base {
  id        String    @id @default(dbgenerated("uuid_generate_v7()"))
  tenantId  String
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt
  deletedAt DateTime?

  @@abstract
}
```

### Monetary Fields

Todo dinero usa `BigInt` con factor de escala 1,000,000:

```prisma
model Invoice {
  subtotal    BigInt   // $100.50 = 100500000
  taxAmount   BigInt   // $13.07 = 13070000
  totalAmount BigInt   // $113.57 = 113570000
}
```

**Nombre de campos**: terminan en `_amount` o `_quantity`.

### UUID Generation

```prisma
id String @id @default(dbgenerated("uuid_generate_v7()"))
```

La función `uuid_generate_v7()` se define en la migración SQL.

### Soft Delete

Nunca se borra registro funcional. Se marca `deletedAt`:

```prisma
deletedAt DateTime?  // null = activo, fecha = eliminado
```

### Índices

```prisma
@@index([tenantId])           // filtro principal
@@unique([email, tenantId])   // combinación única
```

---

## DTOs y Validación

### Estructura de DTO

```typescript
// dto/create-user.dto.ts
export class CreateUserDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8)
  password: string;

  @IsString()
  name?: string;

  @IsUUID()
  tenantId: string;

  @IsUUID()
  roleId: string;
}
```

### Actualización de DTO

```typescript
// dto/update-user.dto.ts
export class UpdateUserDto {
  @IsEmail()
  @IsOptional()
  email?: string;

  @IsString()
  @MinLength(8)
  @IsOptional()
  password?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
```

---

## Autenticación y Autorización

### Flujo de Login

```
1. POST /auth/login { email, password }
2. UserService.validateLogin():
   - Busca usuario por email
   - Verifica isActive
   - Verifica lockoutUntil
   - bcrypt.compare(password, hashed)
   - Si falla: incrementFailedAttempts
   - Si succeed: resetFailedAttempts
3. Genera JWT con { userId, tenantId, role }
4. Devuelve { accessToken, user }
```

### JWT Payload

```typescript
interface JwtPayload {
  sub: string;      // userId
  tenantId: string;
  roleId: string;
  iat: number;
  exp: number;
}
```

### Guards

```typescript
// JwtAuthGuard — valida token
// TenantGuard — inyecta tenantId en contexto
// RolesGuard — verifica permisos
```

---

## Transacciones

Para operaciones que afectan múltiples tablas:

```typescript
return this.prisma.$transaction(async (tx) => {
  const invoice = await this.invoiceRepo.create(dto, tenantId);

  for (const item of dto.items) {
    await tx.stock.update({ ... }); // decrementa stock
  }

  await tx.accountEntry.create({ ... }); // asiento contable

  return invoice;
});
```

**Si cualquier paso falla → rollback completo.**

---

## Módulos Implementados

### Admin Module

```
modules/admin/
├── repositories/
│   ├── admin.repository.interface.ts
│   ├── tenant.repository.ts
│   ├── user.repository.ts
│   └── role.repository.ts
├── services/
│   ├── tenant.service.ts
│   ├── user.service.ts
│   └── role.service.ts
└── admin.module.ts
```

**Entities**: Tenant, User, Role, Branch

### Pending Modules

- [ ] Inventory (Product, Warehouse, Stock, Movement)
- [ ] Sales (Invoice, InvoiceItem, Customer, Quotation)
- [ ] Accounting (Account, Entry, Journal)
- [ ] Cash/Bank (CashBox, BankAccount, Transaction)

---

## Convenciones de Código

### Naming

| Elemento | Convención | Ejemplo |
|----------|------------|---------|
| Archivos | kebab-case | `user.service.ts` |
| Clases | PascalCase | `UserService` |
| Métodos | camelCase | `findByEmail` |
| Variables | camelCase | `tenantId` |
| DTOs | PascalCase | `CreateUserDto` |
| Interfaces | PascalCase con I | `IUserRepository` |

### Imports

```typescript
// Orden:
import { NestJS modules } from '@nestjs/common';
import { Third party } from 'package';
import { Internal imports } from '../...';
import { Prisma generated types } from '@prisma/client';
```

### Async/Await

**Siempre usar async/await**, no `.then()`:

```typescript
// ❌ MAL
async find() {
  return this.userRepo.findAll().then(users => {
    return users.map(u => ({ ... }));
  });
}

// ✅ BIEN
async find() {
  const users = await this.userRepo.findAll();
  return users.map(u => ({ ... }));
}
```

---

## Manejo de Errores

```typescript
// Exceptions válidas
NotFoundException      // recurso no encontrado
ConflictException       // duplicado (email, nombre)
UnauthorizedException  // credenciales inválidas, no autenticado
ForbiddenException     // no tiene permisos
BadRequestException    // datos inválidos

// En Services
throw new NotFoundException('User not found');
```

### Respuestas de Error

```json
{
  "statusCode": 404,
  "message": "User not found",
  "error": "Not Found"
}
```

---

## Testing

### Unit Tests

```typescript
describe('UserService', () => {
  let service: UserService;
  let mockRepo: IUserRepository;

  beforeEach(() => {
    mockRepo = { create: jest.fn(), ... };
    service = new UserService(mockRepo, clsService);
  });

  it('should create a user', async () => {
    const dto = { email: 'test@test.com', ... };
    mockRepo.create.mockResolvedValue({ id: '1', ... });
    const result = await service.create(dto);
    expect(result.id).toBe('1');
  });
});
```

### Integration Tests

Usar Jest con base de datos en memoria o Docker.

---

## Migraciones

### Crear Nueva Migración

```bash
bun run prisma migrate dev --name add_products_table
```

### Estructura de Migración

```
prisma/migrations/
└── 20260101000000_init_uuidv7/
    └── migration.sql
```

### SQL Conventions

- Usar `uuid_generate_v7()` para IDs
- `deleted_at` para soft delete (snake_case en SQL)
- `tenant_id` para filtrado (snake_case en SQL)

---

## Variables de Entorno

```env
# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/erp

# JWT
JWT_SECRET=your-secret-key
JWT_EXPIRES_IN=7d

# App
NODE_ENV=development
PORT=3000
```

---

## Links de Referencia

- [NestJS Docs](https://docs.nestjs.com)
- [Prisma Docs](https://pris.ly/docs)
- [Repository Pattern](docs/architecture/repository-pattern.md)
- [Architecture Decisions](docs/architecture/architecture_decisions.md)

---

## Agentes Especializados

| Rol | Responsabilidad |
|-----|-----------------|
| **DB Architect** | Schema, migrations, índices, performance |
| **Backend Specialist** | NestJS, Prisma, APIs, transacciones |
| **Security Auditor** | Auth, JWT, bcrypt, vulnerabilidades |

---

## Reglas de Oro

1. **Nunca exposed tenantId en responses** — filtrar en Repository
2. **Siempre usar transacciones** para inventario + contabilidad
3. **BigInt para dinero** — nunca float, nunca number
4. **Soft delete para todo** — no usar `delete()`, usar `update({ deletedAt: ... })`
5. **Interfaces primero** — siempre definir la interfaz antes de implementar