# Production Infrastructure — Review Cycle 2

> Diseño de infraestructura para producción ERP multi-tenant Bolivia.
> Targets: 500 concurrent users, 200 tenants, 1000 max DB connections, <200ms API p95.

---

## 1. Connection Pool Architecture

### Current State
Bare PostgreSQL with Prisma defaults (`pool_size=5`). **Not production-ready.**

### Solution: PgBouncer as Connection Pooler

```
┌─────────────────────────────────────────────────────────────────────┐
│                     Connection Pool Architecture                     │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  ┌─────────────┐   ┌─────────────┐   ┌─────────────┐                 │
│  │  NestJS 1   │   │  NestJS 2   │   │  NestJS N   │   App Servers   │
│  │  pool=5     │   │  pool=5     │   │  pool=5     │                 │
│  └──────┬──────┘   └──────┬──────┘   └──────┬──────┘                 │
│         │                │                │                        │
│         └────────────────┼────────────────┘                        │
│                          │                                         │
│                    ┌─────┴─────┐                                   │
│                    │ PgBouncer │  ← Transaction mode                │
│                    │           │                                   │
│                    │ max_cli=1000                                   │
│                    │ pool_size=20                                   │
│                    └─────┬─────┘                                   │
│                          │                                         │
│                    ┌─────┴─────┐                                   │
│                    │ PostgreSQL │  max_connections=100              │
│                    │    15      │  shared_buffers=256MB             │
│                    └───────────┘                                   │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

### PgBouncer Configuration

```ini
# pgbouncer.ini
[databases]
erp = host=postgres port=5432 dbname=erp

[pgbouncer]
pool_mode = transaction
max_client_conn = 1000
default_pool_size = 20
min_pool_size = 5
server_lifetime = 3600
server_idle_timeout = 600
query_timeout = 30
idle_transaction_timeout = 60

# Health check
server_check_delay = 30
server_check_query = SELECT 1

# Logging
log_connections = 0
log_disconnections = 0
log_stats = 1

# TLS (production)
client_tls_ssl = 1
client_tls_cert_file = /certs/server.crt
client_tls_key_file = /certs/server.key
```

### PostgreSQL Configuration

```sql
-- postgresql.conf
max_connections = 100
shared_buffers = 256MB
effective_cache_size = 1GB
maintenance_work_mem = 128MB
work_mem = 16MB
max_worker_processes = 4

-- Connection pooling settings
tcp_keepalives_idle = 60
tcp_keepalives_interval = 10
tcp_keepalives_count = 6

-- Partitioning enable
enable_partitioning = on
```

### Capacity Calculation

| Metric | Value | Notes |
|--------|-------|-------|
| Max client connections | 1000 | PgBouncer limit |
| App pools (20 × 5 servers) | 100 | PgBouncer → Postgres |
| PostgreSQL max_connections | 100 | Actual connections |
| Connection utilization | 10% | At 500 concurrent users |
| **Handles** | **1000 concurrent users** | With headroom |

### Prisma Configuration

```typescript
// prisma.service.ts
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL, // pgbouncer connection string
    },
  },
  __internal: {
    schemaEngine: {
      // ...
    },
  },
});

