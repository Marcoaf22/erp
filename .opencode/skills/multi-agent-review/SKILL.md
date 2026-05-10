---
name: multi-agent-review
description: >
  Collaborative multi-agent code review with dynamic agent selection based on task context.
  Trigger: When user says "review with agents", "analizar con agentes",
           "multi-agent review", "revisión colaborativa", "juicio de agentes".
license: Apache-2.0
metadata:
  author: gentleman-programming
  version: "2.0"
  scope: [root]
  auto_invoke: "multi-agent review,analizar con agentes,revisión colaborativa,juicio de agentes"
allowed-tools: Read, Edit, Write, Glob, Grep, Bash, WebFetch, WebSearch, Task, Delegate, engram_mem_search, engram_mem_save, engram_mem_context
---

# Multi-Agent Review Workflow v2.0

## Purpose

Dynamic collaborative code review where the orchestrator intelligently selects only relevant subagents based on the task context. No hardcoded agent lists — agents are discovered and filtered by relevance.

## Core Innovation

Previous versions hardcoded 5 agents for every review. v2.0 uses **task-driven agent discovery**:

1. Parse the user's request to identify what needs review
2. Scan for relevant agent definitions (`.opencode/agents/*.md`)
3. Match agents by **triggers**, **focus areas**, and **file patterns**
4. Only invoke agents whose expertise matches the task

## Agent Registry (Dynamic Discovery)

Agents are discovered at runtime from `.opencode/agents/*.md`. Each agent file defines:

```yaml
# Agent capabilities manifest (in each .opencode/agents/{name}.md frontmatter)
triggers: [keywords that activate this agent]
focus: [what this agent specializes in]
filePatterns: [which files this agent should review]
scope: [backend|frontend|db|security|accounting|erp|all]
```

### Current Available Agents

| Agent | File | Primary Scope | Key Triggers |
|-------|------|---------------|--------------|
| `erp-specialist` | `.opencode/agents/erp-specialist.md` | Architecture, domain logic | "módulo", "arquitectura", "integración" |
| `accounting-specialist` | `.opencode/agents/accounting-specialist.md` | Double-entry, SIAT Bolivia | "contabilidad", "IVA", "asientos", "SIAT" |
| `erp-auditor` | `.opencode/agents/erp-auditor.md` | Business, financial audit | "auditoría", "reportes", "estados financieros" |
| `migrations` | `.opencode/agents/migrations.md` | Prisma, data migrations | "migration", "prisma", "schema", "seed" |
| `orchestrator` | `.opencode/agents/orchestrator.md` | Coordination, synthesis | "orquestar", "coordinar", "síntesis" |
| `performance` | `.opencode/agents/performance.md` | NestJS perf, Angular bundle | "performance", "optimización", "bundle", "N+1" |
| `code-reviewer` | `.opencode/agents/code-reviewer.md` | Code quality, patterns | "code review", "patrones", "clean code" |
| `security` | `.opencode/agents/security.md` | Auth, JWT, vulnerabilities | "auth", "seguridad", "JWT", "vulnerabilidad" |
| `qa` | `.opencode/agents/qa.md` | Jest, Karma, test patterns | "test", "coverage", "testing" |
| `devops` | `.opencode/agents/devops.md` | Docker, CI/CD, infra | "docker", "ci/cd", "infraestructura" |
| `db-architect` | `.opencode/agents/db-architect.md` | PostgreSQL, Prisma schema | "database", "schema", "índices", "postgres" |
| `frontend` | `.opencode/agents/frontend.md` | Angular, components | "frontend", "angular", "componente", "UI" |
| `backend` | `.opencode/agents/backend.md` | NestJS, API, services | "backend", "nestjs", "api", "servicio" |
| `postgres-specialist` | `.opencode/agents/postgres-specialist.md` | PostgreSQL specifics | "postgres", "sql", "query" |

> **Nota**: Este archivo se actualiza automáticamente cuando se agregan nuevos agentes a `.opencode/agents/`.

### Adding New Agents

Create `.opencode/agents/{name}.md` following the manifest pattern. The workflow will auto-detect and include new agents matching the task.

## Dynamic Agent Selection Algorithm

