# Seguridad

## Autenticación

### JWT
- Token de acceso: 15 min TTL
- Refresh token: 7 días TTL
- Ambos almacenados en httpOnly cookies

### 2FA (Two-Factor Authentication)
- Opcional por usuario
- TOTP (Time-based OTP) via Google Authenticator / Authy
- Códigos de backup de un solo uso

## Sesiones

### Active Sessions
- Registro de sesiones: device, IP, last activity
- Cierre remoto de sesión por usuario/OWNER
- Lista de dispositivos conectados en tiempo real

### Account Lockout
- Configurable por Tenant (default: 5 intentos fallidos)
- Tiempo de bloqueo: 30 minutos
- Desbloqueo manual por ADMIN

## Auditoría

### Audit Log
Todos los eventos sensibles se registran:
- Login/logout
- Creación/modificación de entidades
- Anulaciones
- Cambios de permisos
- Exportaciones de datos

Schema: `AuditLog { id, tenantId, userId, action, entityType, entityId, metadata, timestamp }`

## Live Activity

Panel en ADMIN muestra:
- Usuarios conectados ahora
- Última acción de cada uno
- Alertas de actividad inusual (horario, ubicación)