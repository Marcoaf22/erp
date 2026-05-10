# Consensus Report Template

Use this template for Phase 3 (Synthesize) output.

```markdown
# Análisis Multi-Agente: [Module] — [Component]

**Fecha**: YYYY-MM-DD
**Proyecto**: Gentleman.Dots ERP (my)
**Módulo analizado**: [module]
**Metodología**: Revisión colaborativa multi-agente con consenso

---

## Agentes Participantes

| Agent | Rol | Focus |
|-------|-----|-------|
| `backend` | Backend Specialist | API design, validation, business logic, patterns |
| `db-architect` | DB Architect | Schema, queries, indexes, tenant isolation |
| `erp-auditor` | ERP Auditor | Business rules, audit trail, compliance |
| `security` | Security Auditor | Auth, authorization, vulnerabilities |
| `code-reviewer` | Code Reviewer | Code quality, patterns, technical debt |

---

## FASE 1: Análisis Independiente

### [Agent 1] Analysis

**Findings**:
- ...

**Issues**:
| Severity | Issue | Location |
|----------|-------|----------|
| CRITICAL | ... | file:line |

**Recommendations**:
- ...

### [Agent 2] Analysis
...

---

## FASE 2: Revisión Cruzada

### [Agent 1] — Phase 2

**Acuerdos**:
- [other agent]: [what agrees on]

**Desacuerdos**:
- [other agent]: [what disagrees on and why]

**Nuevos hallazgos**:
- ...

**Puntos de consenso**:
- ...

**Conflictos por resolver**:
- ...

### [Agent 2] — Phase 2
...

---

## CONSENSO FINAL

### 🔴 CRITICAL — Todos los agentes

| # | Issue | Files |
|---|-------|-------|
| 1 | | |

### 🟠 HIGH — 4+ agentes

| # | Issue | Files |
|---|-------|-------|
| 1 | | |

### 🟡 MEDIUM — 3+ agentes

| # | Issue | Files |
|---|-------|-------|
| 1 | | |

---

## Conflictos Resueltos

| Conflicto | Resolución |
|-----------|------------|
| | |

---

## Recomendaciones de Prioridad

### P0 (Inmediato — bloquea merge)
1. ...

### P1 (Esta semana)
1. ...

### P2 (Esta iteración)
1. ...

---

## Archivos Analizados

### Backend
- file path
- file path

### Frontend
- file path

---

## Notas

- [any additional context]

---

*Documento generado via multi-agent consensus workflow — N agentes, F fases de revisión*
```

## Phase Templates

### Phase 1 Prompt Template

```
You are the [AGENT] in a multi-agent review for [MODULE].

## Context
Project: Gentleman.Dots ERP — [Tech stack]
Focus: [what to analyze]

## What to Analyze
- [file 1]
- [file 2]

## Your Focus Areas
1. [area 1]
2. [area 2]
3. ...

## Output Format
Return markdown with:
- Findings
- Issues (CRITICAL/HIGH/MEDIUM/LOW)
- Recommendations
- Agreements (leave blank for phase 2)

Also save to engram: topic_key "review/[change]/[agent]-analysis", type "discovery"
```

### Phase 2 Prompt Template

```
You are the [AGENT] in Phase 2 (Cross-Review) of multi-agent consensus.

## Your Phase 1 Findings
- [summary]

## Other Agents' Analyses (read from engram)
Read: topic "review/[change]/*-analysis"

## Your Task
1. Read each agent's analysis
2. Mark agreements/disagreements
3. Identify consensus points

## Output Format
Return markdown with:
- Agreements with other agents
- Disagreements
- New findings from reading others
- Consensus points
- Conflicts to resolve

Update engram entry with Phase 2 content.
```