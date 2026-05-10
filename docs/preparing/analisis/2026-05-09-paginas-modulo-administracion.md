# Análisis Multi-Agente: Páginas del Módulo Administración

**Fecha**: 2026-05-09
**Proyecto**: Gentleman.Dots ERP (my)
**Módulo analizado**: Admin Module — Página recomendada para desarrollo
**Metodología**: Revisión colaborativa multi-agente con consenso dinámico

---

## Agentes Participantes

| Agente | Rol | Focus |
|--------|-----|-------|
| `frontend` | Frontend Specialist | Page structure, component patterns, state management |
| `erp-specialist` | No disponible | Se usa análisis previo de `docs/backend/analisis-administracion.md` |

---

## Contexto y Archivos de Referencia

- `docs/project_scope/administracion.md` — scope completo del módulo (9 funcionalidades)
- `docs/backend/analisis-administracion.md` — análisis previo con CRITICALs identificados
- `frontend/src/app/pages/admin/admin.routes.ts` — estado actual (rutas a EmptyComponent)

---

## Análisis Previo: CRITICALs del Backend

Del análisis `analisis-administracion.md` se identificaron issues que **afectan directamente** cualquier página frontend que consuma esos endpoints:

| # | Severity | Issue | Archivos |
|---|----------|-------|----------|
| 1 | CRITICAL | `findByEmail` ignora `tenantId` — fuga cross-tenant | `user.repository.ts:36-40` |
| 2 | CRITICAL | `tenantId` del DTO en vez de contexto JWT | `user.service.ts:19`, `user.dto.ts:16` |
| 3 | CRITICAL | `update` y `softDelete` no filtran por `tenantId` | `user.repository.ts:57-76` |
| 4 | HIGH | `incrementFailedAttempts`/`resetFailedAttempts` no filtran `tenantId` | `user.repository.ts:78-90` |
| 5 | HIGH | Email globalmente único — debe ser `@@unique([email, tenantId])` | `schema.prisma:65` |
| 6 | HIGH | Password hash expuesto en todas las respuestas API | `user.repository.ts` |
| 7 | HIGH | `lockoutUntil` nunca se setea — lógica dead code | `user.service.ts` |

**Implicación**: Cualquier página de admin que use endpoints de users/roles tendrá fuga de datos cross-tenant si estos CRITICALs no se resuelven primero.

---

## Funcionalidades del Módulo (según administracion.md)

1. **Gestión de Empresas (Tenant)**: Configuración, suscripción, activación/desactivación
2. **Seguridad y RBAC**: Roles dinámicos, matriz de permisos atómicos
3. **Seguridad Avanzada**: 2FA, sesiones activas, lockout configurable
4. **Gestión Monetaria**: Monedas BOB/USD/EUR, tasas de cambio diarias
5. **Gestión Multisucursal**: Sucursales, asignación de usuarios
6. **Preparación Fiscal Bolivia**: Certificados SIAT, CUIS, CUFD, impuestos
7. **Panel de Control y Auditoría**: Live activity, mapa de anomalías
8. **Soberanía de Datos**: Export JSON/CSV, backups manuales
9. **Sistema de Notificaciones**: Seguridad, operaciones, financiero, vencimientos

---

## Páginas Recomendadas por Dominio

### RBAC Core

| Ruta | Componente | Descripción |
|------|------------|-------------|
| `/admin/users` | `UserListComponent` | Lista paginada con filtros (estado, rol, sucursal) |
| `/admin/users/new` | `UserFormComponent` | Formulario creación (standalone route) |
| `/admin/users/:id` | `UserFormComponent` | Formulario edición (mismo componente, mode=edit) |
| `/admin/roles` | `RoleListComponent` | Lista de roles con preview de permisos |
| `/admin/roles/new` | `RoleFormComponent` | Form con matriz de permisos (checkboxes) |
| `/admin/roles/:id` | `RoleFormComponent` | Edición con matriz completa |

### Tenant y Organización

