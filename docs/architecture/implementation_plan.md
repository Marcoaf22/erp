# Propuesta Estructural: Código para ERP Multi-Tenant (B2B SaaS)

Dado que apuntamos a un **alto volumen de clientes pequeños** al menor costo posible, la estrategia ganadora es un enfoque de **Base de Datos Compartida con Separación Lógica (Shared Database, Separate Row)**. Es decir, todos los clientes usarán la misma base de datos PostgreSQL, pero cada registro estará atado a un identificador único (ej. `tenantId`).

A continuación, presento la arquitectura propuesta para habilitar esto en código sin arruinar el rendimiento.

---

## 1. El Backend (NestJS + Prisma + PostgreSQL)

Para evitar mezclar datos de clientes diferentes, implementaremos un patrón de inyección de "Contexto de Tenant".

> Solución: Usaremos **AsyncLocalStorage (ALS) nativo de Bun**. Es ultraligero y permite transportar el `tenantId` en la petición actual sin penalizar la memoria. Implementaremos un **Monolito Modular** para maximizar la eficiencia de recursos.

**Estructura de Carpetas e Identidad:**

```text
/backend
├── src/
│   ├── /core
│   │   ├── /tenant            # Middleware e interceptores de ALS (AsyncLocalStorage)
│   │   ├── /database          # Servicio Prisma con soporte para UUID v7 y RLS
│   │   └── /auth              # Validadores de Tokens que inyectan el Tenant
│   ├── /modules
│   │   ├── /inventory         # Capa aislada del inventario
│   │   ├── /accounting        # Capa de contabilidad
│   │   └── /users             # Usuarios del propio tenant
│   ├── main.ts
│   └── app.module.ts
├── prisma/
│   └── schema.prisma          # Modelos con UUID v7, BigInt (6 dec) y tenantId
```

**Módulo Clave: Prisma Client Extension & Global Data**

- Crearemos una "Extensión" en Prisma que intercepte **todas** las consultas a la base de datos automáticamente.
- **Doble Identidad:** Todas las tablas de negocio tendrán un `id` (UUID v7 Técnico) y un `code` (Folio de Negocio legible).
- **Dinero:** Uso mandatorio de `BigInt` con factor de escala de 1,000,000 (6 decimales).
- **Tablas Globales:** Referencias estandarizadas (Países, Monedas, Unidades ISO) compartidas para ahorrar espacio.
- **Anulación Lógica (Soft Delete):** Implementación de `deleted_at` automatizado vía Prisma Extension para mantener auditoría sin perder rendimiento.

---

## 2. El Frontend (Angular 21)

Dado que tenemos las reglas (Angular 21, OnPush, @if/@for, sin Reactive Forms por ahora, y un menú específico), propongo un diseño por sub-dominios funcionales.

**Estructura de Carpetas:**

```text
/frontend
├── src/
│   ├── /app
│   │   ├── /core              # Lógica global (Servicios de Auth, Interceptores HTTP)
│   │   ├── /layout            # Estructura del Menú (Sidebar, Header)
│   │   ├── /shared            # Componentes reutilizables (Tablas, Botones, Pipes)
│   │   ├── /features          # Dominios del negocio (Dashboard, Inventory, POS)
│   │   ├── app.routes.ts      # Lazy Loading 100%
│   │   └── app.component.ts
```

**Componentes Clave (Frontend):**

- **Interceptor JWT:** Envío automático del Token de acceso.
- **Signal Store de Sesión:** Gestión de estado reactiva con Angular 21 Signals para datos de sesión y tenant.
- **Optimización:** Minimización de requests mediante cache local de datos maestros globales.

---

## 3. Alta Escala (Performance Goals)

- **Nestia/Typia:** Validación AOT para máxima velocidad de procesamiento en el backend.
- **Cursor Pagination:** Paginación mandatoria utilizando UUID v7 para mantener rendimiento constante (O(1)) en tablas masivas.
- **PostgreSQL Partitioning:** Particionamiento mensual en tablas de alto volumen (ej: Facturación, Auditoría).
- **Advanced Indexing:** Uso de BRIN para series temporales y GIN para búsquedas globales de texto.

---

## Verification Plan

### Automated Tests

- Instalaciones limpias de NestJS y Angular.
- Validación de que Prisma intercepta el `tenant_id` correctamente.

### Manual Verification

- Validaremos que la estructura de carpetas cuadre con los dominios del negocio antes de generar lógica compleja.
