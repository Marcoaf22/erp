# Frontend ERP — Agentes y Convenciones

## Available Skills

Use these skills for detailed patterns on-demand:

| Skill | Description |
|-------|-------------|
| `ng-standalone-signals-v20` | Angular 20 Standalone + Signals + OnPush patterns |
| `typescript` | Const types, flat interfaces, utility types |
| `tdd` | Test-Driven Development workflow |

---

## Auto-invoke Skills

When performing these actions, ALWAYS invoke the corresponding skill FIRST:

| Action | Skill |
|--------|-------|
| Creating components, services, or pipes in Angular 20 | `ng-standalone-signals-v20` |
| Writing TypeScript types/interfaces | `typescript` |
| Implementing features, fixing bugs, or refactoring | `tdd` |

---

## Propósito

Frontend del ERP multi-tenant para el mercado boliviano. Construido con Angular 20 + PrimeNG + Signals, siguiendo standalone components y arquitectura modular.

---

## Stack Tecnológico

| Componente | Tecnología | Notas |
|------------|------------|-------|
| Framework | Angular 20 | Standalone Components, Signals |
| UI Library | PrimeNG | Data tables, forms, dialogs |
| HTTP | HttpClient + interceptors | automatic tenantId injection |
| State | Signals (built-in) | Computed signals, effects |
| Routing | Angular Router | Lazy loading por módulo |
| Forms | Reactive Forms / Template-driven | Según complejidad |
| Change Detection | OnPush | Por defecto en todos los componentes |

---

## Arquitectura de Carpetas

```
frontend/src/
├── app/
│   ├── core/                     ← singleton services, guards, interceptors
│   │   ├── services/
│   │   │   ├── auth.service.ts
│   │   │   ├── tenant.service.ts
│   │   │   └── api.service.ts
│   │   ├── guards/
│   │   │   ├── auth.guard.ts
│   │   │   └── tenant.guard.ts
│   │   ├── interceptors/
│   │   │   ├── tenant.interceptor.ts
│   │   │   └── auth.interceptor.ts
│   │   └── models/
│   │       ├── user.model.ts
│   │       └── tenant.model.ts
│   ├── shared/                   ← reusable components, pipes, directives
│   │   ├── components/
│   │   │   ├── confirm-dialog/
│   │   │   ├── loading-spinner/
│   │   │   └── data-table/
│   │   ├── pipes/
│   │   │   └── currency-bob.pipe.ts
│   │   └── directives/
│   ├── modules/
│   │   ├── admin/                ←懒加载 lazy loaded
│   │   │   ├── users/
│   │   │   ├── roles/
│   │   │   └── tenants/
│   │   ├── inventory/
│   │   ├── sales/
│   │   ├── accounting/
│   │   └── cash-bank/
│   ├── app.component.ts          ← root standalone
│   ├── app.config.ts             ← providers, interceptors
│   ├── app.routes.ts             ← routing config
│   └── main.ts
├── assets/
├── environments/
└── styles/
```

---

## Componentes Standalone — Reglas

### Estructura Mínima

