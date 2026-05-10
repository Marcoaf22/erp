# POS — Punto de Venta

## Interfaz

Optimizada para operación diaria rápida:
- Búsqueda por nombre o escaneo de código de barras
- Carrito de venta con línea de productos
- Total con impuestos desglosados

## Funcionalidades

### Venta Rápida
- Buscador instantáneo
- Cambio de precio manual (con permisos)
- Descuentos por línea o global

### multi-POS
- Capacidad de tener múltiples ventas en espera
- Sesión de caja por usuario/terminal
- Switching entre ventas sin perder datos

### Cierre de Caja

Reportes X y Z:
- **X**: reporte parcial del turno actual
- **Z**: cierre definitivo, reset de caja

### Formas de Pago

| Método | Configuración |
|--------|---------------|
| Efectivo | — |
| Tarjeta Débito/Crédito | Terminal integrada (futuro) |
| Transferencia | Registro de banco |
| QR | Pago móvil |
| Crédito Cliente | Contra cuenta del cliente |

## Cuadre de Caja

Al cerrar:
- Total en efectivo
- Total en tarjeta
- Total en transferencia
- Diferencia (esperado vs real)

## Sincronización

- Works offline (futuro)
- Sincroniza con servidor al reconectar
- Conflictos de inventario se resuelven en servidor