# Domain Events — Contratos de Eventos

Documento único y centralizado para todos los eventos cross-módulo del ERP.

## Principio

Un evento es una señal que un módulo emite cuando algo pasa. Los suscriptores escuchan y reaccionan.

```
[Módulo] → PUBLISHER → [Evento] → SUBSCRIBER → [Reacción]
```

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

**Retry Policy**:
- 3 intentos con exponential backoff (1s, 2s, 4s)
- Dead letter queue después de 3 fallos
- Alerta a ADMIN

**Failure Handling**:
- Si Contabilidad falla: el movimiento de inventario se registra igual (no blocking)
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

**Integridad**:
- Transacción atómica: si falla cualquier subscriber, la venta retrocede

---

## Ventas → SIAT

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

## Contabilidad → Notificaciones

### PeriodClosed

**Cuando**: Un periodo contable es cerrado.

**Payload**:
```typescript
{
  eventId: string
  eventType: 'PERIOD_CLOSED'
  tenantId: string
  period: { year: number; month: number }
  closedBy: string
}
```

---

## Eventos Secundarios

| Evento | Publisher | Subscribers | Descripción |
|--------|-----------|-------------|-------------|
| `CreditNoteCreated` | Ventas | Contabilidad, SIAT | Anulación de factura |
| `InventoryTransferCompleted` | Inventario | Contabilidad | Transferencia entre almacenes |
| `PaymentReceived` | Cash/Bank | Contabilidad | Pago recibido de cliente |
| `ExchangeRateUpdated` | Admin | Ventas, Contabilidad | Nueva tasa de cambio |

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
      eventId: ulid(),
      eventType: 'INVENTORY_MOVEMENT',
      timestamp: new Date(),
      tenantId: data.tenantId,
      movement
    });
  }
}
```

## Dead Letter Queue

Eventos fallidos se guardan en `DeadLetterEvent { event, error, attempts, createdAt }`.

- Verificación diaria por ops
- Replay manual disponible
- Alerta si > 10 eventos en DLQ