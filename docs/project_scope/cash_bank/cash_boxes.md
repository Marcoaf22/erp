# Cajas (Cash Boxes)

## CashBox

Caja chica por sucursal:

- `branchId` — sucursal dueña
- `name` — nombre (ej: "Caja Principal")
- `floatAmount` — monto inicial del día
- `currency` — BOB, USD, EUR
- `maxOverflow` — límite de sobregiro permitido (opcional)
- `isActive` — estado

## CashMovement

Movimientos de caja:

| Tipo | Descripción |
|------|-------------|
| `SALE` | Venta en efectivo |
| `EXPENSE` | Gasto menor |
| `REplenish` | Reposición de fondo |
| `RECONCILIATION` | Cuadrado de cierre |
| `TRANSFER_IN` | Transferencia desde otra caja |
| `TRANSFER_OUT` | Transferencia a otra caja |

## Campos de CashMovement

- `cashBoxId`
- `type`
- `amount` (BigInt, positivo siempre)
- `reference` — Sale ID, Expense ID, etc.
- `description`
- `createdByUserId`
- `createdAt`

## Cierre de Caja

Al cerrar turno/día:
1. Sistema calcula ventas en efectivo
2. OPERADOR cuenta efectivo físico
3. Diferencia = `expected - actual`
4. Si diferencia > tolerancia, alerta

## Transferencias entre Cajas

Movimiento de `CASH_TRANSFER` entre cajas del mismo tenant:
- DEBE desde caja origen
- HABER hacia caja destino
- Solo entre cajas de la misma empresa