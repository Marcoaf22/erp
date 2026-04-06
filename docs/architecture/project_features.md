# Módulos y Funcionalidades (Roadmap del Proyecto)

Este documento enlista las funcionalidades o módulos técnicos que **nuestros proyectos (Frontend y Backend)** deben contener de forma programada para cumplir con la operatividad masiva del negocio.

---

## 1. Módulo de Auto-Servicio (Onboarding)
- **Backend:** Ruta pública de registro que crea al usuario, genera un `tenantId` único, y ejecuta los *seeders* para llenarle su base de datos virtual (monedas, configuración regional básica) de manera instantánea.
- **Frontend:** Pantalla de "Crear mi Cuenta de Empresa" amigable, sin fricción, que redirija inmediatamente al dashboard una vez aprovisionada la cuenta.

## 2. Módulo de Suscripciones y Bloqueo Automatizado (Billing)
- **Backend:** 
  - Cronjob o Webhooks (ej. Stripe/MercadoPago) que escuchen los pagos.
  - Interceptor global: Si el estado del `tenant` cambia a `SUSPENDED`, el backend rechaza automáticamente cualquier petición POST/PUT (crear facturas) lanzando un error "402 Payment Required", pero permitiendo peticiones GET (para que vean su historial).
- **Frontend:** Guard (Angular Router) que detecte el error 402 y muestre una pantalla superpuesta o *banner* que diga "Tu suscripción ha expirado. Renueva aquí".

## 3. Capa de Seguridad: Roles Predefinidos
- **Backend:** Evitar sistemas de permisos atómicos complejos (ej. "Permiso para ver la columna X"). En su lugar, programaremos roles fijos atados al `tenantId`:
  - `OWNER` (Dueño, acceso total).
  - `MANAGER` (Gerente, puede ver reportes y aprobar anulación).
  - `CASHIER` (Cajero, solo interfaz de Punto de Venta).
- **Frontend:** Ocultar pestañas del Menú (Angular `@if`) basándose en los permisos que vengan en el JWT del usuario de turno.

## 4. Adaptabilidad PWA (Progressive Web App)
- **Frontend:** Configurar `@angular/pwa` para generar el Service Worker. Esto permite que el ERP se instale como un ícono en el escritorio de Windows o pantalla de inicio de Android del cliente, ofreciendo almacenamiento en caché (*Offline Support*) por si se cae brevemente el internet en su local comercial.

## 5. Módulo de Trazabilidad (Audit Logs)
- **Backend:** Una tabla `audit_logs` en Prisma. Un interceptor en NestJS que guarde automáticamente silenciosamente "Quién hizo qué" cuando se ejecute una operación de borrado (`DELETE`) o edición (`UPDATE`) en inventarios o dineros.
- **Frontend:** Una pantalla (solo para el rol `OWNER`) donde vea la historia clínica de los movimientos anulados.

## 6. Automatización de Backups
- **Infraestructura:** Un script en el VPS (usando `cron` y procesos Shell) que todos los días a las 3:00 AM ejecute un `pg_dump` de la base de datos completa de Postgres y la suba a un almacenamiento tipo AWS S3 (Bucket).

## 7. Estrategia Híbrida de Autenticación y Acceso
- **Módulo de Identidad Multi-Empresa ("Account Switcher"):** Permitir que el mismo correo electrónico (ej. el de un contador externo) sea parte de varios `tenantId` simultáneamente. Tras poner su contraseña, el sistema mostrará una pantalla intermedia *"¿A qué negocio deseas ingresar hoy?"*, y generará el Token JWT específico para la empresa seleccionada.
- **Acceso Híbrido (Portal Global + Subdominios Dinámicos):** 
  - Un **Portal Único** (`app.tuerp.com`) que funge como acceso maestro.
  - Soporte optativo para **Subdominios** (`farmaciacentral.tuerp.com`), donde Angular lee la URL para inyectar automáticamente el logotipo e identidad visual (branding) del cliente *antes* de que inicie sesión, brindando una experiencia "Premium" sin obligarnos a duplicar el backend ni la infraestructura.