| Ruta | Componente | Descripción |
|------|------------|-------------|
| `/admin/tenants` | `TenantListComponent` | Gestión global de empresas (OWNER) |
| `/admin/tenants/:id` | `TenantFormComponent` | Datos legales, branding, moneda de reporte |
| `/admin/branches` | `BranchListComponent` | Sucursales con mapa visual |
| `/admin/branches/new` | `BranchFormComponent` | Crear sucursal |
| `/admin/branches/:id` | `BranchFormComponent` | Editar + asignar usuarios |

### Operaciones

| Ruta | Componente | Descripción |
|------|------------|-------------|
| `/admin/currencies` | `CurrencyManagementComponent` | Tasas BOB/USD/EUR diarias |
| `/admin/security` | `SecuritySettingsComponent` | 2FA toggle, bloqueo cuentas, intentos |
| `/admin/sessions` | `ActiveSessionsComponent` | Lista sesiones activas + cierre remoto |

### SIAT Bolivia (Fiscal)

| Ruta | Componente | Descripción |
|------|------------|-------------|
| `/admin/siat` | `SIATConfigComponent` | Certificados, CUIS, CUFD, modalidad |
| `/admin/siat/taxes` | `TaxRatesComponent` | Alícuotas: IVA 13%, IT 3%, ICE |

### Auditoría y Datos

| Ruta | Componente | Descripción |
|------|------------|-------------|
| `/admin/audit` | `AuditPanelComponent` | Live activity users + mapa anomalías |
| `/admin/export` | `DataExportComponent` | Export JSON/CSV + backups manuales |
| `/admin/notifications` | `NotificationSettingsComponent` | Configuración de canales por categoría |

---

## Arquitectura Frontend Recomendada

### Estructura de Carpetas

```
admin/
├── admin-shell.component.ts       # Container: sidebar + router-outlet
├── admin-breadcrumb.component.ts  # Presentational: breadcrumb dinámico
├── users/
│   ├── user-list.component.ts     # Container: signals, filtering, pagination
│   ├── user-form.component.ts      # Container: form logic, validation
│   ├── user-table.presentational.ts   # Presentational: @Input, @Output
│   └── users.service.ts           # Signal store para users
├── roles/
│   ├── role-list.component.ts
│   ├── role-form.component.ts     # Matriz de permisos con checkboxes
│   ├── permission-matrix.presentational.ts
│   └── roles.service.ts
├── tenants/
│   ├── tenant-list.component.ts
│   ├── tenant-form.component.ts
│   └── tenants.service.ts
├── branches/
│   ├── branch-list.component.ts
│   ├── branch-form.component.ts
│   └── branches.service.ts
├── currencies/
│   ├── currency-management.component.ts
│   └── currencies.service.ts
├── security/
│   ├── security-settings.component.ts
│   ├── active-sessions.component.ts
│   └── security.service.ts
├── siat/
│   ├── siat-config.component.ts
│   ├── tax-rates.component.ts
│   └── siat.service.ts
├── audit/
│   ├── audit-panel.component.ts
│   ├── data-export.component.ts
│   └── audit.service.ts
└── notifications/
    ├── notification-settings.component.ts
    └── notifications.service.ts
```

### Reglas de Componentes

- **Containers**: usan `ChangeDetectionStrategy.OnPush`, manejan signals y lógica
- **Presentationals**: reciben datos via `@Input()`, emiten eventos via `@Output()`
- **Servicios**: estado con signals (no BehaviorSubject), no hacen lógica de negocio

---

## Layout Sugerido

```
┌─────────────────────────────────────────────────────────┐
│  Header: Logo | Búsqueda global | Notificaciones | User │
├──────────┬──────────────────────────────────────────────┤
│          │  Breadcrumb: Admin / Users / Edit           │
│  Sidebar │──────────────────────────────────────────────│
│          │                                              │
│  ▼Seguridad│           <router-outlet>                  │
│    Users  │                                            │
│    Roles  │                                            │
│    Sessions                                             │
│          │                                              │
│  ▼Config │                                            │
│    Tenant │                                            │
│    Branch │                                            │
│    Currency                                             │
│          │                                              │
│  ▼SIAT   │                                            │
│    Certs │                                            │
│    Taxes │                                            │
│          │                                              │
│  ▼Audit  │                                            │
│    Activity                                           │
│    Export                                             │
└──────────┴──────────────────────────────────────────────┘
```