```typescript
// components/user-list/user-list.component.ts
@Component({
  selector: 'app-user-list',
  standalone: true,
  imports: [CommonModule, TableModule, ButtonModule],
  template: `
    <p-table [value]="users()">
      <ng-template #header>
        <tr>
          <th>Email</th>
          <th>Name</th>
          <th>Actions</th>
        </tr>
      </ng-template>
      <ng-template #body let-user>
        <tr>
          <td>{{ user.email }}</td>
          <td>{{ user.name }}</td>
          <td>
            <p-button icon="pi pi-pencil" (click)="edit(user)" />
          </td>
        </tr>
      </ng-template>
    </p-table>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserListComponent {
  private readonly api = inject(ApiService);
  private readonly toast = inject(MessageService);

  users = signal<User[]>([]);

  async loadUsers() {
    const data = await this.api.get<User[]>('/users');
    this.users.set(data);
  }
}
```

### Imports Requeridos

Siempre importar `CommonModule` + los módulos de PrimeNG necesarios:

```typescript
imports: [
  CommonModule,
  TableModule,
  ButtonModule,
  DialogModule,
  InputTextModule,
  FormsModule,
]
```

---

## Signals — Estado Reactivo

### Computed Signals

```typescript
// Signals para estado derived
const subtotal = signal(100_000_000);
const taxRate = signal(0.13);
const taxAmount = computed(() => subtotal() * taxRate());
const total = computed(() => subtotal() + taxAmount());
```

### Effects para Side Effects

```typescript
effect(() => {
  console.log('Total changed:', total());
  if (total() > 1_000_000_000) {
    this.toast.add({ severity: 'warn', summary: 'Large amount' });
  }
});
```

### Estado Global con Signals

```typescript
// services/auth.service.ts
@Injectable({ providedIn: 'root' })
export class AuthService {
  private _user = signal<User | null>(null);
  private _token = signal<string | null>(null);

  user = this._user.asReadonly();
  token = this._token.asReadonly();
  isAuthenticated = computed(() => !!this._token());

  async login(email: string, password: string) {
    const response = await this.http.post<LoginResponse>('/auth/login', { email, password });
    this._token.set(response.accessToken);
    this._user.set(response.user);
  }

  logout() {
    this._token.set(null);
    this._user.set(null);
  }
}
```

---

## HTTP + Interceptores

### Tenant Interceptor

```typescript
// core/interceptors/tenant.interceptor.ts
@Injectable()
export class TenantInterceptor implements HttpInterceptor {
  constructor(private readonly tenantService: TenantService) {}

  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    const tenantId = this.tenantService.currentTenantId();
    if (tenantId) {
      const cloned = req.clone({
        setHeaders: { 'X-Tenant-Id': tenantId }
      });
      return next.handle(cloned);
    }
    return next.handle(req);
  }
}
```

### Auth Interceptor

```typescript
// core/interceptors/auth.interceptor.ts
@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  constructor(private readonly auth: AuthService) {}

  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    const token = this.auth.token();
    if (token) {
      const cloned = req.clone({
        setHeaders: { Authorization: `Bearer ${token}` }
      });
      return next.handle(cloned);
    }
    return next.handle(req);
  }
}
```

### Registro en app.config.ts

```typescript
// app.config.ts
export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideHttpClient(
      withInterceptors([TenantInterceptor, AuthInterceptor])
    ),
    provideAnimations(),
    MessageService,
  ],
};
```

---

## Routing — Lazy Loading

```typescript
// app.routes.ts
export const routes: Routes = [
  { path: '', redirectTo: '/login', pathMatch: 'full' },
  { path: 'login', loadComponent: () => import('./modules/auth/login.component') },
  {
    path: 'admin',
    loadChildren: () => import('./modules/admin/admin.routes'),
    canActivate: [AuthGuard],
  },
  {
    path: 'sales',
    loadChildren: () => import('./modules/sales/sales.routes'),
    canActivate: [AuthGuard, TenantGuard],
  },
];
```

### Routes por Módulo

```typescript
// modules/admin/admin.routes.ts
export const adminRoutes: Routes = [
  { path: '', redirectTo: 'users', pathMatch: 'full' },
  { path: 'users', loadComponent: () => import('./users/user-list.component') },
  { path: 'users/new', loadComponent: () => import('./users/user-form.component') },
  { path: 'users/:id', loadComponent: () => import('./users/user-form.component') },
  { path: 'roles', loadComponent: () => import('./roles/role-list.component') },
];
```

---

## PrimeNG — Componentes Comunes

### DataTable con Paginación

```html
<p-table
  [value]="users()"
  [paginator]="true"
  [rows]="10"
  [totalRecords]="totalRecords()"
  [loading]="loading()"
  (onPage)="onPage($event)"
