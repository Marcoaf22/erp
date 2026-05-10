# Catálogo de Productos

## Modelo de Producto

Cada producto tiene:
- `code` — SKU único por tenant
- `name` — nombre comercial
- `description` — descripción
- `brand` — marca
- `barcode` — código de barras (opcional)
- `qrCode` — código QR (opcional)
- `images` — galería de imágenes
- `categoryId` — categoría padre

## Variantes

Cada combinación de talla/color es un producto independiente con su propio SKU:

```
Producto Base: "Remera Admin Star"
├── Variante: "Remera Admin Star / Azul / S"
├── Variante: "Remera Admin Star / Azul / M"
├── Variante: "Remera Admin Star / Negro / S"
└── ...
```

## Categorías

Estructura jerárquica:
```
Categoría
└── Subcategoría
    └── Subcategoría (n niveles)
```

## Campos Fiscales

- `caeCode` — Código de Actividad Económica (ver `cae.md`)
- `taxType` — gravado, exento, ice

## Estados

| Estado | Descripción |
|--------|-------------|
| `ACTIVE` | Disponible para venta |
| `INACTIVE` | No se muestra en POS |
| `DISCONTINUED` | Ya no se compra/vende |