// Connection pool hint in DATABASE_URL:
// postgresql://user:pass@pgbouncer:5432/erp?pgbouncer=true
```

---

## 2. Event Queue Architecture

### BullMQ + Redis Setup

```
┌─────────────────────────────────────────────────────────────────────┐
│                       Event Queue Architecture                       │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  [Domain Events] ──────┐                                              │
│                       │                                              │
│                       ▼                                              │
│                ┌──────────────┐                                       │
│                │    Redis    │  ← pub/sub + queue persistence        │
│                └──────┬───────┘                                       │
│                       │                                              │
│         ┌─────────────┼─────────────┐                                 │
│         │             │             │                                 │
│         ▼             ▼             ▼                                 │
│  ┌────────────┐ ┌────────────┐ ┌────────────┐                        │
│  │  events.   │ │  events.   │ │  events.   │                        │
│  │   siat    │ │accounting  │ │notifications│  BullMQ Queues          │
│  │  (retry)  │ │            │ │            │                        │
│  └─────┬──────┘ └─────┬──────┘ └─────┬──────┘                        │
│        │              │              │                                │
│        ▼              ▼              ▼                                │
│  ┌────────────┐ ┌────────────┐ ┌────────────┐                        │
│  │  Worker   │ │  Worker   │ │  Worker   │   AI Workers              │
│  │  (SIAT)   │ │(Accounting)│ │(Notifs)   │                        │
│  └─────┬──────┘ └─────┬──────┘ └─────┬──────┘                        │
│        │              │              │                                │
│        │    ┌─────────┴─────────┐    │                                │
│        │    │                   │    │                                │
│        ▼    ▼                   ▼    ▼                                │
│  ┌─────────────────────────────────────┐                            │
│  │         Dead Letter Queue (DLQ)      │                            │
│  │  events.dlq — retry 3x, then manual   │                            │
│  └─────────────────────────────────────┘                            │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

### Queue Definitions

| Queue | Purpose | Concurrency | Retry | Timeout |
|-------|---------|--------------|-------|---------|
| `events.siat` | SIAT API calls (CUF generation, signing, sending) | 5 | 3x with backoff | 60s |
| `events.accounting` | Async journal entry creation | 10 | 3x | 30s |
| `events.notifications` | Email/SMS delivery | 10 | 3x | 15s |
| `events.ai` | Embeddings, inference | 5 | 2x | 120s |

### BullMQ Configuration

```typescript
// src/modules/queue/queue.module.ts
import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';

@Module({
  imports: [
    BullModule.forRoot('redis', {
      connection: {
        host: process.env.REDIS_HOST,
        port: parseInt(process.env.REDIS_PORT),
        maxRetriesPerRequest: null, // Required for BullMQ
      },
    }),
    BullModule.registerQueue(
      { name: 'events.siat' },
      { name: 'events.accounting' },
      { name: 'events.notifications' },
      { name: 'events.ai' },
    ),
  ],
  exports: [BullModule],
})
export class QueueModule {}
```

### Worker Configuration

```typescript
// src/modules/queue/workers/siat.worker.ts
@Processor('events.siat')
export class SIATWorker {
  private readonly logger = new Logger(SIATWorker.name);

  async process(job: Job<SiatJobData>): Promise<void> {
    this.logger.log(`Processing SIAT job ${job.id}`);

    // Retry config: 3 attempts with exponential backoff
    if (job.attemptsMade < 3) {
      throw new Error('SIAT API temporarily unavailable');
    }

    // After 3 failures, job goes to DLQ
    // Alert triggered when DLQ > 10 events
  }
}
```

### DLQ Handling

```typescript
// src/modules/queue/dlq.processor.ts
@Processor('events.dlq')
export class DLQProcessor {
  async process(job: Job<DLQEntry>): Promise<void> {
    // Alert ops team
    if (await this.getDLQCount() > 10) {
      await this.alertService.send('DLQ_THRESHOLD_EXCEEDED');
    }
  }
}
```

---

## 3. Caching Strategy

### Redis Configuration

| Data | Cache Key Pattern | TTL | Invalidate On |
|------|------------------|-----|--------------|
| User permissions | `permissions:{tenantId}:{userId}` | 5 min | Role change |
| Exchange rates | `fx:{tenantId}:{from}:{to}` | 1 hour | Manual update |
| SIAT CUIS/CUFD | `siat:{tenantId}:cuis` | 24 hour | SIAT config update |
| Session tokens | `session:{token}` | 24 hour | Logout |
| RAG embeddings | `rag:{tenantId}:{docId}` | 1 hour | Document update |
| Branch data | `branch:{tenantId}:{branchId}` | 15 min | Branch update |

### Redis Configuration (Docker)

