# Administración

Módulo de infraestructura global: multi-tenant, seguridad, configuración.

## Estructura

| Documento | Descripción |
|-----------|-------------|
| [index](./index.md) | Este archivo — resumen del módulo |
| [rbac.md](./rbac.md) | Roles, permisos, CASL |
| [security.md](./security.md) | 2FA, sesiones, bloqueo |
| [multisucursal.md](./multisucursal.md) | Sucursales, branches |
| [siat_config.md](./siat_config.md) | Certificados, CUIS, CUFD |
| [notifications.md](./notifications.md) | Sistema de notificaciones |
| [data_export.md](./data_export.md) | Exportación total, backups |

## Dominio

- **Owner**: Sistema
- **Scope**: Tenant, Users, Roles, Permissions, Branches, SIAT Config, Notifications

---

> Este módulo es la base sobre la que operan todos los demás. Cambios aquí afectan transversalmente.