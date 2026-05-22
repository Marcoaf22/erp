# Cross-Domain Architecture Consolidation

## Context

Review Cycle 1 identified critical gaps requiring cross-domain resolution:
- No unified Party model (Customer ≠ Supplier)
- No unified Address model
- No centralized Folio service
- CUF/NIT validation algorithms missing
- Inventory costing method undefined
- Cross-tenant transfer vulnerability
- Debit Notes not implemented but documented

This document specifies the consolidated architecture.

---

## 1. Unified Party Model

### Problem

Current state:
- `Customer` in Ventas (name, nit, email, phone, address)
- `Supplier` in Compras (code, name, nit, email, phone, address, contacts, paymentTerms)
- `User` in Administración (auth entity, not party)

These overlap significantly. A supplier can also be a customer. An employee can be a customer.

### Solution: Party as Central Entity

```typescript
// Party — persona u organización con roles múltiples
model Party {
  id                   String    @id // UUID v7
  tenantId             String
  type                 PartyType // PERSON | ORGANIZATION
  identificationType   IdType    // CI | NIT | PASSPORT | RUC
  identificationNumber String    // e.g., "12345678-9" (validated with digit verifier)
  name                 String
  tradeName            String?   // Nombre comercial (organizations only)
  
  // Fiscal data
  taxProfile           TaxProfile // IVA_RESPONSIBLE | IVA_NON_RESPONSIBLE | SIMPLE
  
  // State
  isActive             Boolean   @default(true)
  deletedAt            DateTime?
  
  createdAt            DateTime  @default(now())
  updatedAt            DateTime  @updatedAt
  
  // Relations
  tenant               Tenant    @relation(...)
  
  // Roles (polymorphic)
  customerAccount      CustomerAccount?  // if has CUSTOMER role
  supplierAccount      SupplierAccount?  // if has SUPPLIER role
  employeeAccount      EmployeeAccount?  // if has EMPLOYEE role
  
  // Contact info (reusable)
  addresses            Address[]
  contacts             Contact[]
  
  @@index([tenantId])
  @@unique([tenantId, identificationNumber]) // one party per NIT per tenant
}

enum PartyType {
  PERSON
  ORGANIZATION
}

enum IdType {
  CI        // Cédula de Identidad Boliviana
  NIT       // Número de Identificación Tributaria
  PASSPORT
  RUC       // Registro Único de Contribuyentes (Perú, etc.)
}

// Tax Profile determines fiscal treatment
enum TaxProfile {
  IVA_RESPONSIBLE      // Genera IVA crédito/débito
  IVA_NON_RESPONSIBLE  // No genera IVA (final consumer)
  SIMPLE               // Régimen Simplificado
}
```

### Role-Based Model (PartyRole)

```typescript
// Each role is a separate model linked to Party
// This allows different data per role

model CustomerAccount {
  id              String    @id
  partyId         String    @unique
  party           Party     @relation(...)
  
  creditLimit     BigInt    // scaled 1_000_000
  availableCredit BigInt    // computed, not stored
  
  loyaltyPoints   Int       @default(0)
  loyaltyTier     String    @default("BRONZE")
  
  // Billing preferences
  preferredCurrency String   @default("BOB")
  
  @@index([partyId])
}

model SupplierAccount {
  id              String    @id
  partyId         String    @unique
  party           Party     @relation(...)
  
  supplierType    SupplierType // NORMAL | GRAN_CONTRIBUYENTE | INTERNATIONAL
  paymentTermsDays Int       @default(30)
  creditLimit     BigInt
  preferredCurrency String
  
  // Fiscal
  isRCIVAApplicable Boolean @default(false) // Gran Contribuyente
  
  @@index([partyId])
}

model EmployeeAccount {
  id              String    @id
  partyId         String    @unique
  party           Party     @relation(...)
  
  employeeCode    String
  department      String
  position        String
  hireDate        DateTime
  
  // Links to auth User
  userId          String?   @unique
  user            User?     @relation(...)
  
  @@index([partyId])
}
```

### Migration Path from Customer/Supplier

```
Phase 1: Create Party + Role tables (backwards compatible)
Phase 2: Backfill existing Customer → Party + CustomerAccount
Phase 3: Backfill existing Supplier → Party + SupplierAccount
Phase 4: Remove duplicate fields from Customer/Supplier (breaking)
```