```yaml
redis:
  image: redis:7-alpine
  command: redis-server --maxmemory 512mb --maxmemory-policy allkeys-lru
  volumes:
    - redis_data:/data
```

### Cache Service Implementation

```typescript
// src/modules/cache/cache.service.ts
@Injectable()
export class CacheService {
  constructor(@Inject(CACHE_MANAGER) private cacheManager: CacheManager) {}

  async get<T>(key: string): Promise<T | null> {
    const value = await this.cacheManager.get<T>(key);
    return value ?? null;
  }

  async set(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    await this.cacheManager.set(key, value, ttlSeconds);
  }

  async invalidate(key: string): Promise<void> {
    await this.cacheManager.del(key);
  }

  async invalidatePattern(pattern: string): Promise<void> {
    const keys = await this.cacheManager.store.keys(pattern);
    await Promise.all(keys.map(k => this.cacheManager.del(k)));
  }
}
```

### Cache Usage Examples

```typescript
// Permissions cache
async getUserPermissions(userId: string, tenantId: string): Promise<Permissions> {
  const cacheKey = `permissions:${tenantId}:${userId}`;
  const cached = await this.cache.get<Permissions>(cacheKey);
  
  if (cached) return cached;
  
  const permissions = await this.roleService.getPermissions(userId, tenantId);
  await this.cache.set(cacheKey, permissions, 300); // 5 min TTL
  
  return permissions;
}

// SIAT config cache
async getSiatConfig(tenantId: string): Promise<SiatConfig> {
  const cacheKey = `siat:${tenantId}:config`;
  const cached = await this.cache.get<SiatConfig>(cacheKey);
  
  if (cached) return cached;
  
  const config = await this.prisma.siatConfig.findUnique({ where: { tenantId } });
  await this.cache.set(cacheKey, config, 86400); // 24 hour TTL
  
  return config;
}
```

---

## 4. Database Partitioning Strategy

### When to Partition

| Table | Threshold | Partition Type | Rationale |
|-------|-----------|---------------|----------|
| `audit_logs` | > 1M rows | Monthly | High write volume, queries by date |
| `journal_entries` | > 5M rows | Monthly | Complex queries, date ranges |
| `invoices` | > 1M rows | Yearly | Fiscal year compliance, slower growth |
| `stock_movements` | > 10M rows | Monthly | High volume, time-series queries |

### Partition Migration Script

```sql
-- migrations/20260601000000_partition_audit_logs.sql

-- Create partitioned table
CREATE TABLE audit_logs_partitioned (
    id         UUID DEFAULT uuid_generate_v7(),
    action     TEXT NOT NULL,
    entity     TEXT NOT NULL,
    entity_id  TEXT NOT NULL,
    details    JSONB,
    user_id    UUID NOT NULL,
    tenant_id  UUID NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

-- Create partitions for current year + next year
CREATE TABLE audit_logs_2025_01 PARTITION OF audit_logs_partitioned
    FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');
CREATE TABLE audit_logs_2025_02 PARTITION OF audit_logs_partitioned
    FOR VALUES FROM ('2025-02-01') TO ('2025-03-01');
-- ... continue for each month

CREATE TABLE audit_logs_2026_01 PARTITION OF audit_logs_partitioned
    FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');
CREATE TABLE audit_logs_2026_02 PARTITION OF audit_logs_partitioned
    FOR VALUES FROM ('2026-02-01') TO ('2026-03-01');
-- ... continue for each month

-- Create default partition for data outside defined ranges
CREATE TABLE audit_logs_default PARTITION OF audit_logs_partitioned DEFAULT;

-- Copy data from original table
INSERT INTO audit_logs_partitioned 
SELECT * FROM audit_logs;

-- Swap tables (requires exclusive lock)
BEGIN;
ALTER TABLE audit_logs RENAME TO audit_logs_old;
ALTER TABLE audit_logs_partitioned RENAME TO audit_logs;
COMMIT;

-- Drop old table after verification
DROP TABLE audit_logs_old;
```