```
Input: User task description + files to analyze

1. PARSE TASK CONTEXT
   - Extract keywords: [inventario, formulario, API, SIAT, schema, auth, ...]
   - Identify scope: [backend|frontend|db|accounting|security|all]
   - Identify domain: [ventas|inventory|accounting|admin|common]

2. DISCOVER AVAILABLE AGENTS
   - Glob `.opencode/agents/*.md` to list all agent definitions
   - Read each agent's triggers and focus areas

3. SCORE AGENTS BY RELEVANCE
   For each agent, calculate relevance score:
   - +3 points per matching trigger keyword
   - +2 points if scope matches task scope
   - +2 points if agent focuses on same domain
   - +1 point if filePatterns match any files being analyzed

4. SELECT TOP AGENTS
   - Minimum threshold: score >= 2
   - Maximum agents: 5 (to avoid overwhelming)
   - Always include at least 1 agent if any match

5. EXECUTE PHASE 1 WITH SELECTED AGENTS
```

### Scope-to-Agent Mapping Heuristics

| Task Scope   | Primary Agents                | Secondary Agents        |
| ------------ | ----------------------------- | ----------------------- |
| `backend`    | backend, erp-specialist       | security, db-architect  |
| `frontend`   | frontend, erp-specialist      | code-reviewer           |
| `database`   | db-architect                  | backend, erp-specialist |
| `accounting` | accounting-specialist         | erp-specialist, backend |
| `security`   | security                      | backend, erp-specialist |
| `all`        | erp-specialist + top 2 scored | all matching            |

### Domain-to-Agent Mapping

| Domain         | Relevant Agents                                     |
| -------------- | --------------------------------------------------- |
| `inventario`   | erp-specialist, db-architect, accounting-specialist |
| `ventas`       | erp-specialist, accounting-specialist, backend      |
| `admin`        | erp-specialist, backend, frontend, security         |
| `contabilidad` | accounting-specialist, erp-specialist               |
| `auth`         | security, backend, erp-specialist                   |

## Workflow Phases

### Phase 1: Independent Analysis (Parallel)

**Orchestrator tasks:**

1. Parse task context (keywords, scope, domain)
2. Discover agents from `.opencode/agents/*.md`
3. Score and select relevant agents
4. Launch selected agents in parallel via `Delegate`
5. Collect Phase 1 outputs

**Each Agent:**

- Receives: task context + specific files to review + focus areas
- Produces: findings with severity (CRITICAL/HIGH/MEDIUM/LOW)
- Saves to engram: `review/{change}/{agent}-analysis`
- Returns analysis in markdown format

### Phase 2: Cross-Review (Parallel)

**Orchestrator tasks:**

1. Launch each Phase 1 agent again with all Phase 1 findings
2. Each agent reads others' analyses from engram
3. Marks agreements/disagreements
4. Identifies consensus and conflicts

**Each Agent:**

- Reads: `review/{change}/*-analysis`
- Produces: cross-review markdown
- Updates engram: `review/{change}/{agent}-cross-review`

### Phase 3: Synthesize

**Orchestrator tasks:**

1. Read all Phase 2 outputs
2. Identify consensus items (severity by agreement count)
3. Resolve conflicts with reasoning
4. Produce final consensus report
5. Save to `docs/{scope}/analisis-{topic}.md`
6. Update engram summary

## Output Formats

### Phase 1 Output (per agent)

```markdown
# [Agent] Analysis — [Component]

## Scope

[What this agent focused on]

## Findings

- [Observations]

## Issues

| Severity | Issue | Location  |
| -------- | ----- | --------- |
| CRITICAL | ...   | file:line |
| HIGH     | ...   | file:line |

## Recommendations

- [Actionable items]

## Agreements

Leave blank — Phase 2 updates this
```

### Phase 2 Output (per agent)

```markdown
# Phase 2: [Agent] — Cross-Review

## Agreements

- [agent]: [agrees on]

## Disagreements

- [agent]: [disagrees and why]

## New Findings

- [From reading other agents]

## Consensus Points

- [Items agreed across agents]

## Conflicts

- [Items where consensus not reached]
```

### Phase 3 Consensus Report

```markdown
# Análisis Multi-Agente: [Module]

**Fecha**: YYYY-MM-DD
**Proyecto**: Gentleman.Dots ERP
**Tarea**: [user's original request]
**Agentes seleccionados**: [dynamic list based on task]

---

## Agentes Participantes

| Agent                 | Scope        | Relevance Score |
| --------------------- | ------------ | --------------- |
| erp-specialist        | Architecture | 8               |
| accounting-specialist | SIAT/IVA     | 6               |
| ...                   | ...          | ...             |

---

## CRITICAL (Todos acuerdan)

| #   | Issue | Files | Agent Consensus |
| --- | ----- | ----- | --------------- |

## HIGH (3+ acuerdan)

...

## MEDIUM (2+ acuerdan)

...

## Conflictos Resueltos

| Conflicto | Resolución |

## Recomendaciones Prioritarias

### P0 (Inmediato)

### P1 (Esta semana)

### P2 (Esta iteración)

---

_Documento generado via multi-agent consensus workflow (v2.0 — dynamic selection)_
```

## Severity Definitions

| Severity     | Meaning                                                       | Consensus Required     |
| ------------ | ------------------------------------------------------------- | ---------------------- |
| **CRITICAL** | Security bug or multi-tenant isolation failure. Blocks merge. | All selected agents    |
| **HIGH**     | Important issue but not blocking. Fix soon.                   | 75% of selected agents |
| **MEDIUM**   | Recommended improvement. Can wait.                            | 50% of selected agents |
| **LOW**      | Nitpick or technical debt. Nice to have.                      | Any agent              |

## Engram Persistence

| Phase   | topic_key                              | Content                       |
| ------- | -------------------------------------- | ----------------------------- |
| Phase 1 | `review/{change}/{agent}-analysis`     | Full analysis markdown        |
| Phase 2 | `review/{change}/{agent}-cross-review` | Cross-review markdown         |
| Phase 3 | `review/{change}/consensus-report`     | Final report + links to P1/P2 |

## Example: Dynamic Selection Scenarios

### Scenario 1: "Analizar formulario de usuario admin"

```
Task: admin user form (frontend + backend)
Keywords: [formulario, usuario, admin, frontend]
Scope: all (frontend + backend)
Domain: admin

Discovery:
- erp-specialist.md: triggers [módulo, arquitectura, integración] → matches "módulo" + "arquitectura"
- accounting-specialist.md: triggers [contabilidad, IVA, asientos, SIAT] → no match
- frontend (not found as file, but AGENTS.md lists it) → matches "frontend" + "formulario"

Scoring:
- erp-specialist: score 4 (scope + domain + triggers)
- frontend: score 5 (keywords + scope match)

Selected: [erp-specialist, frontend]
```

### Scenario 2: "Revisar módulo de inventario"

```
Task: inventory module (backend + db + accounting)
Keywords: [inventario, stock, movimientos, warehouse]
Scope: all
Domain: inventario

Discovery:
- erp-specialist: triggers [módulo, arquitectura, integración] → matches "módulo"
- accounting-specialist: triggers [contabilidad, asientos] → matches "asientos"
- db-architect (not found as file): matches "inventario" + "db"

Scoring:
- erp-specialist: score 6
- accounting-specialist: score 4 (matches domain)
- db-architect: score 5 (matches inventory + db)

Selected: [erp-specialist, accounting-specialist, db-architect]
```

### Scenario 3: "Análisis de invoices SIAT"

```
Task: SIAT invoice compliance
Keywords: [SIAT, invoice, facturación, CUF, IVA]
Scope: accounting + backend
Domain: ventas/accounting

Discovery:
- erp-specialist: triggers [arquitectura] → partial match
- accounting-specialist: triggers [SIAT, facturación, IVA] → EXACT MATCH (score 9)

Scoring:
- accounting-specialist: score 9 (all keywords match)
- erp-specialist: score 3

Selected: [accounting-specialist, erp-specialist]
```

## Improvements Over v1.0

| Aspect             | v1.0 (Hardcoded)                            | v2.0 (Dynamic)                   |
| ------------------ | ------------------------------------------- | -------------------------------- |
| Agent count        | Always 5                                    | 1-5 based on task                |
| Agent selection    | Fixed list                                  | Keyword + scope + domain scoring |
| New agents         | Requires skill update                       | Auto-discovered from filesystem  |
| Irrelevant reviews | Agents commented on areas outside expertise | Only agents whose triggers match |
| Performance        | 5 parallel calls always                     | Minimal calls for simple tasks   |
| Extensibility      | Modify SKILL.md                             | Add new .md file                 |

## Related Skills

- `erp` - Project overview
- `skill-sync` - To update AGENTS.md after skill changes
