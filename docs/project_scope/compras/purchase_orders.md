# Órdenes de Compra (Purchase Orders)

## Flujo

```
DRAFT → PENDING_APPROVAL → APPROVED → SENT → RECEIVED_PARTIAL → RECEIVED_COMPLETE → CANCELLED
```

## Estados

| Estado | Descripción |
|--------|-------------|
| `DRAFT` | Creada, editable |
| `PENDING_APPROVAL` | Esperando aprobación de ADMIN |
| `APPROVED` | Aprobada, lista para enviar |
| `SENT` | Enviada al proveedor |
| `RECEIVED_PARTIAL` | Recepción parcial completada |
| `RECEIVED_COMPLETE` | Orden completada |
| `CANCELLED` | Cancelada |

## Campos Principales

- `number` — correlativo OC (ej: OC-2026-000001)
- `supplierId` — proveedor
- `branchId` — sucursal solicitante
- `warehouseId` — almacén de destino
- `date` — fecha de orden
- `expectedDate` — fecha esperada de entrega
- `currency` — BOB, USD, EUR
- `exchangeRate` — tasa de cambio si aplica

## Líneas de Orden

Cada línea:
- `productId` — producto a comprar
- `quantity` — cantidad ordenada
- `receivedQuantity` — cantidad recibida (tracking parcial)
- `unitPrice` — precio unitario (BigInt, escala 1_000_000)
- `taxCode` — IVA, IT, ICE según producto
- `lineTotal` — calculado

## Totales

```
Subtotal: suma de líneas
Impuestos: según taxCode de cada línea
Total: subtotal + impuestos
```

## Descuentos

- `discountPercent` — descuento global opcional
- `discountAmount` — monto de descuento

## Notas

- `internalNotes` — notas internas (no visibles al proveedor)
- `notesForSupplier` — notas para el proveedor (visible en OC)

## Aprobación

Por defecto, requiere `purchase:approve` permission para pasar de DRAFT a APPROVED.

##跟踪

Historial de cambios de estado con usuario y timestamp.