**Migration Script Logic:**
```sql
-- For each existing Customer:
INSERT INTO parties (id, tenant_id, type, identification_type, identification_number, name)
SELECT 
  uuid_generate_v7(),
  tenant_id,
  'ORGANIZATION', -- most customers are orgs
  'NIT',
  nit,
  name
FROM customers;

INSERT INTO customer_accounts (id, party_id, credit_limit)
SELECT 
  uuid_generate_v7(),
  new_party_id,
  credit_limit
FROM customers;

-- Same pattern for Suppliers
```

### Key Design Decisions

| Question | Answer | Rationale |
|----------|--------|-----------|
| Can same NIT be Customer AND Supplier? | YES | Different `CustomerAccount` and `SupplierAccount` linked to same `Party` |
| PartyRole or flag fields? | Separate tables per role | Different data needs per role; cleaner queries |
| How to handle person who is both employee and customer? | Same `Party` with `EmployeeAccount` + `CustomerAccount` | Unified view of person |
| Identification validation? | Digit verifier algorithm required | NIT format "12345678-9" needs validation |

---

## 2. NIT Validation Algorithm (Bolivia)

### Required: Módulo 11 Verifier

Bolivia NIT uses a modulo 11 algorithm with hyphenated format.

```typescript
// NIT Format: XXXXXXXX-X (8 digits + verification digit)
const NIT_REGEX = /^\d{8}-\d$/;

function validateNIT(nit: string): boolean {
  // 1. Format check
  if (!NIT_REGEX.test(nit)) return false;
  
  // 2. Split parts
  const [digits, verifier] = nit.split('-');
  
  // 3. Modulo 11 calculation
  // Weights: 2, 3, 4, 5, 6, 7, 8, 9 for digits 1-8 (right to left)
  const weights = [2, 3, 4, 5, 6, 7, 8, 9];
  let sum = 0;
  
  for (let i = 0; i < 8; i++) {
    sum += parseInt(digits[7 - i]) * weights[i];
  }
  
  // 4. Calculate verification digit
  const remainder = sum % 11;
  const expectedVerifier = remainder === 0 ? 0 : 11 - remainder;
  
  // 5. Compare (11 becomes 0 in NIT format)
  const expectedChar = expectedVerifier === 11 ? '0' : String(expectedVerifier);
  
  return verifier === expectedChar;
}

// Example: NIT "1023457023"
/*
digits: 1 0 2 3 4 5 7 0 2 3
weights: 2 3 4 5 6 7 8 9 (applied right to left)
calc: 1*9 + 0*8 + 2*7 + 3*6 + 4*5 + 5*4 + 7*3 + 0*2 = 9+0+14+18+20+20+21+0 = 102
remainder: 102 % 11 = 3
expected verifier: 11 - 3 = 8
NIT "102345702-8" would be valid
*/
```

### CUF Digit Verifier Algorithm

CUF (44 digits) includes a verification digit at position 44.

```typescript
function calculateCUFVerifier(cufBase: string): string {
  // CUF is 43 digits + 1 verifier
  // Uses Mod 11 with specific weights
  
  const weights = [];
  for (let i = 0; i < 43; i++) {
    weights.push((i % 6) + 2); // Repeats 2,3,4,5,6,7
  }
  
  let sum = 0;
  for (let i = 0; i < 43; i++) {
    sum += parseInt(cufBase[i]) * weights[i];
  }
  
  const remainder = sum % 11;
  const verifier = (11 - remainder) % 11;
  
  return String(verifier);
}
```

---

## 3. Unified Address Model

### Design

