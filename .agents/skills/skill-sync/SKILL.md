---
name: skill-sync
description: >
  Sync skill metadata to AGENTS.md Auto-invoke sections.
  Trigger: After creating or modifying a skill, or when troubleshooting auto-invoke.
license: Apache-2.0
metadata:
  author: gentleman-programming
  version: "1.0"
  scope: [root]
  auto_invoke: "After creating or modifying a skill"
allowed-tools: Read, Edit, Write, Glob, Grep, Bash, WebFetch, WebSearch, Task
---

## When to Use

- After creating a new skill
- After modifying a skill's frontmatter
- When auto-invoke tables are out of sync
- When troubleshooting why a skill doesn't auto-load

## What It Does

Reads all `SKILL.md` files, extracts `metadata.scope` and `metadata.auto_invoke`, and generates the Auto-invoke tables in `AGENTS.md` files.

## Manual Run

```powershell
.\skills\skill-sync\assets\sync.ps1
```

## Scope Mapping

| Scope | AGENTS.md Location |
|-------|-------------------|
| `root` | Root `AGENTS.MD` |
| `backend` | `backend/AGENTS.md` |
| `frontend` | `frontend/AGENTS.md` |

## Resources

- **Script**: See [assets/sync.ps1](assets/sync.ps1)
