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

## Retenciones — Gran Contribuyente (RC-IVA)

RC-IVA (Régimen Complementario del IVA) es una retención del 12.5% sobre el monto neto (sin IVA) que aplican los contribuyentes designados como "Gran Contribuyentes".

### Cuándo aplica

| Tipo de operación | Sujeto | Retención |
|-------------------|--------|-----------|
| Pago a proveedor | Si el proveedor es Gran Contribuyente | Se le retiene RC-IVA |
| Cobro a cliente | Si el cliente es Gran Contribuyente | Se le retiene RC-IVA |

### Cálculo

```
RC-IVA = Subtotal (sin IVA) × 12.5%
```

**Ejemplo**: Compra de 1000 BOB + IVA 13% a proveedor Gran Contribuyente

```
Subtotal: 1000.00 BOB
IVA 13%:   130.00 BOB
Total:    1130.00 BOB

RC-IVA = 1000.00 × 12.5% = 125.00 BOB

Pago neto = 1130.00 - 125.00 = 1005.00 BOB
```

### Asiento Contable — Pago a Proveedor Gran Contribuyente

```
DEBE: 1.1.XX Inventario         1000000000n  // 1000 BOB
DEBE: 2.1.02 IVA Crédito          130000000n  // 130 BOB
HABER: 2.1.04 RC-IVA x Pagar      125000000n  // 125 BOB (12.5% de 1000)
HABER: 1.1.2 Bancos              1005000000n  // 1005 BOB
```

### Asiento Contable — Cobro a Cliente Gran Contribuyente

```
DEBE: 1.1.1 Caja                1130000000n  // 1130 BOB
HABER: 4.1.01 Ventas             1000000000n  // 1000 BOB
HABER: 2.1.01 IVA Dédito         130000000n  // 130 BOB

// El cliente retiene RC-IVA y lo deposita directamente a impuestos
HABER: 2.1.04 RC-IVA x Pagar     125000000n  // 125 BOB
```

### Pago de RC-IVA a SIN

Cuando se paga el RC-IVA acumulado:

```
DEBE: 2.1.04 RC-IVA x Pagar
HABER: 1.1.2 Bancos
```

### Proceso de Declaración

1. **Acumulación mensual**: El RC-IVA retenido se acumula en `2.1.04 RC-IVA x Pagar`
2. **Declaración Jurada (DJ)**: Mensual, antes del vencimiento
3. **Vencimiento**: Último día del mes siguiente (ej: DJ de mayo → vence 30 junio)
4. **Pago**: Si hay saldo a favor del SIN, pagar antes del vencimiento

### Notas Importantes

- RC-IVA se calcula sobre el **subtotal sin IVA**, no sobre el total
- El proveedor Gran Contribuyente emite factura con el monto retenido
- El sistema de facturación SIAT incluye la retención en el XML

---

## IT (Impuesto a las Transacciones)

Aplica a ingresos (ventas). No es sobre el IVA, sino sobre el subtotal.

### Asiento de Venta con IT

```
Venta 1000 BOB + IVA 13% + IT 3%:

DEBE: 1.1.1 Caja                1130000000n  // 1130 BOB
HABER: 4.1.01 Ventas             1000000000n  // 1000 BOB
HABER: 2.1.01 IVA Dédito         130000000n  // 130 BOB
HABER: 2.1.03 IT por Pagar        30000000n  // 30 BOB (3% de 1000)
```

### Proceso de Declaración IT

1. **Base imponible**: Total de ingresos gravados sin IVA
2. **Cálculo**: IT = Base × 3%
3. **DJ IT**: Declaración Jurada mensual
4. **Vencimiento**: Mismo que IVA — último día del mes siguiente
5. **Pago**: Si hay saldo a favor del SIN, pagar antes del vencimiento

### Crédito IT en Compras

El IT pagado en compras a proveedores **no es creditble** en el IT del contribuyente (a diferencia del IVA). El IT es un costo/gasto.

### Relación IT + IVA

| Concepto | IVA | IT |
|----------|-----|-----|
| Ventas | 13% sobre precio | 3% sobre subtotal |
| Compras | Crédito recuperable | Gasto (no recuperable) |
| Declaración | DJ IVA mensual | DJ IT mensual |
| Vencimiento | Mes siguiente | Mes siguiente |

---

## ICE (Impuestos de Consumo Específico)

Productos con ICE tienen tasa variable según categoría:
- Bebidas azucaradas
- Cigarrillos
- Electrodomésticos
- Otros

### Asiento con ICE

```
Venta producto con ICE (tasa 50% sobre base):

DEBE: 1.1.1 Caja                2000000000n  // 2000 BOB
HABER: 4.1.01 Ventas             1000000000n  // 1000 BOB (base)
HABER: 2.1.05 ICE x Pagar        500000000n   // 500 BOB (50% de base)
HABER: 2.1.01 IVA Dédito         130000000n   // 130 BOB (13% de 1000 + 500? No — solo sobre base no ICE)
```

**Nota**: El IVA aplica sobre el precio + ICE en algunos casos. Consultar normativa vigente.

---

## Fiscalidad por Producto

Según `product.caeCode`:

| CAE Type | IVA | IT | ICE |
|----------|-----|-----|-----|
| `iva` | 13% | 3% | — |
| `it` | — | 3% | — |
| `ice` | 13% | — | Sí |
| `exempt` | — | — | — |

Ver `inventario/cae.md` para CAE por producto.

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