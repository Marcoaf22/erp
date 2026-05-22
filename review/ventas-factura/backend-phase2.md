# Phase 2: Backend Specialist — Cross-Review

**Reviewer**: backend  
**Date**: 2026-05-10  
**Scope**: All Phase 1 agent findings cross-validated against backend code
**Topic**: ventas-factura

---

## Puntos de Acuerdo con Otros Agentes

### Accounting Specialist ✅
- **Dos eventos vs un solo evento con discriminator**: Estoy de acuerdo en que un solo `SaleCompleted` con `invoiceType` discriminator es mejor que dos eventos separados. Reduce la complejidad del event bus y la cardinalidad de suscriptores.
- **Umbral 30% para alertas**: Sí, tiene sentido como umbral operativo. Lo implementaré como config.
- **SaleJournalEntry vs CashJournalEntry**: El accounting specialist tiene razón en que son naturalezas diferentes. Pero desde la perspectiva de backend, son dos tablas de subdiario diferentes.

### ERP Specialist ✅
- **Un solo `SaleCompleted` con `invoiceType` discriminator**: Totalmente de acuerdo. Un solo evento con discriminator es más mantenible.
- **Upgrade post-venta viable**: Sí, una `Sale` en estado DRAFT puede actualizarse a CONFIRMED si se cumplen las validaciones.
- **Contabilidad con cuenta diferenciada**: Sí, `invoiceType` determina qué cuenta contable se usa en el asiento.

### ERP Auditor ⚠️
- **CRÍTICO — Bolivia NO permite "ventas sin factura"**: Esto es lo más importante de todo el cross-review. Cambia fundamentalmente el diseño de API. No existe "venta sin factura" como estado final. Lo que parece eso es: contingencia, movimiento interno, o nota de crédito.
- **No hay umbral mínimo**: Correcto. Una venta en Bolivia SIEMPRE necesita documentación fiscal desde el punto de vista legal. La "venta sin factura" del POS es realmente una venta POS que aún no se sincronizó con SIAT, no un tipo de venta sin invoice.

### Frontend ⚠️
- **Toggle prominente**: Entiendo la necesidad de UX, pero el toggle no puede cambiar el tipo de invoice DESPUÉS de que se creó. El `invoiceType` se define al momento de crear la venta, no después.
- **Validación en cliente**: Sí, antes de enviar al servidor.
- **Conversión post-venta limitada**: De acuerdo — si la venta ya está CONFIRMED, el invoiceType no puede cambiar.

### DB Architect ✅
- **Entidad `Sale` con `invoiceType` (INVOICE, POS, INTERNAL)**: Estoy de acuerdo con los tres valores. Pero necesito aclarar INTERNAL:
  - `INVOICE` = facturación SIAT estándar
  - `POS` = venta de mostrador con validación POS offline
  - `INTERNAL` = movimiento interno (no es una "venta sin factura", es un ajuste entre almacenes o consumo interno)
- **Dual journal**: Sí, `SaleJournalEntry` para el asiento principal y luego subdiarios según corresponda.
- **Constraints SQL**: El discriminador debe ser un enum con CHECK constraint.

---

## Puntos de Desacuerdo

### ERP Specialist sobre "upgrade post-venta"
**Desacuerdo parcial**: El ERP Specialist dice que una venta POS puede "subirse" a factura completa. Mi postura:
- Si es `POS` → Solo puede convertirse a `VOIDED` + nueva `INVOICE` (credit note flow)
- No hay "upgrade" directo porque el invoiceType cambia la naturaleza contable
- Lo que el usuario percibe como "upgrade" es en realidad: anulación + nueva factura

### Frontend sobre el "toggle prominente"
**Desacuerdo**: Un toggle para cambiar entre POS y FACTURA en el POS mismo no tiene sentido. El tipo de venta se elige UNA VEZ al inicio del proceso de venta. No es algo que se togglee durante la venta. El POS es POS, el escritorio es INVOICE.

---

## Cómo Afectan los Hallazgos de Auditoría mi Diseño de API

### Cambio fundamental: No existe "POST /sales" genérico

Si en Bolivia no hay "ventas sin factura", entonces:

**ANTES (mi diseño Phase 1)**:
```
POST /sales → Create Sale (invoiceType opcional, default DRAFT)
              ↓
         [client-side toggle "Facturar" / "Sin Facturar"]
              ↓
PATCH /sales/:id/confirm → InvoiceType chosen here
```

**AHORA (Phase 2 corregido)**:
```
POST /pos-sales → Create POS Sale (invoiceType = POS, auto-PIAF)
POST /invoices → Create Invoice (invoiceType = INVOICE, SIAT validation)
POST /internal-movements → Create Internal Movement (invoiceType = INTERNAL)
```

El `invoiceType` NO es un campo que se elige después. Se elige al momento de crear el endpoint correcto. Los tres endpoints tienen flujos de creación completamente diferentes.

### Implicaciones para el diseño de API

