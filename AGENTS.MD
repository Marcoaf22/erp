# AGENTS.md — ERP Multi-Tenant Bolivia

> Sistema ERP modular con aislamiento estricto por tenant, precisión contable y cumplimiento fiscal Bolivia (SIAT).

---

## Propósito

Este repositorio implementa un ERP multi-tenant para Bolivia (SIAT).
Todo agente debe priorizar:

- aislamiento estricto por tenant
- exactitud contable y financiera
- consistencia arquitectonica
- cambios pequenos, verificables y reversibles

Si una instruccion entra en conflicto con estos principios, se debe detener y explicarlo antes de continuar.

---

## Documentación del Proyecto

La fuente de verdad del proyecto es `docs/` y `docs/architecture/`.

- `docs/` — documentación general, incluyendo README.md centralizado
- `docs/project_scope/` — especificaciones de negocio por módulo
- `docs/architecture/` — decisiones técnicas, AD-01 a AD-15
- `docs/architecture/validators.md` — algoritmos NIT/CUF Bolivia
- `docs/architecture/cross_domain_consolidation.md` — Party model, Folio service
- `docs/architecture/frontend_architecture_redesign.md` — OnPush, Signals
- `docs/architecture/infrastructure_production.md` — PgBouncer, BullMQ, Redis
- `docs/architecture/ai_integration.md` — AI Gateway, RAG, OCR

> **Regla**: Si el código contradice la documentación, priorizar la documentación y reportar la contradicción.

---

## Regla de Lectura de Archivos

> **CRÍTICO**: Cuando vayas a editar, crear o revisar archivos, SIEMPRE leé el archivo del filesystem ANTES de actuar. No confíes en contexto previo, memoria de sesión, ni deducciones de sesiones anteriores.

Cuando detectes una contradicción entre lo que "recordás" y lo que muestra el archivo, el archivo del filesystem siempre gana.

Esta regla existe porque Sessions pueden perder contexto, archivos pueden cambiar, y deducciones basadas en sesiones previas pueden ser incorrectas.

---

## Idioma y Estilo

- Responder siempre en espanol.
- Escribir codigo, nombres de variables, funciones, clases y tests en english.
- Mantener explicaciones cortas y tecnicas.
- No agregar comentarios grandes o decorativos.
- Preferir cambios pequenos sobre refactors amplios.

---

## Reglas de Arquitectura

- Mantener arquitectura de monolito modular.
- Respetar los limites de cada modulo.
- No mezclar logica de dominio entre contextos sin una interfaz explicita.
- Favorecer patrones ya existentes en el repositorio antes de introducir nuevas abstracciones.
- No crear helpers genericos sin uso real inmediato.

---

## Multi-tenancy

Regla principal: ninguna operacion de lectura o escritura puede escapar del tenant actual.

Mandatos:

- Toda query debe incluir `tenantId` explicitamente o quedar garantizada por infraestructura validada (Prisma `$extends`).
- Toda operacion que reciba un id externo debe validar pertenencia al tenant.
- Nunca confiar solo en filtros del frontend para aislamiento de datos.
- Cualquier omision de `tenantId` es un bug critico.
- Si una operacion administrativa cruza tenants, debe quedar claramente aislada, protegida y documentada.

Preferencias de implementacion:

- Propagar contexto de tenant mediante `AsyncLocalStorage` (`ClsService`).
- Centralizar acceso al tenant actual cuando ya exista mecanismo en el proyecto.
- El tenantId DEBE venir del JWT, nunca del header `x-tenant-id`.

**SEGURIDAD CRÍTICA**: No usar `x-tenant-id` header bajo ninguna circunstancia. Si existe middleware que lee este header, eliminarlo inmediatamente. El header puede ser inyectado por atacantes para acceder datos de otros tenants.

---

## Persistencia y base de datos

- Base de datos objetivo: PostgreSQL 15+.
- ORM principal: Prisma.
- **Usar Prisma `$extends` para aislamiento y soft delete** — NO filters manuales en repositories.
- Usar `uuid_generate_v7()` para IDs (orden temporal, escalabilidad).
- Aplicar soft delete con `deleted_at` donde corresponda.
- No eliminar registros funcionales sensibles sin instruccion explicita.

