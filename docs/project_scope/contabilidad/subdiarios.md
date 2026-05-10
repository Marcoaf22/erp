# Subdiarios — Libros Contables

Libros independientes obligatorios en Bolivia.

## Libro Diario (General)

Registro cronológico de todos los asientos.

- `JournalEntry { date, description, reference, lines[], status }`
- Líneas: `{ accountCode, debit, credit, costCenterId }`

## Libro de Compras

Facturas de proveedores (IVA crédito).
Solo entries con `entryType = PURCHASE`.

## Libro de Ventas

Facturas a clientes (IVA débecito).
Solo entries con `entryType = SALE`.

## Libro Caja

Solo movimientos de caja (cuenta 1.1.1).
Origen: `CashMovement` en `cash_bank/`.

## Libro Bancos

Solo movimientos bancarios (cuenta 1.1.2).
Origen: `BankMovement` en `cash_bank/`.

## Libro Mayor

Detalle de movimientos POR CUENTA.

No es tabla separada — es vista sobre `JournalEntry` filtrado por `accountCode`.

## Estructura de Subdiarios

Cada subdiario es tabla independiente:

```
JournalEntry (principal)
PurchaseJournalEntry (compras)
SaleJournalEntry (ventas)
CashJournalEntry (caja)
BankJournalEntry (bancos)
```

Ventaja: independencia de datos, migración separada si cambia requisito legal.

## Integración

- `CashMovement` crea línea en `CashJournalEntry`
- `BankMovement` crea línea en `BankJournalEntry`
- Entry manually creado alimenta `JournalEntry` principal