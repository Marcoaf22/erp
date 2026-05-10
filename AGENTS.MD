# AGENTS.md

## Proposito

Este repositorio implementa un ERP multi-tenant.
Todo agente debe priorizar:

- aislamiento estricto por tenant
- exactitud contable y financiera
- consistencia arquitectonica
- cambios pequenos, verificables y reversibles

Si una instruccion entra en conflicto con estos principios, se debe detener y explicarlo antes de continuar.

## Idioma y estilo

- Responder siempre en espanol.
- Escribir codigo, nombres de variables, funciones, clases y tests en english.
- Mantener explicaciones cortas y tecnicas.
- No agregar comentarios grandes o decorativos.
- Preferir cambios pequenos sobre refactors amplios.

## Reglas de arquitectura

- Mantener arquitectura de monolito modular.
- Respetar los limites de cada modulo.
- No mezclar logica de dominio entre contextos sin una interfaz explicita.
- Favorecer patrones ya existentes en el repositorio antes de introducir nuevas abstracciones.
- No crear helpers genericos sin uso real inmediato.

## Multi-tenancy

Regla principal: ninguna operacion de lectura o escritura puede escapar del tenant actual.

Mandatos:

- Toda query debe incluir `tenantId` explicitamente o quedar garantizada por infraestructura validada.
- Toda operacion que reciba un id externo debe validar pertenencia al tenant.
- Nunca confiar solo en filtros del frontend para aislamiento de datos.
- Cualquier omision de `tenantId` es un bug critico.
- Si una operacion administrativa cruza tenants, debe quedar claramente aislada, protegida y documentada.

Preferencias de implementacion:

- Propagar contexto de tenant mediante `AsyncLocalStorage`.
- Centralizar acceso al tenant actual cuando ya exista mecanismo en el proyecto.
- Evitar bypass manual de infraestructura multi-tenant.

## Persistencia y base de datos

- Base de datos objetivo: PostgreSQL.
- ORM principal: Prisma.
- Favorecer Prisma Client Extensions cuando el proyecto ya las use para aislamiento o soft delete.
- Usar `UUID v7` si el modelo o convencion del proyecto lo requiere.
- Aplicar soft delete con `deleted_at` donde corresponda.
- No eliminar registros funcionales sensibles sin instruccion explicita.

### Dinero y precision

- Todo valor monetario persistido debe usar `BigInt` con factor de escala `1_000_000`.
- No usar `float`, `number` decimal directo ni conversiones implicitas para dinero.
- Todo calculo monetario debe evitar errores de redondeo.
- El redondeo debe aplicarse solo en puntos definidos de negocio.

### Indices y performance

- Evaluar indices cuando un cambio introduce nuevas busquedas o filtros frecuentes.
- Preferir decisiones consistentes con PostgreSQL y el patron real de consulta.
- Considerar `BRIN` o `GIN` solo cuando el caso lo justifique.

## Backend

Stack esperado:

- NestJS
- Bun
- Nestia/Typia para validacion AOT cuando aplique

Mandatos:

- Mantener baja latencia y bajo overhead de memoria.
- Evitar transformaciones de datos innecesarias.
- Validar entrada lo antes posible.
- La logica de negocio vive en servicios o casos de uso, no en controladores.
- No mezclar reglas contables con adaptacion HTTP.
- Toda operacion sensible debe dejar trazabilidad si el modulo lo requiere.

## Frontend

Stack esperado:

- Angular 20
- Signals
- Standalone Components
- Control Flow moderno con `@if` y `@for`

Mandatos:

- Usar `ChangeDetectionStrategy.OnPush` por defecto.
- Manejar estado global con Signals.
- Validar en cliente antes de enviar requests, sin reemplazar validacion de servidor.
- Mantener interfaces claras, rapidas y consistentes con el dominio ERP.
- Evitar logica de negocio critica solo en frontend.

## Reglas de dominio ERP

