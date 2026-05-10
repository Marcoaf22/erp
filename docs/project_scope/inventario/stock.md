# Stock — Almacenes y Existencias

## Almacenes (Warehouses)

Cada almacén tiene:
- `name` — nombre descriptivo
- `branchId` — sucursal dueña
- `address` — ubicación
- `isActive` — estado

Un almacen pertenece a una sucursal. Una sucursal puede tener múltiples almacenes.

## Existencias (Stock)

Tabla de saldos: `ProductWarehouse { productId, warehouseId, quantity, minStock, maxStock }`

- `quantity`: stock actual
- `minStock`: umbral para alerta
- `maxStock`: capacidad máxima (opcional)

## Trazabilidad

Todo movimiento de stock genera un registro en `StockMovement`:
- `type`: IN, OUT, TRANSFER, ADJUSTMENT
- `quantity`: unidades afectadas
- `referenceId`: origen del movimiento (sale, purchase, transfer)
- `createdAt`: timestamp

## Alertas de Reaprovisionamiento

Cuando `quantity < minStock`:
1. Notificación al usuario configurado
2. Indicador visual en POS/inventory dashboard

## Transferencias

Ver `transfers.md` para movimiento entre almacenes.