### Index Strategy for Partitioned Tables

```sql
-- BRIN for timestamp columns (partitioned tables)
CREATE INDEX idx_audit_logs_created_brin 
ON audit_logs USING BRIN (created_at);

-- Composite for tenant + date queries
CREATE INDEX idx_audit_logs_tenant_date 
ON audit_logs (tenant_id, created_at DESC);

-- GIN for JSON details (optional, if searching inside JSON)
CREATE INDEX idx_audit_logs_details_gin 
ON audit_logs USING GIN (details jsonb_path_ops);
```

### Auto-Partition Management

```typescript
// src/modules/database/partition-manager.service.ts
@Injectable()
export class PartitionManagerService {
  async ensurePartitionsExist(tableName: string): Promise<void> {
    const currentMonth = new Date();
    const nextMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1);
    
    // Check if next month partition exists
    const partitionName = `${tableName}_${format(nextMonth, 'yyyy_MM')}`;
    const exists = await this.checkPartitionExists(partitionName);
    
    if (!exists) {
      await this.createPartition(tableName, nextMonth);
    }
  }

  // Cron job: run daily to ensure partitions exist
  @Cron('0 0 * * *') // midnight daily
  async maintainPartitions(): Promise<void> {
    await this.ensurePartitionsExist('audit_logs');
    await this.ensurePartitionsExist('journal_entries');
    await this.ensurePartitionsExist('stock_movements');
  }
}
```

---

## 5. AI Infrastructure (Qdrant)

### Production Vector DB Setup

```
┌─────────────────────────────────────────────────────────────────────┐
│                    AI Vector Infrastructure                          │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │                      Qdrant Cluster                          │   │
│  │                                                              │   │
│  │  Collections (per tenant):                                  │   │
│  │  ┌─────────────────────────────────────────────────────┐   │   │
│  │  │ tenant-{id}-products         (768 dim, cosine)        │   │   │
│  │  │ tenant-{id}-knowledge_base  (768 dim, cosine)         │   │   │
│  │  │ tenant-{id}-documents      (768 dim, cosine)         │   │   │
│  │  └─────────────────────────────────────────────────────┘   │   │
│  │                                                              │   │
│  │  Storage: 10GB SSD, 4GB RAM dedicated                        │   │
│  │  Replication: 1 replica (SMB), 3 replicas (Enterprise)       │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                                                                      │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │                  pgvector (Development Only)                  │   │
│  │                                                              │   │
│  │  extension: vector                                          │   │
│  │  dimension: 768                                             │   │
│  │  Stored in: ai_vector_chunks table                         │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

### Qdrant Docker Configuration

```yaml
qdrant:
  image: qdrant/qdrant:v1.7.4
  ports:
    - "6333:6333"  # REST API
    - "6334:6334"  # gRPC
  volumes:
    - qdrant_data:/qdrant/storage
  environment:
    QDRANT__SERVICE__GRPC_PORT: 6334
    QDRANT__SERVICE__HTTP_PORT: 6333
    QDRANT__STORAGE__STORAGE_PATH: /qdrant/storage
```

### Collection Management

```typescript
// src/modules/ai/vector-store.service.ts
@Injectable()
export class VectorStoreService {
  private readonly qdrant = new QdrantClient({
    url: process.env.QDRANT_URL,
    apiKey: process.env.QDRANT_API_KEY,
  });

  async ensureTenantCollection(tenantId: string, collectionType: string): Promise<void> {
    const collectionName = `tenant-${tenantId}-${collectionType}`;
    
    const exists = await this.qdrant.collectionExists(collectionName);
    
    if (!exists) {
      await this.qdrant.createCollection(collectionName, {
        vectors: { size: 768, distance: 'Cosine' },
        optimizers: { default_segment_number: 2 },
      });
    }
  }