### Indices y performance

- Evaluar indices cuando un cambio introduce nuevas busquedas o filtros frecuentes.
- Indices compuestos `(tenantId, deletedAt)` para queries activas por tenant.
- Considerar `BRIN` o `GIN` solo cuando el caso lo justifique.

---

## Backend

Stack esperado:

- NestJS + Bun
- Prisma (con `$extends` para multi-tenancy)
- Nestia/Typia para validacion AOT cuando aplique

Mandatos:

- Mantener baja latencia y bajo overhead de memoria.
- Evitar transformaciones de datos innecesarias.
- Validar entrada lo antes posible.
- La logica de negocio vive en servicios o casos de uso, no en controladores.
- No mezclar reglas contables con adaptacion HTTP.
- Toda operacion sensible debe dejar trazabilidad si el modulo lo requiere.

---

## Frontend

Stack esperado:

- Angular 21+ (Standalone, Signals, OnPush)
- PrimeNG 21+
- TailwindCSS 4.x

Mandatos:

- Usar `ChangeDetectionStrategy.OnPush` por defecto.
- Manejar estado global con Signals.
- Validar en cliente antes de enviar requests, sin reemplazar validacion de servidor.
- Mantener interfaces claras, rapidas y consistentes con el dominio ERP.
- Evitar logica de negocio critica solo en frontend.
- El JWT interceptor debe enviar `Authorization: Bearer` — NO enviar `x-tenant-id` header (el servidor extrae tenant del JWT).

---

## Auditoria y seguridad

Considerar criticos:

- fugas de datos entre tenants
- errores de redondeo monetario
- eliminacion indebida de datos
- folios duplicados por tenant
- operaciones sin trazabilidad donde el dominio la requiere
- cambios que rompan consistencia contable o de inventario

Nunca introducir:

- accesos directos inseguros a base de datos
- bypass de validacion multi-tenant
- logica financiera con tipos no exactos
- cambios silenciosos en contratos de API sin revisar impacto

---

## Tests

Agregar o ajustar tests cuando el cambio toque:

- aislamiento por tenant
- calculos monetarios (BigInt precision)
- generacion de codes o folios
- soft delete
- flujos de inventario
- contratos de API
- reglas contables

Los tests deben cubrir especialmente:

- casos borde
- precision numerica
- tenant equivocado
- registros soft deleted
- duplicacion o concurrencia cuando aplique

---

## Herramientas y generacion

- Toda herramienta, skill, hook, script o automatizacion generada para este proyecto debe vivir dentro del proyecto.
- No crear artefactos auxiliares fuera del repositorio.
- Preferir scripts mantenibles y explicitos sobre soluciones opacas.

---

## Criterio de decision

Ante multiples opciones, elegir en este orden:

1. la mas segura para aislamiento multi-tenant
2. la mas correcta para dinero y contabilidad
3. la mas consistente con la arquitectura existente
4. la mas simple de mantener
5. la mas rapida, si no compromete las anteriores

---

## Cuando detenerse y preguntar

Detenerse antes de continuar si:

- no esta claro como garantizar `tenantId`
- una regla financiera puede interpretarse de dos maneras validas
- el cambio requiere romper un patron arquitectonico del repo
- existe riesgo de afectar datos historicos
- el comportamiento esperado no esta definido en codigo ni en `docs/project_scope/`

---

## Forma de responder

Al reportar trabajo realizado:

- explicar primero el resultado
- mencionar archivos tocados solo si aporta valor
- incluir riesgos o validaciones pendientes solo si son reales
- mantener la respuesta breve, tecnica y clara

---

## Tech Stack

```
Backend:     NestJS + Bun + Prisma + Nestia/Typia (AOT validation)
Frontend:    Angular 21+ (Standalone, Signals, OnPush) + PrimeNG 21+ + TailwindCSS 4.x
Database:    PostgreSQL 15 + PgBouncer (connection pooling)
Queue:       Redis + BullMQ (event processing, DLQ)
AI:          Qdrant (vector DB) + OpenAI/Anthropic gateway
Container:   Docker + Docker Compose
Auth:        CASL + JWT + 2FA
```

