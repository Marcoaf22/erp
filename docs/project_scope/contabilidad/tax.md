# Impuestos — IVA, IT, ICE

## Configuración General

Ver `administracion/siat_config.md` para tasas configurables.

| Impuesto | Tasa | Cuenta |
|----------|------|--------|
| IVA | 13% | 2.1.01 IVA Dédito / 2.1.02 IVA Crédito |
| IT | 3% | 2.1.03 IT por Pagar |
| ICE | variable | Según producto |

## Flujo IVA en Venta

```
Venta 100 BOB + IVA 13%:

DEBE: 1.1.1 Caja         113.00
HABER: 4.1.01 Ventas      100.00
HABER: 2.1.01 IVA Dédito   13.00
```

## Flujo IVA en Compra

```
Compra inventario 86.96 + IVA 13%:

DEBE: 1.1.XX Inventario   86.96
DEBE: 2.1.02 IVA Crédito   11.30
HABER: 1.1.2 Bancos        98.26
```

## IT (Impuesto a las Transacciones)

Aplica a ingresos (ventas). No es sobre el IVA, sino sobre el subtotal.

```
Venta 100 BOB + IT 3%:

HABER: 4.1.01 Ventas       100.00
HABER: 2.1.03 IT por Pagar   3.00  (sobre 100, no sobre IVA)
```

## Retenciones — Gran Contribuyente

Si cliente es `granContribuidor = true`:
- Se retiene RC-IVA 12.5% sobre el monto
- El proveedor de servicios nos retiene

## ICE (Impuestos de Consumo Específico)

Productos con ICE tienen tasa variable según categoría:
- Bebidas azucaradas
- Cigarrillos
- Otros

La cuenta de ICE es diferente a IVA/IT.

## Fiscalidad por Producto

Según `product.caeCode`:
- `iva`: aplica IVA 13% + IT 3%
- `it`: aplica solo IT 3%
- `ice`: aplica ICE + possibly IVA
- `exempt`: nada

Ver `inventario/cae.md` para CAE.