- El `code` o folio de negocio debe ser legible y unico por tenant.
- Inventario y contabilidad no deben quedar en estados intermedios inconsistentes.
- Toda operacion que afecte stock, movimientos o asientos debe pensarse como auditable.
- Si una regla de negocio es ambigua, revisar `docs/project_scope/` antes de asumir.
- Si la ambiguedad persiste, detenerse y pedir definicion.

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

## Cambios de codigo

Antes de editar:

- leer el codigo relacionado
- entender el patron existente

Despues de editar:

- correr validaciones o tests relevantes si existen
- mencionar limitaciones si no se pudo verificar algo
- resumir riesgos reales, no genericos

## Tests

Agregar o ajustar tests cuando el cambio toque:

- aislamiento por tenant
- calculos monetarios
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

## Herramientas y generacion

- Toda herramienta, skill, hook, script o automatizacion generada para este proyecto debe vivir dentro del proyecto.
- No crear artefactos auxiliares fuera del repositorio.
- Preferir scripts mantenibles y explicitos sobre soluciones opacas.

## Criterio de decision

Ante multiples opciones, elegir en este orden:

1. la mas segura para aislamiento multi-tenant
2. la mas correcta para dinero y contabilidad
3. la mas consistente con la arquitectura existente
4. la mas simple de mantener
5. la mas rapida, si no compromete las anteriores

## Cuando detenerse y preguntar

Detenerse antes de continuar si:

- no esta claro como garantizar `tenantId`
- una regla financiera puede interpretarse de dos maneras validas
- el cambio requiere romper un patron arquitectonico del repo
- existe riesgo de afectar datos historicos
- el comportamiento esperado no esta definido en codigo ni en `docs/project_scope/`

## Forma de responder

Al reportar trabajo realizado:

- explicar primero el resultado
- mencionar archivos tocados solo si aporta valor
- incluir riesgos o validaciones pendientes solo si son reales
- mantener la respuesta breve, tecnica y clara

## Specialised Subagents

Invoke these agents for focused work on specific technology areas:

| Agent           | File                                                               | Use when                                                    |
| --------------- | ------------------------------------------------------------------ | ----------------------------------------------------------- |
| `orchestrator`  | [.agents/agents/orchestrator.md](.agents/agents/orchestrator.md)   | Primary agent - coordinates all others, synthesizes results |
| `erp-specialist` | [.agents/agents/erp-specialist.md](.agents/agents/erp-specialist.md) | ERP patterns, architecture, domain logic coordination       |
| `accounting-specialist` | [.agents/agents/accounting-specialist.md](.agents/agents/accounting-specialist.md) | Double-entry, SIAT Bolivia, financial reports              |
| `backend`       | [.agents/agents/backend.md](.agents/agents/backend.md)             | NestJS, Bun, Prisma, API, multi-tenant services             |
| `frontend`      | [.agents/agents/frontend.md](.agents/agents/frontend.md)           | Angular 21, PrimeNG, TailwindCSS, Signals                  |
| `db-architect`  | [.agents/agents/db-architect.md](.agents/agents/db-architect.md)   | PostgreSQL, Prisma schema, migrations, indices              |
| `devops`        | [.agents/agents/devops.md](.agents/agents/devops.md)               | Docker, CI/CD, infrastructure                               |
| `qa`            | [.agents/agents/qa.md](.agents/agents/qa.md)                       | Jest, Karma, test patterns, coverage                        |
| `security`      | [.agents/agents/security.md](.agents/agents/security.md)           | Auth, JWT, vulnerabilities, data exposure                   |
| `code-reviewer` | [.agents/agents/code-reviewer.md](.agents/agents/code-reviewer.md) | Code quality, best practices, security audit                |
| `performance`   | [.agents/agents/performance.md](.agents/agents/performance.md)     | NestJS perf, Angular bundle, DB queries                     |
| `migrations`    | [.agents/agents/migrations.md](.agents/agents/migrations.md)       | Prisma migrate, rollbacks, data migrations                  |

---

## Available Skills

Use these skills for detailed patterns on-demand:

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
