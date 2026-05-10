# Promociones y Precios

## Motor de Promociones

Configuración de ofertas temporales:

### Tipos de Promoción

| Tipo | Ejemplo |
|------|---------|
| `PERCENTAGE` | 20% off |
| `FIXED` | 50 BOB off |
| `BUY_X_GET_Y` | Lleva 3, paga 2 |
| `VOLUME` | 10+ unidades = 15% off |
| `BUNDLE` | Pack a precio especial |

### Condiciones

- `startDate` / `endDate` — vigencia
- `daysOfWeek` — días aplicables (lunes, martes...)
- `customerType` — público general o tipo de cliente
- `minPurchase` — monto mínimo de compra

## Listas de Precios

Múltiples precios por producto:

| Lista | Uso |
|-------|-----|
| `PUBLICO` | Precio default para retail |
| `MAYORISTA` | Menor que público |
| `DISTRIBUIDOR` | Aún menor |
| `ESPECIAL` | Por cliente específico |

### Asignación

- Por cliente: el cliente tiene lista asignada
- Por sale: el POS toma la lista según contexto

## Descuentos

### Por Producto
- Descuento porcentual o fijo
- Aplica solo a ese producto

### Por Carrito
- Descuento sobre el total
- Condiciones (mínimo de compra)

## stacking

- ¿Se pueden combinar promociones?
- Regla: solo la mejor promoción aplica, no múltiples
- Excepciones configurables