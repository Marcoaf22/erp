# Proposal: admin-shell-layout

## Intent

Refactorir el layout de páginas autenticadas al patrón Angular 20: `ShellComponent` lee `route.data.layout` via `Router.events` y pages quedan "dumb" sin wrapper manual. Actualmente cada página hace `@Input()` manually wrapping — viola el patrón y genera inconsistencias (UserListComponent sin shell, color bug #333).

## Scope

### In Scope
- Crear `LayoutService` con signal `sidebarCollapsed` + persistencia en `localStorage`
- Refactorizar `ShellComponent` para consumir `route.data.layout` (no `@Input`)
- Actualizar rutas de `dashboard` y `admin/*` con `data.layout` (title, subtitle, navItems, showSidebar)
- Eliminar wrapping manual de ShellComponent en `DashboardComponent` y páginas admin
- Fix `UserListComponent` color: `#333` → `var(--text-primary)`
- Implementar `toggleSidebar()` vía `LayoutService`
- Agregar shell wrapper a `RoleListComponent` y `RoleFormComponent` una vez refactorizado el patrón

### Out of Scope
- Auth flow changes
- Full redesign
- E2E tests
- Agregar nuevos módulos

## Capabilities

### New Capabilities
- `route-based-layout`: Shell layout driven por `route.data.layout` — elimina `@Input()` manual en cada página

### Modified Capabilities
- None

## Approach

### Old Pattern (actual — PROBLEMA)
```typescript
// DashboardComponent — wrapper manual
@Component({
  template: `<app-shell [navItems]="navItems" [title]="'Panel'" ...>
               <router-outlet/>
             </app-shell>`
})
export class DashboardComponent {
  navItems = [...]; // hardcoded, no route context
}

// ShellComponent — @Input coupling
@Component({
  template: `<div class="sidebar" [class.collapsed]="sidebarCollapsed">...</div>
             <header>{{ title }}</header>
             <ng-content/>`  // <- manual wrapping required
})
export class ShellComponent {
  @Input() title: string = '';
  @Input() navItems: NavItem[] = [];
  @Input() sidebarCollapsed = false;
}
```

### New Pattern (Angular 20 route-based)
```typescript
// LayoutService — signal state
@Injectable({ providedIn: 'root' })
export class LayoutService {
  sidebarCollapsed = signal(false);
  
  constructor() {
    const stored = localStorage.getItem('sidebarCollapsed');
    if (stored !== null) this.sidebarCollapsed.set(JSON.parse(stored));
  }

  toggleSidebar(): void {
    this.sidebarCollapsed.update(v => !v);
    localStorage.setItem('sidebarCollapsed', JSON.stringify(this.sidebarCollapsed()));
  }
}

// ShellComponent — route.data.layout via Router.events
export class ShellComponent implements OnInit {
  layout = signal<LayoutConfig | null>(null);

  constructor(
    private router: Router,
    private layoutService: LayoutService
  ) {}

  ngOnInit(): void {
    this.router.events.pipe(
      filter(e => e instanceof NavigationEnd),
      map(() => this.router.routerState.root.firstChild?.snapshot.data?.['layout'])
    ).subscribe(layout => this.layout.set(layout ?? null));
  }

  get sidebarCollapsed(): boolean {
    return this.layoutService.sidebarCollapsed();
  }
}
```

### Route Configuration
```typescript
// app.routes.ts
export const routes: Routes = [
  {
    path: 'dashboard',
    loadComponent: () => DashboardComponent,
    data: {
      layout: {
        title: 'Panel de Control',
        subtitle: 'Bienvenido',
        showSidebar: true
      }
    }
  },
  {
    path: 'admin',
    children: [
      { path: 'users', loadComponent: () => UserListComponent, data: { layout: { title: 'Users', showSidebar: true } } },
      { path: 'roles', loadComponent: () => RoleListComponent, data: { layout: { title: 'Roles', showSidebar: true } } }
    ]
  }
];
```

## Affected Areas

| Area | Impact | Description |
|------|--------|-------------|
| `frontend/src/app/shared/services/layout.service.ts` | New | Signal-based sidebar state + localStorage |
| `frontend/src/app/shared/components/shell/shell.component.ts` | Modified | Remove @Input, read route.data.layout |
| `frontend/src/app/app.routes.ts` | Modified | Add data.layout to all protected routes |
| `frontend/src/app/pages/dashboard/dashboard.component.ts` | Modified | Remove manual shell wrapper |
| `frontend/src/app/pages/admin/users/user-list.component.ts` | Modified | Fix #333 color bug |
| `frontend/src/app/pages/admin/roles/role-list.component.ts` | Modified | Add shell wrapper (after pattern refactored) |
| `frontend/src/app/pages/admin/roles/role-form.component.ts` | Modified | Add shell wrapper (after pattern refactored) |

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| `route.data` undefined en redirect desde guard | Low | Verificar data presente en todas las rutas antes de merge |
| localStorage no disponible (private browsing) | Low | Fallback a signal default (expanded) |
| Breaking lazy loading con route grouping | Low | Testear que cada `loadComponent` sigue funcionando |

## Rollback Plan

1. Eliminar `LayoutService`, revert `ShellComponent` a `@Input()` pattern
2. Restaurar wrapper manual en `DashboardComponent` y admin pages
3. Eliminar `data.layout` de todas las rutas
4. `localStorage` cleanup on next deploy

## Dependencies

- Ninguna — ShellComponent ya existe y Dashboard ya lo usa

## Success Criteria

- [ ] LayoutService con signal `sidebarCollapsed` persiste en localStorage
- [ ] ShellComponent lee `route.data.layout` sin @Input
- [ ] DashboardComponent no tiene wrapper manual `<app-shell>` — solo `<router-outlet>` en template
- [ ] UserListComponent: color #333 reemplazado por `var(--text-primary)`
- [ ] Toggle sidebar persiste al navegar entre páginas
- [ ] Todas las rutas protegidas renderizan con sidebar + header