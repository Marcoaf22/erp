# Infraestructura y Despliegue del ERP

Este documento detalla el entorno donde vivirá el sistema, desde el desarrollo local hasta la producción en la nube, garantizando siempre el **bajo costo** y la **alta disponibilidad**.

---

## 1. Entorno de Desarrollo (Local)
Para mantener Windows limpio y ligero, usamos contenedores:
- **Herramienta:** **Docker Desktop** (o Podman Desktop como alternativa preferida por eficiencia).
- **Servicio Principal:** PostgreSQL 16-alpine (Soporte nativo para UUID v7).
- **Runtime:** **Bun** para ejecución de NestJS y scripts de automatización.
- **Persistencia:** Volumen `pgdata` para evitar pérdida de datos al apagar el contenedor.

## 2. Entorno de Producción (Servidor VPS)
Buscamos un costo mensual "plano" para que el margen de beneficio del ERP sea mayor.
- **Alojamiento:** VPS (Virtual Private Server) en proveedores de bajo costo (ej: Hetzner, DigitalOcean, Linode).
- **Especificaciones Mínimas:** 2GB RAM / 1 vCPU / 20GB SSD.
- **Sistema Operativo:** Ubuntu Server 22.04 LTS.
- **Proxy Inverso:** Nginx o Caddy para manejar SSL (HTTPS) y balanceo de carga.

## 3. Base de Datos en la Nube (Producción)
- **Proveedor:** **Neon.tech** o **Supabase (Self-hosted o Cloud)**.
- **Por qué:** Son bases de datos PostgreSQL balanceadas que escalan automáticamente según el tráfico.
- **Aislamiento:** Un solo clúster de DB para todos los tenants utilizando **Application-Level Security (ALS)** con Prisma $extends. No se utiliza Row-Level Security (RLS) porque Prisma ya filtra por tenantId automáticamente, y RLS añadiría overhead sin beneficio adicional (ver AD-01 en `architectural_decisions.md`).

## 4. Gestión de Backups (Estrategia 3-2-1)
La seguridad de los datos contables es innegociable.
- **Automático:** Backups diarios nativos del proveedor de base de datos (PITR).
- **Copia Externa (S3):** Script `cron` semanal que ejecuta `pg_dump` y sube el archivo comprimido a un "Bucket" de almacenamiento (ej: AWS S3, Cloudflare R2).
- **Exportación de Cliente:** Herramienta en el panel de `OWNER` para descargar un volcado (Excel/CSV) de sus propios datos maestros.

## 5. Almacenamiento de Archivos (S3)
Las facturas PDF y fotos de productos NO se guardan en la base de datos ni en el servidor local.
- **Servicio:** Almacenamiento compatible con S3.
- **Beneficio:** Escalabilidad ilimitada y menor uso de disco duro en el servidor VPS.

---

> [!TIP]
> **Integración CI/CD:**
> Planeamos usar GitHub Actions para que cada vez que subamos cambios a la rama `main`, el servidor se actualice automáticamente sin intervención manual.