>
  <ng-template #header>
    <tr>
      <th>Email</th>
      <th>Name</th>
      <th>Role</th>
      <th style="width: 100px">Actions</th>
    </tr>
  </ng-template>
  <ng-template #body let-user>
    <tr>
      <td>{{ user.email }}</td>
      <td>{{ user.name }}</td>
      <td>{{ user.role.name }}</td>
      <td>
        <p-button icon="pi pi-pencil" [text]="true" (click)="edit(user.id)" />
        <p-button icon="pi pi-trash" [text]="true" severity="danger" (click)="delete(user.id)" />
      </td>
    </tr>
  </ng-template>
</p-table>
```

### Formulario Simple

```html
<div class="form-grid">
  <div class="field">
    <label for="email">Email</label>
    <input pInputText id="email" [(ngModel)]="form.email" />
  </div>

  <div class="field">
    <label for="name">Name</label>
    <input pInputText id="name" [(ngModel)]="form.name" />
  </div>

  <div class="field">
    <label for="role">Role</label>
    <p-dropdown
      id="role"
      [options]="roles()"
      [(ngModel)]="form.roleId"
      optionLabel="name"
      optionValue="id"
    />
  </div>
</div>

<p-button label="Save" (click)="save()" />
<p-button label="Cancel" [text]="true" (click)="cancel()" />
```

---

## Cambio de Gestión — OnPush

### Por qué OnPush

- Angular solo re-renderiza cuando las signals inputs cambian
- Mejor performance en listas grandes
- Menos overhead de Zone.js

### Regla

```typescript
@Component({
  // ...
  changeDetection: ChangeDetectionStrategy.OnPush,
})
```

### Signals + OnPush = Performance

```typescript
// El componente solo re-renderiza cuando la signal cambia
const users = signal<User[]>([]);
// Template se actualiza automáticamente cuando users.set(newData)
```

---

## Servicios — Inyección de Dependencias

### ApiService Centralizado

```typescript
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api';

  async get<T>(path: string): Promise<T> {
    return firstValueFrom(this.http.get<T>(`${this.baseUrl}${path}`));
  }

  async post<T>(path: string, body: unknown): Promise<T> {
    return firstValueFrom(this.http.post<T>(`${this.baseUrl}${path}`, body));
  }

  async put<T>(path: string, body: unknown): Promise<T> {
    return firstValueFrom(this.http.put<T>(`${this.baseUrl}${path}`, body));
  }

  async delete(path: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.baseUrl}${path}`));
  }
}
```

### Servicios por Módulo

```typescript
// modules/admin/services/user.service.ts
@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly api = inject(ApiService);

  async getUsers(page = 1, limit = 20): Promise<PaginatedResponse<User>> {
    return this.api.get<PaginatedResponse<User>>(`/users?page=${page}&limit=${limit}`);
  }

  async getUser(id: string): Promise<User> {
    return this.api.get<User>(`/users/${id}`);
  }

  async createUser(dto: CreateUserDto): Promise<User> {
    return this.api.post<User>('/users', dto);
  }

  async updateUser(id: string, dto: UpdateUserDto): Promise<User> {
    return this.api.put<User>(`/users/${id}`, dto);
  }

  async deleteUser(id: string): Promise<void> {
    return this.api.delete(`/users/${id}`);
  }
}
```

---

## Formularios — Template vs Reactive

### Template-Driven (Simple)

```html
<input pInputText [(ngModel)]="user.name" required email />
<p-dropdown [options]="roles" [(ngModel)]="user.roleId" />
```

### Reactive (Complejo)

```typescript
// component.ts
form = new FormGroup({
  email: new FormControl('', [Validators.required, Validators.email]),
  name: new FormControl('', [Validators.required]),
  roleId: new FormControl('', [Validators.required]),
  password: new FormControl('', [Validators.minLength(8)]),
});

async onSubmit() {
  if (this.form.invalid) return;
  const dto = this.form.value as CreateUserDto;
  await this.userService.createUser(dto);
}
```