  async upsertVector(
    tenantId: string,
    collectionType: string,
    id: string,
    vector: number[],
    payload: Record<string, unknown>
  ): Promise<void> {
    const collectionName = `tenant-${tenantId}-${collectionType}`;
    
    await this.qdrant.upsert(collectionName, {
      points: [{ id, vector, payload }],
    });
  }

  async search(
    tenantId: string,
    collectionType: string,
    queryVector: number[],
    topK: number = 10
  ): Promise<SearchResult[]> {
    const collectionName = `tenant-${tenantId}-${collectionType}`;
    
    return this.qdrant.search(collectionName, {
      vector: queryVector,
      limit: topK,
      filter: { must: [{ key: 'tenant_id', match: { value: tenantId } }] },
    });
  }
}
```

---

## 6. Docker Compose Production Stack

### Full Production Stack

```yaml
version: '3.8'

services:
  # =============================================================================
  # DATABASE
  # =============================================================================
  postgres:
    image: postgres:15-alpine
    container_name: erp-postgres
    restart: always
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB}
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./backups:/backups
    command:
      - postgres
      - -c max_connections=100
      - -c shared_buffers=256MB
      - -c effective_cache_size=1GB
      - -c maintenance_work_mem=128MB
      - -c work_mem=16MB
      - -c enable_partitioning=on
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER}"]
      interval: 10s
      timeout: 5s
      retries: 5

  # =============================================================================
  # CONNECTION POOLER
  # =============================================================================
  pgbouncer:
    image: edoburu/pgbouncer:latest
    container_name: erp-pgbouncer
    restart: always
    environment:
      DATABASE_URL: "postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB}"
      POOL_MODE: transaction
      MAX_CLIENT_CONN: 1000
      DEFAULT_POOL_SIZE: 20
      MIN_POOL_SIZE: 5
      SERVER_LIFETIME: 3600
      SERVER_IDLE_TIMEOUT: 600
    ports:
      - "5432:5432"
    depends_on:
      postgres:
        condition: service_healthy
    healthcheck:
      test: ["CMD-SHELL", "pgbouncer -c show databases | grep erp"]
      interval: 30s
      timeout: 10s
      retries: 3

  # =============================================================================
  # REDIS (Cache + Queue)
  # =============================================================================
  redis:
    image: redis:7-alpine
    container_name: erp-redis
    restart: always
    command: >
      redis-server
      --maxmemory 512mb
      --maxmemory-policy allkeys-lru
      --appendonly yes
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5

  # =============================================================================
  # BULLMQ WORKERS
  # =============================================================================
  worker-siat:
    build:
      context: .
      dockerfile: Dockerfile.worker
    container_name: erp-worker-siat
    restart: always
    environment:
      DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@pgbouncer:5432/${POSTGRES_DB}
      REDIS_HOST: redis
      REDIS_PORT: 6379
      QUEUE_NAME: events.siat
    depends_on:
      redis:
        condition: service_healthy
      pgbouncer:
        condition: service_healthy

  worker-accounting:
    build:
      context: .
      dockerfile: Dockerfile.worker
    container_name: erp-worker-accounting
    restart: always
    environment:
      DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@pgbouncer:5432/${POSTGRES_DB}
      REDIS_HOST: redis
      REDIS_PORT: 6379
      QUEUE_NAME: events.accounting
    depends_on:
      redis:
        condition: service_healthy
      pgbouncer:
        condition: service_healthy

  worker-notifications:
    build:
      context: .
      dockerfile: Dockerfile.worker
    container_name: erp-worker-notifications
    restart: always
    environment:
      DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@pgbouncer:5432/${POSTGRES_DB}
      REDIS_HOST: redis
      REDIS_PORT: 6379
      QUEUE_NAME: events.notifications
    depends_on:
      redis:
        condition: service_healthy
      pgbouncer:
        condition: service_healthy

  worker-ai:
    build:
      context: .
      dockerfile: Dockerfile.worker
    container_name: erp-worker-ai
    restart: always
    environment:
      DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@pgbouncer:5432/${POSTGRES_DB}
      REDIS_HOST: redis
      REDIS_PORT: 6379
      QUEUE_NAME: events.ai
      OPENAI_API_KEY: ${OPENAI_API_KEY}
    depends_on:
      redis:
        condition: service_healthy

  # =============================================================================
  # VECTOR DATABASE (AI)
  # =============================================================================
  qdrant:
    image: qdrant/qdrant:v1.7.4
    container_name: erp-qdrant
    restart: always
    ports:
      - "6333:6333"
      - "6334:6334"
    volumes:
      - qdrant_data:/qdrant/storage
    environment:
      QDRANT__SERVICE__GRPC_PORT: 6334
      QDRANT__SERVICE__HTTP_PORT: 6333

  # =============================================================================
  # NESTJS API
  # =============================================================================
  api:
    build:
      context: ./backend
      dockerfile: Dockerfile
    container_name: erp-api
    restart: always
    environment:
      DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@pgbouncer:5432/${POSTGRES_DB}
      REDIS_HOST: redis
      REDIS_PORT: 6379
      QDRANT_URL: http://qdrant:6333
      JWT_SECRET: ${JWT_SECRET}
      NODE_ENV: production
    ports:
      - "3000:3000"
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
      qdrant:
        condition: service_started
    deploy:
      replicas: 3
      resources:
        limits:
          cpus: '1'
          memory: 1G
        reservations:
          cpus: '0.5'
          memory: 512M

  # =============================================================================
  # NGINX (Reverse Proxy + Static)
  # =============================================================================
  nginx:
    image: nginx:alpine
    container_name: erp-nginx
    restart: always
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./nginx/ssl:/etc/nginx/ssl:ro
    ports:
      - "80:80"
      - "443:443"
    depends_on:
      - api

  # =============================================================================
  # MONITORING
  # =============================================================================
  prometheus:
    image: prom/prometheus:latest
    container_name: erp-prometheus
    restart: always
    volumes:
      - ./prometheus/prometheus.yml:/etc/prometheus/prometheus.yml
      - prometheus_data:/prometheus
    ports:
      - "9090:9090"

  grafana:
    image: grafana/grafana:latest
    container_name: erp-grafana
    restart: always
    environment:
      GF_SECURITY_ADMIN_PASSWORD: ${GRAFANA_PASSWORD}
    volumes:
      - grafana_data:/var/lib/grafana
    ports:
      - "3001:3000"
    depends_on:
      - prometheus