---

## Reglas de Arquitectura (Críticas)

> Ignorar estas reglas es **bug crítico multi-tenant**.

| Regla                      | Detalle                                         | Referencia                                      |
| -------------------------- | ----------------------------------------------- | ---------------------------------------------- |
| **Multi-tenancy**          | Prisma `$extends` filtra `tenantId` automáticamente | `docs/architecture/database_design.md`     |
| **JWT-only tenant**        | NO usar `x-tenant-id` header — extraer de JWT  | `docs/README.md` (CRÍTICO)                    |
| **Dinero**                 | BigInt con factor `1_000_000` (6 decimales)     | `docs/architecture/helpers.md`                 |
| **IDs**                    | UUID v7 (orden temporal, escalabilidad)         | `docs/architecture/domain_events.md`       |
| **Validación AOT**         | Nestia/Typia en backend (no runtime)           | `docs/architecture/architectural_decisions.md` |
| **Estado UI**              | Angular Signals (no polling)                    | `docs/project_scope/ventas/pos.md`         |
| **Transacciones atómicas** | Si falla venta → rollback stock + asientos      | `docs/project_scope/inventario/kits.md`    |
| **Soft Delete**            | Solo via Prisma `$extends` — no usar `delete()` | `docs/architecture/database_design.md`     |
| **Subdiarios**             | Tablas independientes (legal Bolivia)           | `docs/project_scope/contabilidad/subdiarios.md` |

---

## Módulos

### Administración

Gestión central: multi-tenant, RBAC, seguridad, notificaciones, exportación.

```
docs/project_scope/administracion/
├── index.md          # Resumen del módulo
├── rbac.md           # Roles y permisos
├── security.md       # Auth, JWT, 2FA, auditoría
├── multisucursal.md  # Sucursales, jerarquía
├── siat_config.md    # Configuración SIAT por branch
├── notifications.md  # Sistema de notificaciones
└── data_export.md    # Exportación de datos
```

### Inventario

Gestión de stock, kits, transferencias con timeout, lotes, CAE por producto.

**Kits — Atomicidad**: Si falla contabilidad → rollback stock completo.
**Transferencias — Timeout**: 48h default, job diario, estados: PENDING → IN_TRANSIT → COMPLETED/TIMEOUT/CANCELLED.

### Ventas

POS offline-first, CRM, facturación SIAT, promociones, leasing.

**POS — Performance**: Señales para estado local, OnPush para re-render mínimo, pre-validación server-side.

### Compras

Proveedores, órdenes de compra, recepción de mercadería, facturas de proveedor.

**Integración Contable**: Cada factura de compra genera `PurchaseJournalEntry` automático.

### Contabilidad

Plan de cuentas, asientos, subdiarios, impuestos (IVA, IT, RC-IVA), libros legales, cierre.

**RC-IVA**: Retención 12.5% sobre subtotal (no IVA) para Gran Contribuyente.

### Cash/Bank

Cajas, cuentas bancarias, movimientos, conciliación, flujo de caja.

**Conciliación**: Importa extractos CSV (estándar + BCP) u OFX/QFX.

---

## Decisiones Clave (AD-01 a AD-08)

| ID    | Decisión                                  | Justificación                                                               | Archivo |
| ----- | ----------------------------------------- | --------------------------------------------------------------------------- | -------- |
| AD-01 | **ALS sobre RLS**                         | Connection pool compartido, Prisma Extensions ya filtra, RLS añade overhead | `database_design.md` |
| AD-02 | **Events non-blocking con DLQ**           | Inventario fuente de verdad, Contabilidad derived, puede reconciliarse      | `domain_events.md` |
| AD-03 | **Subdiarios como tablas independientes** | Requisito legal Bolivia para Libro IVA                                      | `subdiarios.md` |
| AD-04 | **CAE por producto**                      | Máxima granularidad — un distributor puede tener múltiples CAE              | `cae.md` |
| AD-05 | **UUID v7**                               | Orden temporal para IDs, escalabilidad                                      | `domain_events.md` |
| AD-06 | **Soft delete via Prisma $extends**       | No usar `delete()` directo                                                  | `database_design.md` |
| AD-07 | **Kits atomicidad**                       | Si falla asiento → rollback stock                                           | `kits.md` |
| AD-08 | **Transferencias timeout**                | 48h default, job diario, ADMIN decide al timeout                             | `transfers.md` |

