# Cash & Bank

Módulo de gestión de efectivo, bancos y reconciliación.

## Estructura

| Documento | Descripción |
|-----------|-------------|
| [index](./index.md) | Este archivo — resumen del módulo |
| [cash_boxes.md](./cash_boxes.md) | Cajas, movimientos |
| [bank_accounts.md](./bank_accounts.md) | Cuentas bancarias |
| [reconciliation.md](./reconciliation.md) | Conciliación bancaria + formato CSV/OFX |
| [payment_methods.md](./payment_methods.md) | Métodos de pago |
| [cash_flow.md](./cash_flow.md) | Reporte de flujo de caja |

## Dominio

- **Owner**: Cash/Bank Module
- **Scope**: CashBox, BankAccount, Movement, Reconciliation

## Integración

- `CashMovement` genera línea en `contabilidad/subdiarios.md` (Libro Caja)
- `BankMovement` genera línea en `contabilidad/subdiarios.md` (Libro Bancos)

---

> Cash/Bank es el módulo de dinero físico y bancario.