# DevOps Analysis — 2026-05-10

**Reviewer**: devops  
**Scope**: Docker, CI/CD, Infrastructure, Backup/Restore  
**Files**: docs/devops/*.md, docs/architecture/infrastructure.md

---

## CRITICAL Issues (Deployment Blockers)

### C1: CI/CD Pipeline is Placeholder Code
**Files**: `docs/devops/cicd.md`

The deploy jobs (`deploy-dev`, `deploy-staging`, `deploy-prod`) contain only `echo` statements:

```yaml
- name: Deploy to DEV
  run: |
    # SSH to dev server
    # docker compose pull
    # docker compose up -d
    echo "Deploying ${{ github.sha }} to DEV"
```

**Impact**: No actual deployment happens. This is a deployment blocker for all environments.  
**Missing**:
- SSH key setup for server access
- `docker login` for image registry
- Actual `docker compose` commands with environment variables
- Environment-specific configurations (dev/staging/prod)

---

### C2: Image Registry Not Defined
**Files**: `docs/devops/cicd.md`, `docs/devops/docker.md`

Docker images are built (`gd-backend:${{ github.sha }}`) but:
- No registry is configured (Docker Hub, GHCR, ECR, etc.)
- Images are not pushed after build (only saved as artifacts)
- No mechanism to pull images on target servers

**Impact**: Cannot deploy to production.  
**Missing**: 
- Registry configuration
- `docker push` steps
- Image versioning strategy

---

### C3: Multi-Tenant Backup Verification Missing
**Files**: `docs/devops/backup.md`

The restore test checks tenant isolation but only with a basic query:

```bash
psql -U postgres -d gentlemandots_test -c "SELECT tenantId, count(*) FROM \"Product\" GROUP BY tenantId;"
```

**Impact**: Does not verify soft delete (`deletedAt`) preservation, BigInt monetary values (scale 1_000_000), or journal entry integrity.  
**Missing**:
- BigInt monetary value verification
- Soft delete restoration test
- DLQ state verification
- Subdiarios consistency check

---

## HIGH Issues (Missing Infrastructure)

### H1: No Docker Compose for Production
**Files**: `docs/devops/docker.md`

The documented `docker-compose.yml` is development-only with host volumes:

```yaml
volumes:
  - ./backend/src:/app/src   # Dev mount - not for production
  - ./frontend/src:/app/src  # Dev mount - not for production
```

**Impact**: No production-ready compose file exists.  
**Missing**:
- Production `docker-compose.prod.yml`
- Non-root container users
- Read-only filesystem configuration
- Resource limits (memory, CPU)
- Logging configuration

---

### H2: No Nginx Configuration for Production
**Files**: `docs/devops/docker.md`

Nginx config exists but:
- No SSL/TLS configuration
- No rate limiting
- No DDoS protection
- No gzip compression settings
- No caching headers for static assets

---

### H3: No Healthcheck for Frontend
**Files**: `docs/devops/docker.md`

Backend has healthcheck, frontend does not:

```yaml
# Backend - has healthcheck
healthcheck:
  test: ["CMD", "curl", "-f", "http://localhost:3000/health"]

# Frontend - missing
```

**Impact**: Cannot verify frontend availability in deployments.

---

### H4: No Rollback Automation
**Files**: `docs/devops/cicd.md`

Rollback plan uses `previous-version` tag which doesn't exist in the documented workflow:

```bash
docker compose pull previous-version
docker compose up -d
```

**Impact**: No mechanism to tag/store previous successful deployment.  
**Missing**:
- Image tagging strategy (e.g., `gd-backend:latest`, `gd-backend:stable`)
- Automated rollback on healthcheck failure

---

### H5: No Secrets Management
**Files**: `docs/devops/cicd.md`, `docs/devops/docker.md`

Environment uses `${{ secrets.POSTGRES_PASSWORD }}` but:
- No mention of how secrets are provisioned
- No Vault, AWS Secrets Manager, or similar
- JWT_SECRET stored as env var (not ideal for production)

---

## MEDIUM Issues (Config Gaps)

### M1: Bun Runtime Not Documented
**Files**: `docs/devops/cicd.md`, `docs/devops/docker.md`, `docs/README.md`

`docs/README.md` states "Bun runtime para dev" but:
- All Dockerfiles use `node:20-alpine`
- CI/CD uses `NODE_VERSION: '20'`
- No Bun in any Docker configuration

**Impact**: Inconsistent stack documentation.

---

### M2: Missing Backup for DLQ State
**Files**: `docs/devops/backup.md`

Backup covers PostgreSQL data but:
- No mention of DLQ (Dead Letter Queue) messages backup
- DLQ contains failed domain events that may need replay

**Impact**: Failed events could be lost on disaster.

---

### M3: Inconsistent Documentation Between infra docs
**Files**: `docs/architecture/infrastructure.md` vs `docs/devops/*.md`

`infrastructure.md` mentions:
- Neon.tech or Supabase for production DB
- Row-Level Security (RLS) — **contradicts** `docs/README.md` AD-01 which states "ALS sobre RLS"

**Impact**: Confusion on actual security strategy.

---

### M4: Missing Resource Limits
**Files**: `docs/devops/docker.md`

No memory/CPU limits in any compose file:

```yaml
# Missing in production compose
deploy:
  resources:
    limits:
      memory: 512M
    reservations:
      memory: 256M
```

---

### M5: No Log Aggregation Strategy
**Files**: `docs/devops/docker.md`, `docs/devops/cicd.md`

Logs go to stdout only:
- No centralized logging (ELK, Loki, CloudWatch)
- No log rotation
- No structured logging configuration

---

### M6: Backup Script Missing Error Handling
**Files**: `docs/devops/backup.md`

```bash
#!/bin/bash
pg_dump ... | gzip > $BACKUP_DIR/daily_$DATE.sql.gz
# No verification that backup succeeded
# No alerting on failure
```

**Impact**: Silent backup failures could go unnoticed.

---

## DevOps Edge Cases NOT Covered

| Edge Case | Risk | Mitigation Missing |
|-----------|------|-------------------|
| Concurrent migrations during deploy | Schema mismatch, downtime | No migration lock strategy |
| Multi-region deployment | Latency, data consistency | No geo-routing docs |
| Database connection pool exhaustion | 503 errors under load | No pool size configuration |
| Frontend build failures | Broken deployments | No artifact validation |
| Secret rotation | Auth failures | No rolling secret strategy |
| Graceful shutdown | Request dropping | No drain period for nginx |
| ImagePullBackOff on K8s | Deployment frozen | No fallback registry |
| Backup during heavy write | Inconsistent dump | No backup window coordination |

---

## Missing Automation

| Missing | Priority | Impact |
|---------|----------|--------|
| Migration pipeline with lock | CRITICAL | Data corruption risk |
| Database schema validation before deploy | CRITICAL | Runtime errors |
| Automated rollback on failed healthcheck | HIGH | Extended downtime |
| Image signing / provenance | HIGH | Security vulnerability |
| Infrastructure as Code (Terraform/Ansible) | MEDIUM | Manual server setup |
| Automated backup restore testing (monthly) | MEDIUM | Undetected backup corruption |
| Log aggregation and alerting | MEDIUM | No observability |
| SSL certificate auto-renewal (Let's Encrypt) | MEDIUM | Certificate expiry |
| Load testing in CI/CD | LOW | Undetected bottlenecks |

---

## Summary

| Category | Count |
|----------|-------|
| CRITICAL | 3 |
| HIGH | 5 |
| MEDIUM | 6 |
| Edge cases not covered | 8 |
| Missing automation | 9 |

**Veredicto**: La documentación DevOps tiene una buena estructura conceptual (environments, backup types, rollback plan) pero carece de implementación real. El pipeline CI/CD es especialmente crítico — los jobs de deploy son placeholders. Además, existe una contradicción directa entre `infrastructure.md` (RLS) y `docs/README.md` (ALS sobre RLS) que debe resolverse.