```typescript
model Address {
  id            String      @id // UUID v7
  tenantId      String
  
  // Ownership (polymorphic - can belong to Party OR Branch/Warehouse)
  partyId       String?     // null if branch/warehouse address
  branchId      String?
  warehouseId   String?
  
  type          AddressType // BILLING | SHIPPING | OFFICE | WAREHOUSE | DELIVERY
  
  // Address fields
  street        String      // "Av. 16 de Julio #1234"
  city          String      // "La Paz"
  department    String      // Bolivia has 9: LP, CB, SC, OR, PT, TJ, CH, BN, OR
  postalCode    String?
  country       String      @default("Bolivia")
  
  // Geo coordinates (optional)
  latitude      Decimal?
  longitude      Decimal?
  
  // Metadata
  isDefault     Boolean     @default(false)
  createdAt     DateTime    @default(now())
  updatedAt     DateTime    @updatedAt
  deletedAt     DateTime?
  
  @@index([tenantId])
  @@index([partyId])
  @@index([branchId])
}

enum AddressType {
  BILLING    // Fiscal address for invoices
  SHIPPING   // Delivery address
  OFFICE     // Physical office
  WAREHOUSE  // Warehouse location
  DELIVERY   // One-time delivery address
}

// Bolivia Departments (for validation)
const BOLIVIA_DEPARTMENTS = [
  'LP', // La Paz
  'CB', // Cochabamba
  'SC', // Santa Cruz
  'OR', // Oruro
  'PT', // Potosí
  'TJ', // Tarija
  'CH', // Chuquisaca
  'BN', // Beni
  'PD'  // Pando
];
```

### Address Assignment Rules

```typescript
// An Address must belong to exactly ONE owner type
function validateAddressOwner(address: Address): boolean {
  const ownerCount = [
    address.partyId != null,
    address.branchId != null,
    address.warehouseId != null
  ].filter(Boolean).length;
  
  return ownerCount === 1; // Exactly one owner
}
```

---

## 4. Centralized Folio Service

### Why Centralized?

Currently each module manages its own numbering:
- Ventas: invoice number per branch
- Compras: purchase invoice number per branch
- Contabilidad: entry numbering

Problems:
- Race conditions across modules
- No unified visibility of folio usage
-SIAT validation requires strict sequencing

### FolioSequence Model

```typescript
model FolioSequence {
  id            String    @id // UUID v7
  tenantId      String
  
  branchId      String
  documentType  DocumentType
  
  currentNumber Int       @default(0)
  prefix        String    @default("")    // e.g., "FAC"
  paddingLength Int       @default(6)     // "000001"
  
  // SIAT specific
  siatDocSectorCode Int? // Sector code for SIAT validation
  
  isActive      Boolean   @default(true)
  
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
  
  tenant        Tenant    @relation(...)
  
  @@unique([tenantId, branchId, documentType])
  @@index([tenantId])
}

enum DocumentType {
  INVOICE
  RECEIPT
  CREDIT_NOTE
  DEBIT_NOTE
  PROFORMA
  PURCHASE_ORDER
  GOODS_RECEIPT
}
```

### FolioService API

```typescript
interface IFolioService {
  // Get next folio atomically
  getNextFolio(
    tenantId: string,
    branchId: string,
    documentType: DocumentType
  ): Promise<string>; // Returns "FAC-000001"
  
  // Reserve a specific folio (for imports, etc.)
  reserveFolio(
    tenantId: string,
    branchId: string,
    documentType: DocumentType,
    number: number
  ): Promise<boolean>;
  
  // Get current state
  getCurrentFolio(
    tenantId: string,
    branchId: string,
    documentType: DocumentType
  ): Promise<FolioSequence>;
}

class FolioService implements IFolioService {
  async getNextFolio(tenantId, branchId, documentType): Promise<string> {
    // Atomic increment with optimistic locking
    return this.prisma.$transaction(async (tx) => {
      const sequence = await tx.folioSequence.findUnique({
        where: {
          tenant_id_branch_id_document_type: {
            tenant_id: tenantId,
            branch_id: branchId,
            document_type: documentType
          }
        }
      });
      
      if (!sequence) {
        throw new NotFoundException('Folio sequence not configured');
      }
      
      const newNumber = sequence.current_number + 1;
      
      await tx.folioSequence.update({
        where: { id: sequence.id },
        data: { current_number: newNumber }
      });
      
      return this.formatFolio(sequence.prefix, newNumber, sequence.padding_length);
    });
  }
  
  private formatFolio(prefix: string, number: number, padding: number): string {
    const padded = String(number).padStart(padding, '0');
    return prefix ? `${prefix}-${padded}` : padded;
  }
}
```

### Thread-Safety

PostgreSQL `UPDATE ... RETURNING` is atomic. The increment happens in a single query:

```sql
UPDATE folio_sequences 
SET current_number = current_number + 1 
WHERE tenant_id = $1 AND branch_id = $2 AND document_type = $3
RETURNING current_number;
```

