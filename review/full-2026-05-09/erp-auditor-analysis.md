# ERP Auditor Analysis — Full Documentation Review

**Fecha**: 2026-05-10  
**Auditor**: erp-auditor  
**Scope**: Business rules, financial audit, inventory accuracy, fiscal compliance (SIAT)  
**Files reviewed**: docs/project_scope/inventario/*.md, contabilidad/tax.md, ventas/fiscal.md, ventas/invoicing.md, architecture/helpers.md, architecture/domain_events.md

---

## CRITICAL Issues (Business Rule Violations)

### CRITICAL-1: Lotes PEPS — Tie-Breaker Inconsistency
**File**: `inventario/lots.md` § Método de Salida: PEPS  
**Issue**: La documentación dice:
> "Si hay empate (fecha vencimiento), se usa el lote con fecha de ingreso más antigua"

Pero no define qué hacer si también hay empate en fecha de ingreso. En un escenario real donde el mismo producto entra en múltiples entregas el mismo día, PEPS requiere un desempate determinístico. Sin un tie-breaker definido, la trazabilidad de lotes es indeterminística.

**Impact**: Trazabilidad de lotes rota en auditoría. Violación de principio contable de identidad de los bienes.

---

### CRITICAL-2: Transferencias Timeout — Stock en Tránsito Sin Contabilidad
**File**: `inventario/transfers.md`  
**Issue**: La documentación establece:
> "Si la transferencia pasa a TIMEOUT sin confirmación, NO se genera `InventoryTransferCompleted`. El stock quedó en tránsito y requiere intervención manual."

Y en `transfers.md` § Escenario 2:
> "ADMIN cancela y crea ajuste de inventario... Stock revierte al almacén origen"

**Problem**: Si la transferencia queda en TIMEOUT y el ADMIN no interviene, el stock queda "colgando" sin pertenencia contable. El sistema no registra cuándo o cómo se resolvó. En una auditoría, no hay forma de reconstruir qué pasó con la mercadería en tránsito.

**Impact**: Inventario y contabilidad pueden quedar inconsistentes si la intervención manual no se ejecuta con trazabilidad completa.

---

### CRITICAL-3: Kits — Falta el Evento de Rollback Trazable
**File**: `inventario/kits.md` § Flujo Transaccional  
**Issue**: El flujo dice:
> "6. Si cualquier subscriber falla: → Rollback: stock revertido → Evento va a DLQ → Alerta"

No se especifica qué evento/domain se genera cuando ocurre el rollback. Si el stock se revierte, ¿se genera un `StockMovement` con tipo `KIT_ROLLBACK`? Sin un evento trazable, la auditoría no puede reconstruir qué componentes se revirtieron, cuándo, ni por qué.

**Impact**: Auditoría de inventario no puede rastrear reversiones. Violación del principio de trazabilidad completa.

---

### CRITICAL-4: DLQ — Sin Señal de Alarma para Transferencias
**File**: `architecture/domain_events.md`  
**Issue**: Define alerta para DLQ:
> "**Alerta si > 10 eventos en DLQ**"

Pero `transfers.md` establece un mecanismo de timeout para transferencias que es **completamente independiente del DLQ**. El job de timeout marca `TIMEOUT` y alerta a ADMIN, pero esto no se menciona en el sistema de eventos. No hay integración entre el mecanismo de timeout y el DLQ.

**Impact**: Una transferencia que pasa a TIMEOUT genera un alerta ADMIN, pero si por alguna razón el sistema de eventos falla параллельно, no hay forma de saber que felló el mecanismo de timeout.

---

## HIGH Issues (Compliance Gaps)

### HIGH-1: Credit Note — IVA en Reversión de ICE
**File**: `ventas/invoicing.md` y `contabilidad/tax.md`  
**Issue**: `invoicing.md` dice:
> "Reversa: IVA débecito → crédito, IT débecito → crédito"

No menciona qué pasa con el ICE en una Credit Note. Si el producto original tenía ICE, ¿se revierte también el ICE? La normativa Bolivia requiere que la Credit Note invierta todos los impuestos facturados.

**Impact**: Incumplimiento en la contabilización de Notas de Crédito para productos con ICE.

---

### HIGH-2: IVA en ICE — Duda Normativa Sin Referencia
**File**: `contabilidad/tax.md` § ICE  
**Issue**: La nota dice:
> "**Nota**: El IVA aplica sobre el precio + ICE en algunos casos. Consultar normativa vigente."

Esto es una zona gris crítica. La documentación misma reconoce que no sabe cómo se calcula. Según la normativa boliviana, algunos productos con ICE aplican IVA sobre la base + ICE, pero otros no.

**Impact**: Indeterminado. Depende de la interpretación de "algunos casos" por producto. Necesita definición clara por CAE.

---

### HIGH-3: ICE — Asiento Contable Errado en Ejemplo
**File**: `contabilidad/tax.md` § Asiento con ICE  
**Issue**: El ejemplo dice:
> "IVA Dédito: 130 BOB (13% de 1000 + 500? No — solo sobre base no ICE)"

El ejemplo intenta explicar algo que no queda claro. Si el producto tiene base 1000 + ICE 500 = 1500, la pregunta de si el IVA se calcula sobre 1000 o sobre 1500 queda sin respuesta. El comentario "(13% de 1000 + 500? No — solo sobre base no ICE)" no es una explicación, es una duda.

**Impact**: Personal que implemente esto no sabe qué hacer. Necesita definición normativa concreta.

---

### HIGH-4: RC-IVA — Sin Cálculo de Monto Retenido en el Pago
**File**: `contabilidad/tax.md` § Proceso de Declaración  
**Issue**: El documento dice que el RC-IVA se acumula y se paga al SIN, pero no indica:
1. Cuál es el plazo exacto para depositar la retención (¿mensual?)
2. Cómo se reporta en la DJ (formulario específico?)
3. Qué sucede si el monto retenido es mayor al saldo a favor del SIN

**Impact**: Incumplimiento fiscal por falta de procedimiento operativo definido.

---

### HIGH-5: CAE — Sin Tabla Completa de Impuestos por CAE
**File**: `inventario/cae.md`  
**Issue**: `tax.md` § Fiscalidad por Producto dice:
> | CAE Type | IVA | IT | ICE |
> |----------|-----|-----|-----|
> | `iva` | 13% | 3% | — |
> | `it` | — | 3% | — |
> | `ice` | 13% | — | Sí |
> | `exempt` | — | — | — |

Pero `inventario/cae.md` no está en los archivos a revisar según la tarea. Si la tabla de `tax.md` depende de `cae.md` para mayor detalle, y `cae.md` tiene más detalle no visto, la relación entre CAE e impuestos podría ser más compleja (ej: algunos CAE con ICE pueden también tener IT).

**Impact**: Posible inconsistencias entre la tabla simplificada y la realidad por CAE.

---

## MEDIUM Issues (Missing Rules)

### MEDIUM-1: Stock — Sin Regla de Concentración de Stock Disponible
**File**: `inventario/stock.md`  
**Issue**: El documento dice que se verifica stock disponible al vender un kit, pero no dice qué pasa si el mismo componente está en múltiples almacenes.

**Scenario**: Kit necesita 10 unidades del componente X. Hay 5 en almacén A y 8 en almacén B. ¿De dónde se descuenta? ¿Se permite descontar de múltiples almacenes o debe haber stock suficiente en UN solo almacén?

**Impact**: Comportamiento indefinido en POS. Podría fallar venta por no encontrar stock "agregado" cuando sí hay stock distribuido.

---

### MEDIUM-2: Stock — Sin Límite de Simultaneidad en Transferencias
**File**: `inventario/transfers.md`  
**Issue**: ¿Qué pasa si el producto-transferido tiene límite de stock máximo y la cantidad en tránsito + stock actual supera el máximo?

**Scenario**: Almacén B tiene stock 80, máximo 100. Hay una transferencia IN_TRANSIT de 30 unidades hacia B. ¿Se permite crear otra transferencia de 20 hacia B? Si se completara la primera, el total sería 130 > máximo.

**Impact**: Puede violarse la regla de stock máximo sin que el sistema lo impida.

---

### MEDIUM-3: Kits — Sin Definición de Costo de Componentes
**File**: `inventario/kits.md` y `contabilidad/entries.md`  
**Issue**: El asiento de venta kit dice:
> "DEBE: 5.1.XX Costo Mercadería Vendida (suma componentes)"

¿De dónde se obtiene el costo por componente? Si el kit se armó hace 6 meses con costos diferentes a los actuales, ¿se usa el costo promedio, el costo FIFO, o el último costo registrado?

**Impact**: El costo de mercadería vendida en kits es indeterminable sin esta regla.

---

### MEDIUM-4: Lotes — Sin Regla de Split en Venta
**File**: `inventario/lots.md`  
**Issue**: Si una venta requiere 10 unidades y el lote más antiguo solo tiene 6, ¿se permite splitear la salida entre lotes? La documentación dice "se seleccionan primero" pero no dice si se puede tomar de múltiples lotes.

**Scenario**: Venta de 10 unidades. Lote A (más próximo) tiene 6, Lote B tiene 8. PEPS dice: primero A completo, después B para el resto.

**Impact**: Comportamiento definido implícitamente pero no explicitado. Si no se documenta, la implementación puede variar.

---

### MEDIUM-5: Transferencias — Sin Validador de Sucursal Propia
**File**: `inventario/transfers.md`  
**Issue**: ¿Se permite crear una transferencia del almacén A al almacén B si ambos pertenecen a la misma sucursal? ¿Se requiere que sean de sucursales diferentes?

La documentación habla de cross-branch pero no dice nada sobre intra-branch.

**Impact**: Comportamiento indefinido. Podría ser una funcionalidad válida o un bug según la interpretación.

---

### MEDIUM-6: Correlativos — Sin Detalle de Reutilización Post-Anulación
**File**: `ventas/invoicing.md`  
**Issue**: Dice:
> "Anulaciones no reutilizan número"

Pero ¿qué pasa con Credit Notes? ¿La Credit Note tiene su propio correlativo (F001-000002) aunque refiera a la factura F001-000001? ¿O se anula el F001-000001 y nunca más se usa?

**Impact**: Control de correlativos puede violarse sin esta regla.

---

### MEDIUM-7: Correlativos — Sin Regla de Secuencia Para Credit Notes
**File**: `ventas/invoicing.md` y `ventas/fiscal.md`  
**Issue**: Si una factura pasa a estado `VOIDED` por una Credit Note, ¿la Credit Note sigue la secuencia normal de facturación o tiene una secuencia separada?

**Scenario**: Factura F001-000001 → Credit Note NC001-000001. ¿O es F001-000002?

**Impact**: Integridad de correlativos en riesgo.

---

## Business Edge Cases NOT Covered

### EDGE-1: Venta Kit con Stock Insuficiente en Múltiples Almacenes
**File**: `inventario/kits.md`  
**Case**: Kit con componente X requiere 10 unidades. Almacén A tiene 4, Almacén B tiene 6. El sistema tiene `useLots: true` para X.

**Uncovered scenario**: ¿El sistema permite vender si el stock agregado es suficiente pero no hay UN solo almacén con cantidad suficiente? ¿PEPS aplica a través de almacenes?

---

### EDGE-2: Transferencia Cross-Branch con Producto Existente en Destino
**File**: `inventario/transfers.md`  
**Case**: Transferencia de 100 unidades del almacén A (sucursal 1) al almacén B (sucursal 2). El almacén B ya tiene 50 unidades del mismo producto.

**Uncovered scenario**: ¿La recepción incrementa stock o reemplaza? Asumo que incrementa, pero no está documentado.

---

### EDGE-3: Ajuste de Inventario con Lotes Vencidos
**File**: `inventario/lots.md`  
**Case**: Producto con lotes activos tiene 3 lotes vencidos. El POS bloquea venta de lotes vencidos pero el ADMIN quiere hacer un ajuste.

**Uncovered scenario**: ¿Un ajuste puede especificar que el producto viene de lotes vencidos? ¿El movimiento de ajuste puede generar alerta de investigación?

---

### EDGE-4: Credit Note a Factura con Pagos Parciales
**File**: `ventas/invoicing.md`  
**Case**: Factura de 1000 BOB. Cliente pagó 400 BOB en efectivo. Quedan 600 BOB pendientes. Se emite Credit Note por 300 BOB.

**Uncovered scenario**: ¿Cómo se revierte el IVA/IT en pagos parciales? ¿La Credit Note puede ser por monto parcial?

---

### EDGE-5: Timeout de Transferencia + Venta del Mismo Producto
**File**: `inventario/transfers.md`  
**Case**: Producto X está en transferencia PENDING → IN_TRANSIT → TIMEOUT (sin resolución). Mientras tanto, un cliente quiere comprar X en el almacén destino.

**Uncovered scenario**: ¿El stock en tránsito se considera disponible para venta en el almacén destino? ¿El POS debe exclude stock en tránsito?

---

### EDGE-6: RC-IVA en Cadena — Proveedor Gran Contribuyente Compra a Gran Contribuyente
**File**: `contabilidad/tax.md`  
**Case**: Empresa A (Gran Contribuyente) compra a Empresa B (también Gran Contribuyente). Ambas aplican retención RC-IVA.

**Uncovered scenario**: ¿La retención se aplica en cadena? ¿Cómo se evita la doble retención?

---

### EDGE-7: MúltiplesSucursales — RC-IVA por Sucursal
**File**: `contabilidad/tax.md` y `administracion/multisucursal.md`  
**Case**: Tenant tiene 3 sucursales. Un proveedor Gran Contribuyente emite factura a nombre de la casa matriz, pero la mercadería va a Sucursal 2.

**Uncovered scenario**: ¿El RC-IVA se acumula por sucursal o a nivel de tenant? ¿La declaración es por NIT (matriz) o por sucursal?

---

## Missing Error Scenarios

### ERROR-1: SIAT Offline — Contingencia Computarizada
**File**: `ventas/fiscal.md`  
**Missing scenario**: ¿Qué pasa si el sistema está en modalidad `COMPUTARIZADA` y la conexión se cae a media emisión? ¿Se guarda el XML generado? ¿Hay retry automático o manual?

---

### ERROR-2: CUF Duplicado
**File**: `ventas/fiscal.md` y `architecture/siat_integration.md`  
**Missing scenario**: ¿Qué pasa si por un bug se genera el mismo CUF dos veces? ¿impuestos.gob.bo lo rechaza? ¿El sistema lo detecta?

---

### ERROR-3: Timeout en Transferencia + Eliminación de Producto
**File**: `inventario/transfers.md`  
**Table says**: "Transferencia en timeout + producto eliminado: Cancelar, notificar, no revertir stock"

**Missing error flow**: ¿Qué pasa si el producto se elimina mientras está en TRANSFER? ¿Se cancela la transferencia automáticamente? ¿El ADMIN recibe alerta?

---

### ERROR-4: Kit con Componente Descontinuado
**File**: `inventario/kits.md`  
**Missing scenario**: ¿Qué pasa si un componente del kit pasa a estado `DISCONTINUED` mientras el kit sigue activo? ¿El kit se desactiva automáticamente?

---

### ERROR-5: Divergencia entre InventoryMovementCreated y Contabilidad
**File**: `architecture/domain_events.md`  
**Missing scenario**: ¿Qué pasa si el evento llega a DLQ y cuando se re-intenta manualmente, el período contable ya está cerrado? ¿Se genera asiento en período actual? ¿Se marca con fecha original?

---

### ERROR-6: Correlativo Bloqueado por Fallo Sistema
**File**: `ventas/invoicing.md`  
**Missing scenario**: Sistema cae después de generar correlativo F001-000050 pero antes de guardar la factura. ¿El correlativo queda usado o disponible?

---

## Summary Table

| Severity | Count | Area |
|----------|-------|------|
| CRITICAL | 4 | Inventory (3), Domain Events (1) |
| HIGH | 5 | Tax (4), CAE (1) |
| MEDIUM | 7 | Inventory (3), Invoicing (2), Fiscal (2) |
| EDGE CASES | 7 | Cross-module scenarios |
| ERROR SCENARIOS | 6 | Error handling gaps |

---

## Priority Recommendations

### P0 (Inmediato)
1. Definir tie-breaker PEPS cuando fechas son idénticas (`inventario/lots.md`)
2. Crear evento trazable para rollback de kit (`inventario/kits.md`)
3. Documentar qué pasa con ICE en Credit Notes (`ventas/invoicing.md`, `contabilidad/tax.md`)
4. Resolver duda normativa IVA+ICE y explicitar por CAE (`contabilidad/tax.md`)

### P1 (Esta semana)
5. Integrar mecanismo de timeout con sistema de eventos/DLQ (`transfers.md`, `domain_events.md`)
6. Definir qué evento se genera cuando transferencia pasa a TIMEOUT sin intervención
7. Documentar regla de stock multi-almén para kits (`kits.md`)
8. Definir cómo se obtiene costo de componentes en kits (`kits.md`, `entries.md`)

### P2 (Esta iteración)
9. Documentar secuencia de Credit Notes vs facturas (`invoicing.md`)
10. Agregar escenarios de error para SIAT offline y CUF duplicado (`fiscal.md`)
11. Definir regla para transferencias intra-branch vs cross-branch (`transfers.md`)
12. Documentar split de lotes en venta PEPS (`lots.md`)

---

*Documento generado por erp-auditor. Análisis centrado en reglas de negocio, cumplimiento fiscal y trazabilidad.*
