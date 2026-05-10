# POS — Punto de Venta

## Stack Tecnológico

Implementado en **Angular 20+** con:

| Concepto | Implementación |
|----------|----------------|
| Componentes | Standalone components |
| Estado | Angular Signals (signal, computed, effect) |
| Change Detection | OnPush everywhere |
| UI | PrimeNG components + TailwindCSS |
| Formularios | Reactive forms con validation |
| HTTP | HttpClient con interceptors |

### Arquitectura de Componentes

```
POS/
├── pos-shell.component.ts       # Shell con layout, session state
├── pos-cart.component.ts        # Carrito activo (signal-based)
├── pos-product-search.component.ts  # Búsqueda con debounce
├── pos-payment.component.ts     # Selector de método de pago
├── pos-receipt.component.ts     # Confirmación y ticket
└── pos-close.component.ts       # Cierre de caja
```

**Patrón**: Container/Presentational
- Container: tiene lógica de negocio, state management
- Presentational: solo renderiza, usa inputs/outputs

### Estado con Signals

```typescript
// Estado global del POS (en POSService)
cart = signal<CartLine[]>([]);
cartTotal = computed(() => this.cart().reduce(...));
customer = signal<Customer | null>(null);

// Efecto para sincronizar con servidor
effect(() => {
  if (this.cart().length > 0) {
    this.preValidate(this.cart()); // pre-validación server-side
  }
});
```

## Estrategia de Performance

### Minimización de Requests

| Técnica | Implementación |
|---------|----------------|
| Signals | Estado local, no polling |
| OnPush | Solo re-render cuando cambian inputs |
| Pre-validación | Validación en cliente antes de enviar |
| Batching | Líneas de venta en una sola request |
| Cache | Catálogo de productos en Signals ( invalidate on change) |

### Offline-First

El POS funciona sin conexión:

1. **Local Storage**: Carrito, catálogo de productos, precios
2. **IndexedDB**: Persistencia de operaciones offline
3. **Sync on reconnect**:
   - Cola de operaciones pendientes
   - Retry con exponential backoff
   - Conflictos: servidor gana para stock, merge para pagos

### Flujo Offline

```
1. Usuario hace venta offline
   → Guardar en IndexedDB
   → Mostrar "pending sync"

2. Reconecta
   → Sync service envía operaciones
   → Server procesa en orden

3. Conflictos:
   - Stock: server timestamp wins, alert user
   - Pagos: merge automático, alert user de merge
```

## Interfaz

Optimizada para operación diaria rápida:
- Búsqueda por nombre o escaneo de código de barras
- Carrito de venta con línea de productos
- Total con impuestos desglosados

## Funcionalidades

### Venta Rápida
- Buscador instantáneo con debounce 150ms
- Cambio de precio manual (con permisos `pos:override_price`)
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

- Works offline (ver estrategia Offline-First arriba)
- Sincroniza con servidor al reconectar
- Conflictos de inventario se resuelven en servidor