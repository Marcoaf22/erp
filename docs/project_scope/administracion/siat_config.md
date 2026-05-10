# SIAT — Configuración Fiscal Bolivia

## Certificados

| Campo | Descripción |
|-------|-------------|
| `certificateUrl` | Ruta al certificado digital (.p12/.pfx) |
| `certificatePassword` | Contraseña del certificado (encriptada) |
| `certificateExpiry` | Fecha de expiración (alerta 30 días antes) |

## Códigos SIAT

| Código | Descripción |
|--------|-------------|
| `cuis` | Código de Usuario SIAT — único por-empresa |
| `cufd` | Código de Facturación Diaria — generado diariamente |
| `nit` | NIT de la empresa |
| `codigoSucursal` | Código de punto de venta SIAT |

## Modalidades

| Modalidad | Descripción |
|-----------|-------------|
| `ELECTRONICA` | Factura electrónica con firma digital |
| `COMPUTARIZADA` | Sistema computarizado con contingencia |

## Configuración por Branch

Cada sucursal puede tener configuración SIAT diferente si opera en modalidades distintas.

## Impuestos Configurables

- **IVA**: 13% (tasa estándar)
- **IT**: 3% (sobre ingresos)
- **ICE**: Impuestos de Consumo Específico
- **Exentos**: Productos sin impuesto

## Economic Activities (CAE)

Cada producto tiene un `caeCode` que determina su tratamiento fiscal:
- `iva`: gravado IVA
- `it`: gravado IT
- `ice`: gravado ICE
- `exempt`: exento

Ver `contabilidad/tax.md` para más detalle.