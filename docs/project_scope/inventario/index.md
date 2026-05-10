# Inventario

Módulo de gestión de productos, stock y movimientos físicos.

## Estructura

| Documento | Descripción |
|-----------|-------------|
| [index](./index.md) | Este archivo — resumen del módulo |
| [catalog.md](./catalog.md) | Productos, variantes, SKUs |
| [stock.md](./stock.md) | Almacenes, existencias, alertas |
| [lots.md](./lots.md) | Lotes, vencimientos, PEPS |
| [transfers.md](./transfers.md) | Traslados entre almacenes |
| [kits.md](./kits.md) | Productos compuestos |
| [cae.md](./cae.md) | Código de Actividad Económica |

## Dominio

- **Owner**: Inventario Module
- **Scope**: Product, Warehouse, StockMovement, Lot, Kit

## Integración

> Ver `contabilidad/entries.md` para contabilización de movimientos.
> Ver `architecture/domain_events.md` para contrato de eventos.

---

> El inventario es el "corazón físico" del ERP — toda venta afecta stock.