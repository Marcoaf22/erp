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

## Contabilización

> La contabilización de kits se define en `contabilidad/entries.md` § Kits.

Cuando se vende un kit:
- Ingreso: precio total del kit
- Costo: suma del costo de componentes (desglosado por cada uno)

## Restricciones

- Un kit no puede contener otro kit
- Todos los componentes deben tener stock disponible en momento de venta
- Si un componente no tiene stock, la venta del kit falla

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