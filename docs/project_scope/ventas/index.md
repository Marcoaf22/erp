# Ventas

Módulo de transacciones comerciales, facturación y relación con clientes.

## Estructura

| Documento | Descripción |
|-----------|-------------|
| [index](./index.md) | Este archivo — resumen del módulo |
| [pos.md](./pos.md) | Punto de venta |
| [crm.md](./crm.md) | Clientes, créditos, lealtad |
| [invoicing.md](./invoicing.md) | Facturación, correlativos |
| [fiscal.md](./fiscal.md) | SIAT, CUF, XML |
| [promotions.md](./promotions.md) | Promociones, precios |

## Dominio

- **Owner**: Ventas Module
- **Scope**: Sale, Invoice, Customer, Promotion, POS

## Integración

- Sale completed → emite `SaleCompleted` (ver `architecture/domain_events.md`)
- Invoice issued → emite `InvoiceIssued` (ver `architecture/siat_integration.md`)
- Venta afecta stock → `StockMovement` en Inventario

---

> Ventas es la "cara del negocio" — la interfaz principal del ERP.