---

## Domain Events

> Non-blocking strategy con DLQ.

```
InventoryMovementCreated   →  Contabilidad (genera costo)
KitSaleCompleted          →  Inventario (descuenta) + Contabilidad (asiento)
InventoryTransferCompleted →  Contabilidad (costo en tránsito)
PurchaseCompleted         →  Contabilidad (asiento compra)
SaleCompleted             →  Contabilidad (asiento venta)
LoyaltyPointsEarned       →  Lealtad
LoyaltyPointsRedeemed     →  Lealtad
```

Si falla subscriber → evento a DLQ + alerta. No rollback automático (excepto Kits).

---

## Impuestos

| Impuesto    | Tasa     | Base     | Cuenta | Notas                        |
| ----------- | -------- | -------- | ------ | ---------------------------- |
| IVA Dédito  | 13%      | precio   | 2.1.01 | Cobra a cliente              |
| IVA Crédito | 13%      | precio   | 2.1.02 | Pago a proveedor             |
| IT          | 3%       | subtotal | 2.1.03 | No creditble en compras      |
| RC-IVA      | 12.5%    | subtotal | 2.1.04 | Retención Gran Contribuyente |
| ICE         | variable | base     | 2.1.05 | Por producto                 |

---

## SIAT — Facturación Electrónica

```
Emisión: CUF (44 dígitos) → Firmar → Enviar a impuestos.gob.bo → QR verificable
Validación: NIT emisor, NIT receptor, fecha, monto, CUF
```

---

## Helpers — BigInt para Dinero

```typescript
// Factor: 1_000_000 (6 decimales)
const SCALE = 1_000_000n;

// "150.50 BOB" → { value: 150500000n, currency: 'BOB' }
toMonetary(150.5, "BOB"); // → { value: 150500000n, currency: 'BOB' }

// BigInt → string legible
formatMonetary({ value: 150500000n, currency: "BOB" }); // → '150.50 BOB'
```

---

## Glosario

| Término     | Significado |
| ----------- | ----------- |
| ALS | Application-Level Security — filtro en app, no RLS |
| CAE | Código de Actividad Económica — por producto |
| CUF | Código Único de Facturación (SIAT) |
| DLQ | Dead Letter Queue — eventos fallidos |
| RC-IVA | Régimen Complementario del IVA — retención 12.5% |
| Soft delete | Registro marcado con `deleted_at`, no eliminado |
| Party | Entidad unificada para Person/Organization con roles (Customer/Supplier/Employee) |
| Folio | Número de documento seqüencial por tipo (factura, receipt, etc.) |
| Engine | Componente reutilizable queextiende funcionalidad cross-dominio |

---

## Specialised Subagents

Invoke these agents para trabajo especializado en areas tecnicas especificas.

| Agent                   | File                                        | Use when                                            |
| ----------------------- | ------------------------------------------- | --------------------------------------------------- |
| `orchestrator`          | `.opencode/agents/orchestrator.md`          | Coordina todos los agentes, sintetiza resultados    |
| `erp-specialist`        | `.opencode/agents/erp-specialist.md`        | Patrones ERP, arquitectura, logica de dominio       |
| `accounting-specialist` | `.opencode/agents/accounting-specialist.md` | Double-entry, SIAT Bolivia, estados financieros     |
| `erp-auditor`           | `.opencode/agents/erp-auditor.md`           | Auditoria de negocio, reglas financieras            |
| `backend`               | `.opencode/agents/backend.md`               | NestJS, Bun, Prisma, API, servicios multi-tenant    |
| `frontend`              | `.opencode/agents/frontend.md`              | Angular 21, PrimeNG, TailwindCSS, Signals           |
| `db-architect`          | `.opencode/agents/db-architect.md`          | PostgreSQL, schema Prisma, migraciones, indices     |
| `postgres-specialist`   | `.opencode/agents/postgres-specialist.md`   | PostgreSQL especifico, performance, configuraciones |
| `security`              | `.opencode/agents/security.md`              | Auth, JWT, vulnerabilidades, exposicion de datos    |
| `code-reviewer`         | `.opencode/agents/code-reviewer.md`         | Code quality, best practices, security audit        |
| `performance`           | `.opencode/agents/performance.md`           | NestJS perf, bundle Angular, DB queries             |
| `qa`                    | `.opencode/agents/qa.md`                    | Jest, Karma, patrones de test, coverage             |
| `devops`                | `.opencode/agents/devops.md`                | Docker, CI/CD, infraestructura                      |
| `migrations`            | `.opencode/agents/migrations.md`            | Prisma migrate, rollbacks, migraciones de datos     |