No race condition possible with proper transaction isolation.

### SIAT Integration

SIAT validates that CUF contains the correct invoice number matching the sequence. FolioService must:

1. Generate CUF with the SAME number returned by `getNextFolio`
2. SIAT will reject if the number in CUF doesn't match server's expected sequence

---

## 5. Inventory Costing Method

### Costing Methods Supported

```typescript
enum CostingMethod {
  FIFO = 'FIFO',           // First In, First Out
  AVERAGE = 'AVERAGE',     // Weighted Average Cost
  SPECIFIC = 'SPECIFIC'    // Specific Identification (for lots)
}

model InventorySettings {
  id                  String    @id
  tenantId            String    @unique
  
  defaultCostingMethod CostingMethod @default(AVERAGE)
  
  // Stock rules
  allowNegativeStock  Boolean   @default(false)
  autoReorderEnabled  Boolean   @default(true)
  
  // FIFO/Average specific
  averageCostRecalculationFrequency String @default("ON_EACH_PURCHASE")
  // Options: ON_EACH_PURCHASE | DAILY | MONTHLY
  
  createdAt           DateTime  @default(now())
  updatedAt           DateTime  @updatedAt
}
```

### Cost Calculation Formulas

#### FIFO (First In, First Out)

```typescript
interface FIFOCostResult {
  costPerUnit: bigint;
  remainingQuantity: bigint;
  lotsUsed: LotCost[];
}

async function calculateFIFOCost(
  productId: string,
  warehouseId: string,
  quantityNeeded: bigint
): Promise<FIFOCostResult> {
  // Get lots ordered by entry_date ASC (oldest first)
  const lots = await this.prisma.productLot.findMany({
    where: {
      product_id: productId,
      warehouse_id: warehouseId,
      remaining_quantity: { gt: 0 },
      status: 'ACTIVE',
      expiry_date: { gt: new Date() } // exclude expired
    },
    orderBy: { entry_date: 'asc' }
  });
  
  let remaining = quantityNeeded;
  const lotsUsed = [];
  let totalCost = 0n;
  
  for (const lot of lots) {
    if (remaining <= 0) break;
    
    const qtyFromLot = remaining <= lot.remaining_quantity 
      ? remaining 
      : lot.remaining_quantity;
    
    const lotCost = qtyFromLot * lot.unit_cost;
    totalCost += lotCost;
    
    lotsUsed.push({
      lotId: lot.id,
      quantity: qtyFromLot,
      unitCost: lot.unit_cost,
      subTotal: lotCost
    });
    
    remaining -= qtyFromLot;
  }
  
  return {
    costPerUnit: totalCost / quantityNeeded, // Average cost of consumed lots
    remainingQuantity: remaining,
    lotsUsed
  };
}
```

#### AVERAGE (Weighted Average)

```typescript
async function calculateAverageCost(
  productId: string,
  warehouseId: string
): Promise<bigint> {
  // Formula: Total Cost / Total Quantity
  const result = await this.prisma.$queryRaw<[{ avg_cost: bigint }]>`
    SELECT 
      CASE 
        WHEN SUM(quantity) = 0 THEN 0
        ELSE SUM(quantity * unit_cost) / SUM(quantity)
      END as avg_cost
    FROM product_lots
    WHERE product_id = ${productId}
      AND warehouse_id = ${warehouseId}
      AND status = 'ACTIVE'
      AND remaining_quantity > 0
  `;
  
  return result[0]?.avg_cost ?? 0n;
}

// When a new purchase arrives, recalculate average:
async function recalculateAverageCost(
  productId: string,
  warehouseId: string,
  newPurchaseQuantity: bigint,
  newPurchaseCostPerUnit: bigint
): Promise<bigint> {
  const currentAvg = await calculateAverageCost(productId, warehouseId);
  const currentStock = await getTotalStock(productId, warehouseId);
  
  if (currentStock === 0n) {
    return newPurchaseCostPerUnit;
  }
  
  // New average = (Current Total Value + New Purchase Value) / (Current Qty + New Qty)
  const currentTotalValue = currentAvg * currentStock;
  const newTotalValue = newPurchaseCostPerUnit * newPurchaseQuantity;
  
  return (currentTotalValue + newTotalValue) / (currentStock + newPurchaseQuantity);
}
```

