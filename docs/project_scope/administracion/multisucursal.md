# Multisucursal

## Estructura

```
Tenant (empresa)
└── Branch (sucursal)
    ├── Warehouse (almacén)
    ├── POS (punto de venta)
    └── Users (usuarios asignados)
```

## Branch

Cada sucursal tiene:
- `name` — nombre comercial
- `address` — dirección
- `phone` — contacto
- `isActive` — estado

## Users ↔ Branches

- Un usuario puede pertenecer a múltiples sucursales
- Permisos podem ser diferentes por sucursal (futuro)
- Usuario ve solo datos de sus sucursales asignadas

## Inventario por Sucursal

- Stock se maneja por almacén (Warehouse)
- Transferencias entre sucursales son movimientos de inventario cross-branch
- Reportes filtrables por sucursal

## Restricciones

- Usuario sin asignación de sucursal no puede operar
- Transferencia cross-branch requiere权限 de ADMIN en ambas sucursales