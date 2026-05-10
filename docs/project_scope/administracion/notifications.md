# Sistema de Notificaciones

## Tipos de Notificación

### Seguridad
- Login desde dispositivo nuevo
- Intento de login fallido
- Cierre de sesión remoto

### Operaciones
- Stock crítico (producto debajo del mínimo)
- Transferencia pendiente de confirmación
- Alerta de vencimiento de lote

### Financiero
- Factura anulada (para montos altos)
- Crédito de cliente cerca del límite
- Pago recibido

### Admin
- Suscripción por vencer
- Certificado SIAT por expirar
- Backup completado

## Canales

| Canal | Uso |
|-------|-----|
| In-App | Siempre — badge en icono |
| Email | Opcional — configurável por tipo |
| Push | Mobile (futuro) |

## Configuración por Usuario

Cada usuario elige qué notificaciones recibir y por qué canal.

## Reglas de Negocio

- `stockAlert`: cuando `stock < product.minStock`
- `highValueVoid`: cuando factura anulada > umbral configurable (default: 10000 BOB)
- `certificateExpiry`: 30 días antes de expirar