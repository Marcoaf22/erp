# Asientos Contables

## Partida Doble

Todo asiento tiene debe = haber.

```
DEBE (izquierda) = HABER (derecha)
```

## Generación Automática

Los módulos publican eventos (ver `architecture/domain_events.md`):

### Venta POS
```
DEBE: 1.1.1 Caja (monto total con IVA e IT)
HABER: 4.1.01 Ventas (subtotal)
HABER: 2.1.01 IVA Dédito (13%)
HABER: 2.1.03 IT por Pagar (3% del subtotal)
```

**Nota**: Si se incluye IT en la transacción, el DEBE debe ser igual a Ventas + IVA + IT. Ejemplo para 100 BOB subtotal:
```
DEBE: 1.1.1 Caja              116.00  (100 + 13 + 3)
HABER: 4.1.01 Ventas          100.00
HABER: 2.1.01 IVA Dédito       13.00
HABER: 2.1.03 IT por Pagar      3.00
```

### Venta Kit
```
DEBE: 5.1.XX Costo Mercadería Vendida (suma componentes)
HABER: 1.1.XX Inventario (por cada componente)

DEBE: 1.1.1 Caja (precio kit completo)
HABER: 4.1.01 Ventas (precio kit)
HABER: 2.1.01 IVA (sobre precio kit)
```

### Movimiento de Inventario
```
DEBE: 5.1.XX Costo de Ventas
HABER: 1.1.XX Inventario
```

### Compra a Proveedor
```
DEBE: 1.1.XX Inventario (subtotal)
DEBE: 2.1.02 IVA Crédito (13%)
HABER: 1.1.2 Bancos (total)
```

## Asientos Manuales

Para ajustes, depreciaciones,以外的 operações:
- Requiere permiso `create:entry`
- Validación: DEBE = HABER
- Comentario obligatorio

## Control de Cierre

`close:period` permite cerrar un mes:
- Asientos del periodo cerrado no se pueden editar
- Excepción: asiento de cierre del ejercicio

## Estados de Asiento

| Estado | Descripción |
|--------|-------------|
| `DRAFT` | Creado, no confirmado |
| `CONFIRMED` | Validado, parte de libros |
| `REVERSED` | Reversado por nota de crédito |
| `VOIDED` | Eliminado (soft delete) |