---

## Available Skills

Usa estas skills para patrones detallados on-demand.

### Generic Skills (Any Project)

| Skill                     | Description                                 |
| ------------------------- | ------------------------------------------- |
| `typescript`              | Const types, flat interfaces, utility types |
| `tdd`                     | Test-Driven Development workflow            |
| `nest-performance-nestia` | NestJS AOT validation with Nestia/Typia     |
| `pytest`                  | Fixtures, mocking, markers                  |

### Project-Specific Skills

| Skill                       | Description                                   |
| --------------------------- | --------------------------------------------- |
| `erp`                       | Project overview, component navigation        |
| `nest-multi-tenant-core`    | Backend NestJS + Prisma multi-tenant patterns |
| `ng-standalone-signals-v20` | Frontend Angular 20 Standalone + Signals      |
| `multi-agent-review`        | Collaborative multi-agent code review         |

---

## Auto-invoke Skills

When performing these actions, ALWAYS invoke the corresponding skill FIRST:

| Action                                                                | Skill                     |
| --------------------------------------------------------------------- | ------------------------- |
| Creating or modifying entities, services, or modules in NestJS/Prisma | `nest-multi-tenant-core`  |
| Adding NestJS controllers, DTOs, or validations                       | `nest-performance-nestia` |
| General ERP development questions                                     | `erp`                     |
| Implementing features, fixing bugs, or refactoring                    | `tdd`                     |
| Writing TypeScript types/interfaces                                   | `typescript`              |
| Multi-agent collaborative review (analizar con agentes, juicio)       | `multi-agent-review`      |

---

## Estructura de Documentación

```
docs/
├── architecture/                      # Arquitectura y decisiones técnicas
│   ├── project_objective.md
│   ├── architectural_decisions.md     # AD-01 a AD-15
│   ├── database_design.md           # ALS, soft delete, Prisma $extends
│   ├── domain_events.md              # Contratos cross-módulo, non-blocking, DLQ
│   ├── helpers.md                    # BigInt/Decimal para dinero
│   ├── siat_integration.md           # SIAT completo (CUF, firma, QR)
│   ├── repository-pattern.md
│   ├── infrastructure.md
│   ├── infrastructure_production.md  # PgBouncer, BullMQ, Redis, Qdrant
│   ├── cross_domain_consolidation.md # Party model, Folio, validators
│   ├── frontend_architecture_redesign.md # OnPush, Signals, Dynamic UI
│   ├── ai_integration.md             # AI Gateway, RAG, OCR
│   ├── validators.md                 # NIT/CUF algorithms
│   ├── project_features.md
│   ├── implementation_plan.md
│   └── STRATEGIC_SCENARIOS.md
├── project_scope/                     # Módulos de negocio (fuente de verdad)
│   ├── administracion/ (7 archivos)
│   ├── inventario/ (7 archivos)
│   ├── ventas/ (6 archivos)
│   ├── compras/ (6 archivos)
│   ├── contabilidad/ (8 archivos)
│   └── cash_bank/ (6 archivos)
├── devops/                            # CI/CD, Docker, Backup
│   ├── cicd.md
│   ├── docker.md
│   └── backup.md
└── preparing/                         # Archivos de preparación (NO son fuente de verdad)
    └── [archivos de análisis e investigación]
```

> **Nota**: Los archivos en `preparing/` son вспомогательные — para referencia histórica, no como guía actual. Cualquier cambio en arquitectura debe reflejarse en este documento primero.