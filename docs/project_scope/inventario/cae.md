# CAE — Código de Actividad Económica

## Definición

El CAE determina el tratamiento fiscal de un producto en Bolivia:
- **Gravado IVA**: producto con IVA 13%
- **Gravado IT**: producto sujeto a IT 3%
- **ICE**: producto con Impuestos de Consumo Específico
- **Exento**: producto sin impuestos

## Modelo

```typescript
Product {
  caeCode: string  // ej: "10302" — Producción de bebidas
}
```

## Catálogo

El CAE se asigna directamente al producto (sin herencia de categoría).

Cada código corresponde a una actividad económica oficial de Bolivia.

## Validación

- Formato: numérico de 5 dígitos
- Se valida contra catálogo oficial de actividades económicas
- Campo obligatorio para productos activos

## Impacto Fiscal

| CAE Type | IVA | IT | ICE |
|----------|-----|-----|-----|
| `iva` | 13% | 3% | — |
| `it` | — | 3% | — |
| `ice` | 13% | — | Sí |
| `exempt` | — | — | — |

## Configuración por Producto

El OWNER o ADMIN define el CAE de cada producto. No hay默认值 — cada producto debe tener su código configurado.

Ver `administracion/siat_config.md` para configuración fiscal general.