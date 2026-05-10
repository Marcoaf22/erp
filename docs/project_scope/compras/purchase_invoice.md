# Factura de Proveedor (Purchase Invoice)

## Propósito

Registrar la factura comercial del proveedor para cierre de obligaciones.

## Flujo

```
DRAFT → VALIDATED → APPROVED → PAID_PARTIAL → PAID_COMPLETE → CANCELLED
```

## Estados

| Estado | Descripción |
|--------|-------------|
| `DRAFT` | Creada, editable |
| `VALIDATED` | Validada contra OC o receipt |
| `APPROVED` | Aprobada para pago |
| `PAID_PARTIAL` | Pago parcial realizado |
| `PAID_COMPLETE` | Saldo pagado |
| `CANCELLED` | Cancelada (requiere nota de crédito) |

## Campos Principales

- `number` — número de factura del proveedor
- `supplierId` — proveedor
- `purchaseOrderId` — orden de compra (opcional)
- `goodsReceiptId` — receipt asociada (opcional)
- `date` — fecha de factura
- `dueDate` — fecha de vencimiento de pago
- `currency` — BOB, USD, EUR
- `exchangeRate` — si es moneda diferente a BOB

## NIT del Proveedor

Validación del NIT Bolivia: 8 dígitos + dígito verificador.

## Líneas de Factura

Cada línea:
- `productId` — producto
- `description` — descripción (puede diferir de la orden)
- `quantity` — cantidad
- `unitPrice` — precio unitario (BigInt)
- `taxCode` — según producto (IVA 13%, IT 3%, ICE, exento)
- `lineTotal` — calculado

## Totales

```
Subtotal: suma de líneas (sin impuestos)
IVA 13%: calculado por línea
IT 3%: calculado por línea
ICE: calculado por línea
Total Impuestos: suma
Total: subtotal + impuestos
```

## Descuentos

- `discountPercent` — descuento global
- `discountAmount` — monto de descuento
- Aplicados antes de cálculos de impuesto

## Validación

Antes de pasar a VALIDATED:
- NIT proveedor válido
- Al menos una línea con producto
- Totales cuadran (debe = haber para partida doble)

## Relación con Goods Receipt

Si la factura se liga a un Goods Receipt:
- Verificar que los productos y cantidades coinciden
- Posibles discrepancias: registrar en `discrepancyNotes`

## RC-IVA (Retención)

Si `supplier.granContribuidor = true`:
- El sistema retiene RC-IVA 12.5% sobre el subtotal (sin IVA)
- Genera línea de retención adicional

Ver `accounting.md` para asientos contables.

## Payment

El pago de la factura actualiza el `balance` del proveedor.

Registro de pagos:
- `paymentDate`
- `paymentAmount`
- `paymentMethod` (transferencia, cheque, etc.)
- `bankAccountId` (si aplica)

## Cancelación

Si se cancela una factura aprobada:
- Crear `PurchaseCreditNote` con referencia a la factura
- Revertir asientos contables
- Actualizar saldo del proveedor