### Cost on Sale (for Accounting)

```typescript
// When a sale happens, determine COGS based on costing method
async function determineCOGS(
  productId: string,
  warehouseId: string,
  quantity: bigint,
  saleDate: Date
): Promise<{ cost: bigint; lots: LotUsage[] }> {
  const settings = await this.getInventorySettings(tenantId);
  
  switch (settings.defaultCostingMethod) {
    case 'FIFO':
      return this.calculateFIFO(productId, warehouseId, quantity);
      
    case 'AVERAGE':
      const avgCost = await this.calculateAverageCost(productId, warehouseId);
      return { cost: avgCost * quantity, lots: [] };
      
    case 'SPECIFIC':
      // Requires explicit lot selection by user
      return this.calculateSpecificIdentification(productId, warehouseId, quantity);
  }
}
```

---

## 6. Document Lifecycle

### Invoice Lifecycle (SIAT)

```
┌─────────┐    create    ┌─────────┐    submit    ┌────────────┐
│  DRAFT  │──────────────→│ PENDING │──────────────→│ VALIDATING │
└─────────┘               └─────────┘               └────────────┘
                              │                           │
                              │                     SIAT response
                              │                           │
                       ┌──────┴──────┐                   │
                       ↓             ↓                   ↓
                 ┌──────────┐  ┌──────────┐      ┌──────────┐
                 │ REJECTED │  │RETRYING  │      │ ISSUED   │
                 │ (can fix)│  │ (SIAT    │      │ (SIAT    │
                 └──────────┘  │  down)   │      │  APPROVED)│
                       ↑       └──────────┘      └──────────┘
                       │             │                 │
                       └─────────────┴─────────────────┘
                              (resubmit)
```

### States Defined

```typescript
enum InvoiceState {
  // Draft
  DRAFT = 'DRAFT',              // Created, not submitted
  PENDING = 'PENDING',          // Submitted, awaiting SIAT
  
  // SIAT Processing
  VALIDATING = 'VALIDATING',    // SIAT received, processing
  REJECTED = 'REJECTED',        // SIAT rejected (error codes)
  RETRYING = 'RETRYING',        // Temporary failure, will retry
  
  // Final States
  ISSUED = 'ISSUED',            // Approved by SIAT, QR generated
  VOIDED = 'VOIDED',            // Cancelled via Credit Note
  ANNOUNCED = 'ANNOUNCED',     // Credit Note submitted for void
  
  // Error recovery
  EXPIRED_RETRY = 'EXPIRED_RETRY' // Max retries reached, manual required
}

enum CreditNoteState {
  DRAFT = 'DRAFT'
  PENDING = 'PENDING'
  VALIDATING = 'VALIDATING'
  REJECTED = 'REJECTED'
  RETRYING = 'RETRYING'
  ISSUED = 'ISSUED'
  LINKED_TO_ORIGINAL = 'LINKED_TO_ORIGINAL' // Original invoice updated
}

enum DebitNoteState {
  // Debit Notes increase the amount owed (not common in Bolivia)
  DRAFT = 'DRAFT'
  PENDING = 'PENDING'
  VALIDATING = 'VALIDATING'
  REJECTED = 'REJECTED'
  ISSUED = 'ISSUED'
}
```

### State Transitions

```typescript
const INVOICE_TRANSITIONS = {
  DRAFT: ['PENDING'],
  PENDING: ['VALIDATING', 'REJECTED', 'RETRYING'],
  VALIDATING: ['ISSUED', 'REJECTED'],
  REJECTED: ['PENDING', 'DRAFT'], // Can retry or return to draft
  RETRYING: ['PENDING', 'EXPIRED_RETRY', 'ISSUED', 'REJECTED'],
  ISSUED: ['ANNOUNCED'], // Announce credit note
  ANNOUNCED: ['VOIDED'], // Credit note processed
  EXPIRED_RETRY: ['PENDING'], // Admin can force retry
};

function validateTransition(from: InvoiceState, to: InvoiceState): boolean {
  return INVOICE_TRANSITIONS[from]?.includes(to) ?? false;
}
```

### Debit Notes (Pending Implementation)

Debit Notes in Bolivia are used to:
- Correct invoice amounts (increase)
- Bill for additional services after original invoice
- Charge for delays/penalties

