# Kits y Combos

## Producto Kit

Un kit es un producto compuesto cuya venta descuenta stock de sus componentes.

## Composición

```
Kit "Pack Oficina Completa"
├── Producto "Cuaderno A4" × 5
├── Producto "Bolígrafo Azul" × 10
└── Producto "Resaltador" × 3
```

## Al Vender un Kit

1. Se descuenta stock de cada componente según cantidad
2. Se genera movimiento de stock tipo `KIT_SALE` referencing the kit sale

## Atomicidad — Stock + Contabilidad

La venta de un kit implica DOS operaciones que DEBEN ser atómicas:

1. **Descuento de stock** de componentes en Inventario
2. **Generación de asientos contables** en Contabilidad

### Regla de Atomicidad

> Si el asiento contable falla, el descuento de stock se revierte (rollback).

### Flujo Transaccional

```
1. Validar stock disponible de todos los componentes
   → Si no hay stock, venta rechazada (no se genera evento)

2. Publicar KitSaleCompleted event
   → Subscribers: Inventario + Contabilidad

3. Inventario suscriptor:
   - Descuenta stock de componentes
   - Publish response: OK o FAIL

4. Contabilidad suscriptor:
   - Genera asiento desglosado:
     DEBE: Costo Mercadería Vendida (por cada componente)
     HABER: Inventario (por cada componente)
   - Publish response: OK o FAIL

5. Si todos los subscribers confirman:
   → Transacción commitada
   → Sale completada

6. Si cualquier subscriber falla:
   → Rollback: stock revertido
   → Evento va a DLQ
   → Alerta: "Kit sale failed - stock reverted"
```

### Contabilización

Ver `contabilidad/entries.md` § Kits para asientos contables.

Cuando se vende un kit:
- Ingreso: precio total del kit
- Costo: suma del costo de componentes (desglosado por cada uno)

## Evento

> Ver `architecture/domain_events.md` — `KitSaleCompleted` con payload completo.

## Restricciones

- Un kit no puede contener otro kit
- Todos los componentes deben tener stock disponible en momento de venta
- Si un componente no tiene stock, la venta del kit falla
- El evento `KitSaleCompleted` incluye rollback de stock si falla contabilidad

## Configuración

```
Product "Pack Oficina" {
  isKit: true
  components: [
    { productId: "xxx", quantity: 5 },
    { productId: "yyy", quantity: 10 }
  ]
}
```