# Arquitectura ERP — Patrón Repository con Prisma

## Decisión: Repository Pattern para Desacoplar Prisma

Para permitir flexibilidad futura y mantener el código testeable, se implementa el patrón Repository que aísla la capa de datos de la lógica de negocio.

---

## Estructura del Patrón

```
src/
├── modules/
│   ├── {module}/
│   │   ├── controllers/
│   │   ├── services/          ← lógica de negocio
│   │   ├── repositories/      ← interfaz + implementación Prisma
│   │   │   ├── {entity}.repository.interface.ts
│   │   │   └── {entity}.repository.ts
│   │   └── dto/
│   └── prisma/
│       └── prisma.service.ts  ← solo接入点 de Prisma
```

```
Flujo:
Controller → Service → Repository → Prisma
                          ↑
                          └─ Si mañana cambiamos a Drizzle:
                             Solo reescribimos el Repository
                             El Service NO cambia
```

---

## Ejemplo: Módulo de Ventas

### 1. Interfaz del Repository

```typescript
// modules/sales/repositories/invoice.repository.interface.ts

export interface InvoiceLineDto {
  productId: string;
  quantity: number;
  unitPrice: bigint;
  totalAmount: bigint;
}

export interface CreateInvoiceDto {
  customerId: string;
  warehouseId: string;
  items: InvoiceLineDto[];
  subtotal: bigint;
  taxAmount: bigint;
  totalAmount: bigint;
}

export interface IInvoiceRepository {
  create(dto: CreateInvoiceDto, tenantId: string): Promise<Invoice>;
  findById(id: string, tenantId: string): Promise<Invoice | null>;
  findByTenant(tenantId: string, page: number, limit: number): Promise<Invoice[]>;
  countByTenant(tenantId: string): Promise<number>;
}
```

### 2. Implementación con Prisma

```typescript
// modules/sales/repositories/invoice.repository.ts

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { IInvoiceRepository, CreateInvoiceDto } from './invoice.repository.interface';

@Injectable()
export class InvoiceRepository implements IInvoiceRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateInvoiceDto, tenantId: string): Promise<Invoice> {
    const invoiceNumber = await this.generateInvoiceNumber(tenantId);

    return this.prisma.invoice.create({
      data: {
        number: invoiceNumber,
        date: new Date(),
        subtotal: dto.subtotal,
        taxAmount: dto.taxAmount,
        totalAmount: dto.totalAmount,
        tenantId,
        customerId: dto.customerId,
        items: {
          create: dto.items.map(item => ({
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            totalAmount: item.totalAmount,
          }))
        }
      },
      include: { items: true, customer: true }
    });
  }

  async findById(id: string, tenantId: string): Promise<Invoice | null> {
    return this.prisma.invoice.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: { items: true, customer: true }
    });
  }

  async findByTenant(tenantId: string, page: number, limit: number) {
    return this.prisma.invoice.findMany({
      where: { tenantId, deletedAt: null },
      include: { customer: true },
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' }
    });
  }

  async countByTenant(tenantId: string): Promise<number> {
    return this.prisma.invoice.count({
      where: { tenantId, deletedAt: null }
    });
  }

  private async generateInvoiceNumber(tenantId: string): Promise<string> {
    const last = await this.prisma.invoice.findFirst({
      where: { tenantId },
      orderBy: { createdAt: 'desc' }
    });
    const lastNumber = last ? parseInt(last.number.split('-')[1]) : 0;
    return `FAC-${String(lastNumber + 1).padStart(8, '0')}`;
  }
}
```

### 3. Service que Usa el Repository

```typescript
// modules/sales/services/invoice.service.ts

import { Injectable, BadRequestException } from '@nestjs/common';
import { IInvoiceRepository } from '../repositories/invoice.repository.interface';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class InvoiceService {
  constructor(
    private readonly invoiceRepo: IInvoiceRepository,
    private readonly prisma: PrismaService  // para transacciones complejas
  ) {}

  async createInvoice(dto: CreateInvoiceDto, tenantId: string) {
    const totalCalculated = dto.subtotal + dto.taxAmount;
    if (totalCalculated !== dto.totalAmount) {
      throw new BadRequestException('Invoice totals do not balance');
    }

    return this.prisma.$transaction(async (tx) => {
      const invoice = await this.invoiceRepo.create(dto, tenantId);

      for (const item of dto.items) {
        await tx.stock.update({
          where: {
            productId_warehouseId: {
              productId: item.productId,
              warehouseId: dto.warehouseId
            }
          },
          data: { quantity: { decrement: item.quantity } }
        });
      }

      await tx.accountEntry.create({
        data: {
          tenantId,
          date: new Date(),
          description: `Factura ${invoice.number}`,
          lines: {
            create: [
              { accountId: 'VENTAS_ID', debitAmount: dto.subtotal, creditAmount: 0n },
              { accountId: 'IVA_ID', debitAmount: dto.taxAmount, creditAmount: 0n },
              { accountId: 'CLIENTES_ID', debitAmount: 0n, creditAmount: dto.totalAmount }
            ]
          }
        }
      });

      return invoice;
    });
  }
}
```

---

## Repositories por Módulo

| Módulo | Repositories |
|--------|-------------|
| **Admin** | TenantRepository, UserRepository, RoleRepository |
| **Inventory** | ProductRepository, WarehouseRepository, StockRepository, MovementRepository |
| **Sales** | InvoiceRepository, CustomerRepository, QuotationRepository |
| **Accounting** | AccountRepository, EntryRepository, JournalRepository |
| **Cash/Bank** | CashBoxRepository, BankAccountRepository, TransactionRepository |

---

## Schema Prisma — Módulo Ventas

