# Compras

Módulo de gestión de proveedores, órdenes de compra, recepción de mercadería y facturas de proveedor.

## Estructura

| Documento | Descripción |
|-----------|-------------|
| [index](./index.md) | Este archivo — resumen del módulo |
| [suppliers.md](./suppliers.md) | Gestión de proveedores |
| [purchase_orders.md](./purchase_orders.md) | Órdenes de compra |
| [goods_receipt.md](./goods_receipt.md) | Recepción de mercadería |
| [purchase_invoice.md](./purchase_invoice.md) | Factura de proveedor + asientos |
| [accounting.md](./accounting.md) | Asientos contables automáticos |

## Dominio

- **Owner**: Compras Module
- **Scope**: Supplier, PurchaseOrder, GoodsReceipt, PurchaseInvoice

## Integración

- PurchaseInvoice gener → emite `PurchaseCompleted` (ver `architecture/domain_events.md`)
- `PurchaseCompleted` subscriber: Contabilidad → genera asiento de compra
- GoodsReceipt → actualiza stock en Inventario

---

> Compras es el origen del flujo de inventario y contable del ERP.