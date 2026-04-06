# Diseño de Base de Datos (Alta Escala y Optimización Absoluta)

Este documento define la arquitectura de persistencia para el ERP, diseñada para manejar millones de registros con un consumo mínimo de recursos.

---

## 1. Estrategia de Particionamiento (Mensual)
Para evitar que las tablas crezcan indefinidamente y degraden el rendimiento, implementaremos **Particionamiento por Rango (Range Partitioning)** mensual en las tablas de alta carga:
- **Tablas Particionadas:** `invoices`, `stock_movements`, `journal_entries`.
- **Beneficio:** PostgreSQL solo escaneará el "segmento" del mes consultado (Partition Pruning).
- **Regla de Oro:** Ninguna consulta debe hacerse sin filtro de fecha si se busca optimización absoluta.

## 2. Índices de Alto Rendimiento
- **Fecha y Cronología:** Usaremos índices **BRIN (Block Range Index)**. Son 1000x más pequeños que los B-Tree normales, ideales para millones de filas ordenadas por tiempo.
- **Búsqueda de Texto:** Usaremos índices **GIN** sobre columnas `tsvector` para Full Text Search instantáneo en productos y clientes (evitando el `LIKE '%...%'`).
- **Claves Primarias:** Usaremos **UUID v7** (secuenciales) para mantener los índices de búsqueda ordenados físicamente en disco.

## 3. Manejo de Dinero (Precisión y Velocidad)
- **Tipo de Dato:** `BIGINT`.
- **Estrategia:** Guardaremos todos los montos multiplicados por 10,000 (ej: $10.50 -> 105000).
- **Razón:** Las matemáticas de enteros en la CPU son nativas y extraordinariamente más rápidas que los decimales, ahorrando ciclos de servidor.

## 4. Estrategia de Búsqueda y UX
Para proteger la base de datos, el sistema se comportará así:
- **Vistas por Defecto:** Mostrarán siempre los **Últimos 30 Días**. Esto limita la búsqueda a máximo 2 particiones mensuales.
- **Búsqueda Directa:** Por ID o Número de Factura (Campo Único), se permite la búsqueda en todo el historial mediante índices B-Tree específicos.
- **Búsqueda Histórica:** El usuario deberá abrir filtros avanzados para consultar años anteriores, activando conscientemente la carga de datos viejos.

## 5. Seguridad de Aislamiento (RLS)
- **Mecanismo:** **PostgreSQL Row-Level Security**.
- **Lógica:** Implementación por `tenant_id` a nivel de motor de base de datos para evitar fugas de información entre empresas.
