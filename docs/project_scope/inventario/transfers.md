# Transferencias de Stock

## Flujo de Transferencia

```
Almacén A (Origen)
    → Salida registrada
    → Estado: IN_TRANSIT
    → [Stock en tránsito, no en ningún almacén]
Almacén B (Destino)
    → Recepción confirmada
    → Estado: COMPLETED
```

## Estados

| Estado | Descripción |
|--------|-------------|
| `PENDING` | Creada, no enviada |
| `IN_TRANSIT` | En camino |
| `COMPLETED` | Recibida en destino |
| `CANCELLED` | Cancelada antes de recibir |

## Campos

- `fromWarehouseId`
- `toWarehouseId`
- `productId`
- `quantity`
- `status`
- `sentAt`
- `receivedAt`
- `sentByUserId`
- `receivedByUserId`

## Cross-Branch

Transferencias entre sucursales:
- Requieren permisos de ADMIN en ambas sucursales
- Generan movimiento de inventario cross-branch
- Se registra en log de auditoría

## Integración Contable

> Ver `architecture/domain_events.md` — `InventoryMovementCreated` dispara asiento de costo en Contabilidad.