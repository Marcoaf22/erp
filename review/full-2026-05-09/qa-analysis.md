# QA Analysis — Full Documentation Review

**Review Date:** 2026-05-10
**Reviewer:** QA Specialist
**Scope:** Testing strategy, coverage, CI/CD quality gates, edge cases

---

## Executive Summary

La documentación define patrones robustos para multi-tenant, atomicidad y eventos. **La implementación de tests NO refleja estos patrones.** El pipeline CI/CD es funcional pero incompleto en coverage gates.

**Cobertura actual:** ~4 spec files en backend, 0 en frontend, 0 integración.

---

## CRITICAL Issues

### C-1: Event Bus / DLQ — Sin Tests

**Archivos relacionados:**
- `docs/architecture/domain_events.md` — Define DLQ con 3 retries, exponential backoff, alerta >10 eventos

**Problema:** No existe ningún test para:
- Publicación de eventos (happy path)
- Fallo de subscriber y envío a DLQ
- Retry con exponential backoff
- Replay manual desde DLQ
- Verificación de alertas

**Impacto:** Si el event bus falla en producción, no hay forma de detectar el problema antes. Eventos críticos como `KitSaleCompleted` o `InventoryTransferCompleted` no tienen validación de contracts.

**Tests requeridos:**
```typescript
describe('EventBus', () => {
  it('should publish event and continue without waiting for subscribers')
  it('should send to DLQ after 3 failed subscriber attempts')
  it('should implement exponential backoff on retries')
  it('should alert when DLQ exceeds 10 events')
  it('should replay events from DLQ on manual trigger')
})
```

---

### C-2: Kits Atomicity — Sin Tests de Rollback

**Archivos relacionados:**
- `docs/project_scope/inventario/kits.md` — Regla: "Si el asiento contable falla, el descuento de stock se revierte (rollback)"

**Problema:** No existe ningún test para:
- Éxito completo: stock decrementado + asiento generado
- Fallo contable: stock NO decrementado (rollback)
- Fallo parcial: algunos componentes fallan, rollback total
- Stock insuficiente: venta rechazada, sin eventos

**Impacto:** CRÍTICO — La regla de atomicidad es el fundamento del módulo de inventario. Un bug en el rollback podría generar inconsistencia entre stock y contabilidad.

**Tests requeridos:**
```typescript
describe('KitSaleService', () => {
  it('should decrement stock AND generate accounting entry on success')
  it('should rollback stock if accounting entry fails')
  it('should reject sale if any component has insufficient stock')
  it('should NOT publish KitSaleCompleted if rollback occurs')
})
```

---

### C-3: Tenant Isolation — Sin Tests Específicos en CI

**Documentación:** `docs/README.md` — "No production code until you have a failing test" para tenant isolation

**Problema:** El pipeline CI/CD (`docs/devops/cicd.md`) corre `test:cov` pero no hay tests de:
- Cross-tenant data access (usuario de tenant-A no puede ver datos de tenant-B)
- TenantId incorrecto/null en queries
- Soft deleted records filtrados correctamente

**Impacto:** Multi-tenant data leak es el bug más crítico del ERP.

**Tests requeridos:**
```typescript
describe('TenantIsolation', () => {
  it('should NOT allow access to resources from different tenant')
  it('should filter out soft-deleted records from queries')
  it('should reject queries with missing tenantId')
  it('should propagate correct tenantId to all repository methods')
})
```

---

## HIGH Issues

### H-1: BigInt Precision — Sin Tests

**Documentación:** `docs/architecture/helpers.md` — Factor 1_000_000 para dinero

**Problema:** No existen tests para:
- Conversión correcta de decimal a BigInt (150.50 → 150500000n)
- Operaciones de suma/resta sin pérdida de precisión
- Casos extremos: 0, negativos, valores muy grandes
- Redondeo en presentación (BigInt → string legible)

**Impacto:** Errores de redondeo monetario son críticos en contabilidad.