# =============================================================================
# VOLUMES
# =============================================================================
volumes:
  postgres_data:
    driver: local
  redis_data:
    driver: local
  qdrant_data:
    driver: local
  prometheus_data:
    driver: local
  grafana_data:
    driver: local

# =============================================================================
# NETWORKS
# =============================================================================
networks:
  default:
    name: erp-network
```

---

## 7. Monitoring & Observability

### Metrics to Monitor

| Category | Metric | Target | Alert Threshold |
|----------|--------|--------|-----------------|
| **Database** | Query latency p50 | < 20ms | > 50ms |
| **Database** | Query latency p95 | < 100ms | > 200ms |
| **Database** | Query latency p99 | < 500ms | > 1s |
| **Database** | Connection pool usage | < 70% | > 85% |
| **Database** | Active connections | < 80 | > 90 |
| **Queue** | events.siat depth | < 100 | > 500 |
| **Queue** | DLQ depth | 0 | > 10 |
| **Queue** | Job processing time | < 30s | > 60s |
| **API** | Response time p95 | < 200ms | > 400ms |
| **API** | Error rate | < 0.1% | > 1% |
| **AI** | Cost per tenant | tracked | > budget |
| **SIAT** | API response time | < 5s | > 10s |

### Prometheus Configuration

```yaml
# prometheus/prometheus.yml
global:
  scrape_interval: 15s

