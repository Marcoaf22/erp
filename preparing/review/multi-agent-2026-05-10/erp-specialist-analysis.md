# ERP Specialist — Multi-Agent Review Phase 1

**Review Date**: 2026-05-10
**Reviewer**: erp-specialist
**Scope**: docs/architecture/ (11 files) + docs/project_scope/ (40+ files across 6 modules)

---

## Scope

Reviewed all documentation under `docs/architecture/` and `docs/project_scope/` to identify architectural inconsistencies, missing error cases, gaps in domain rules, and cross-module integration gaps. Focus on modular monolith boundaries, domain event contracts, Bolivia compliance specifics (SIAT/IVA/IT/RC-IVA), and multi-tenancy isolation.

---

## Findings

### 1. Arquitectura de Monolito Modular

**Límites de módulo bien definidos** en project_scope. Cada módulo tiene owner, scope y relaciones de integración documentadas. La estructura de archivos refleja correctamente los bounded contexts.

**Problema detectado**: La integración real entre módulos está descrita como eventos pero los contratos no son ejecutables ni verificados automáticamente. No hay especificación de qué operaciones crean inconsistencias si los subscribers fallan (excepto Kits).

### 2. Integración entre Módulos

| Publisher | Subscribers documentados | Contrato en domain_events.md |
|-----------|-------------------------|-------------------------------|
| Ventas | Contabilidad, Inventario, SIAT | ✅ SaleCompleted |
| Inventario | Contabilidad | ✅ InventoryMovementCreated |
| Compras | Contabilidad, Inventario | ✅ PurchaseCompleted |
| Cash/Bank | Contabilidad | ❌ NO CONTRATO — Solo referencia a subdiarios |

**Cash/Bank → Contabilidad**: El index.md dice que CashMovement y BankMovement generan líneas en los subdiarios, pero no hay evento `CashMovementCreated` o `BankMovementCreated` en domain_events.md. Es la única integración cross-módulo sin contrato.

### 3. Domain Events

La definición de eventos es buena. Los payloads tienen tipos correctos (BigInt para dinero). Las reglas de atomicidad están claras para Kits.

**Problemas menores**:
- DLQ dice "replay manual disponible" pero no hay workflow definido para el replay
- No hay evento para `TransferTimeout` — solo una notificación, no un evento que pueda reaccionar Contabilidad

### 4. Errores y Edge Cases

**Kits (kits.md)**: Bien cubiertos. Rollback, restricciones, casos límite.
**Transferencias (transfers.md)**: Bien cubiertos. Timeout, decisiones de ADMIN, edge cases de productos/almacenes eliminados.
**POS (pos.md)**: Conflictos definidos pero insuficiente para implementación offline real.
**SIAT (siat_integration.md)**: Tabla de errores existe pero incompleta.

### 5. Reglas de Negocio — Gaps

- **RC-IVA en Credit Notes**: tax.md define RC-IVA para facturas normales y pagos a proveedores. No hay documentación de cómo manejar RC-IVA cuando se crea una Credit Note que revierte una factura que tuvo retención RC-IVA.
- **ICE + IVA interaction**: La nota en tax.md "IVA aplica sobre el precio + ICE en algunos casos" no especifica cuándo ni los cálculos exactos.
- **Closing process**: closing.md existe pero no hay workflow step-by-step de qué pasa con los asientos abiertos durante el cierre.
- **Concurrent POS sessions**: No hay definición de qué pasa si el mismo usuario abre dos sesiones POS en terminals diferentes con el mismo cart.

---

## Issues