**Tests requeridos:**
```typescript
describe('MonetaryUtils', () => {
  it('should convert 150.50 BOB to 150500000n')
  it('should handle zero values correctly')
  it('should handle negative amounts (refunds)')
  it('should handle very large amounts without overflow')
  it('should format BigInt back to readable string')
})
```

---

### H-2: Domain Event Payloads — Sin Contract Tests

**Documentación:** `docs/architecture/domain_events.md` — Define payloads completos para todos los eventos

**Problema:** Los payloads definidos no tienen validación automática:
- `InventoryMovementCreated` — campos, tipos, escalas
- `SaleCompleted` — estructura de lines, taxes, paymentMethods
- `KitSaleCompleted` — components array, totalCOGS
- `InvoiceIssued` — cuf, siatStatus, qrCode

**Impacto:** Un cambio en el payload de un evento podría romper subscribers sin detección.

**Tests requeridos:**
```typescript
describe('DomainEventContracts', () => {
  it('should validate InventoryMovementCreated payload structure')
  it('should validate SaleCompleted has required fields')
  it('should reject events with missing tenantId')
  it('should reject events with invalid UUID v7 eventId')
})
```

---

### H-3: Transferencias Timeout — Sin Tests de Estados

**Documentación:** `docs/project_scope/inventario/transfers.md` — Estados: PENDING → IN_TRANSIT → COMPLETED/TIMEOUT/CANCELLED

**Problema:** No existen tests para:
- Transición correcta de estados
- Timeout automático después de 48h
- Job diario de verificación
- Decisión ADMIN al timeout

**Impacto:** Transferencias podrían quedar varadas en estado IN_TRANSIT indefinidamente.

---

### H-4: SIAT Integration — Sin Tests de Flujo Completo

**Documentación:**
- `docs/architecture/siat_integration.md`
- `docs/project_scope/ventas/fiscal.md`

**Problema:** No existen tests para:
- CUF generation (32 chars)
- Firma digital
- Envío a impuestos.gob.bo
- Retry on failure
- InvoiceIssued event

**Impacto:** SIAT es obligatorio para operación legal en Bolivia.

---

## MEDIUM Issues

### M-1: CI/CD Pipeline — Coverage Threshold No Definido

**Archivo:** `docs/devops/cicd.md`

**Problema:** El job `test` corre `npm run test:cov` pero:
- No hay threshold mínimo de coverage (ej: 80%)
- No hayfail en coverage bajo
- codecov upload pero sin enforcement

**Recomendación:**
```yaml
- run: bun run jest --coverage --coverage-thresholds=80
```

---

### M-2: Soft Delete — Sin Tests de Comportamiento

**Documentación:** `docs/architecture/database_design.md` — "No usar delete(), usar $extends"

**Problema:** No hay tests que verifiquen:
- Repository filtra `deletedAt: null` automáticamente
- Include de relaciones no expone registros eliminados
- Permiso de "recuperar" registro (undelete)

---

### M-3: UUID v7 — Sin Tests de Formato

**Documentación:** `docs/architecture/domain_events.md` — "Usar siempre uuidv7()"

**Problema:** No hay tests para:
- IDs generados son válidos UUID v7
- Orden temporal se mantiene
- No colisiones bajo alta frecuencia

---

### M-4: Frontend — Sin Tests Configurados

**Stack:** Angular 21 + Jasmine/Karma

**Problema:**
- No hay spec files en frontend/
- package.json tiene `ng test` pero sin specs
- No hay karma.conf.js visible

**Impacto:** Componentes críticos de UI (POS, Facturación) no tienen validación.

---

## Edge Cases NOT Covered

### Inventario
| Edge Case | Riesgo |
|-----------|--------|
| Stock exactamente 0 al momento de venta | Venta aprobada incorrectamente |
| Venta de kit con componente discontinuado | Comportamiento indefinido |
| Transferencia iniciada antes de medianoche, completada después | Cálculo de costos incorrecto |
| Lote con fecha de expiración vencida | Venta permitida sin validación |