- **Sidebar**: grupos colapsables por categoría (iconos + labels)
- **Breadcrumb**: generado dinámicamente desde router config
- **Responsive**: sidebar → drawer en mobile (hamburger menu)

---

## State Management por Sección

| Sección | Servicio | Signals |
|---------|----------|---------|
| Users | `UsersService` | `users`, `loading`, `error`, `selectedUser` |
| Roles | `RolesService` | `roles`, `permissions`, `loading` |
| Tenants | `TenantsService` | `tenants`, `currentTenant`, `subscription` |
| Branches | `BranchesService` | `branches`, `userAssignments` |
| Currencies | `CurrenciesService` | `rates`, `baseCurrency`, `lastUpdate` |
| Sessions | `SessionsService` | `activeSessions`, `loading` |
| Audit | `AuditService` | `liveActivity`, `anomalies`, `alerts` |
| Notifications | `NotificationsService` | `channels`, `templates`, `settings` |

---

## Dependencias e Integración

| Página | Depende de | Integración con otros módulos |
|--------|------------|------------------------------|
| UserForm | Roles, Tenants, Branches | Service necesita `role.service`, `branch.service` |
| RoleForm | CASL permissions | Genera permissions strings para toda la app |
| TenantForm | Currencies | Moneda de reporte contable |
| BranchForm | Users | Asignación de usuarios a sucursal |
| SIATConfig | Tenant | Certificate linkage por tenant |
| AuditPanel | Sessions | Live activity via WebSocket |

---

## Riesgos y Mitigaciones

| Riesgo | Mitigation |
|--------|------------|
| Matriz de permisos compleja (many-to-many) | Virtual scrolling + búsqueda por permiso |
| Live activity con WebSocket | Fallback polling 30s + reconnect logic |
| Exportación de datos grandes (JSON/CSV) | Chunked processing + progress bar + cancelable |
| Breadcrumb dynamic routing | Generate from router config + data-resolve |
| Aislamiento multi-tenant en filtros | Validar en servicio, no solo frontend |
| Permisos CASL en tiempo real | Pre-cargar matriz al auth, cache local |
| CRUD sin Tests | Implementar TDD para services críticos |

---

## Orden de Prioridad de Implementación

1. **Fase 1 - Core RBAC**: Users + Roles
   - Estructura base del admin module
   - Shell component + routing
   - Repositorio backend ya existe

2. **Fase 2 - Organización**: Tenants + Branches
   - Organización empresarial
   - Asignación de usuarios

3. **Fase 3 - Operativo**: Currencies + Security + Sessions
   - Configuración operativa diaria

4. **Fase 4 - Fiscal**: SIAT + TaxRates
   - Cumplimiento Bolivia (no bloquea, pero prioritario)

5. **Fase 5 - Auditoría**: AuditPanel + DataExport + Notifications
   - Funcionalidades avanzadas

---

## Pre-Requisito CRÍTICO

**Antes de implementar cualquier página**, deben resolverse los CRITICALs del backend:

| Prioridad | Acción |
|-----------|--------|
| P0 | Fix `findByEmail` para filtrar por `tenantId` |
| P0 | Remover `tenantId` de DTOs — extraer de `ClsService.getTenantId()` |
| P0 | Agregar `tenantId` en WHERE de `update`, `softDelete`, `incrementFailedAttempts`, `resetFailedAttempts` |

Sin esto, cualquier página de admin tendría fuga de datos cross-tenant.

---

## Vínculos

- [Volver a AGENTS.md](../../AGENTS.md)
- Scope: [administracion.md](../../project_scope/administracion.md)
- Análisis previo: [analisis-administracion.md](../backend/analisis-administracion.md)
- Skill: [multi-agent-review](../../.opencode/skills/multi-agent-review/SKILL.md)

---

*Documento generado via multi-agent consensus workflow — frontend specialist + análisis previo de backend*