| Severity | Issue | Location |
|----------|-------|----------|
| **HIGH** | infrastructure.md sección 3 contradice AD-01: menciona RLS como estrategia de aislamiento, pero AD-01 rechaza explícitamente RLS por overhead y incompatibilidad con connection pool | docs/architecture/infrastructure.md línea 24 |
| **HIGH** | Credit Note fiscal falta handling de RC-IVA. Cuando se revierte una factura con RC-IVA retenido, cómo se revierte la retención? | docs/project_scope/ventas/fiscal.md + docs/architecture/siat_integration.md |
| **HIGH** | Cash/Bank no tiene domain event definido. La integración con Contabilidad no tiene contrato de eventos — solo referencia vaga a subdiarios | docs/project_scope/cash_bank/index.md + docs/architecture/domain_events.md |
| **MEDIUM** | fiscal.md línea 50 dice "SUNAT" (Perú) cuando debería decir "SIAT" (Bolivia) | docs/project_scope/ventas/fiscal.md línea 50 |
| **MEDIUM** | tax.md tiene sección ICE duplicada y contradicción interna sobre cálculo de IVA con ICE | docs/project_scope/contabilidad/tax.md líneas 156-175 y 191-207 |
| **MEDIUM** | POS offline conflict resolution: "servidor gana para stock" pero no hay especificación de qué estructura de decisión usa el servidor (timestamp? TenantId? Fórmula?) | docs/project_scope/ventas/pos.md |
| **MEDIUM** | Domain events para movimientos de caja no definidos. CashMovement y BankMovement son "generated entries" pero no hay contrato de evento que Contabilidad pueda subscribe | docs/architecture/domain_events.md |
| **LOW** | Transfer timeout genera alerta pero no genera evento con payload completo. Un subscriber no puede reaccionar programáticamente — solo recibe notificación | docs/project_scope/inventario/transfers.md + docs/architecture/domain_events.md |
| **LOW** | DLQ replay manual: dice que está disponible pero no hay workflow ni comandos definidos | docs/architecture/domain_events.md |
| **LOW** | Periodic closing: closing.md existe pero no hay proceso formal definido para qué pasa con asientos no cerrados, qué validaciones se hacen, qué pasa si hay discrepancias | docs/project_scope/contabilidad/closing.md |

---

## Missing Error Cases

### SIAT Error Handling
| Código | Escenario | Missing |
|--------|-----------|---------|
| `025` | Secuencia ya utilizada | No dice qué hacer si el número de factura ya fue usado (reintentar con nuevo número + lógica de recuperación) |
| `420` | Timeout | No dice cuándo marcar como `PENDING_RETRY` ni qué pasa si el XML de contingencia necesita corrección manual |
| Error network | impuestos.gob.bo down | No hay fallback a COMPUTARIZADA automática |
| CUF mal generado | Error de formato | No hay proceso de regeneración vs debug |
| Certificado expirado | | No hay flujo de renovación ni alerta anticipada |

### RC-IVA Scenarios
- Credit Note para factura con RC-IVA: cómo afecta la retención ya depositada?
- Reversión de RC-IVA si se anula factura en periodo diferente?
- RC-IVA acumulado negativo (cuando se hacen devoluciones netas)?

### Transfer Edge Cases
- Transfer en TIMEOUT + producto con precio actualizado post-timeout
- Transfer cross-branch + ambas sucursales inactivas → timeout pero no hay ADMIN disponible
- Transfer completada + undo manual por ADMIN (el inverse operation no está definido)

### POS Offline
- Qué pasa con el carrito offline si el usuario cierra el browser antes de sync?
- Límite de operaciones pendientes offline (espacio IndexedDB)
- Qué pasa si el exchange rate cambia mientras hay операции offline pendientes?

### Closing
- Qué pasa si hay asientos DRAFT después del cierre del periodo?
- Validación de balance de comprobación antes de cierre
- Qué pasa si se necesita abrir un periodo ya cerrado (reversal del cierre)

---

## Documentation Gaps

### 1. Cross-Module Integration Contract (ALTA PRIORIDAD)

No existe un documento que defina todos los contratos entre módulos de forma ejecutable. domain_events.md es bueno pero no cubre Cash/Bank y no tiene verificación automática.