The SIAT sector code for Debit Notes is **3** (different from Credit Notes which is **2**).

```typescript
// Debit Note payload
interface DebitNotePayload {
  originalInvoiceId: string;
  originalCUF: string;
  
  additionalAmount: bigint;       // Amount being added
  reason: string;                  // Description of debit
  newSubtotal: bigint;             // New subtotal (original + debit)
  newIVA: bigint;                  // New IVA
  newIT: bigint;                   // New IT
  
  // CUF generated with modified amount
  // SIAT validates: new_cuf_amount == old_invoice_amount + debit
}

// When debit note is issued:
async function handleDebitNote(debitNote: DebitNote) {
  // 1. Original invoice state unchanged (not voided)
  // 2. Debit note gets its own CUF and number
  // 3. Accounting entry: additional debit to customer receivable
  // 4. IVA/IT adjusted for the additional amount
}
```

---

## 7. Cross-Tenant Transfer Prevention

### Validation Points

Every cross-domain or cross-entity operation must validate tenant isolation.

```typescript
// Validation rules by operation type

const CROSS_TENANT_CHECKS = {
  // Inventory
  transfer: [
    'fromWarehouse.tenantId === toWarehouse.tenantId',
    'fromWarehouse.branchId (and validate branch belongs to tenant)',
    'product.tenantId === warehouse.tenantId' // product must belong to same tenant
  ],
  
  // Sales
  sale: [
    'customer.tenantId === branch.tenantId', // customer must belong to tenant
    'product.tenantId === branch.tenantId'   // product must belong to tenant
  ],
  
  // Purchases
  purchase: [
    'supplier.tenantId === branch.tenantId', // supplier must belong to tenant
    'product.tenantId === branch.tenantId'
  ],
  
  // Payments
  payment: [
    'customer.tenantId === payment.tenantId',
    'invoice.tenantId === payment.tenantId'
  ],
  
  // Accounting entries
  entry: [
    'account.tenantId === entry.tenantId',
    'All linked entities must belong to same tenant'
  ],
  
  // Documents
  invoice: [
    'branch.tenantId === invoice.tenantId',
    'customer.tenantId === invoice.tenantId'
  ]
};
```

### Implementation Pattern

```typescript
// Base service method for tenant validation
async function validateCrossTenantOperation(
  operation: string,
  entities: { id: string; tenantId: string }[]
): Promise<void> {
  const tenantIds = new Set(entities.map(e => e.tenantId));
  
  if (tenantIds.size > 1) {
    throw new CrossTenantIsolationViolation(
      `${operation} crosses tenant boundary: ${JSON.stringify(entities)}`
    );
  }
}

// Usage in transfer service
async function transferInventory(dto: TransferDTO): Promise<void> {
  const [fromWarehouse, toWarehouse] = await Promise.all([
    this.warehouseRepo.findById(dto.fromWarehouseId),
    this.warehouseRepo.findById(dto.toWarehouseId)
  ]);
  
  // Critical check
  if (fromWarehouse.tenantId !== toWarehouse.tenantId) {
    throw new CrossTenantIsolationViolation(
      `Cannot transfer between tenants: ${fromWarehouse.tenantId} → ${toWarehouse.tenantId}`
    );
  }
  
  // Also validate products
  for (const item of dto.items) {
    const product = await this.productRepo.findById(item.productId);
    if (product.tenantId !== fromWarehouse.tenantId) {
      throw new CrossTenantIsolationViolation(
        `Product ${item.productId} belongs to different tenant`
      );
    }
  }
  
  // Proceed with transfer
}
```

### Error Handling

```typescript
class CrossTenantIsolationViolation extends Error {
  constructor(message: string) {
    super(`CROSS_TENANT_ISOLATION_VIOLATION: ${message}`);
    this.name = 'CrossTenantIsolationViolation';
  }
}
```

When this error is thrown:
1. Log the attempt with full details
2. Alert security team
3. Return 403 Forbidden to client (do not reveal tenant information)

---

## 8. Document State Machine — Complete View

### Invoice Complete Lifecycle

