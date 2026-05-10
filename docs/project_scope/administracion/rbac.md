# RBAC — Roles y Permisos

## Modelo de Roles

Cada Tenant puede crear roles personalizados. Al registrarse, se crean automáticamente:

| Rol | Descripción |
|-----|-------------|
| `OWNER` | Dueño de la cuenta — acceso total |
| `ADMIN` | Administrador — gestión de usuarios y configuración |
| `MANAGER` | Gerente — reportes y operaciones |
| `ACCOUNTANT` | Contador — acceso a libros y asientos |
| `CLERK` | Empleado — operaciones básicas de venta/inventario |

## Permisos Atómicos

Los permisos se asignan por rol mediante checkboxes. Formato: `action:resource`.

### Ventas
- `create:sale` — crear venta
- `void:invoice` — anular factura
- `read:reports` — ver reportes
- `process:credit_note` — emitir nota de crédito

### Inventario
- `create:product` — crear producto
- `edit:stock` — modificar stock
- `transfer:warehouse` — hacer traslados
- `adjust:inventory` — ajustes de inventario

### Contabilidad
- `create:entry` — crear asiento manual
- `read:ledger` — leer libros
- `close:period` — cerrar periodo

### Administración
- `manage:users` — gestionar usuarios
- `manage:roles` — gestionar roles
- `manage:branch` — gestionar sucursales
- `export:data` — exportar datos

## Implementación

CASL evalúa permisos en milisegundos. No caching de permisos en frontend — se evalúa por request.

```typescript
// Ejemplo de guard
@CaslAbility(ability => ability.can('create', 'Sale'))
```

## seed Roles

Al crear un Tenant nuevo, el sistema crea los roles base con permisos preconfigurados. El OWNER puede editarlos.