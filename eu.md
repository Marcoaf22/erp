Desarrollar un módulo de administración completo para un sistema ERP moderno, escalable y multiempresa.

La arquitectura debe estar orientada a buenas prácticas empresariales, separación de responsabilidades, seguridad, mantenibilidad y escalabilidad.

Objetivo del módulo

El módulo de administración será el núcleo de configuración y control del ERP. Debe permitir administrar:

Empresas (tenants)
Usuarios
Roles
Permisos
Configuraciones generales
Auditoría
Seguridad
Menús dinámicos
Parámetros del sistema
Logs
Integraciones
Suscripciones y planes
Gestión organizacional
Tecnologías Base
Backend
NestJS
Arquitectura modular
Clean Architecture
Patrón Repository
DTOs y Validaciones
JWT + Refresh Tokens
Guards y Decorators personalizados
ORM recomendado:
Prisma o
Drizzle ORM
Frontend
Angular
Arquitectura standalone
Lazy loading
Signals
Guards
Interceptors
Manejo de permisos por ruta
Componentes reutilizables
UI empresarial moderna
Base de Datos
PostgreSQL
Infraestructura
Docker
Variables de entorno
Logs centralizados
CI/CD preparado
Requerimientos Funcionales

1. Gestión de Empresas (Multi Tenant)

El sistema debe soportar múltiples empresas.

Cada empresa debe tener:

ID
Nombre
Logo
Estado
Plan contratado
Configuración regional
Moneda
Zona horaria
Fecha de expiración
Configuraciones independientes
Requerimientos técnicos
Aislamiento lógico de datos
TenantId en todas las tablas críticas
Middleware automático de resolución de tenant
