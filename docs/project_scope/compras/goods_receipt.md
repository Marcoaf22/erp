# Recepción de Mercadería (Goods Receipt)

## Propósito

Registrar la entrada física de productos comprados al almacén.

## Relación con Purchase Order

Una receipt puede ser:
- **Parcial**: recibe solo parte de la orden (varias receipts por OC)
- **Completa**: recibe toda la orden en una receipt

## Estados

| Estado | Descripción |
|--------|-------------|
| `PENDING` | Receipt creada, mercadería no recibidas |
| `COMPLETED` | Mercadería recibida y validada |

## Campos Principales

- `number` — correlativo (ej: GR-2026-000001)
- `purchaseOrderId` — orden de compra asociada
- `supplierId` — proveedor
- `warehouseId` — almacén de destino
- `date` — fecha de recepción
- `receivedByUserId` — usuario que recibe

## Líneas de Receipt

Cada línea:
- `purchaseOrderLineId` — referencia a línea de OC
- `productId` — producto
- `quantityReceived` — cantidad recibida
- `quantityOrdered` — cantidad ordenada (para tracking)
- `condition` — GOOD / DAMAGED / EXPIRED

## Discrepancias

Si `quantityReceived` != `quantityOrdered`:
- Registrar diferencia en `discrepancyNotes`
- Alertar a ADMIN
- Receipt sigue adelante pero OC no se marca como completa

## Inspección de Calidad

Para productos que requieren inspección:
- `qualityCheckRequired` — boolean
- `qualityCheckPassed` — boolean o null
- `qualityCheckNotes` — observaciones

Si qualityCheckRequired y no aprobado → mercadería en quarantine hasta resolución.

## Integración con Inventario

Al completar receipt:
1. Crear `StockMovement` tipo `IN` en Inventario
2. Actualizar saldo del producto en el almacén
3. Si la OC tiene línea(s) con productos Kit → descomponer y recibir componentes

## Receipt que no cuadra con OC

Si el producto recibido no coincide con ninguna línea de OC:
- Crear línea "ad hoc" con `productId`, `quantity`, `notes`
- Alertar a ADMIN para decidir qué hacer

## Eventos

> Ver `architecture/domain_events.md` — `GoodsReceiptCompleted`