```prisma
// Extiende el Base model con soft delete y tenantId

model Invoice {
  id          String       @id @default(dbgenerated("uuid_generate_v7()"))
  number      String       // folio único por tenant
  date        DateTime
  subtotal    BigInt
  taxAmount   BigInt       // IVA 13%
  totalAmount BigInt
  tenantId    String
  customerId  String
  warehouseId String
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt
  deletedAt   DateTime?

  tenant      Tenant       @relation(fields: [tenantId], references: [id])
  customer    Customer     @relation(fields: [customerId], references: [id])
  warehouse   Warehouse    @relation(fields: [warehouseId], references: [id])
  items       InvoiceItem[]

  @@unique([number, tenantId])
  @@index([tenantId])
  @@index([customerId])
}

model InvoiceItem {
  id          String  @id @default(dbgenerated("uuid_generate_v7()"))
  invoiceId   String
  productId   String
  quantity    Int
  unitPrice   BigInt
  totalAmount BigInt

  invoice     Invoice @relation(fields: [invoiceId], references: [id])
  product     Product @relation(fields: [productId], references: [id])

  @@index([invoiceId])
}

model Customer {
  id        String    @id @default(dbgenerated("uuid_generate_v7()"))
  name      String
  nit       String?   // NIT boliviano para facturación
  email     String?
  phone     String?
  address   String?
  tenantId  String
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt
  deletedAt DateTime?

  tenant    Tenant    @relation(fields: [tenantId], references: [id])
  invoices  Invoice[]

  @@index([tenantId])
}
```

---

## Transacciones: Inventario + Contabilidad

El patrón `$transaction` de Prisma garantiza atomicidad:

```typescript
// Cuando se crea una factura:
// 1. Se crea la Invoice + InvoiceItems
// 2. Se decrementa el stock
// 3. Se genera el asiento contable (débito ventas, crédito IVA, crédito clientes)

// Si cualquier paso falla → rollback total
// Si todo succeeds → commit total

this.prisma.$transaction(async (tx) => {
  // Pasos atómicos
});
```

---

## Ventajas del Patrón

1. **Testeable**: Mockeas el Repository, testeas el Service sin tocar Prisma
2. **Desacoplado**: Si cambias de ORM, solo tocas el Repository
3. **清晰** — lógica de negocio en Services, acceso a datos en Repositories
4. **Escalable**: Cada módulo tiene sus propios Repositories

---

## Roadmap de Implementación

- [x] Refactor-prisma-schema (actual con Base model, BigInt, soft delete) ✅
- [x] Definir interfaces de Repository para Admin
- [x] Implementar TenantRepository, UserRepository, RoleRepository
- [ ] Definir interfaces para Inventory
- [ ] Implementar ProductRepository, WarehouseRepository, StockRepository, MovementRepository
- [ ] Definir interfaces para Sales
- [ ] Implementar InvoiceRepository, CustomerRepository, QuotationRepository
- [ ] Definir interfaces para Accounting
- [ ] Implementar AccountRepository, EntryRepository, JournalRepository
- [ ] Definir interfaces para Cash/Bank
- [ ] Implementar CashBoxRepository, BankAccountRepository, TransactionRepository

---

## Implementación Realizada: Módulo Admin

### Archivos Creados

```
backend/src/modules/admin/
├── admin.module.ts
├── repositories/
│   ├── admin.repository.interface.ts  ← interfaces ITenantRepository, IUserRepository, IRoleRepository
│   ├── tenant.repository.ts
│   ├── user.repository.ts
│   └── role.repository.ts
├── services/
│   ├── tenant.service.ts
│   ├── user.service.ts
│   └── role.service.ts
└── dto/
```

### Interfaces Definidas

```typescript
// ITenantRepository
create(dto: CreateTenantDto): Promise<Tenant>
findById(id: string): Promise<Tenant | null>
findBySubdomain(subdomain: string): Promise<Tenant | null>
findAll(page: number, limit: number): Promise<Tenant[]>
count(): Promise<number>
update(id: string, dto: UpdateTenantDto): Promise<Tenant>
softDelete(id: string): Promise<Tenant>

// IUserRepository
create(dto: CreateUserDto): Promise<User>
findById(id: string, tenantId: string): Promise<User | null>
findByEmail(email: string, tenantId?: string): Promise<User | null>
findByTenant(tenantId: string, page: number, limit: number): Promise<User[]>
countByTenant(tenantId: string): Promise<number>
update(id: string, tenantId: string, dto: UpdateUserDto): Promise<User>
softDelete(id: string, tenantId: string): Promise<User>
incrementFailedAttempts(id: string, tenantId: string): Promise<User>
resetFailedAttempts(id: string, tenantId: string): Promise<User>

// IRoleRepository
create(dto: CreateRoleDto): Promise<Role>
findById(id: string, tenantId: string): Promise<Role | null>
findByName(name: string, tenantId: string): Promise<Role | null>
findByTenant(tenantId: string): Promise<Role[]>
update(id: string, tenantId: string, dto: UpdateRoleDto): Promise<Role>
softDelete(id: string, tenantId: string): Promise<Role>
```

### Servicios Implementados

- **TenantService**: Gestión de tenants (super-admin), incluye validación de subdomain único
- **UserService**: Gestión de usuarios con autenticación, lockout por intentos fallidos, bcrypt hashing
- **RoleService**: Gestión de roles con permisos JSON

### Patrón de Autenticación Implementado

```typescript
// UserService.validateLogin()
1. Busca usuario por email
2. Verifica si está activo
3. Verifica si está bloqueado (lockoutUntil)
4. Compara password con bcrypt
5. Si falla: incrementa failedLoginAttempts, lanza error si >= 5
6. Si succeed: resetea failedAttempts
```