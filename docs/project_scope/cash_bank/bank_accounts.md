# Cuentas Bancarias (Bank Accounts)

## BankAccount

- `branchId` — sucursal (opcional)
- `bankName` — nombre del banco
- `accountNumber` — número de cuenta
- `accountType` — CORRIENTE, AHORRO
- `currency` — BOB, USD, EUR
- `isActive`

## BankMovement

Movimientos bancarios:

| Tipo | Descripción |
|------|-------------|
| `DEPOSIT` | Depósito |
| `WITHDRAWAL` | Retiro |
| `TRANSFER_IN` | Transferencia recibida |
| `TRANSFER_OUT` | Transferencia enviada |
| `FEE` | Comisión bancaria |
| `INTEREST` | Interés acreditado |

## Campos

- `bankAccountId`
- `type`
- `amount` (BigInt)
- `reference` — comprobante externo
- `description`
- `bankDate` — fecha según extracto
- `createdAt`

## Transferencias

- Entre cuentas del mismo tenant
- Entre tenants (no — prohibido por multi-tenancy)

## Integración Contable

Cada `BankMovement` genera líneas en:
- `contabilidad/BankJournalEntry`
- `contabilidad/JournalEntry` principal