| Endpoint | invoiceType | Validación | Contabilidad |
|----------|-------------|------------|---------------|
| `POST /pos-sales` | POS | PIAF offline | `SaleJournalEntry` (Caja) |
| `POST /invoices` | INVOICE | SIAT online | `SaleJournalEntry` (CxC) |
| `POST /internal-movements` | INTERNAL | Solo validación negocio | `JournalEntry` directo |

### El flujo de "conversión post-venta" cambia a:

1. Venta POS creada → `status: COMPLETED`, `invoiceType: POS`
2. Cliente necesita factura oficial →
   - La venta POS NO se convierte
   - Se emite Credit Note sobre la venta POS (anula)
   - Se emite nueva Invoice SIAT (reemplaza)
   - Contabilidad: la Credit Note revierte el `SaleJournalEntry` de POS

---

## Preguntas Adicionales que Surgieron

### 1. ¿Qué pasa con el POS offline cuando reconecta?
El POS genera ventas locales mientras está offline. Cuando reconecta:
- Las ventas POS se sincronizan con SIAT (PIAF de contingencia)
- ¿Se mantienen como `invoiceType: POS` o se transforman a `INVOICE`?

### 2. ¿Un movimiento interno genera subdiario de ventas?
Si `INTERNAL` no es una venta, ¿genera `SaleJournalEntry`? Probablemente NO — debería generar un `JournalEntry` genérico de movimiento de inventario.

### 3. ¿La Credit Note sobre venta POS usa el mismo endpoint que Credit Note sobre Invoice?
SIAT tiene Credit Note como documento fiscal. Pero para una venta POS (sin factura aún), ¿qué documento usa? Necesito clarificar esto con el auditor.

---

## Conclusiones Revisadas

### Diseño de API — Phase 2

**Ya no existe un endpoint genérico `POST /sales` con `invoiceType` como campo mutable.**

Los endpoints son:

```
POST /pos-sales
  Body: { branchId, terminalId, lines[], payments[], customerId? }
  Response: { id, status: 'COMPLETED', piarCode?, syncStatus: 'PENDING' | 'SYNCED' }
  Events: SaleCompleted { invoiceType: 'POS', ... }

POST /invoices
  Body: { branchId, customerId, lines[], paymentCondition?, nitVerified: boolean }
  Response: { id, status: 'PENDING_SIAT', cuf?, qr?, syncStatus }
  Events: SaleCompleted { invoiceType: 'INVOICE', ... } → triggers SIAT validation

POST /internal-movements
  Body: { branchId, fromWarehouseId, toWarehouseId?, lines[], reason }
  Response: { id, status: 'COMPLETED' }
  Events: InventoryMovementCreated { movementType: 'INTERNAL', ... }
  NOT a SaleCompleted — different event entirely
```

### Estados de Sale (revisados)

```typescript
enum SaleStatus {
  DRAFT = 'DRAFT',           // Solo invoices pueden empezar en DRAFT
  PENDING_SIAT = 'PENDING_SIAT', // Invoice esperando SIAT
  COMPLETED = 'COMPLETED',   // POS completada o Invoice aprobada
  VOIDED = 'VOIDED',         // Anulada por Credit Note
  // INTERNAL usa InventoryMovement, no Sale
}
```

### Eventos (revisados)

```typescript
// Un solo evento, discriminador en payload
SaleCompleted {
  eventId: UUIDv7
  saleId: UUIDv7
  tenantId: UUIDv7
  invoiceType: 'POS' | 'INVOICE'  // NO 'INTERNAL' — eso es InventoryMovement
  customerId?: UUIDv7
  lines: SaleLine[]
  subtotal: BigInt  // escala 1_000_000
  taxes: TaxBreakdown  // { iva: BigInt, it: BigInt, rciva: BigInt }
  total: BigInt
  journalEntryId?: UUIDv7  // generado async
}

// InventoryMovementCreated para movimientos internos
InventoryMovementCreated {
  movementType: 'TRANSFER' | 'INTERNAL' | 'ADJUSTMENT'
  // ... no genera SaleJournalEntry
}
```

### Lo que NO cambia de Phase 1

- BigInt para todo dinero
- Soft delete vía Prisma `$extends`
- TenantId obligatorio en toda query
- Non-blocking events con DLQ
- `uuid_generate_v7()` para IDs

### Lo que CAMBIA de Phase 1

| Aspecto | Phase 1 | Phase 2 |
|---------|---------|---------|
| Endpoint único | `POST /sales` con `invoiceType` | 3 endpoints específicos |
| `invoiceType` mutable | Sí, en `PATCH` | No — se define en creación |
| Interno como venta | Sí, `invoiceType: INTERNAL` | No — es `InventoryMovement` |
| "Venta sin factura" | Estado válido | No existe en Bolivia |
| Conversión post-venta | Toggle + PATCH | Anulación + nueva emisión |

### Recomendación Final

Priorizar la investigación del flujo POS offline → SIAT reconciliation antes de implementar. Este es el caso de uso más complejo y el que más afecta el diseño de la API de Ventas.