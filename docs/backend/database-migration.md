# Database Migration Guide

## Prerequisites

- PostgreSQL running on `localhost:5433`
- Database `erp_db` created
- User `erp_user` with password `erp_password`
- Environment variables in `backend/.env`

## Connection String

```env
DATABASE_URL="postgresql://erp_user:erp_password@localhost:5433/erp_db"
```

## Commands

### 1. Reset Database (Development Only)

Drops all tables, re-applies migrations, and runs seed.

```bash
cd backend
bunx prisma migrate reset --force
```

**⚠️ WARNING**: This deletes ALL data. Only use in development.

### 2. Apply Migrations to Existing Database

When the database already has tables but Prisma's migration history is out of sync:

```bash
cd backend

# Mark all existing migrations as applied (without running SQL)
bunx prisma migrate resolve --applied 20260428044824_init
bunx prisma migrate resolve --applied 20260428050143_use_uuid_default
bunx prisma migrate resolve --applied 20260428050202_use_uuid

# Now you can apply new migrations
bunx prisma migrate dev --name your_migration_name
```

### 3. Deploy Migrations (Production)

```bash
cd backend
bunx prisma migrate deploy
```

### 4. Run Seed Only

```bash
cd backend
bunx ts-node prisma/seed.ts
```

Or with npx:
```bash
cd backend
npx ts-node prisma/seed.ts
```

## Seed Data

The seed script (`prisma/seed.ts`) creates:

| Entity | Details |
|--------|---------|
| **Tenant** | `Demo Company`, subdomain: `demo` |
| **Role** | `Admin`, permissions: users, roles, tenants |
| **User** | `admin@demo.com` / `demo1234` |

Login credentials:
```
Email:    admin@demo.com
Password: demo1234
Tenant:   demo
```

## Migration History

| Migration | Date | Description |
|-----------|------|-------------|
| `20260101000000_init_uuidv7` | - | Initial UUID v7 setup |
| `20260428044824_init` | - | Creates all tables (Tenant, User, Role, Branch, Session, AuditLog, etc.) |
| `20260428050143_use_uuid_default` | - | UUID default configuration |
| `20260428050202_use_uuid` | - | UUID final setup |

## Troubleshooting

### Error: P3005 - Database schema is not empty

The database has tables but Prisma's migration table is empty.

**Solution (development)**:
```bash
bunx prisma migrate reset --force
```

**Solution (production with data)**:
```bash
bunx prisma migrate resolve --applied <migration_name>
```

Then continue with normal migrations.

### Error: Connection refused

Check PostgreSQL is running:
```bash
psql "postgresql://erp_user:erp_password@localhost:5433/erp_db" -c "SELECT 1"
```

### Verify Tables Exist

```sql
SELECT table_name FROM information_schema.tables WHERE table_schema = 'public';
```

## Schema vs Migration Naming

The schema.prisma uses snake_case mapping (`@@map("tenants")`) but migrations use PascalCase (`Tenant`).

Current status: migrations create `Tenant`, `User`, etc. Schema maps to `tenants`, `users`, etc.

This works because PostgreSQL searches tables case-insensitively by default. No action needed.

## Adding New Migrations

```bash
cd backend
bunx prisma migrate dev --name add_new_table
```

This creates a new migration file and applies it to the database.