---
name: nest-multi-tenant-core
description: >
  NestJS + Prisma multi-tenant patterns with strict tenant isolation.
  Trigger: When creating or modifying entities, services, or modules in NestJS/Prisma.
license: Apache-2.0
metadata:
  author: gentleman-programming
  version: "1.0"
  scope: [backend]
  auto_invoke: "Creating or modifying entities, services, or modules in NestJS/Prisma"
allowed-tools: Read, Edit, Write, Glob, Grep, Bash, WebFetch, WebSearch, Task
---

# Núcleo Multi-Tenant NestJS

## Resumen
Estándares para el backend del ERP Multi-Tenant. Garantiza integridad técnica, perímetro de seguridad vía ALS y precisión financiera.

## Patrones Obligatorios

### 1. Aislamiento Multi-Tenant (ALS)
- Cada entidad de negocio DEBE tener un campo `tenantId`.
- Acceder al `tenantId` ÚNICAMENTE vía `ClsService.getTenantId()`.
- NUNCA confiar en el `tenantId` provisto en el cuerpo de la petición para actualizaciones o eliminaciones.

### 2. Precisión Financiera (BigInt)
- Los campos de dinero DEBEN usar `BigInt` en la base de datos (Prisma).
- Factor de escala: **1,000,000** (6 decimales).
- Naming (Código en Inglés): `amountBigInt`, `priceBigInt`.
- Transformación: Usar un helper para convertir `Decimal/Number` a `BigInt` para almacenamiento y viceversa para visualización.

### 3. Identidad y Auditoría
- **UUID v7**: Mandatorio para IDs técnicos. Usar un helper generador en la capa de aplicación.
- **Soft Delete**: Todas las tablas de negocio DEBEN tener `deletedAt` (DateTime, opcional).
- Interceptor Prisma: Asegurar que los filtros globales apliquen `tenantId` y `deletedAt IS NULL`.

### 4. Plantilla de Esquema Prisma (Código en Inglés)
```prisma
model Entity {
  id         String    @id // UUID v7
  code       String    // Business Folio (Human readable)

  // Financial example
  amount     BigInt    // Factor 1,000,000

  tenantId   String
  tenant     Tenant    @relation(fields: [tenantId], references: [id])

  deletedAt  DateTime?
  createdAt  DateTime  @default(now())
  updatedAt  DateTime  @updatedAt

  @@index([tenantId])
}
```

## Errores Comunes
- ❌ Usar `Decimal` o `Float` para dinero.
- ❌ Hardcodear `tenantId` en consultas (Prisma Client Extension debe manejar esto).
- ❌ Usar UUID v4 (El estándar manda v7 por indexación secuencial).

## Implementación
- `ClsService`: Almacén centralizado para el contexto de la petición.
- `PrismaService`: Extensiones para interceptar consultas e inyectar `$tenantId`.
