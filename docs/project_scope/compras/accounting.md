# Accounting — Asientos Contables de Compras

## Asiento Automático: Compra Normal (Con IVA)

Cuando se valida `PurchaseInvoice`:

```
DEBE: 1.1.XX Inventario         [subtotal en BigInt]
DEBE: 2.1.02 IVA Crédito          [13% del subtotal]
HABER: 2.1.XX Cuentas por Pagar   [total factura]
```

**Ejemplo**: Compra 100 BOB + IVA 13%

```
DEBE: 1.1.XX Inventario         100.00 BOB
DEBE: 2.1.02 IVA Crédito          13.00 BOB
HABER: 2.1.XX Cuentas por Pagar  113.00 BOB
```

---

## Asiento con RC-IVA (Proveedor Gran Contribuidor)

Cuando `supplier.granContribuidor = true`:

```
DEBE: 1.1.XX Inventario         100.00 BOB
DEBE: 2.1.02 IVA Crédito          13.00 BOB
DEBE: 2.1.04 RC-IVA x Pagar       12.50 BOB  (12.5% de 100)
HABER: 2.1.XX Cuentas por Pagar   100.50 BOB  (113 - 12.50)
```

**Nota**: RC-IVA se calcula sobre el subtotal sin IVA.

---

## Asiento de Pago

Al pagar la factura:

```
DEBE: 2.1.XX Cuentas por Pagar   [monto pagado]
HABER: 1.1.2 Bancos               [monto transferido]
HABER: 1.1.1 Caja                 [si efectivo]
```

---

## Asiento de Compra Exenta (Sin IVA)

```
DEBE: 1.1.XX Inventario         [total]
HABER: 2.1.XX Cuentas por Pagar   [total]
```

---

## Asiento de Compra con IT (Además de IVA)

```
DEBE: 1.1.XX Inventario         [subtotal]
DEBE: 2.1.02 IVA Crédito          [13%]
DEBE: 2.1.03 IT x Pagar            [3%]
HABER: 2.1.XX Cuentas por Pagar    [total + IVA + IT]
```

---

## Subdiarios Involucrados

- `PurchaseJournalEntry` — Todas las facturas de proveedor
- `JournalEntry` — Asiento principal

---

## Credit Note (Reversión de Factura)

Cuando se crea `PurchaseCreditNote`:

```
DEBE: 2.1.XX Cuentas por Pagar   [total factura original]
HABER: 1.1.XX Inventario          [subtotal] (reverso de inventario)
HABER: 2.1.02 IVA Crédito         [reverso de IVA] (si aplica)
```

---

## Transferencia entre Cuentas (RC-IVA)

Pago de RC-IVA a la autoridad:

```
DEBE: 2.1.04 RC-IVA x Pagar
HABER: 1.1.2 Bancos
```

---

## Notas Importantes

1. **Moneda**: Todos los montos en BigInt con escala 1_000_000
2. **Fecha del asiento**: Es la fecha de la factura, no la fecha de pago
3. **Centro de costo**: Opcional por línea — si no se especifica, hereda de la orden de compra
4. **Supplier como cuenta**: Se usa la cuenta configurada en `supplier.accountPayableAccountCode`

---

## Validación de Cuadre

El sistema valida que:
- Total DEBE = Total HABER
- Moneda consistente en todo el asiento
- supplierId presente en header

---

## Flujo Completo de Eventos

```
PurchaseInvoice VALIDATED
  → Contabilidad suscribe PurchaseInvoiceCreated event
  → Genera asiento según tipo de factura
  → Registra en JournalEntry + PurchaseJournalEntry

Pago registrado
  → Contabilidad suscribe PaymentMade event
  → Genera asiento de pago (DEBE cuenta por pagar, HABER banco/caja)

PurchaseCreditNoteCreated
  → Contabilidad suscribe
  → Genera asiento de reversión
```

Ver `architecture/domain_events.md` para contratos de eventos.