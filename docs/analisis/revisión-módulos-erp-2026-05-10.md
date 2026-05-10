# Análisis Multi-Agente: Revisión de Módulos ERP

**Fecha**: 2026-05-10
**Proyecto**: Gentleman.Dots ERP
**Tarea**: Analizar módulos definidos en docs/README.md y detectar gaps

---

## Agentes Participantes

| Agent | Scope | Fase 1 Score | Fase 2 Alignment |
|-------|-------|---------------|------------------|
| `erp-specialist` | Architecture, domain logic | 8 | 100% |
| `accounting-specialist` | Double-entry, SIAT Bolivia | 7 | 95% |

---

## CRITICAL (Consenso total — bloquea desarrollo)

| # | Issue | Módulo | Resolución |
|---|-------|--------|------------|
| C-01 | **Cash/Bank module no existe** | Arquitectura | Crear `docs/project_scope/cash_bank.md` con: CashBox, BankAccount, Transaction, conciliación bancaria |
| C-02 | **Integración Inventario→Contabilidad solo es TIP** | Inventario/Contabilidad | Definir contrato de eventos: `InventoryMovementCreated` payload, subscriber contable, retry policy |
| C-03 | **Flujo anulación facturas (Notas de Crédito) no documentado** | Ventas/Fiscal | Especificar: reversa asiento original vs nuevo, tratamiento fiscal IVA/IT, estado de factura original |
| C-04 | **Subdiarios obligatorios Bolivia faltantes** | Contabilidad | Agregar: Libro Compras, Ventas, Caja, Bancos como subdiarios separate del Diario general |
| C-05 | **Libro IVA Cuenta Corriente no especificado** | Contabilidad | Definir registro deIVA débito/crédito por periodo fiscal (mandatorio Bolivia) |
| C-06 | **CUF lifecycle no documentado** | Ventas/SIAT | Documentar: generación CUF → firma digital → QR codes → envío aimpuestos.gob.bo |

---

## HIGH (75%+ acuerdo)

| # | Issue | Módulo | Notes |
|---|-------|--------|-------|
| H-01 | **Modelo `credit_note` no existe en schema** | Ventas | Sin entidad para rastrear reversas de facturas |
| H-02 | **IT (3%) accounting flow ausente** | Contabilidad | Entrada contable separada del IVA no documentada |
| H-03 | **NIT format validation ausente** | Ventas | Bolivia: 8 dígitos + dígito verificador |
| H-04 | **CAE linkage por producto faltante** | Inventario | Cada producto debe vincular a código actividad económica que determina IVA/IT/ICE/exento |
| H-05 | **Multicurrency: infraestructura existe, flujo no** | Ventas/Admin | No especifica: moneda default POS, facturar en USD, fecha de tasa (transacción vs registro), redondeo |
| H-06 | **Inventario→Contabilidad handoff opaco** | Inventario/Contabilidad | Sin especificación de cuenta contable, timing ni validación del asiento generado |
| H-07 | **Multisucursal: transferencias cruzan branches?** | Admin/Inventario | No define semantic de movimiento de stock entre sucursales |

---

## MEDIUM (50%+ acuerdo)

| # | Issue | Módulo | Notes |
|---|-------|--------|-------|
| M-01 | **$extends Prisma inyecta tenant/deletedAt automáticamente** | Arquitectura | Decisión crucial no documentada — query manual podría exponer datos eliminados |
| M-02 | **Kits: falta descomposición contable** | Inventario/Contabilidad | Venta kit genera múltiples líneas: ingreso completo, costo desglosado por componente |
| M-03 | **Plan de cuentas por tenant sin validación cruzada** | Contabilidad | Cuentas obligatorias (IVA, Caja, Banco) sin validación de tipado entre tenants |
| M-04 | **Sucursales y Centros de Costo no vinculados** | Admin | ¿Sucursal A = CC-A o son independientes? |
| M-05 | **Exchange rate: fecha de transacción vs registro** | Admin | No especificado qué fecha usar para cálculo cambiario |

