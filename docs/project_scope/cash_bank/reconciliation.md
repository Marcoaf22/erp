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

---

## Formato de Extracto Bancario

El sistema soporta importación de extractos en formatos **CSV** y **OFX/QFX**.

### CSV — Formato Estándar

Columnas requeridas (orden flexible):

```csv
Fecha,Descripción,Referencia,Monto,Tipo
2026-05-01,DEPOSITO EFECTIVO,TRX-001,1500.00,DEPOSIT
2026-05-02,PAGO CHEQUE 1234,CHK-1234,-5000.00,WITHDRAWAL
2026-05-03,TRANSFERENCIA RECIBIDA,TF-555,12000.00,DEPOSIT
```

| Campo | Tipo | Formato |
|-------|------|---------|
| `Fecha` | Date | `YYYY-MM-DD` |
| `Descripción` | String | Texto libre del banco |
| `Referencia` | String | Número de transacción/comprobante |
| `Monto` | Decimal | Positivo = ingreso, Negativo = egreso |
| `Tipo` | Enum | `DEPOSIT`, `WITHDRAWAL`, `TRANSFER_IN`, `TRANSFER_OUT`, `FEE`, `INTEREST` |

### CSV — Formato BCP (Banco de Crédito)

```csv
Fecha,Numero,Concepto,Monto,Saldo
01/05/2026,001234,DEPOSITO,1500.00,101500.00
02/05/2026,001235,CHEQUE 5678,-5000.00,96500.00
```

Mapeo configurable por banco.

### OFX/QFX — Formato Financiero Estándar

```
OFXHEADER:100
DATA:OFXSGML
VERSION:102
<OFX>BANKTRANLIST>
  <DTSTART>20260501000000</DTSTART>
  <DTEND>20260531000000</DTEND>
  <STMTTRN>
    <TRNTYP>DEBIT</TRNTYP>
    <DTPOSTED>20260501</DTPOSTED>
    <TRNAMT>-5000.00</TRNAMT>
    <NAME>Pago Factura 123</NAME>
    <FITID>TRX-001</FITID>
  </STMTTRN>
  <STMTTRN>
    <TRNTYP>CREDIT</TRNTYP>
    <DTPOSTED>20260502</DTPOSTED>
    <TRNAMT>12000.00</TRNAMT>
    <NAME>Deposito Efectivo</NAME>
    <FITID>TRX-002</FITID>
  </STMTTRN>
</OFX>BANKTRANLIST>
<BANKTRANLIST>
```

### Mapeo OFX → BankMovement

| Campo OFX | Campo interno | Notas |
|-----------|---------------|-------|
| `DTPOSTED` | `bankDate` | Formato YYYYMMDD o YYYYMMDDHHMMSS |
| `TRNAMT` | `amount` | Positivo = DEPOSIT, Negativo = WITHDRAWAL |
| `TRNTYP` | `type` | CREDIT→DEPOSIT, DEBIT→WITHDRAWAL |
| `NAME` | `description` | Memo del banco |
| `FITID` | `reference` | ID único de transacción |

### Importación Programática

```typescript
interface BankStatementImport {
  bankAccountId: string;
  format: 'CSV' | 'OFX' | 'QFX';
  rawData: string;        // CSV content or OFX XML
  columnMapping?: CSVColumnMapping;  // only for CSV if non-standard
  parseDateFormat?: string;  // e.g., 'DD/MM/YYYY' for BCP format
}

interface CSVColumnMapping {
  date: number;      // column index
  description: number;
  reference: number;
  amount: number;
  type?: number;     // if type column exists
}
```

### Validación al Importar

1. **Moneda**: Verificar que la moneda del extracto coincida con `bankAccount.currency`
2. **Duplicados**: No importar si `reference` ya existe en `BankMovement` para esta cuenta
3. **Rango de fechas**: Verificar coherencia (extracto de mayo no puede tener movimientos de marzo)
4. **Balance inicial**: Comparar con `bankAccount.balance` actual