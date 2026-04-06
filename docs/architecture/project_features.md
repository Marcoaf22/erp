# Módulos y Funcionalidades (Roadmap del Proyecto)

Este documento enlista las funcionalidades o módulos técnicos que **nuestros proyectos (Frontend y Backend)** deben contener de forma programada para cumplir con la operatividad masiva del negocio.

---

## 1. Módulo de Onboarding (Auto-Servicio)
- **Backend:** Ruta pública de registro que crea al usuario, genera un `tenantId` único, e inyecta los **Roles de Plantilla** (Admin, Manager, Accountant, Clerk) de manera automática durante la creación del Tenant.
- **Frontend:** Pantalla de "Crear mi Cuenta de Empresa" amigable, sin fricción, que redirija inmediatamente al dashboard una vez aprovisionada la cuenta.

## 2. Suscripciones y Facturación (Billing)
- **Backend:** 
  - Cronjob o Webhooks que escuchen los pagos.
  - Interceptor global: Si el estado del `tenant` cambia a `SUSPENDED`, el backend rechaza automáticamente cualquier petición POST/PUT (crear facturas) lanzando un error "402 Payment Required", pero permitiendo peticiones GET (para que vean su historial).
- **Frontend:** Guard (Angular Router) que detecte el error 402 y muestre una pantalla superpuesta o *banner* informativa.

## 3. Seguridad Avanzada (Dynamic RBAC - CASL)
Capa de seguridad flexible por empresa:
- **Roles Personalizables:** El `OWNER` de cada empresa puede crear, editar o eliminar roles.
- **Permisos Atómicos:** El sistema define una lista de acciones permitidas (ej. `read:inventory`, `void:invoice`, `edit:prices`) para que el usuario las asigne a sus roles.

## 4. Adaptabilidad PWA (Progressive Web App)
- **Frontend:** Configurar `@angular/pwa` para generar el Service Worker. Esto permite que el ERP se instale como un ícono en el escritorio de Windows o pantalla de inicio de Android del cliente, ofreciendo almacenamiento en caché (*Offline Support*).

## 5. Trazabilidad Global (Audit Logs)
- **Backend:** Una tabla `audit_logs` en Prisma. Un interceptor en NestJS que guarde automáticamente silenciosamente "Quién hizo qué" cuando se ejecute una operación de borrado (`DELETE`) o edición (`UPDATE`).
- **Frontend:** Pantalla (solo para el rol `OWNER`) donde vea la historia clínica de los movimientos.

## 6. Automatización de Backups
- **Mecanismo:** Script en el VPS que todos los días a las 3:00 AM ejecute un `pg_dump` de la base de datos completa de Postgres y la suba a un almacenamiento tipo AWS S3 (Bucket). Ver detalles en [infrastructure.md](./infrastructure.md).

## 7. Acceso Multi-Empresa (Account Switcher)
- **Módulo de Identidad:** Permitir que el mismo correo electrónico (ej. el de un contador externo) sea parte de varios `tenantId` simultáneamente. Tras poner su contraseña, el sistema mostrará una pantalla intermedia *"¿A qué negocio deseas ingresar hoy?"*, y generará el Token JWT específico para la empresa seleccionada.
