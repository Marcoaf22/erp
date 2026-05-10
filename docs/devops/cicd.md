# CI/CD — Pipeline de Despliegue

Pipeline para Gentleman.Dots ERP multi-tenant.

## Environments

| Environment | Branch | Deploy Trigger | Approvals |
|-------------|--------|----------------|-----------|
| DEV | `develop` | Push | Auto |
| STAGING | `staging` | PR merge | 1 approver |
| PROD | `main` | Release tag | 2 approvers |

---

## GitHub Actions — Pipeline Principal

### workflow.yml

```yaml
name: CI/CD

on:
  push:
    branches: [develop, staging, main]
  pull_request:
    branches: [develop, staging, main]

env:
  NODE_VERSION: '20'
  POSTGRES_PASSWORD: ${{ secrets.POSTGRES_PASSWORD }}

jobs:
  # ─────────────────────────────────────────────────────────
  # LINT & TYPE CHECK
  # ─────────────────────────────────────────────────────────
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: 'npm'
      - run: npm ci
      - run: npm run lint
      - run: npm run type-check

  # ─────────────────────────────────────────────────────────
  # TEST
  # ─────────────────────────────────────────────────────────
  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:15-alpine
        env:
          POSTGRES_PASSWORD: ${{ secrets.POSTGRES_PASSWORD }}
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: 'npm'
      - run: npm ci
      - run: npm run test:cov
      - uses: codecov/codecov-action@v4

  # ─────────────────────────────────────────────────────────
  # BUILD
  # ─────────────────────────────────────────────────────────
  build:
    runs-on: ubuntu-latest
    needs: [lint, test]
    steps:
      - uses: actions/checkout@v4

      - name: Build Backend
        run: |
          cd backend
          docker build -t gd-backend:${{ github.sha }} .

      - name: Build Frontend
        run: |
          cd frontend
          docker build -t gd-frontend:${{ github.sha }} .

      - name: Save images to cache
        uses: actions/upload-artifact@v4
        with:
          name: docker-images
          path: |
            backend/Dockerfile
            frontend/Dockerfile

  # ─────────────────────────────────────────────────────────
  # DEPLOY TO DEV
  # ─────────────────────────────────────────────────────────
  deploy-dev:
    runs-on: ubuntu-latest
    needs: [build]
    if: github.ref == 'refs/heads/develop'
    environment:
      name: dev
    steps:
      - name: Deploy to DEV
        run: |
          # SSH to dev server
          # docker compose pull
          # docker compose up -d
          echo "Deploying ${{ github.sha }} to DEV"

  # ─────────────────────────────────────────────────────────
  # DEPLOY TO STAGING
  # ─────────────────────────────────────────────────────────
  deploy-staging:
    runs-on: ubuntu-latest
    needs: [build]
    if: github.ref == 'refs/heads/staging'
    environment:
      name: staging
    steps:
      - name: Deploy to STAGING
        run: |
          echo "Deploying ${{ github.sha }} to STAGING"

  # ─────────────────────────────────────────────────────────
  # DEPLOY TO PROD
  # ─────────────────────────────────────────────────────────
  deploy-prod:
    runs-on: ubuntu-latest
    needs: [build]
    if: startsWith(github.ref, 'refs/tags/v')
    environment:
      name: production
    steps:
      - name: Deploy to PROD
        run: |
          echo "Deploying ${{ github.sha }} to PROD"
          # Requires manual approval in GitHub Environment
```

---

## Rollback Plan

### Automatic Rollback

Si los healthchecks fallan después de deploy:

```yaml
- name: Healthcheck
  run: |
    curl -f http://backend:3000/health || exit 1
    curl -f http://frontend/health || exit 1

- name: Rollback on failure
  if: failure()
  run: |
    docker compose pull previous-version
    docker compose up -d
```

### Manual Rollback

```bash
# Identificar versión anterior
docker images | grep gd-backend

# Rollback
docker tag gd-backend:<previous-sha> gd-backend:latest
docker compose up -d

# Verify
curl http://backend:3000/health
```

---

## Feature Flags

Para aislar deploys de features:

```yaml
# NO deployar features no terminadas
# Usar environment variables para feature flags
FEATURE_NEW_POS=true
FEATURE_KITS=true
```

---

## Notifications

```yaml
- name: Notify failures
  if: failure()
  uses: slackapi/slack-github-action@v1
  with:
    channel: '#deploy-alerts'
    status: ${{ job.status }}
```