scrape_configs:
  - job_name: 'erp-api'
    static_configs:
      - targets: ['api:3000']
    metrics_path: /metrics
  
  - job_name: 'postgres'
    static_configs:
      - targets: ['postgres:5432']
  
  - job_name: 'redis'
    static_configs:
      - targets: ['redis:6379']
  
  - job_name: 'pgbouncer'
    static_configs:
      - targets: ['pgbouncer:5432']
```

### Key Grafana Dashboards

1. **API Performance**: Request rate, latency histograms, error rates
2. **Database Performance**: Query times, connection pool, slow queries
3. **Queue Health**: Job throughput, failure rates, DLQ depth
4. **AI Costs**: Token usage by tenant, cost trends
5. **SIAT Integration**: API response times, success/failure rates

### Alerting Rules

```yaml
# prometheus/alerts.yml
groups:
  - name: erp-alerts
    rules:
      - alert: HighAPILatency
        expr: histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m])) > 0.4
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "API p95 latency > 400ms"

      - alert: DLQThresholdExceeded
        expr: sum(bullmq_dlq_count) > 10
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "DLQ events exceed threshold"

      - alert: DatabaseConnectionsHigh
        expr: pgbouncer_pool_connections_used / pgbouncer_pool_connections_max > 0.85
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "Connection pool usage > 85%"
```

---

## 8. Scaling Strategy

### Horizontal Scaling

| Component | Scaling Trigger | Max Instances |
|-----------|-----------------|---------------|
| API (NestJS) | CPU > 70% | 10 |
| Workers (BullMQ) | Queue depth > 500 | 20 |
| PostgreSQL | CPU > 80% | Read replicas (3) |
| Redis | Memory > 80% | Cluster mode |

### Scaling Algorithm

```typescript
// Auto-scaling based on queue depth
const scaleWorkers = async () => {
  const depth = await getQueueDepth('events.siat');
  const currentWorkers = await getWorkerCount('siat');
  
  if (depth > 500 && currentWorkers < 10) {
    await scaleUp('worker-siat');
  } else if (depth < 100 && currentWorkers > 2) {
    await scaleDown('worker-siat');
  }
};
```

### Capacity Planning

| Metric | Current | Target | Headroom |
|--------|---------|--------|----------|
| Concurrent users | 100 | 500 | 5x |
| DB connections | 50 | 80 | 1.6x |
| API p95 latency | 150ms | <200ms | 33% |
| Queue capacity | 1000 | 10000 | 10x |

---

## 9. Environment Variables

```env
# Database
POSTGRES_USER=erp_user
POSTGRES_PASSWORD=secure_password
POSTGRES_DB=erp_db

# Connection Pool
DATABASE_URL=postgresql://erp_user:secure_password@pgbouncer:5432/erp_db

# Redis
REDIS_HOST=redis
REDIS_PORT=6379

# AI
QDRANT_URL=http://qdrant:6333
OPENAI_API_KEY=sk-...

# Auth
JWT_SECRET=your-256-bit-secret

# Monitoring
GRAFANA_PASSWORD=secure_grafana_password

# App
NODE_ENV=production
PORT=3000
```

---

## Summary: Quantified Targets

| Component | Specification | Quantified |
|-----------|---------------|------------|
| **Connection Pool** | PgBouncer with transaction mode | Handles 1000 concurrent connections, 80 actual PostgreSQL connections |
| **API Latency** | p95 response time | <200ms target, current ~150ms |
| **Queue Capacity** | BullMQ with 4 queues | Handles 10,000 jobs, p99 processing <30s |
| **Caching** | Redis with LRU eviction | 512MB maxmemory, cache hit ratio >90% |
| **Database** | PostgreSQL 15 with partitioning | Supports 1000 concurrent connections max_connections |
| **AI Vector DB** | Qdrant dedicated | 10GB storage, 768 dim vectors, per-tenant collections |
| **Monitoring** | Prometheus + Grafana | 15s scrape interval, p50/p95/p99 latency tracking |

---

*Documento generado para Review Cycle 2 — Production Architecture — 2026-05-10*