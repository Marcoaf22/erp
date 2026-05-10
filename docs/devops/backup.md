# Backup y Restauración

Estrategia de backup para PostgreSQL en Gentleman.Dots ERP.

## Tipos de Backup

| Tipo | Frecuencia | Retention | Uso |
|------|------------|-----------|-----|
| Full Dump | Diario | 30 días | Recuperación ante desastres |
| WAL | Continuo | 7 días | Point-in-time recovery |
| Export App | Bajo demanda | 30 días | Portabilidad de datos |

---

## PostgreSQL Full Dump

### Comando

```bash
# Full dump con compressión
pg_dump -U postgres -d gentlemandots \
  -Fc \
  -f backup_$(date +%Y%m%d).dump

# Con timestamp y compresión
pg_dump -U postgres -d gentlemandots \
  -Fc \
  | gzip > backup_$(date +%Y%m%d_%H%M%S).sql.gz
```

### Programación

```bash
# /etc/cron.d/backup-pg
0 2 * * * postgres /opt/backup/scripts/daily_dump.sh
```

### Script daily_dump.sh

```bash
#!/bin/bash
DATE=$(date +%Y%m%d)
BACKUP_DIR=/var/backups/postgres
RETENTION_DAYS=30

# Dump
pg_dump -U postgres gentlemandots | gzip > $BACKUP_DIR/daily_$DATE.sql.gz

# Cleanup old
find $BACKUP_DIR -name "daily_*.sql.gz" -mtime +$RETENTION_DAYS -delete
```

---

## WAL Archiving (Point-in-Time Recovery)

### Configuration (postgresql.conf)

```conf
wal_level = replica
max_wal_senders = 3
archive_mode = on
archive_command = 'cp %p /var/backups/wal/%f'
archive_timeout = 300  #强制每5分钟归档一次
```

### Restore PITR

```bash
# 1. Stop PostgreSQL
sudo systemctl stop postgresql

# 2. Restore full dump
pg_restore -U postgres -d gentlemandots /var/backups/postgres/daily_20260501.dump

# 3. Apply WAL up to point
pg_ctl -D /var/lib/postgresql/data restore_command = 'gunzip < /var/backups/wal/%f.gz |'
```

---

## Export/Import de Aplicación (Data Takeout)

> No confunir con backup deinfraestructura. Esto es para el "botón de pánico" del cliente.

Ver `administracion/data_export.md` para export de aplicación.

El export de aplicación es **complementario al backup**, no un reemplazo.

---

## Estrategia por Entorno

| Entorno | Backup Strategy |
|---------|-----------------|
| **DEV** | Dump manual antes de migrations |
| **STAGING** | Full dump semanal + WAL |
| **PROD** | Full dump diario + WAL continuo + offsite |

---

## Offsite Backup

```bash
# Ejemplo: sync a S3
aws s3 sync /var/backups/postgres s3://gd-backups/prod/ --storage-class GLACIER
```

### Rotación
- Último backup diario en caliente
- 7 backups diarios en Glacier
- 12 backups mensuales en Glacier

---

## Restore Testing

**REGLA**: Testear restore mensualmente.

```bash
# 1. Restaurar en environment de test
pg_restore -U postgres -d gentlemandots_test /var/backups/postgres/latest.dump

# 2. Verificar integrity
SELECT count(*) FROM "User";  -- debería tener datos

# 3. Test multi-tenant isolation
psql -U postgres -d gentlemandots_test -c "SELECT tenantId, count(*) FROM \"Product\" GROUP BY tenantId;"
```

---

## Disaster Recovery Plan

| Escenario | RTO | RPO | Procedimiento |
|-----------|-----|-----|-------------|
| DB corruption | 4h | 1h | Restore from dump + apply WAL |
| Data center loss | 24h | 1h | Restore from offsite backup |
| Accidental delete | 2h | 1h | Point-in-time recovery con WAL |
| Ransom attack | 48h | 1h | Restore from offline backup |