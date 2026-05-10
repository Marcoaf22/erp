# Libro IVA — Cuenta Corriente

Documento que rige el registro del IVA Débito y Crédito por periodo fiscal en Bolivia.

## Propósito

El Libro IVA Cuenta Corriente es un registro chronológico que permite a la autoridad tributaria (SIN) verificar el crédito/débito de IVA de cada contribuyente por periodo (generalmente mensual).

## Estructura

Cada registro representa una transacción que afecta el IVA:

| Campo | Tipo | Descripción |
|-------|------|-------------|
| `id` | UUID v7 | Identificador |
| `tenantId` | String | Tenant |
| `periodYear` | Int | Año del periodo |
| `periodMonth` | Int | Mes del periodo (1-12) |
| `date` | Date | Fecha de la transacción |
| `type` | Enum | `SALE` (IVA débito) o `PURCHASE` (IVA crédito) |
| `documentType` | Enum | `INVOICE`, `CREDIT_NOTE`, `DEBIT_NOTE` |
| `documentNumber` | String | Número de documento |
| `nit` | String | NIT del emisor/receptor según tipo |
| `customerName` | String | Nombre o razón social |
| `invoiceAmount` | BigInt | Monto total de la factura (escala 1_000_000) |
| `taxBase` | BigInt | Base imponible (sin IVA) |
| `ivaAmount` | BigInt | Monto de IVA (13%) |
| `itAmount` | BigInt | Monto de IT (3%) — si aplica |
| `iceAmount` | BigInt | Monto de ICE — si aplica |
| `status` | Enum | `PENDING`, `VALIDATED`, `FILED` |
| `siatDocumentId` | String | Referencia al documento SIAT |
| `createdAt` | Date | Timestamp |

## Estados

| Estado | Descripción |
|--------|-------------|
| `PENDING` | Registrado, pendiente de validación SIAT |
| `VALIDATED` | Validado contra documento SIAT |
| `FILED` | Enviado a impuestos.gob.bo |

## Flujo de Generación

El libro se alimenta de dos fuentes:

```
Libro Ventas (IVA Débitos)    →  Filter: documentType = 'INVOICE', type = 'SALE'
Libro Compras (IVA Créditos)   →  Filter: documentType = 'INVOICE', type = 'PURCHASE'
                                + Credit Notes que reversan débitos
```

### Cálculo del Saldo

```
Saldo IVA = Σ IVA Débito (ventas) - Σ IVA Crédito (compras)
```

### Documentos que afectan el libro

| Documento | IVA Débito | IVA Crédito | Notas |
|-----------|------------|-------------|-------|
| Factura de Venta | ✅ | — | Aumenta saldo |
| Nota de Crédito Venta | Reversa | — | Disminuye saldo previo |
| Factura de Compra | — | ✅ | Disminuye saldo |
| Nota de Crédito Compra | — | Reversa | Aumenta saldo |

## Periodicidad

El libro se genera por periodo mensual:
- Periodo: `{year}-{month}`
- Cierre: último día del mes siguiente (para presentar DJ)

## Declaración Jurada (DJ)

El libro alimenta la DJ IVA mensual:
- Total IVA Débito del periodo
- Total IVA Crédito del periodo
- Saldo = Débito - Crédito
- Si saldo > 0 → pago a SIN
- Si saldo < 0 → crédito fiscal para siguiente periodo

## Integración con Subdiarios

Este libro NO es un subdiario independiente — es una **vista/materialized view** sobre los subdiarios de Compras y Ventas, filtrado por transacciones con IVA.

```
subdiarios/
├── JournalEntry          -- Principal (sin filtro IVA)
├── PurchaseJournalEntry  -- Fuente IVA Crédito
├── SaleJournalEntry      -- Fuente IVA Débito
└── [Libro IVA]           -- VIEW sobre PurchaseJournalEntry + SaleJournalEntry
                            filter: taxAmount > 0 (solo docs con IVA)
```

## Envío a Impuestos.gob.bo

Formato según normativa SIAT paraLibro deIVA:
- Archivo CSV o XML con estructura especificada
- periodicidad: mensual, antes del vencimiento
- Validación de rango de fechas y totales

## Casos de Uso

### 1. Registro de factura de venta

```typescript
// Al confirmar InvoiceIssued (SIAT APPROVED)
await libroIVAService.register({
  periodYear: 2026,
  periodMonth: 5,
  type: 'SALE',
  documentType: 'INVOICE',
  documentNumber: 'F001-000001',
  nit: '12345678-9',
  customerName: 'Cliente SA',
  invoiceAmount: 1130000000n,  // 1130 BOB en BigInt
  taxBase: 1000000000n,         // 1000 BOB
  ivaAmount: 130000000n,      // 130 BOB
  status: 'VALIDATED'
});
```

### 2. Nota de crédito que revierte IVA

```typescript
// Al crear CreditNote para factura previa
await libroIVAService.registerCreditNote({
  originalDocumentId: 'invoice-uuid',
  creditNoteNumber: 'NC001-000001',
  ivaAmount: 130000000n,  // reversa el IVA
  type: 'SALE',            // revierte débito
  reason: 'Devolución de mercadería'
});
```

## Validaciones

- NIT debe ser válido (8 dígitos + dígito verificador)
- Fecha debe estar dentro del periodo
- IVA calculado debe ser 13% del taxBase (con tolerancia de 1B)
- No duplicar documentos (same number + nit + period = error)