```html
<form [formGroup]="form" (ngSubmit)="onSubmit()">
  <input pInputText formControlName="email" />
  <div *ngIf="form.controls['email'].invalid && form.controls['email'].touched">
    Email is required
  </div>

  <p-dropdown formControlName="roleId" [options]="roles()" />
  <p-button type="submit" [disabled]="form.invalid" />
</form>
```

**Regla**: Forms simples = template-driven. Forms complejos con validación = reactive.

---

## Validación en Cliente

### DTOs con Validación

```typescript
// core/models/create-user.dto.ts
export interface CreateUserDto {
  email: string;
  password: string;
  name?: string;
  roleId: string;
}

export interface UpdateUserDto {
  email?: string;
  name?: string;
  isActive?: boolean;
  roleId?: string;
}
```

### Validación en Servicio

```typescript
async createUser(dto: CreateUserDto): Promise<User> {
  if (!dto.email || !dto.email.includes('@')) {
    throw new Error('Invalid email');
  }
  if (!dto.password || dto.password.length < 8) {
    throw new Error('Password must be at least 8 characters');
  }
  return this.api.post<User>('/users', dto);
}
```

---

## Multi-Tenant — Contexto en Frontend

### TenantService

```typescript
@Injectable({ providedIn: 'root' })
export class TenantService {
  private _currentTenant = signal<Tenant | null>(null);

  currentTenant = this._currentTenant.asReadonly();
  currentTenantId = computed(() => this._currentTenant()?.id);

  setTenant(tenant: Tenant) {
    this._currentTenant.set(tenant);
    localStorage.setItem('tenantId', tenant.id);
  }

  clearTenant() {
    this._currentTenant.set(null);
    localStorage.removeItem('tenantId');
  }

  initFromStorage() {
    const id = localStorage.getItem('tenantId');
    if (id) {
      // Fetch tenant from API
    }
  }
}
```

### Guardar Tenant en Login

```typescript
async login(email: string, password: string) {
  const response = await this.auth.login(email, password);
  this.tenantService.setTenant(response.tenant);
  this.router.navigate(['/dashboard']);
}
```

---

## Responsive — Breakpoints

```scss
// styles/_responsive.scss
$breakpoints: (
  'sm': 576px,
  'md': 768px,
  'lg': 992px,
  'xl': 1200px,
);

@mixin mobile {
  @media (max-width: 767px) { @content; }
}

@mixin tablet {
  @media (min-width: 768px) and (max-width: 1023px) { @content; }
}

@mixin desktop {
  @media (min-width: 1024px) { @content; }
}
```

### Uso en Componentes

```scss
:host {
  display: block;

  .data-grid {
    display: grid;
    grid-template-columns: 1fr;

    @include desktop {
      grid-template-columns: repeat(3, 1fr);
    }
  }
}
```

---

## Module Code Standalone (Top-Level)

```typescript
// modules/admin/admin.routes.ts
import { Routes } from '@angular/router';

export const adminRoutes: Routes = [
  {
    path: 'users',
    loadComponent: () => import('./users/user-list.component').then(m => m.UserListComponent),
  },
];

// modules/admin/users/user-list.component.ts
import { Component, ChangeDetectionStrategy, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableModule } from 'primeng/table';

@Component({
  selector: 'app-user-list',
  standalone: true,
  imports: [CommonModule, TableModule],
  template: `...`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserListComponent {
  // ...
}
```

---

## Pipes — Moneda Boliviana

```typescript
// shared/pipes/currency-bob.pipe.ts
@Pipe({ name: 'currencyBob', standalone: true })
export class CurrencyBobPipe implements PipeTransform {
  transform(value: bigint | number, showSymbol = true): string {
    const num = typeof value === 'bigint' ? Number(value) : value;
    const formatted = (num / 1_000_000).toLocaleString('es-BO', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return showSymbol ? `Bs. ${formatted}` : formatted;
  }
}

// Uso en template
<span>{{ invoice.totalAmount | currencyBob }}</span>
```

