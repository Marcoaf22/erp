# Invoicing — Facturación

## Tipos de Documento

| Tipo | Uso |
|------|-----|
| `INVOICE` | Factura para venta |
| `RECEIPT` | Recibo simple |
| `PROFORMA` | Cotización |
| `CREDIT_NOTE` | Nota de crédito (anulación) |
| `DEBIT_NOTE` | Nota de débito |

## Numeración (Correlativos)

Por Tenant:
- `序列号前缀` + `número secuencial`
- Ejemplo: `F001-000001`
- Bloqueo si se salta un número

## Control de Correlativos

- Sistema impide emitir documento fuera de secuencia
- Anulaciones no reutilizan número
- Historial de números usados

## Impuestos por Línea

Cálculo automático según `product.caeCode`:
- IVA 13%
- IT 3%
- ICE (según producto)
- Exento

## Totalización

```
Subtotal: 1000.00 BOB
Descuentos: -50.00 BOB
IVA 13%: 123.50 BOB
IT 3%: 28.50 BOB
─────────────────
Total: 1102.00 BOB
```

## Anulación — Credit Note

Flujo:
1. Emitir Credit Note referenciando factura original
2. Reversa: IVA débecito → crédito, IT débecito → crédito
3. Factura original pasa a estado `VOIDED`
4. Credit Note tiene correlativo propio