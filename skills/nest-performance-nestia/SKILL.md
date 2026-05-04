---
name: nest-performance-nestia
description: >
  NestJS AOT validation with Nestia/Typia.
  Trigger: When creating or modifying controllers, DTOs, or validations in the backend.
license: Apache-2.0
metadata:
  author: gentleman-programming
  version: "1.0"
  scope: [backend]
  auto_invoke: "Adding NestJS controllers, DTOs, or validations"
allowed-tools: Read, Edit, Write, Glob, Grep, Bash, WebFetch, WebSearch, Task
---

## When to Use

- Al definir nuevos endpoints en NestJS.
- Al crear interfaces/DTOs para entrada de datos.
- Cuando se busca el máximo rendimiento en CPU/RAM (evitando reflexión en runtime).
- Para garantizar el aislamiento de Tenant mediante validaciones estrictas.

## Critical Patterns

### 1. Zero Runtime Overhead
Typia genera código de validación durante la compilación.
- **PROHIBIDO**: Usar `class-validator` o `class-transformer`.
- **MANDATORIO**: Usar interfaces de TypeScript puras para DTOs.

### 2. Nestia Decorators
Sustituir los decoradores estándar de NestJS por los de `@nestia/core`.
- `@TypedBody<T>()` en lugar de `@Body()`.
- `@TypedParam("id")` en lugar de `@Param("id")`.
- `@TypedQuery<T>()` en lugar de `@Query()`.

### 3. AOT Compilation Setup
El proyecto debe tener configurado el plugin en `nest-cli.json`:
```json
{
  "compilerOptions": {
    "plugins": [
      {
        "name": "@nestia/core/lib/transform",
        "validate": true,
        "strict": true
      }
    ]
  }
}
```

### 4. Validation Functions
Para validaciones manuales fuera de controladores, usar `typia.assert<T>(input)` o `typia.is<T>(input)`.

## Code Examples

### Controlador de Alto Rendimiento
```typescript
import { Controller, Post } from '@nestjs/common';
import { TypedBody, TypedRoute } from '@nestia/core';

interface CreateUserDto {
  /**
   * @format uuid
   */
  tenantId: string;
  name: string;
  email: string;
  /**
   * @type uint32
   * @minimum 18
   */
  age: number;
}

@Controller('users')
export class UsersController {
  @TypedRoute.Post()
  public async create(@TypedBody() input: CreateUserDto): Promise<void> {
    // La validación ya ocurrió de forma ultra rápida antes de entrar aquí
  }
}
```

## Commands

```bash
# Instalación de Nestia y Typia
bun add @nestia/core @nestia/fetchER typia
bun add -D @nestia/sdk nestia nest-cli

# Setup inicial (si no está hecho)
npx nestia setup
```

## Resources

- **Documentación Oficial**: [Nestia Docs](https://nestia.io/)
- **Proyecto ERP**: Ver `docs/backend/nestjs_optimization_checklist.md`