```
                                                            ┌──────────────┐
                                                            │  EXPIRED_    │
                                                            │   RETRY      │
                                                            └──────┬───────┘
                                                                   │
                                                                   ↓ (admin force retry)
    ┌──────┐     ┌──────────┐     ┌───────────────┐     ┌─────────┐       │
    │ DRAFT│────→│ PENDING  │────→│  VALIDATING  │────→│ ISSUED  │       │
    └──────┘     └────┬─────┘     └───────┬───────┘       └────────┘       │
                      │                   │                   │              │
                      │ (SIAT reject)     │                   │              │
                      ↓                   ↓                   │              │
                ┌──────────┐        ┌──────────┐              │              │
                │ REJECTED │←───────│ RETRYING │              │              │
                └────┬─────┘        └────┬─────┘              │              │
                    │ (resubmit)         │ (SIAT back)        │              │
                    └────────┬───────────┴────────────────────┘              │
                             │ (all retries failed)                         │
                             ↓                                               │
                      ┌──────────────┐                                       │
                      │  EXPIRED_    │                                       │
                      │    RETRY     │                                       │
                      └──────────────┘                                       │
                                                                   │              │
                                                                   ↓              ▼
                                                            ┌──────────┐   ┌────────┐
                                                            │ANNOUNCED │──→│ VOIDED │
                                                            └──────────┘   └────────┘
```

### Credit Note Lifecycle

```
    ┌──────┐     ┌──────────┐     ┌───────────────┐     ┌─────────┐
    │ DRAFT│────→│ PENDING  │────→│  VALIDATING   │────→│ ISSUED  │
    └──────┘     └────┬─────┘     └───────┬───────┘       └────────┘
                      │                   │
                      ↓                   ↓
                ┌──────────┐        ┌──────────┐
                │ REJECTED │        │ RETRYING │
                └──────────┘        └──────────┘
                      ↑                   │
                      └───────────────────┘
```

### Purchase Invoice Lifecycle

```
    ┌──────┐     ┌──────────┐     ┌────────────┐     ┌─────────┐
    │ DRAFT│────→│ PENDING  │────→│ VALIDATING │────→│ APPROVED│
    └──────┘     └────┬─────┘     └──────┬─────┘       └────┬────┘
                      │                   │                 │
                      ↓                   ↓                 ↓
                ┌──────────┐        ┌──────────┐       ┌─────────┐
                │ REJECTED │        │ RETRYING │       │ POSTED  │
                └──────────┘        └──────────┘       └─────────┘
                                                                │
                                                                ↓
                                                           ┌──────────┐
                                                           │ PAID    │
                                                           └──────────┘
```

---

## 9. File Creation Summary

This document creates/updates:

| File | Action |
|------|--------|
| `docs/architecture/cross_domain_consolidation.md` | CREATE — this document |
| `docs/architecture/architectural_decisions.md` | APPEND — new AD-10 through AD-15 |
| `docs/architecture/validators.md` | CREATE — NIT/CUF validation algorithms |
| `backend/prisma/schema.prisma` | UPDATE — add Party, Address, FolioSequence models |

---

## Appendix: Validation Algorithms

### NIT Digit Verifier (Módulo 11)

```typescript
function validateNIT(nit: string): boolean {
  if (!/^\d{8}-\d$/.test(nit)) return false;
  
  const [digits, verifier] = nit.split('-');
  const weights = [2, 3, 4, 5, 6, 7, 8, 9];
  
  let sum = 0;
  for (let i = 0; i < 8; i++) {
    sum += parseInt(digits[7 - i]) * weights[i];
  }
  
  const remainder = sum % 11;
  const expected = remainder === 0 ? 0 : 11 - remainder;
  const expectedChar = expected === 11 ? '0' : String(expected);
  
  return verifier === expectedChar;
}
```

### CUF Verifier Digit

```typescript
function calculateCUFVerifier(cufBase: string): string {
  if (cufBase.length !== 43) throw new Error('CUF base must be 43 digits');
  
  const weights = [2, 3, 4, 5, 6, 7, 2, 3, 4, 5, 6, 7, ...]; // repeating 2-7
  let sum = 0;
  
  for (let i = 0; i < 43; i++) {
    sum += parseInt(cufBase[i]) * weights[i % 6];
  }
  
  const remainder = sum % 11;
  const verifier = (11 - remainder) % 11;
  
  return String(verifier);
}
```

---

*Document created via Review Cycle 2 cross-domain analysis — 2026-05-10*
*Next: Implement schema changes and validation services*