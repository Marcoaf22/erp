# Lotes y Vencimientos

## Control de Lotes

Opcional por producto. Rubros que lo requieren: farmacia, alimentos, bebidas.

Cuando `product.usesLots = true`:
- Cada movimiento de stock asocia a un lote
- Lote tiene fecha de ingreso y fecha de vencimiento

## Campos del Lote

- `lotNumber` — identificador único
- `entryDate` — fecha de ingreso
- `expiryDate` — fecha de vencimiento
- `supplierId` — proveedor (opcional)

## Método de Salida: PEPS

Cuando se vende o consume stock:
1. Se seleccionan primero los lotes con fecha de vencimiento más próxima
2. Si hay empate, se usa el lote con fecha de ingreso más antigua

## Alertas de Vencimiento

| Antelación | Acción |
|------------|--------|
| 30 días | Notificación de lote por vencer |
| 7 días | Alerta crítica |
| Vencido | Marca como `EXPIRED`, bloquea venta |

## Inventario Físico (Ajuste)

Para corregir faltantes/sobrantes:
- Movimiento de tipo `ADJUSTMENT`
- `reason`: justificación obligatoria
- `supportDocument`: documento de respaldo (opcional)