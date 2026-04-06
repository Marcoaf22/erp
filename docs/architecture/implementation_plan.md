# Propuesta Estructural: Código para ERP Multi-Tenant (B2B SaaS)

Dado que apuntamos a un **alto volumen de clientes pequeños** al menor costo posible, la estrategia ganadora es un enfoque de **Base de Datos Compartida con Separación Lógica (Shared Database, Separate Row)**. Es decir, todos los clientes usarán la misma base de datos PostgreSQL, pero cada registro estará atado a un identificador único (ej. `tenantId`).

A continuación, presento la arquitectura propuesta para habilitar esto en código sin arruinar el rendimiento.

## User Review Required

> [!IMPORTANT]  
> **Identificación del Cliente:** ¿Cómo sabrá el backend de qué "cliente/tenant" es la petición? La propuesta estándar B2B es: el usuario inicia sesión y se le devuelve un Token (JWT). Este token contiene encriptado su `tenantId`. En cada petición posterior (Angular), enviamos este token, y NestJS extrae el `tenantId` automáticamente sin que el Developer tenga que mandarlo por la URL manual. ¿Te parece bien este modelo transparente?
>
> **Estructura de Repositorios:** ¿Prefieres manejar Frontend y Backend en carpetas simples y separadas (`/frontend` y `/backend`) o usar un "Monorepo" formal como **Nx**? (Sugerencia: Dos carpetas simples es más rápido de iniciar y mantener para un "Solo-Dev").

## Proposed Changes

### 1. El Backend (NestJS + Prisma + PostgreSQL)

Para evitar mezclar datos de clientes diferentes, implementaremos un patrón de inyección de "Contexto de Tenant". 

> [!TIP]
> **El Truco del Rendimiento:** En NestJS, la forma tradicional de guardar datos por petición (como el ID del Tenant) es usar el modo `REQUEST_SCOPE`. Pero en nuestro documento de arquitectura lo **PROHIBIMOS** porque consume muchísima memoria RAM. 
> Solución: Usaremos **AsyncLocalStorage (ALS) nativo de Node/Bun**. Es ultraligero y permite transportar el `tenantId` en la petición actual sin penalizar la memoria.

**Estructura Propuesta de Carpetas (Backend):**
```text
/backend
├── src/
│   ├── /core
│   │   ├── /tenant            # Middleware e interceptores de ALS (AsyncLocalStorage)
│   │   ├── /prisma            # Servicio de base de datos
│   │   └── /auth              # Validadores de Tokens que inyectan el Tenant
│   ├── /modules
│   │   ├── /inventory         # Capa aislada del inventario
│   │   ├── /accounting        # Capa de contabilidad 
│   │   └── /users             # Usuarios del propio tenant
│   ├── main.ts 
│   └── app.module.ts
├── prisma/
│   └── schema.prisma          # Modelos de BDD con campo "tenantId" mandatorio
└── .env
```

**Módulo Clave: Prisma Client Extension**
Crearemos una "Extensión" en Prisma que intercepte **todas** las consultas a la base de datos automáticamente. Si buscas `prisma.product.findMany()`, la extensión por debajo le sumará obligatoriamente `where: { tenantId: ctx.tenantId }`. Así, el programador jamás tiene que recordar filtrar los datos, **evitando fugas de información catastróficas entre empresas**.

---

### 2. El Frontend (Angular 19)

Dado que tenemos las reglas (Angular 19, OnPush, @if/@for, sin Reactive Forms por ahora, y un menú específico), propongo un diseño por sub-dominios funcionales.

**Estructura Propuesta de Carpetas (Frontend):**
```text
/frontend
├── src/
│   ├── /app
│   │   ├── /core              # Lógica global (Servicios de Auth, Interceptores HTTP)
│   │   ├── /layout            # El "Specific menu structure" sugerido (Sidebar, Header)
│   │   ├── /shared            # Componentes reutilizables (Tablas PrimeNG, Botones, Pipes)
│   │   ├── /features          # Los dominios del negocio
│   │   │   ├── /dashboard
│   │   │   ├── /inventory
│   │   │   ├── /pos           # Punto de Venta (rápido, pensado para clientes pequeños)
│   │   │   └── /settings      # Perfil de la empresa (Tenant) configuraciones
│   │   ├── app.routes.ts      # Lazy Loading 100%
│   │   └── app.component.ts
└── angular.json
```

**Componentes Clave (Frontend):**
- **Interceptor JWT Funcional:** Un interceptor de Angular 19 (`HttpInterceptorFn`) que tome el Token de acceso almacenado y lo envíe en cada llamada al backend en los encabezados.
- **Signal Store de Sesión:** Un Store global basado en *Signals* que guardará el Nombre de la Empresa (Tenant Name) actual, y los permisos de usuario.

## Open Questions

1. Sobre tu regla: *"Specific menu structure"* (Estructura de menú específica). ¿Ya tienes un borrador de cómo se debe agrupar este menú para estos pequeños clientes (ej. Ventas, Compras, Configuración)?
2. ¿Qué te parece la idea de usar las "Prisma Client Extensions" acoplado a AsyncLocalStorage (ALS) para forzar el filtro de seguridad (tenantId) sobre todas las tablas en automático en el backend sin perder rendimiento?
3. ¿Procedemos a generar los proyectos iniciales creando las carpetas `/frontend` y `/backend` con esta arquitectura?

## Verification Plan

### Automated Tests
- Instalaciones limpias de NestJS y Angular.

### Manual Verification
- Validaremos en tu equipo que las carpetas cuadren con esta nueva propuesta antes de generar código espagueti.
