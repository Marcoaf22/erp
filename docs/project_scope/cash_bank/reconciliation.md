# Conciliación Bancaria

## Proceso

Comparar:
1. Movimientos registrados en nuestro sistema (`BankMovement`)
2. Extracto bancario oficial

## BankReconciliation

- `bankAccountId`
- `period` — mes/año
- `statementBalance` — saldo según extracto
- `ourBalance` — saldo según nuestros registros
- `difference` — diferencia
- `matchedItems` — movimientos emparejados
- `unmatchedItems` — pendientes de explicar
- `status` — DRAFT, COMPLETED

## Pasos

1. Importar extracto (CSV/OFX) o capturar manual
2. Sistema propone matches por fecha + monto
3. Operador confirma o crea nuevos movimientos
4. Al finalizar: `status = COMPLETED`

## Matching Automático

```
Extracto: Depósito 1000 BOB - 2026-05-10
Nuestro: BankMovement DEPOSIT 1000 BOB - 2026-05-10

→ Auto-match
```

Si hay diferencia:
- Cheque depositado no cobrado
- Comisión no registrada
- Error de captura

## Estados

| Estado | Descripción |
|--------|-------------|
| `DRAFT` | En proceso |
| `COMPLETED` | Conciliado |
| `DISPUTED` | Diferencias no resueltas |