---

## Testing

### Component con Signals

```typescript
describe('UserListComponent', () => {
  let component: UserListComponent;
  let mockUserService: jasmine.SpyObj<UserService>;

  beforeEach(async () => {
    mockUserService = jasmine.createSpyObj('UserService', ['getUsers', 'deleteUser']);
    mockUserService.getUsers.and.resolveTo({ data: [], meta: {} });

    await TestBed.configureTestingModule({
      imports: [UserListComponent],
      providers: [{ provide: UserService, useValue: mockUserService }],
    }).compileComponents();

    component = TestBed.createComponent(UserListComponent).componentInstance;
  });

  it('should load users on init', async () => {
    await component.ngOnInit();
    expect(mockUserService.getUsers).toHaveBeenCalled();
    expect(component.users()).toHaveSize(0);
  });
});
```

---

## Módulos Pendientes

- [ ] Admin (users, roles, tenants)
- [ ] Inventory (products, warehouses, stock)
- [ ] Sales (invoices, customers, quotations)
- [ ] Accounting (accounts, entries)
- [ ] Cash/Bank (cashboxes, bank accounts)

---

## Convenciones de Código

### Naming

| Elemento | Convención | Ejemplo |
|----------|------------|---------|
| Componentes | kebab-case | `user-list.component.ts` |
| Servicios | snake_case + .service | `user_service.ts` |
| Modelos | PascalCase | `User.model.ts` |
| Signals | camelCase con () | `users()`, `isLoading()` |
| Pipes | snake_case | `currency_bob.pipe.ts` |

### Archivo de Componente

```typescript
// 1. imports de Angular
import { Component, ChangeDetectionStrategy, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

// 2. imports de PrimeNG
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';

// 3. imports de la app
import { UserService } from '../../services/user.service';
import { User } from '../../../core/models/user.model';

@Component({
  selector: 'app-user-list',
  standalone: true,
  imports: [CommonModule, TableModule, ButtonModule],
  template: `...`,
  styleUrls: ['./user-list.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserListComponent {
  // properties as signals
  // methods as async functions
}
```

---

## Errores y Feedback

### Toast Messages

```typescript
const toast = inject(MessageService);

toast.add({
  severity: 'success',
  summary: 'Success',
  detail: 'User created successfully',
});

toast.add({
  severity: 'error',
  summary: 'Error',
  detail: 'Failed to create user',
});

toast.add({
  severity: 'warn',
  summary: 'Warning',
  detail: 'Please review your data',
});
```

### Confirm Dialogs

```typescript
const confirm = inject(ConfirmDialogService);

confirm.confirm({
  message: 'Are you sure you want to delete this user?',
  header: 'Confirm Delete',
  icon: 'pi pi-exclamation-triangle',
  accept: () => this.deleteUser(id),
});
```

---

## Links de Referencia

- [Angular Docs](https://angular.dev)
- [PrimeNG](https://primeng.org)
- [Angular Signals](https://angular.io/guide/signals)
- [Architecture Decisions](docs/architecture/architecture_decisions.md)

---

## Agentes Especializados

| Rol | Responsabilidad |
|-----|-----------------|
| **Frontend Specialist** | Angular, Signals, PrimeNG, rendimiento |
| **UI/UX Designer** | layouts, componentes, accesibilidad |
| **Integration Tester** | API integration, e2e tests |

---

## Reglas de Oro

1. **OnPush por defecto** — siempre, a menos que haya razón específica
2. **Signals para estado** — nunca usar BehaviorSubject en componentes
3. **Interceptor para tenant** — nunca enviar tenantId manualmente
4. **Lazy loading** — todos los módulos cargan lazy
5. **Validación en cliente** — no替代 validación del backend
6. **Moneda en BigInt** — usar pipe `currencyBob` para mostrar