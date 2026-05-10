# Domain Events — Contratos de Eventos

Documento único y centralizado para todos los eventos cross-módulo del ERP.

## Estrategia de Eventos: Non-Blocking con DLQ

### Principio

Todos los eventos del sistema son **non-blocking**. El publisher no espera confirmación de los subscribers.

```
[Publisher] → publica evento → continua
               ↓
         [Event Bus]
           ↓        ↓
    [Subscriber A] [Subscriber B] [Subscriber C]
         ↓              ↓               ↓
    Si falla → DLQ   Si falla → DLQ  Si falla → DLQ
```

### Por qué non-blocking

| Tipo de módulo | Rol | Comportamiento |
|----------------|-----|----------------|
| Inventario | Fuente de verdad | Nunca retrocede |
| Ventas | Fuente de verdad | Nunca retrocede |
| Compras | Fuente de verdad | Nunca retrocede |
| Contabilidad | Derived | Recibe y procesa; si falla, va a DLQ |
| SIAT | External | Retry async; si falla, va a DLQ |

### Dead Letter Queue (DLQ)

Eventos fallidos se guardan en `DeadLetterEvent { event, error, attempts, createdAt }`.

- Retry automático: 3 intentos con exponential backoff (1s, 2s, 4s)
- Después de 3 fallos: permanently en DLQ
- Verificación diaria por ops
- Replay manual disponible
- **Alerta si > 10 eventos en DLQ**

### Regla de Oro

> El movimiento de inventario SIEMPRE se registra. La contabilidad puede esperar y reconciliarse después.

---

## Inventario → Contabilidad

### InventoryMovementCreated

**Cuando**: Se registra un movimiento de stock (entrada, salida, transferencia, ajuste).

**Payload**:
```typescript
{
  eventId: string           // UUID v7
  eventType: 'INVENTORY_MOVEMENT'
  timestamp: Date
  tenantId: string
  movement: {
    id: string
    type: 'IN' | 'OUT' | 'TRANSFER' | 'ADJUSTMENT'
    productId: string
    quantity: bigint         // escala 1_000_000
    warehouseFromId?: string
    warehouseToId?: string
    reason?: string
    referenceType?: 'SALE' | 'PURCHASE' | 'TRANSFER' | 'MANUAL'
    referenceId?: string
  }
}
```

**Subscribers**:
- Contabilidad → genera asiento de Costo de Ventas (cuando type = OUT)

**Failure Handling**:
- Non-blocking: el movimiento se registra siempre
- Si Contabilidad falla: evento va a DLQ
- Alerta: "Movimiento stock sin asiento contable"
- Reconciliación manual disponible

---

## Ventas → Contabilidad

### SaleCompleted

**Cuando**: Se confirma una venta en POS.

**Payload**:
```typescript
{
  eventId: string
  eventType: 'SALE_COMPLETED'
  timestamp: Date
  tenantId: string
  sale: {
    id: string
    branchId: string
    userId: string
    customerId?: string
    lines: Array<{
      productId: string
      quantity: bigint
      unitPrice: bigint
      discount: bigint
      taxBase: bigint
      taxes: {
        iva: bigint
        it: bigint
        ice: bigint
      }
    }>
    subtotal: bigint
    totalTaxes: bigint
    total: bigint
    currency: 'BOB' | 'USD' | 'EUR'
    exchangeRate?: bigint
    paymentMethods: Array<{
      method: string
      amount: bigint
    }>
  }
}
```

**Subscribers**:
- Contabilidad → genera asiento de venta
- Inventario → descuenta stock
- SIAT → emite factura electrónica

**Failure Handling**:
- Non-blocking: la venta se confirma siempre
- Si cualquier subscriber falla: evento va a DLQ
- Alerta específica por subscriber

---

### SIAT Integration

El envío a impuestos.gob.bo es **non-blocking** con retry.

**Flujo**:
1. SaleCompleted publica evento
2. SIAT subscriber recibe y envía a impuestos.gob.bo
3. Si falla: retry 3 veces con backoff
4. Después de 3 fallos: DLQ
5. Cuando SIAT aprueba: publica `InvoiceIssued`

### InvoiceIssued

**Cuando**: Factura fue firmada y aceptada por SIAT.

**Payload**:
```typescript
{
  eventId: string
  eventType: 'INVOICE_ISSUED'
  timestamp: Date
  tenantId: string
  invoice: {
    id: string
    cuf: string
    number: string
    nitCustomer: string
    customerName: string
    date: Date
    subtotal: bigint
    iva: bigint
    it: bigint
    total: bigint
    siatStatus: 'APPROVED' | 'REJECTED'
    qrCode: string
  }
}
```

**Subscribers**:
- Contabilidad → asiento contable (solo si APPROVED)
- Cliente → notificación de factura

---

## Eventos Secundarios

