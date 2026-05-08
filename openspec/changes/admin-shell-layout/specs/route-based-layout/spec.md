# Delta for route-based-layout

## ADDED Requirements

### Requirement: LayoutService signal-based state

The system SHALL provide a `LayoutService` with a `sidebarCollapsed` signal that persists its state to `localStorage` under the key `sidebarCollapsed`.

The service MUST initialize by reading any persisted value from `localStorage` and applying it to the signal. If `localStorage` is unavailable or contains no value, the signal SHALL default to `false` (sidebar expanded).

The service MUST expose a `toggleSidebar()` method that inverts the signal's current value and persists the new value to `localStorage`.

#### Scenario: Sidebar persists across page navigation

- GIVEN a user with sidebar in expanded state
- WHEN user toggles sidebar to collapsed
- AND navigates to another page within the application
- THEN the sidebar SHALL remain collapsed after navigation
- AND `localStorage` SHALL contain `"true"` for key `sidebarCollapsed`

#### Scenario: Sidebar defaults to expanded on first load

- GIVEN a user visiting for the first time (no `localStorage` entry)
- WHEN the application loads
- THEN the sidebarCollapsed signal SHALL default to `false`
- AND the sidebar SHALL render in expanded mode

#### Scenario: localStorage unavailable falls back to default

- GIVEN a browser with private browsing mode where localStorage throws an exception
- WHEN LayoutService initializes
- THEN the service SHALL catch the exception and default to `sidebarCollapsed = false`
- AND the application SHALL render without error

---

### Requirement: ShellComponent route data consumption

The `ShellComponent` MUST consume `route.data.layout` via `Router.events` to configure its header and sidebar state, removing all `@Input()` decorators.

On `NavigationEnd` events, the component SHALL read `router.routerState.root.firstChild?.snapshot.data?.['layout']` and update an internal signal with the retrieved `LayoutConfig`.

If no layout data is present on the route, the component SHALL render with default values (empty title, expanded sidebar).

The component SHALL read `sidebarCollapsed` from `LayoutService` reactively via the signal.

#### Scenario: Shell reads layout from dashboard route

- GIVEN user navigates to `/dashboard`
- WHEN `NavigationEnd` event fires
- THEN `ShellComponent` SHALL read `route.data.layout` containing `{ title: 'Panel de Control', showSidebar: true }`
- AND header SHALL display "Panel de Control"

#### Scenario: Shell handles route without layout data

- GIVEN user navigates to a route that has no `data.layout` configured
- WHEN `NavigationEnd` event fires
- THEN `ShellComponent` SHALL render with default values
- AND no error SHALL be thrown

---

### Requirement: Route configuration with layout data

All protected routes MUST carry `data.layout` containing `title` (string), `subtitle` (string, optional), `showSidebar` (boolean), and `navItems` (array, optional).

Routes under the `admin` prefix MUST include `data.layout` with `title` and `showSidebar: true`.

Routes that previously manually wrapped `<app-shell>` MUST be updated to rely solely on route data — manual shell wrapping is prohibited.

#### Scenario: Dashboard route carries layout config

- GIVEN the application router configuration
- WHEN `/dashboard` route is accessed
- THEN route data SHALL contain `{ title: 'Panel de Control', subtitle: 'Bienvenido', showSidebar: true }`
- AND no `<app-shell>` wrapper exists in `DashboardComponent` template

#### Scenario: Admin users route carries layout config

- GIVEN the application router configuration
- WHEN `/admin/users` route is accessed
- THEN route data SHALL contain `{ title: 'Users', showSidebar: true }`
- AND `UserListComponent` renders inside `ShellComponent` without manual wrapper

---

## MODIFIED Requirements

### Requirement: UserListComponent color fix

The `UserListComponent` SHALL use `var(--text-primary)` for text color instead of hardcoded `#333`.

(Previously: Used hardcoded `#333` — violated design system token usage)

#### Scenario: UserListComponent applies design token

- GIVEN `UserListComponent` renders user name text
- WHEN the component displays user records
- THEN text color SHALL be `var(--text-primary)` resolving to `#333` at runtime

---

## REMOVED Requirements

### Requirement: Manual ShellComponent wrapping in DashboardComponent

`DashboardComponent` MUST NOT contain `<app-shell>` element with `@Input()` bindings.

(Reason: Replaced by route-based layout pattern where ShellComponent reads from route data)

### Requirement: Manual ShellComponent wrapping in admin pages

Admin page components (`RoleListComponent`, `RoleFormComponent`) MUST NOT contain `<app-shell>` element with `@Input()` bindings.

(Reason: Route-based layout pattern eliminates manual wrapping; ShellComponent auto-injects via router)