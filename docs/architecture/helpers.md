# Helpers — BigInt & Decimal para Dinero

## Regla del Proyecto

> Todo valor monetario en base de datos usa **BigInt** con factor de escala **1_000_000**.

Esto significa:
- `1000000` = 1.00 BOB
- `1500000` = 1.50 BOB
- `100000` = 0.10 BOB

**No usar `number`, `float`, ni `decimal` de JavaScript para dinero persisted.**

---

## Por qué BigInt

| Problema con `number` | Solución con BigInt |
|----------------------|---------------------|
| `0.1 + 0.2 !== 0.3` | Operaciones enteras exactas |
| Precision loss en >2^53 | Hasta 15 dígitos exactos |
| Rounding errors en cálculos | Sin errores de redondeo |

---

## Helper: MonetaryAmount

```typescript
// Factor de escala del proyecto
const SCALE = 1_000_000n;

interface MonetaryAmount {
  value: bigint;  // siempre en micro-unidades
  currency: 'BOB' | 'USD' | 'EUR';
}

/**
 * Crear MonetaryAmount desde número o string
 * @example toMonetary(150.50) → { value: 150500000n, currency: 'BOB' }
 */
function toMonetary(amount: number | string, currency: Currency = 'BOB'): MonetaryAmount {
  const parsed = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (!Number.isFinite(parsed)) throw new Error('Invalid amount');
  return {
    value: BigInt(Math.round(parsed * 1_000_000)),
    currency,
  };
}

/**
 * Crear MonetaryAmount desde BigInt (sin conversión)
 * @example fromBigint(150500000n) → { value: 150500000n, currency: 'BOB' }
 */
function fromBigint(value: bigint, currency: Currency = 'BOB'): MonetaryAmount {
  return { value, currency };
}

/**
 * Convertir a string legible
 * @example formatMonetary({ value: 150500000n, currency: 'BOB' }) → '150.50 BOB'
 */
function formatMonetary(amount: MonetaryAmount): string {
  const intPart = amount.value / SCALE;
  const fracPart = Math.abs(Number(amount.value % SCALE));
  const formatted = (fracPart / 100).toFixed(2).padStart(2, '0');
  return `${intPart}.${formatted} ${amount.currency}`;
}

/**
 * Convertir a number (solo para display, NO para cálculos)
 * @deprecated Usar formatMonetary() para display
 */
function toNumber(amount: MonetaryAmount): number {
  return Number(amount.value) / Number(SCALE);
}

/**
 * Sumar MonetaryAmounts (misma moneda)
 */
function add(a: MonetaryAmount, b: MonetaryAmount): MonetaryAmount {
  if (a.currency !== b.currency) throw new Error('Currency mismatch');
  return { value: a.value + b.value, currency: a.currency };
}

/**
 * Restar MonetaryAmounts (misma moneda)
 */
function subtract(a: MonetaryAmount, b: MonetaryAmount): MonetaryAmount {
  if (a.currency !== b.currency) throw new Error('Currency mismatch');
  return { value: a.value - b.value, currency: a.currency };
}

/**
 * Multiplicar MonetaryAmount por factor (ej: 1.13 para IVA)
 * @example multiply({ value: 100000000n, currency: 'BOB' }, 1.13) → { value: 113000000n, currency: 'BOB' }
 */
function multiply(amount: MonetaryAmount, factor: number): MonetaryAmount {
  if (!Number.isFinite(factor)) throw new Error('Invalid factor');
  // Convertir factor a entero evitando floating-point: 1.13 → 1130
  const factorInt = Math.round(factor * 1000);
  const result = (amount.value * BigInt(factorInt)) / 1000n;
  return { value: result, currency: amount.currency };
}

/**
 * Dividir MonetaryAmount (ej: prorrateo)
 */
function divide(amount: MonetaryAmount, divisor: number): MonetaryAmount {
  if (divisor === 0) throw new Error('Division by zero');
  const result = (BigInt(amount.value) * SCALE) / BigInt(Math.round(divisor * 1000));
  return { value: result, currency: amount.currency };
}
```

---

## Decimal para UI (no persistence)

Para display en frontend, usar `Intl.NumberFormat`:

```typescript
// Bolivia locale
const formatter = new Intl.NumberFormat('es-BO', {
  style: 'currency',
  currency: 'BOB',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

// Input del usuario: string → BigInt
function parseUserInput(input: string): bigint {
  // "150.50" → 150500000n
  const cleaned = input.replace(/[^\d.]/g, '');
  const [int, dec] = cleaned.split('.');
  const padded = dec ? dec.padEnd(6, '0').slice(0, 6) : '000000';
  return BigInt(int + padded);
}
```

---

## Prisma Schema — BigInt para dinero

```prisma
model CashBox {
  floatAmount  BigInt  @default(0)  // micro-units
  currency     String  @default("BOB")
}

model BankAccount {
  balance      BigInt  @default(0)  // micro-units
  currency     String  @default("BOB")
}

model CashMovement {
  amount       BigInt  // siempre positivo, tipo define dirección
  currency     String
}

model BankMovement {
  amount       BigInt  // positivo = ingreso, negativo = egreso
  currency     String
}
```

---

## Validación de Entrada

```typescript
// Validar que un valor es BigInt válido (no fractional)
function isValidMonetaryValue(value: bigint): boolean {
  return value % 1n === 0n;  // No fractional part
}

// Verificar que amount es múltiplo de 1 (最小 unidad)
function isValidScale(value: bigint): boolean {
  return value % 1000000n === 0n;  // exacto a 6 decimales
}
```

---

## Errores Comunes

| Error | Corrección |
|-------|------------|
| `amount: number` en Prisma | Cambiar a `amount: BigInt` |
| `Math.random() * price` | Usar `toMonetary()` antes |
| Comparar `amount > 100` | Comparar `amount > 100000000n` |
| `parseFloat(userInput)` | Usar `parseUserInput()` |
| `toFixed(2)` en BigInt | Usar `formatMonetary()` |