### Contabilidad
| Edge Case | Riesgo |
|-----------|--------|
| Asiento con sumas de DEBE ≠ HABER | Produzco registros inconsistentes |
| Moneda secundaria con exchange rate 0 | División por cero |
| RC-IVA con subtotal exactamente en borde de retención | Cálculo incorrecto |

### Multi-Tenant
| Edge Case | Riesgo |
|-----------|--------|
| Usuario eliminado mientras tiene sesión activa | Token sigue válido |
| Branch desactivada pero tiene transacciones abiertas | Estado inconsistente |
| Tenant suspendido pero procesos en curso | Datos huérfanos |

---

## Missing Test Patterns

### 1. Integration Tests
La documentación menciona "Integration tests con Prisma" pero:
- No existe directorio `test/` con specs de integración
- No hay Docker compose para base de datos de test
- No hay fixtures de datos para tests

### 2. E2E Tests
El pipeline no incluye tests end-to-end:
- No Playwright/Cypress configurado
- No smoke tests de flujos críticos
- No tests de UI en CI

### 3. Performance Tests
No hay tests de:
- Tiempo de respuesta bajo carga
- N+1 queries en repository methods
- Memory leaks en event handlers

### 4. Contract Tests (Pact/Schema Validation)
No hay:
- Consumer-driven contracts entre módulos
- Validación de payloads contra schemas
- Breaking change detection

---

## Coverage Actual

| Component | Coverage | Spec Files |
|-----------|----------|------------|
| Backend (total) | ~5% estimado | 4 files |
| Auth Service | ~70% | 1 file |
| User Service | ~60% | 1 file |
| User Repository | ~40% | 1 file |
| App Controller | ~30% | 1 file |
| Frontend | 0% | 0 files |

**Dominios CRÍTICOS sin cobertura:**
- Event Bus / DLQ: 0%
- Kit Atomicity: 0%
- Tenant Isolation: 0%
- BigInt/Money: 0%
- SIAT Integration: 0%
- Inventory Transfers: 0%

---

## Recommendations (Priority Order)

1. **Inmediato:** Agregar tests de atomicidad para Kits (C-2)
2. **Inmediato:** Agregar tests de tenant isolation (C-3)
3. **Esta semana:** Tests de event bus y DLQ (C-1)
4. **Esta semana:** Tests de BigInt precision (H-1)
5. **Sprint:** Agregar integration tests con Docker
6. **Sprint:** Configurar E2E en CI
7. **Sprint:** Threshold de coverage obligatorio

---

## Files Requiring Tests

### Backend — Archivos con lógica crítica sin tests

| Archivo | Razón |
|---------|-------|
| `src/common/events/event-bus.ts` | Publica eventos a subscribers |
| `src/modules/inventory/services/kit.service.ts` | Atomicidad stock+accounting |
| `src/modules/inventory/services/transfer.service.ts` | Timeout states |
| `src/modules/siat/services/siat.service.ts` | Integración externa |
| `src/modules/accounting/services/entry.service.ts` | Double-entry validation |
| `src/common/cls/tenant.middleware.ts` | Tenant isolation |
| `src/prisma/prisma.service.ts` | Soft delete filter |

### Frontend — Componentes críticos sin tests

| Componente | Razón |
|------------|-------|
| POS component | Offline-first, signals |
| Invoice component | SIAT validation |
| Stock movement form | Precision de quantities |

---

## Conclusion

La documentación es excelente en definir QUÉ debe pasar. Los tests actuales solo cubren el 5% de la lógica de negocio. **El gap entre documentación y tests es crítico** — las reglas de atomicidad, multi-tenant y eventos no tienen validación automatizada.

El pipeline CI/CD está funcional pero no garantiza calidad. Sin coverage thresholds y sin tests de integración, el ERP puede introducir bugs críticos en cada deploy.

**Acción requerida:** Priorizar tests de C-1, C-2, C-3 antes del siguiente release.

---

*Generated by QA Specialist — 2026-05-10*