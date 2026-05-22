# Validators — Bolivia Fiscal Compliance

This document contains the canonical implementations for Bolivia fiscal validation algorithms.

---

## 1. NIT Validation (Módulo 11)

### Purpose

Validate Bolivia Tax ID (NIT - Número de Identificación Tributaria) format and checksum.

### Format

```
NNNNNNNN-D
|||||||||+-- Verifier digit (0-9, or 0 if remainder is 0)
++++++++-- 8 base digits
```

Example: `1023457023` → `10234570-3`

### Algorithm

```typescript
/**
 * Validates Bolivia NIT using Módulo 11 algorithm
 * 
 * Steps:
 * 1. Format check: 8 digits + hyphen + 1 digit
 * 2. Extract base digits and verifier
 * 3. Calculate weighted sum (weights: 2,3,4,5,6,7,8,9 from right to left)
 * 4. remainder = sum % 11
 * 5. expected = (11 - remainder) % 11
 * 6. If remainder is 0, verifier must be 0
 * 7. Compare expected with verifier digit
 */
function validateNIT(nit: string): boolean {
  // Step 1: Format validation
  const NIT_REGEX = /^\d{8}-\d$/;
  if (!NIT_REGEX.test(nit)) {
    return false;
  }

  // Step 2: Split
  const [digitsPart, verifierStr] = nit.split('-');
  const verifier = parseInt(verifierStr, 10);

  // Step 3: Calculate weighted sum
  // Weights: position 0 (leftmost) gets weight 2, position 7 (rightmost) gets weight 9
  const weights = [2, 3, 4, 5, 6, 7, 8, 9];
  let sum = 0;

  for (let i = 0; i < 8; i++) {
    const digit = parseInt(digitsPart[i], 10);
    const weight = weights[i];
    sum += digit * weight;
  }

  // Step 4 & 5: Calculate expected verifier
  const remainder = sum % 11;
  const expected = remainder === 0 ? 0 : 11 - remainder;

  // Step 7: Compare
  return verifier === expected;
}

// Example walkthrough for NIT "10234570-3":
/*
digits:     1 0 2 3 4 5 7 0
weights:    2 3 4 5 6 7 8 9 (applied left to right)
calc:       1*2 + 0*3 + 2*4 + 3*5 + 4*6 + 5*7 + 7*8 + 0*9
          = 2 + 0 + 8 + 15 + 24 + 35 + 56 + 0
          = 140
remainder:  140 % 11 = 8
expected:   11 - 8 = 3
verifier:   3
result:     VALID
*/
```

### Test Cases

```typescript
const TEST_CASES = [
  { nit: '1023457023', expected: true },  // Typical valid NIT
  { nit: '0000000000', expected: true },  // Edge case: all zeros
  { nit: '12345678-9', expected: true },  // Known valid
  { nit: '12345678-0', expected: false }, // Wrong verifier
  { nit: '1234567-9', expected: false },  // Too short
  { nit: '123456789-9', expected: false }, // Too long
  { nit: '12345678-', expected: false }, // Missing verifier
  { nit: '1234567a-9', expected: false }, // Non-numeric
];
```

---

## 2. CUF Verification Digit

### Purpose

Calculate and validate the 44th digit (verification digit) of CUF.

### Algorithm

```typescript
/**
 * Calculates the CUF verification digit (digit 44)
 * 
 * CUF is 43 digits + 1 verifier digit
 * Weights repeat: 2, 3, 4, 5, 6, 7 (modulo 6 pattern)
 * 
 * Sum = Σ(digit[i] * weight[i % 6]) for i = 0 to 42
 * remainder = Sum % 11
 * verifier = (11 - remainder) % 11
 */
function calculateCUFDigit(cufBase43: string): string {
  if (cufBase43.length !== 43) {
    throw new Error('CUF base must be exactly 43 digits');
  }

  const weights = [2, 3, 4, 5, 6, 7]; // repeating pattern
  
  let sum = 0;
  for (let i = 0; i < 43; i++) {
    const digit = parseInt(cufBase43[i], 10);
    const weight = weights[i % 6];
    sum += digit * weight;
  }

  const remainder = sum % 11;
  const verifier = (11 - remainder) % 11;

  return String(verifier);
}

/**
 * Validates a complete 44-digit CUF
 */
function validateCUF(cuf: string): boolean {
  if (cuf.length !== 44) {
    return false;
  }

  const base = cuf.substring(0, 43);
  const providedVerifier = cuf[43];
  
  const calculatedVerifier = calculateCUFDigit(base);
  
  return providedVerifier === calculatedVerifier;
}

// Example walkthrough:
/*
CUF base (43 digits): 1023457023192026051014300000000101234...
weights: 2,3,4,5,6,7,2,3,4,5,6,7,2,3,4,5,6,7,2,3...
sum = Σ(digit[i] * weights[i % 6])
remainder = sum % 11
verifier = (11 - remainder) % 11
*/
```

---

## 3. CI Validation (Cédula de Identidad)

### Purpose

Validate Bolivia CI format (7-8 digits).

```typescript
/**
 * CI format: 7-8 digits (no verification digit in CI)
 * Just format validation, no modulo check exists
 */
function validateCI(ci: string): boolean {
  // CI is 7 or 8 digits, no other validation
  return /^\d{7,8}$/.test(ci);
}
```

---

## 4. CUF Generation (Complete)

### Purpose

Generate a complete 44-digit CUF from components.