---

## Conflictos Resueltos

| Conflicto | Resolución |
|-----------|------------|
| `frontend_architecture_decision.md`不存在 | **RESUELTO**: El archivo SÍ existe en `docs/frontend/frontend_architecture_decision.md` (77 líneas). Falso positivo del erp-specialist. |
| Soft delete no documentado | **RESUELTO**: Implementación SÍ existe en Prisma via `$extends`. Lo que falta es documentar la estrategia en `docs/project_scope/`, no la implementación. |

---

## Módulos: Estado Actual

| Módulo | Archivo | Estado | Prioridad |
|--------|---------|--------|-----------|
| Objetivos | `architecture/project_objective.md` | ✅ Completo | — |
| Administración | `project_scope/administracion.md` | ⚠️ Incompleto | Sección 9 duplicada, soft delete necesita doc |
| Inventario | `project_scope/inventario.md` | ⚠️ Incompleto | Kits sin descomposición contable, lotes sin método costo |
| Ventas y Fiscal | `project_scope/ventas_fiscal.md` | ⚠️ Incompleto | CUF lifecycle, credit_note, NIT validation, multicurrency |
| Contabilidad | `project_scope/contabilidad.md` | ❌ Incompleto | Subdiarios, Libro IVA, IT flow, CAE, closing entries |
| **Cash/Bank** | `docs/project_scope/cash_bank.md` | ❌ FALTANTE | CRITICAL — module completo sin spec |

---

## Recomendaciones Prioritarias

### P0 (Esta semana — blocker para desarrollo)

1. **Crear `docs/project_scope/cash_bank.md`** — módulo referenciado en arquitectura pero sin spec
2. **Definir dominio de eventos** — `docs/architecture/domain_events.md` con `InventoryMovementCreated`, `SaleCompleted`, `InvoiceIssued`
3. **Documentar CUF lifecycle** — en `ventas_fiscal.md` o `docs/architecture/siat_integration.md`
4. **Agregar CreditNote modelo** — schema Prisma necesita `credit_note` entity

### P1 (Esta iteración)

5. **Completar Contabilidad**: Subdiarios (compras, ventas, caja, banco), Libro IVA cuenta corriente
6. **Agregar CAE linkage** a `inventario.md` — cada producto vincula a código actividad económica
7. **Documentar multicurrency flow** — en `administracion.md` y `ventas_fiscal.md`
8. **Soft delete strategy** — documentar en `docs/architecture/` (implementación existe, falta spec)

### P2 (Próxima iteración)

9. **Kits accounting** — definir descomposición contable de venta kit
10. **Plan de cuentas validation** — verificar cuentas obligatorias por tenant
11. **Multisucursal transfer semantics** — definir cómo stock cruza branches
12. **Annual closing entries** — asiento de cierre del ejercicio

---

## Archivos por Crear/Actualizar

| Acción | Archivo |
|--------|---------|
| CREAR | `docs/project_scope/cash_bank.md` |
| CREAR | `docs/architecture/domain_events.md` |
| CREAR | `docs/architecture/siat_integration.md` |
| ACTUALIZAR | `docs/project_scope/contabilidad.md` — agregar subdiarios, Libro IVA |
| ACTUALIZAR | `docs/project_scope/ventas_fiscal.md` — CUF lifecycle, credit notes, NIT, multicurrency |
| ACTUALIZAR | `docs/project_scope/inventario.md` — CAE linkage, kits accounting |
| ACTUALIZAR | `docs/project_scope/administracion.md` — corregir sección 9 duplicada, soft delete doc |
| ACTUALIZAR | `docs/README.md` — agregar Cash/Bank a tabla de módulos |

---

*Documento generado via multi-agent consensus workflow v2.0 — dynamic agent selection*
*Agentes: erp-specialist (architecture focus), accounting-specialist (SIAT/IVA focus)*