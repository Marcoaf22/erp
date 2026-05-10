# Tasks: admin-shell-layout

## Phase 1: Foundation / Infrastructure

- [x] 1.1 Create `frontend/src/app/core/services/layout.service.ts` with `sidebarCollapsed` signal, localStorage persistence, and `toggleSidebar()` method
- [x] 1.2 Write unit tests for LayoutService: initialization from localStorage, toggleSidebar inverts signal, private browsing fallback

## Phase 2: Core Implementation

- [x] 2.1 Modify `frontend/src/app/shared/components/shell/shell.component.ts` — remove `@Input()` decorators for title/navItems/sidebarCollapsed; inject LayoutService and Router; subscribe to `Router.events` on `NavigationEnd`; read `route.data.layout`; add `toggleSidebar()` method
- [x] 2.2 Modify `frontend/src/app/app.routes.ts` — add `data.layout: { title: 'Panel de Control', subtitle: 'Bienvenido', showSidebar: true }` to dashboard route
- [x] 2.3 Write unit tests for ShellComponent: reads route data on `NavigationEnd`, renders correct title from `data.layout`, falls back to defaults when no layout data

## Phase 3: Route Configuration & Page Cleanup

- [x] 3.1 Modify `frontend/src/app/modules/admin/admin.routes.ts` — add `data.layout: { title: 'Users', showSidebar: true }` to users route; add `data.layout: { title: 'Roles', showSidebar: true }` to roles routes
- [x] 3.2 Modify `frontend/src/app/modules/dashboard/dashboard.component.ts` — remove `<app-shell>` wrapper and `@Input()` bindings from template
- [x] 3.3 Modify `frontend/src/app/modules/admin/users/user-list.component.ts` — fix `color: #333` → `color: var(--text-primary)` on `.page-header h1`
- [x] 3.4 Modify `frontend/src/app/modules/admin/roles/role-list.component.ts` — remove ShellComponent import and `<app-shell>` wrapper
- [x] 3.5 Modify `frontend/src/app/modules/admin/roles/role-form.component.ts` — remove ShellComponent import and `<app-shell>` wrapper

## Phase 4: Testing / Verification

- [ ] 4.1 Write integration test: route with `data.layout` renders correct title in ShellComponent header using `RouterTestingHarness`
- [ ] 4.2 E2E test (Playwright): toggle sidebar → navigate to `/admin/users` → assert sidebar remains collapsed