| Evento | Publisher | Subscribers | Descripción |
|--------|-----------|-------------|-------------|
| `PurchaseCompleted` | Compras | Contabilidad | Factura de proveedor validada |
| `GoodsReceiptCompleted` | Compras | Inventario | Mercadería recibida |
| `InventoryTransferCompleted` | Inventario | Contabilidad | Transferencia entre almacenes |
| `KitSaleCompleted` | Ventas | Inventario, Contabilidad | Venta de kit con descomposición |
| `CreditNoteCreated` | Ventas | Contabilidad, SIAT | Anulación de factura |
| `PaymentReceived` | Cash/Bank | Contabilidad | Pago recibido de cliente |
| `LoyaltyPointsEarned` | Ventas | — | Puntos ganados por compra |
| `LoyaltyPointsRedeemed` | Ventas | — | Puntos canjeados |
| `ExchangeRateUpdated` | Admin | Ventas, Contabilidad | Nueva tasa de cambio |

---

## Eventos con Payload Completo

### KitSaleCompleted

**Cuando**: Se vende un kit y se descuenta stock de componentes.

**Payload**:
```typescript
{
  eventId: string           // UUID v7
  eventType: 'KIT_SALE_COMPLETED'
  timestamp: Date
  tenantId: string
  kit: {
    id: string              // sale ID
    kitProductId: string
    kitName: string
    kitPrice: bigint        // precio total del kit
  }
  components: Array<{
    productId: string
    productName: string
    quantity: bigint        // cantidad vendida del kit
    componentQuantity: bigint // cantidad de cada componente
    costPerUnit: bigint     // costo del componente
    totalCost: bigint        // costo total de este componente
  }>
  totalCOGS: bigint          // suma de todos los costos
  kittingAccount: string    // cuenta contable de kit
  cogsAccount: string       // cuenta de costo de mercadería
}
```

**Subscribers**:
- Inventario → confirma decremento de stock de componentes
- Contabilidad → genera asiento desglosado:
  - DEBE: Costo Mercadería Vendida (por cada componente)
  - HABER: Inventario (por cada componente)

**Atomicidad**: El decremento de stock y el asiento contable ocurren en una transacción. Si el asiento falla, el stock se revierte (rollback).

---

### InventoryTransferCompleted

**Cuando**: Se confirma recepción de una transferencia entre almacenes.

**Payload**:
```typescript
{
  eventId: string
  eventType: 'INVENTORY_TRANSFER_COMPLETED'
  timestamp: Date
  tenantId: string
  transfer: {
    id: string
    fromWarehouseId: string
    toWarehouseId: string
    fromBranchId: string
    toBranchId: string
    status: 'COMPLETED' | 'CANCELLED'
  }
  movements: Array<{
    productId: string
    quantity: bigint
  }>
  sentByUserId: string
  receivedByUserId: string
}
```

**Subscribers**:
- Contabilidad → asiento de transferencia (si cross-branch)
- Inventario → actualiza saldos

---

### LoyaltyPointsEarned

**Cuando**: Cliente gana puntos por una compra.

**Payload**:
```typescript
{
  eventId: string
  eventType: 'LOYALTY_POINTS_EARNED'
  timestamp: Date
  tenantId: string
  customerId: string
  saleId: string
  pointsEarned: number
  totalPoints: number       // balance actualizado
  expiresAt: Date           // fecha de expiración de puntos
}
```

---

### LoyaltyPointsRedeemed

**Cuando**: Cliente canjea puntos por descuento o producto.

**Payload**:
```typescript
{
  eventId: string
  eventType: 'LOYALTY_POINTS_REDEEMED'
  timestamp: Date
  tenantId: string
  customerId: string
  redemptionId: string
  pointsUsed: number
  discountAmount: bigint    // valor del descuento en BOB
  remainingPoints: number
}
```

---

### PurchaseCompleted

**Cuando**: Factura de proveedor es validada y aprobada.

**Payload**:
```typescript
{
  eventId: string
  eventType: 'PURCHASE_COMPLETED'
  timestamp: Date
  tenantId: string
  purchase: {
    id: string
    supplierId: string
    supplierName: string
    nit: string
    date: Date
    subtotal: bigint
    iva: bigint
    it: bigint
    total: bigint
    currency: 'BOB' | 'USD' | 'EUR'
    isRCIVA: boolean        // si tiene retención RC-IVA
    rcivaAmount?: bigint
    purchaseInvoiceNumber: string
  }
}
```

**Subscribers**:
- Contabilidad → genera asiento de compra
- Inventario → actualiza stock (si aplica)
- Supplier → actualiza saldo

---

## Implementación

```typescript
// Ejemplo de publisher
@Injectable()
class InventoryService {
  constructor(private eventBus: EventBus) {}

  async moveStock(data: MovementData) {
    const movement = await this.prisma.stockMovement.create({ data });
    await this.eventBus.publish(InventoryMovementCreated, {
      eventId: uuidv7(),     // UUID v7, no ULID
      eventType: 'INVENTORY_MOVEMENT',
      timestamp: new Date(),
      tenantId: data.tenantId,
      movement
    });
    // Non-blocking: continuamos sin esperar subscribers
  }
}
```

**Importante**: Usar siempre `uuidv7()` para `eventId`. No usar ULID.

---

## Reglas de Implementación

1. **UUID v7** para todos los eventId
2. **Non-blocking** por defecto — el publisher nunca espera
3. **DLQ** para eventos fallidos después de 3 retries
4. **Alertas** cuando DLQ tiene > 10 eventos pendientes
5. **Atomicidad Kits**: KitSaleCompleted incluye rollback de stock si falla contabilidad