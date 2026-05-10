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
| `TIMEOUT` | Expiró sin confirmación (automático) |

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
- `timeoutAt` — timestamp cuando expirará (48h default)
- `reason` — causa del timeout si aplica

## Timeout — Comportamiento

### Regla de Timeout

Toda transferencia tiene un **timeout de 48 horas** desde que se marca `IN_TRANSIT`.

### Configuración

```typescript
// Por defecto: 48 horas
TransferConfig {
  defaultTimeoutHours: 48
}

// Excepciones configurables:
TransferConfig {
  crossBranchTimeoutHours: 72  // más tiempo para cross-branch
  highValueTimeoutHours: 24   // menos tiempo para productos costosos
}
```

### Flujo de Timeout

```
1. sendAt + 48h = timeoutAt

2. Job diario (00:00):
   → Buscar transfers WHERE status = 'IN_TRANSIT' AND timeoutAt < NOW()
   → Marcar como TIMEOUT
   → Alertar a ADMIN (email + in-app)

3. ADMIN decide:
   a) Confirmar recepción manually (receivedAt = now, status = COMPLETED)
   b) Cancelar transferencia (status = CANCELLED, stock revertido a origen)
   c) Extender timeout (nueva fecha, только con permisos de ADMIN)
```

### Alerta de Timeout

```typescript
{
  type: 'TRANSFER_TIMEOUT'
  transferId: string
  fromWarehouse: string
  toWarehouse: string
  productId: string
  quantity: bigint
  sentAt: Date
  timeoutAt: Date
  ageHours: number  // horas transcurridas
}
```

**Quem recibe**: ADMIN de la sucursal origen + ADMIN de la sucursal destino

## Cross-Branch

Transferencias entre sucursales:
- Requieren permisos de ADMIN en ambas sucursales
- Generan movimiento de inventario cross-branch
- Se registra en log de auditoría
- Timeout extendido a 72h para cross-branch

## Integración Contable

> Ver `architecture/domain_events.md` — `InventoryTransferCompleted` event con payload.

**Nota**: Si la transferencia pasa a TIMEOUT sin confirmación, NO se genera `InventoryTransferCompleted`. El stock quedó en tránsito y requiere intervención manual.

## Reconciliación Manual

Si una transferencia está en TIMEOUT:

### Escenario 1: La mercadería llegó pero no se confirmó

```typescript
// ADMIN confirma manualmente
await transferService.confirmReceipt({
  transferId: 'xxx',
  receivedAt: previousDate,  // fecha real de recepción
  receivedByUserId: 'yyy'
});
// Stock se credita al almacén destino
// Se genera InventoryTransferCompleted
```

### Escenario 2: La mercadería se perdió en tránsito

```typescript
// ADMIN cancela y crea ajuste de inventario
await transferService.cancelTimeout({
  transferId: 'xxx',
  reason: 'MERCADERIA_PERDIDA',
  notes: 'Transportista no entregó'
});
// Stock revierte al almacén origen
// Alert para investigación
```

### Escenario 3: Extender timeout (excepción)

```typescript
// Solo con permiso TRANSFER:EXTEND_TIMEOUT
await transferService.extendTimeout({
  transferId: 'xxx',
  newTimeoutAt: addHours(now, 24),
  reason: 'Feriado puente afectó logística'
});
```

## Casos Límite

| Caso | Comportamiento |
|------|----------------|
| Transferencia en timeout + producto eliminado | Cancelar, notificar, no revertir stock |
| Transferencia en timeout + almacén destino eliminado | Cancelar, stock reverte a origen |
| Transferencia cross-branch + ambas sucursales inactivas | Marcar TIMEOUT, alerta a OWNER |