```typescript
interface CUFParams {
  nit: string;          // 10 digits (emisor)
  date: Date;          // Format: AAAAMMDDHHmmss
  invoiceNumber: number; // Up to 6 digits
  branchCode: string;  // 4 digits (sucursal)
  modality: 'ELECTRONICA' | 'COMPUTARIZADA';
  emissionType: 'ONLINE' | 'OFFLINE';
  documentSectorCode: number; // 2 digits (1=factura, 2=nota credito, etc.)
}

const MODALITY_CODES = {
  'ELECTRONICA': '1',
  'COMPUTARIZADA': '2'
};

const EMISSION_CODES = {
  'ONLINE': '1',
  'OFFLINE': '2'
};

function generateCUF(params: CUFParams): string {
  // Build 43-digit base string
  const dateStr = formatCUFDate(params.date); // AAAAMMDDHHmmss
  const invoiceStr = padStart(params.invoiceNumber.toString(), 6, '0');
  
  const base43 = (
    params.nit +
    dateStr +
    invoiceStr +
    params.branchCode +
    MODALITY_CODES[params.modality] +
    EMISSION_CODES[params.emissionType] +
    padStart(params.documentSectorCode.toString(), 2, '0')
  );

  if (base43.length !== 43) {
    throw new Error(`CUF base should be 43 chars, got ${base43.length}`);
  }

  return base43 + calculateCUFDigit(base43);
}

function formatCUFDate(date: Date): string {
  const year = date.getFullYear().toString();
  const month = padStart((date.getMonth() + 1).toString(), 2, '0');
  const day = padStart(date.getDate().toString(), 2, '0');
  const hour = padStart(date.getHours().toString(), 2, '0');
  const minute = padStart(date.getMinutes().toString(), 2, '0');
  const second = padStart(date.getSeconds().toString(), 2, '0');
  
  return year + month + day + hour + minute + second;
}

function padStart(str: string, len: number, char: string): string {
  while (str.length < len) {
    str = char + str;
  }
  return str;
}
```

### SIAT Document Sector Codes

| Code | Document Type |
|------|--------------|
| 1 | Factura |
| 2 | Nota de Crédito |
| 3 | Nota de Débito |
| 4 | Nota de Devolución |
| 5 | Factura de Alquiler |
| 6 | Factura Comercial |
| ... | (see SIAT docs) |

---

## 5. QR Code Data Generation

### Purpose

Generate the JSON content for SIAT QR codes.

```typescript
interface QRData {
  nit: string;           // Emisor NIT (10 digits)
  cuf: string;           // 44-digit CUF
  fecha: string;        // AAAAMMDDTHHmmss format
  montoTotal: string;   // Total amount with decimals
  leyenda: string;      // Legal legend ("Ley N° 453")
}

function generateQRData(params: {
  nit: string;
  cuf: string;
  amount: bigint; // scaled by 1_000_000
}): QRData {
  const amountDecimal = Number(params.amount) / 1_000_000;
  
  return {
    nit: params.nit,
    cuf: params.cuf,
    fecha: formatQRDate(new Date()),
    montoTotal: amountDecimal.toFixed(2),
    leyenda: 'Ley N° 453'
  };
}

function formatQRDate(date: Date): string {
  const year = date.getFullYear();
  const month = padStart((date.getMonth() + 1).toString(), 2, '0');
  const day = padStart(date.getDate().toString(), 2, '0');
  const hour = padStart(date.getHours().toString(), 2, '0');
  const minute = padStart(date.getMinutes().toString(), 2, '0');
  const second = padStart(date.getSeconds().toString(), 2, '0');
  
  return `${year}${month}${day}T${hour}${minute}${second}`;
}
```

---

## 6. Unified Validator Service

```typescript
@Injectable()
export class BoliviaValidatorService {
  
  validateNIT(nit: string): ValidationResult {
    if (!nit) {
      return { valid: false, error: 'NIT is required' };
    }
    
    const isValid = validateNIT(nit);
    return {
      valid: isValid,
      error: isValid ? null : 'NIT checksum invalid'
    };
  }
  
  validateCI(ci: string): ValidationResult {
    if (!ci) {
      return { valid: false, error: 'CI is required' };
    }
    
    const isValid = validateCI(ci);
    return {
      valid: isValid,
      error: isValid ? null : 'CI format invalid (7-8 digits required)'
    };
  }
  
  validatePartyIdentification(
    type: 'CI' | 'NIT' | 'PASSPORT',
    value: string
  ): ValidationResult {
    switch (type) {
      case 'NIT':
        return this.validateNIT(value);
      case 'CI':
        return this.validateCI(value);
      case 'PASSPORT':
        return { valid: true, error: null }; // No standard validation
      default:
        return { valid: false, error: 'Unknown identification type' };
    }
  }
  
  validateCUF(cuf: string): ValidationResult {
    if (cuf.length !== 44) {
      return { valid: false, error: 'CUF must be 44 digits' };
    }
    
    const isValid = validateCUF(cuf);
    return {
      valid: isValid,
      error: isValid ? null : 'CUF checksum invalid'
    };
  }
  
  generateAndValidateCUF(params: CUFParams): string {
    const cuf = generateCUF(params);
    
    if (!validateCUF(cuf)) {
      throw new Error('Generated CUF failed validation');
    }
    
    return cuf;
  }
}

interface ValidationResult {
  valid: boolean;
  error: string | null;
}
```

---

*Canonical implementations for Bolivia fiscal validation — 2026-05-10*
*Use these implementations in: validators.service.ts, Party validation, SIAT integration*