**Recomendación**: Crear documento `docs/architecture/cross_module_contracts.md` que liste:
- Every cross-module operation
- The event/payload
- What happens if subscriber fails
- How the failure is surfaced (alert, DLQ, rollback)

### 2. SIAT Offline Mode Workflow (ALTA PRIORIDAD)

siat_integration.md sección "OFFLINE (Computarizada)" dice "Mantener cola de pendientes" pero no dice:
- Formato del archivo de contingencia
- Cómo se importa/sincroniza cuando vuelve conexión
- Qué pasa si el archivo de contingencia se daña
- Límites de tamaño de cola

### 3. Periodic Closing Procedure (MEDIUM)

closing.md necesita:
- Step-by-step checklist de cierre
- Qué validaciones se hacen antes de cerrar
- Qué pasa si encuentra discrepancias
- Rollback procedure si se cierra por error

### 4. Credit Note RC-IVA Handling (MEDIUM)

Cuando se crea Credit Note para factura con RC-IVA:
1. Cómo se revierte el asiento de RC-IVA?
2. La retención ya hecha al SIN se considera crédito o se pierde?
3. El XML de la Credit Note cómo maneja los campos RC-IVA?

### 5. Domain Event Replay Workflow (LOW)

DLQ dice "replay manual disponible" pero no hay:
- Comando o script para replay
- Procedimiento de validación post-replay
- Qué pasa si el replay falla 3 veces

### 6. POS Concurrent Session Resolution (LOW)

No hay spec para:
- Qué pasa si mismo usuario abre dos POS
- Conflictos de inventario entre sesiones
- Límite de sesiones activas por usuario

### 7. Tax Calculation Examples (LOW)

tax.md tiene ejemplos para IVA, IT, RC-IVA pero falta:
- Ejemplo completo con múltiples impuestos aplicados
- Ejemplo de producto ICE + IVA juntos
- Validación de cálculo de BigInt (que el redondeo sea correcto)

---

## Recommendations

### Inmediatas (Arquitectura)

1. **Corregir infraestructura.md**: Eliminar referencia a RLS. El aislamiento es ALS + Prisma Extensions (AD-01). Actualizar la sección 3 para que sea consistente con AD-01.

2. **Definir evento CashMovementCreated / BankMovementCreated**: La integración Cash/Bank → Contabilidad necesita contrato de eventos igual que los demás módulos. Crear el evento y el subscriber en Contabilidad.

3. **Corregir "SUNAT" → "SIAT"** en fiscal.md línea 50.

4. **Deduplicar sección ICE** en tax.md y clarificar IVA+ICE calculation.

### Corto Plazo (Reglas de Negocio)

5. **Documentar Credit Note RC-IVA**: Flujo completo de reversión de RC-IVA en notas de crédito.

6. **SIAT offline workflow**: Especificar formato de contingencia, sync procedure, límites.

7. **Domain event para TransferTimeout**: Para que sistemas externos puedan reaccionar programáticamente.

8. **POS offline conflict resolution spec**: Definir algoritmo exacto (servidor wins + cómo resolver edge cases).

### Mediano Plazo (Completitud)

9. **Closing procedure formal**: Checklist, validaciones, rollback.

10. **DLQ replay workflow**: Comandos y procedimiento.

11. **Cross-module contract doc**: Un lugar centralizado con todos los contratos cross-módulo.

---

## Resumen

La documentación es sólida en su mayoria. Los módulos individuales están bien definidos con reglas de negocio claras. La arquitectura de monolito modular se respeta. El sistema de domain events con DLQ es un buen patrón.

**Problemas críticos**: Contradicción RLS en infrastructure.md, Cash/Bank sin evento definido, Credit Note RC-IVA no documentado.

**Problemas medianos**: terminology errors (SUNAT vs SIAT), duplicate sections, offline conflict resolution underspecified.

**Gaps de documentación**: SIAT offline workflow, closing procedure, DLQ replay, cross-module contract centralization.