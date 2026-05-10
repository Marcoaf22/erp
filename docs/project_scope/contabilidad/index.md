# Contabilidad

Módulo de contabilidad integral: plan de cuentas, asientos, libros y estados financieros.

## Estructura

| Documento | Descripción |
|-----------|-------------|
| [index](./index.md) | Este archivo — resumen del módulo |
| [chart_of_accounts.md](./chart_of_accounts.md) | Plan de cuentas |
| [entries.md](./entries.md) | Asientos, partida doble |
| [subdiarios.md](./subdiarios.md) | Libros: diario, compras, ventas, caja, bancos |
| [tax.md](./tax.md) | IVA, IT, ICE, retenciones |
| [reports.md](./reports.md) | Estados financieros |
| [closing.md](./closing.md) | Cierre de periodo/ejercicio |

## Dominio

- **Owner**: Contabilidad Module
- **Scope**: Account, JournalEntry, SubdiaryLedger, TaxConfig

## Integración

- Recibe `SaleCompleted` → genera asiento automático
- Recibe `InventoryMovementCreated` → genera asiento de costo
- Emite `InvoiceIssued` → SIAT

---

> Contabilidad es el "cerebro financiero" — destino final de toda operación del ERP.