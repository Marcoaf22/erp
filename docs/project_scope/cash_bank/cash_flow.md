# Cash Flow Report

## Flujo de Caja

Reporte de movimientos de dineroreal (no contable — basado en cobros y pagos reales).

## Estructura del Reporte

```
Fecha: [periodo]
Moneda: [BOB/USD/EUR]
Saldo Inicial: [monto]
─────────────────────────────────────────
ENTRADAS:
  + Cobros de ventas    [monto]
  + Cobros de clientes  [monto]
  + Transferencias       [monto]
  + Otros ingresos      [monto]
  ─────────────────────
  TOTAL ENTRADAS        [suma]

SALIDAS:
  - Pagos a proveedores [monto]
  - Pagos de gastos     [monto]
  - Transferencias      [monto]
  - IT/IVA/RC-IVA       [monto]
  - Otros egresos       [monto]
  ─────────────────────
  TOTAL SALIDAS         [suma]

SALDO FINAL:           [inicial + entradas - salidas]
```

## Categorización

### Entradas por categoría

| Código | Descripción | Fuente |
|--------|-------------|--------|
| `SALES_CASH` | Cobros en efectivo de ventas | CashMovement + paymentMethod=CASH |
| `SALES_CARD` | Cobros con tarjeta | BankMovement from POS terminal |
| `SALES_TRANSFER` | Cobros por transferencia | BankMovement DEPOSIT from customer |
| `CLIENT_COLLECTION` | Recuperación de cartera | CashMovement CLIENT_CREDIT |
| `OTHER_IN` | Otros ingresos | Manual categorization |

### Salidas por categoría

| Código | Descripción | Fuente |
|--------|-------------|--------|
| `SUPPLIER_PAY` | Pagos a proveedores | BankMovement WITHDRAWAL |
| `EXPENSE` | Gastos menores | CashMovement EXPENSE |
| `PAYROLL` | Nómina | BankMovement + payroll module |
| `TAX_PAY` | Pagos de impuestos | BankMovement to tax authority |
| `TRANSFER_OUT` | Transferencias salientes | BankMovement TRANSFER_OUT |
| `OTHER_OUT` | Otros egresos | Manual categorization |

## Períodos de Reporte

| Tipo | Descripción |
|------|-------------|
| `DAILY` | Un día |
| `WEEKLY` | Semana corrida |
| `MONTHLY` | Mes calendario |
| `CUSTOM` | Rango de fechas |

## Filtros

- `branchId` — por sucursal
- `cashBoxId` — por caja específica
- `bankAccountId` — por cuenta bancaria
- `currency` — por moneda
- `category` — por tipo de movimiento

## Formato de Salida

### Pantalla (UI)

```
┌─────────────────────────────────────────────┐
│ FLUJO DE CAJA — Mayo 2026                  │
├─────────────────────────────────────────────┤
│ Saldo inicial:         10,000.00 BOB        │
├─────────────────────────────────────────────┤
│ ENTRADAS                                      │
│   Efectivo:            25,000.00              │
│   Tarjeta:            12,500.00              │
│   Transferencias:      8,000.00              │
│   ──────────────────────────────             │
│   Total entradas:      45,500.00             │
├─────────────────────────────────────────────┤
│ SALIDAS                                       │
│   Proveedores:        20,000.00              │
│   Gastos:              5,500.00              │
│   Impuestos:           3,750.00              │
│   ──────────────────────────────             │
│   Total salidas:      29,250.00              │
├─────────────────────────────────────────────┤
│ SALDO FINAL:         26,250.00 BOB           │
└─────────────────────────────────────────────┘
```

### Exportación

- **CSV**: para Excel
- **PDF**: reporte formal
- **JSON**: para integración

## Integración Contable

El flujo de caja se reconciled con los libros contables:

```
Entrada (Cobro)           → BankJournalEntry DEBE
Salida (Pago)             → BankJournalEntry HABER

Diferencia no explicada   → Pendiente de conciliar
```

## Estados de Reconciliación

| Estado | Significado |
|--------|-------------|
| `RECONCILED` | El movimiento tiene contraparte contable |
| `UNRECONCILED` | Movimiento sin contraparte aún |
| `DISPUTED` | Hay diferencia entre caja y banco |

## Implementación

```typescript
interface CashFlowReport {
  period: { start: Date; end: Date };
  currency: Currency;
  openingBalance: bigint;
  closingBalance: bigint;
  entries: CashFlowEntry[];
  byCategory: CashFlowCategory[];
}

interface CashFlowEntry {
  date: Date;
  type: 'IN' | 'OUT';
  category: string;
  description: string;
  amount: bigint;
  reference: string;  // Sale ID, Payment ID, etc.
  reconciledWith?: string;  // JournalEntry ID
}
```

## Reporte de Flujo por Caja

Cada caja genera su propio flujo:

```typescript
// Por caja individual
interface CashBoxFlow {
  cashBoxId: string;
  openingFloat: bigint;      // floatAmount al inicio
  totalSalesCash: bigint;    // SALE movements
  totalExpenses: bigint;     // EXPENSE movements
  replenishCount: number;
  closingCount: bigint;      // Efectivo contado al cierre
  expectedBalance: bigint;   // openingFloat + sales - expenses
  difference: bigint;        // closingCount - expectedBalance
}
```