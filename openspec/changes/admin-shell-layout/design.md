# Design: admin-shell-layout

## Technical Approach

Refactor ShellComponent from `@Input()` pattern to Angular 20 route-based layout using a `LayoutService` signal. Pages become "dumb" — ShellComponent auto-injects from `route.data.layout` via `Router.events`. Dashboard and admin pages remove manual `<app-shell>` wrapper.

## Architecture Decisions

### Decision: LayoutService location

**Choice**: `frontend/src/app/shared/services/layout.service.ts`
**Alternatives considered**: `core/services/` (overly broad), co-locate with ShellComponent
**Rationale**: `shared/services/` follows existing project convention for reusable services. Core is for auth/tenant/API only. Co-locating would create a circular dependency risk since ShellComponent lives in `shared/components/shell/`.

### Decision: Signal structure for sidebar state

**Choice**: `sidebarCollapsed = signal(false)` with localStorage persistence via effect
**Alternatives considered**: BehaviorSubject (Angular signals native), NgRx (overkill for one signal), component-local state with @Output
**Rationale**: Signal is the Angular 20 idiomatic approach. localStorage persistence survives navigation without Vuex/NgRx overhead. Error handling via try/catch around localStorage (private browsing fallback).

### Decision: Route data shape for layout config

**Choice**: `data.layout: { title: string; subtitle?: string; showSidebar: boolean; navItems?: NavItem[] }`
**Alternatives considered**: Separate `layout` signal on service (fragile, requires each route to call service), query params (leaks URL, poor UX)
**Rationale**: Native Angular router data pattern. Each route declares its own layout, ShellComponent subscribes once to `NavigationEnd`. navItems only needed for Dashboard; other pages inherit from route.

### Decision: ShellComponent reads route data — not @Input

**Choice**: Remove all `@Input()` decorators; ShellComponent subscribes to `Router.events` to read `route.data.layout`
**Alternatives considered**: Keep @Input but deprecate (still couples components), use resolver (overhead for simple data)
**Rationale**: Proposal spec explicitly requires removing `@Input()`. Angular's `NavigationEnd` + `routerState.root.firstChild` chain is the standard way to read route data from a component.

## Data Flow

```
Route Config (data.layout)
       │
       ▼
Router.events (NavigationEnd)
       │
       ▼
ShellComponent.ngOnInit()
  │ reads routerState.root.firstChild?.snapshot.data?.['layout']
  │ → LayoutConfig | null
  │
       ▼
layout signal set ──→ template renders title/subtitle/sidebar
       │
       ▼
LayoutService.sidebarCollapsed() ──→ sidebar collapsed state
  │
  ▼
localStorage.setItem('sidebarCollapsed', JSON.stringify(value))
```

## Interfaces / Contracts

```typescript
// frontend/src/app/shared/services/layout.service.ts
export interface LayoutConfig {
  title: string;
  subtitle?: string;
  showSidebar: boolean;
  navItems?: NavItem[];
}

@Injectable({ providedIn: 'root' })
export class LayoutService {
  sidebarCollapsed = signal(false);

  constructor() {
    try {
      const stored = localStorage.getItem('sidebarCollapsed');
      if (stored !== null) this.sidebarCollapsed.set(JSON.parse(stored));
    } catch {
      // private browsing or localStorage unavailable — fallback to default
    }
  }

  toggleSidebar(): void {
    this.sidebarCollapsed.update(v => {
      const next = !v;
      try {
        localStorage.setItem('sidebarCollapsed', JSON.stringify(next));
      } catch {
        // ignore localStorage write failure
      }
      return next;
    });
  }
}
```

```typescript
// Route data type (inline, no new file needed)
data: {
  layout: LayoutConfig;
}
```

## File Changes

| File | Action | Description |
|------|--------|-------------|
| `frontend/src/app/shared/services/layout.service.ts` | Create | LayoutService with sidebarCollapsed signal + localStorage |
| `frontend/src/app/shared/components/shell/shell.component.ts` | Modify | Remove `@Input()` for title/navItems/sidebarCollapsed; add Router.events subscription; inject LayoutService; implement toggleSidebar() |
| `frontend/src/app/app.routes.ts` | Modify | Add `data.layout` to dashboard route |
| `frontend/src/app/modules/admin/admin.routes.ts` | Modify | Add `data.layout` to users and roles routes |
| `frontend/src/app/modules/dashboard/dashboard.component.ts` | Modify | Remove `<app-shell>` wrapper; template becomes just page content with `<router-outlet>` or inline content |
| `frontend/src/app/modules/admin/users/user-list.component.ts` | Modify | Fix `color: #333` → `var(--text-primary)` on `.page-header h1` |
| `frontend/src/app/modules/admin/roles/role-list.component.ts` | Modify | Remove ShellComponent import if any; no shell wrapper needed (dumb page) |
| `frontend/src/app/modules/admin/roles/role-form.component.ts` | Modify | Remove ShellComponent import if any; no shell wrapper needed |

## Testing Strategy

| Layer | What to Test | Approach |
|-------|-------------|----------|
| Unit | LayoutService signal initialization, localStorage read/write, toggleSidebar inverts signal | `describe('LayoutService')` with `TestBed.configureTestingModule` |
| Unit | ShellComponent reads route data on NavigationEnd | Mock `Router.events` with `of(new NavigationEnd(0, '/dashboard', '/dashboard'))` |
| Integration | Route with `data.layout` renders correct title in ShellComponent header | `RouterTestingHarness` with mocked route |
| E2E | Toggle sidebar persists across navigation | Playwright: toggle → navigate to admin/users → assert sidebar collapsed |

## Migration / Rollback

No migration required. This is a UI refactor with no database or API contract changes.

Rollback: revert ShellComponent to `@Input()` pattern, restore manual `<app-shell>` wrappers in DashboardComponent and admin pages, delete LayoutService.

## Open Questions

- [ ] Should navItems be part of LayoutConfig, or should ShellComponent always read navItems from a fixed service property (e.g., AuthService navItems)?
- [ ] Does RoleFormComponent need its own `data.layout` entry, or does the parent `admin` route's `data.layout` apply to all children?
