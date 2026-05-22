# Frontend Architecture Redesign — Review Cycle 2

**Date**: 2026-05-10
**Status**: CRITICAL — Performance gaps identified
**Goal**: Fix change detection and design signals-based state for 500 concurrent users

---

## 1. Angular Architecture Diagram (Text-Based)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              BOOTSTRAP                                      │
│                         main.ts → app.config.ts                             │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                           APP SHELL                                         │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐        │
│  │ AppLayout   │  │ AppTopbar   │  │ AppSidebar  │  │ AppFooter   │        │
│  │ OnPush      │  │ OnPush ✓    │  │ NEEDS FIX   │  │ NEEDS FIX   │        │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘        │
│         │                │               │               │                  │
│         └────────────────┴───────────────┴───────────────┘                  │
│                                    │                                        │
│                         LayoutService (Signal Store)                        │
│                         AuthService (Signal Store)                          │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
            ┌───────────────────────┼───────────────────────┐
            ▼                       ▼                       ▼
┌─────────────────────┐ ┌─────────────────────┐ ┌─────────────────────┐
│   LAZY MODULE       │ │   LAZY MODULE       │ │   LAZY MODULE       │
│   /dashboard        │ │   /ventas           │ │   /inventario       │
│   ┌───────────────┐ │ │   ┌───────────────┐ │ │   ┌───────────────┐ │
│   │Dashboard      │ │ │   │InvoiceList    │ │ │   │ProductList    │ │
│   │OnPush ✓       │ │ │   │OnPush         │ │ │   │OnPush         │ │
│   ├───────────────┤ │ │   ├───────────────┤ │ │   ├───────────────┤ │
│   │StatsWidget    │ │ │   │InvoiceForm    │ │ │   │StockWidget    │ │
│   │OnPush         │ │ │   │OnPush         │ │ │   │OnPush         │ │
│   ├───────────────┤ │ │   ├───────────────┤ │ │   └───────────────┘ │
│   │RecentSales    │ │ │   │POS            │ │ └─────────────────────┘
│   │OnPush         │ │ │   │OnPush         │ │
│   └───────────────┘ │ │   └───────────────┘ │ ┌─────────────────────┐
└─────────────────────┘ │   /compras           │ │   LAZY MODULE       │
                        │   ┌───────────────┐ │ │   /contabilidad     │
                        │   │PurchaseList   │ │ │   ┌───────────────┐ │
                        │   │OnPush         │ │ │   │LedgerView    │ │
                        │   └───────────────┘ │ │   │OnPush         │ │
                        │   /admin             │ │   └───────────────┘ │
                        │   ┌───────────────┐ │ └─────────────────────┘
                        │   │UserManagement│ │
                        │   │OnPush        │ │ ┌─────────────────────┐
                        │   └───────────────┘ │ │   LAZY MODULE       │
                        └─────────────────────┘ │   /cash-bank        │
                                                │   ┌───────────────┐ │
                                                │   │BankReconcile │ │
                                                │   │OnPush        │ │
                                                │   └───────────────┘ │
                                                └─────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────┐
│                        GLOBAL SIGNAL STORES                                 │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐      │
│  │ TenantStore │  │ AuthStore   │  │ UIStore     │  │NotifStore   │      │
│  │ tenant      │  │ user        │  │ theme       │  │notifications│      │
│  │ branches    │  │ permissions │  │ sidebar     │  │ unreadCount │      │
│  │ settings    │  │ token       │  │ loading     │  │             │      │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘      │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                     DYNAMIC UI ENGINES (Metadata-Driven)                    │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐                        │
│  │FormEngine   │  │TableEngine  │  │WorkflowEngine│                       │
│  │FormDef→     │  │TableConfig→ │  │WfInstance→   │                        │
│  │FormGroup    │  │PrimeNG Table│  │Stepper       │                        │
│  └─────────────┘  └─────────────┘  └─────────────┘                        │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. State Management Design (Signals-Based)

### 2.1 Global AppState Interface

```typescript
// src/app/core/state/app-state.ts
export interface AppState {
  // Tenant Context
  tenant: Signal<Tenant>;
  branches: Signal<Branch[]>;
  currentBranch: Signal<Branch | null>;
  
  // Auth
  user: Signal<User | null>;
  token: Signal<string | null>;
  permissions: Signal<PermissionMatrix>;
  role: Signal<string>;
  
  // UI State
  theme: Signal<'light' | 'dark'>;
  sidebarOpen: Signal<boolean>;
  isLoading: Signal<boolean>;
  
  // Notifications
  notifications: Signal<Notification[]>;
  unreadCount: Signal<number>;
  
  // Entities (lazy-loaded per module)
  products: WritableSignal<Product[]>;
  invoices: WritableSignal<Invoice[]>;
  // ... per-module entity signals
}
```

### 2.2 Signal Store Architecture

```typescript
// src/app/core/state/auth.store.ts
@Injectable({ providedIn: 'root' })
export class AuthStore {
  // State
  private _user = signal<User | null>(null);
  private _token = signal<string | null>(localStorage.getItem(TOKEN_KEY));
  private _permissions = signal<PermissionMatrix>({});
  
  // Selectors (computed)
  user = this._user.asReadonly();
  token = this._token.asReadonly();
  isAuthenticated = computed(() => !!this._token());
  permissions = this._permissions.asReadonly();
  
  // Computed
  role = computed(() => this._user()?.role?.name ?? 'guest');
  isAdmin = computed(() => this.role() === 'admin');
  
  // Actions
  login(res: LoginResponse): void {
    localStorage.setItem(TOKEN_KEY, res.accessToken);
    this._token.set(res.accessToken);
    this._user.set(res.user);
    this._permissions.set(buildPermissionMatrix(res.user.role));
  }
  
  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    this._token.set(null);
    this._user.set(null);
    this._permissions.set({});
  }
}

// src/app/core/state/tenant.store.ts
@Injectable({ providedIn: 'root' })
export class TenantStore {
  private _tenant = signal<Tenant | null>(null);
  private _branches = signal<Branch[]>([]);
  private _currentBranch = signal<Branch | null>(null);
  
  tenant = this._tenant.asReadonly();
  branches = this._branches.asReadonly();
  currentBranch = this._currentBranch.asReadonly();
  
  // Computed
  branchId = computed(() => this._currentBranch()?.id ?? this._tenant()?.id);
  
  setTenantAndBranches(tenant: Tenant, branches: Branch[]): void {
    this._tenant.set(tenant);
    this._branches.set(branches);
    this._currentBranch.set(branches[0] ?? null);
  }
}

// src/app/core/state/ui.store.ts  
@Injectable({ providedIn: 'root' })
export class UiStore {
  private _theme = signal<'light' | 'dark'>('light');
  private _sidebarOpen = signal(true);
  private _isLoading = signal(false);
  
  theme = this._theme.asReadonly();
  sidebarOpen = this._sidebarOpen.asReadonly();
  isLoading = this._isLoading.asReadonly();
  
  toggleSidebar(): void {
    this._sidebarOpen.update(v => !v);
  }
  
  setLoading(loading: boolean): void {
    this._isLoading.set(loading);
  }
}
```

### 2.3 Entity Store Pattern (Per Module)

```typescript
// src/app/pages/inventario/state/product.store.ts
@Injectable({ providedIn: 'root' })
export class ProductStore {
  private _products = signal<Product[]>([]);
  private _selected = signal<Product | null>(null);
  private _loading = signal(false);
  
  products = this._products.asReadonly();
  selected = this._selected.asReadonly();
  loading = this._loading.asReadonly();
  
  // Pagination
  page = signal(0);
  pageSize = signal(20);
  total = signal(0);
  
  // Filters
  filters = signal<ProductFilters>({});
  
  // Computed
  paginatedProducts = computed(() => {
    const all = this._products();
    const p = this.page();
    const size = this.pageSize();
    return all.slice(p * size, (p + 1) * size);
  });
  
  async loadProducts(): Promise<void> {
    this._loading.set(true);
    try {
      const data = await this.productService.getProducts();
      this._products.set(data);
    } finally {
      this._loading.set(false);
    }
  }
}
```

---

## 3. Component Inventory (OnPush Enforcement)

### 3.1 Layout Components

| Component | File | Change Detection | Lazy | Priority |
|-----------|------|-----------------|------|----------|
| AppLayout | `layout/component/app.layout.ts` | **OnPush REQUIRED** | No | CRITICAL |
| AppTopbar | `layout/component/app.topbar.ts` | OnPush ✓ | No | OK |
| AppSidebar | `layout/component/app.sidebar.ts` | **OnPush REQUIRED** | No | CRITICAL |
| AppFooter | `layout/component/app.footer.ts` | **OnPush REQUIRED** | No | CRITICAL |
| AppMenu | `layout/component/app.menu.ts` | **OnPush REQUIRED** | No | CRITICAL |
| AppMenuItem | `layout/component/app.menuitem.ts` | **OnPush REQUIRED** | No | CRITICAL |
| AppConfigurator | `layout/component/app.configurator.ts` | **OnPush REQUIRED** | No | HIGH |
| AppFloatingConfigurator | `layout/component/app.floatingconfigurator.ts` | **OnPush REQUIRED** | No | HIGH |

### 3.2 Dashboard Module

| Component | File | Change Detection | Lazy | Priority |
|-----------|------|-----------------|------|----------|
| Dashboard | `pages/dashboard/dashboard.ts` | **OnPush REQUIRED** | Yes | CRITICAL |
| StatsWidget | `pages/dashboard/components/statswidget.ts` | **OnPush REQUIRED** | Yes | CRITICAL |
| RecentSalesWidget | `pages/dashboard/components/recentsaleswidget.ts` | **OnPush REQUIRED** | Yes | CRITICAL |
| BestSellingWidget | `pages/dashboard/components/bestsellingwidget.ts` | **OnPush REQUIRED** | Yes | CRITICAL |
| RevenueStreamWidget | `pages/dashboard/components/revenuestreamwidget.ts` | **OnPush REQUIRED** | Yes | CRITICAL |
| NotificationsWidget | `pages/dashboard/components/notificationswidget.ts` | **OnPush REQUIRED** | Yes | CRITICAL |

### 3.3 Page Components

| Component | File | Change Detection | Lazy | Priority |
|-----------|------|-----------------|------|----------|
| Landing | `pages/landing/landing.ts` | **OnPush REQUIRED** | No | HIGH |
| Login | `pages/auth/login.ts` | OnPush ✓ | No | OK |
| Crud | `pages/crud/crud.ts` | **OnPush REQUIRED** | Yes | CRITICAL |
| Notfound | `pages/notfound/notfound.ts` | **OnPush REQUIRED** | No | MEDIUM |
| Documentation | `pages/documentation/documentation.ts` | **OnPush REQUIRED** | Yes | MEDIUM |

### 3.4 Auth Module

| Component | File | Change Detection | Lazy | Priority |
|-----------|------|-----------------|------|----------|
| Login | `pages/auth/login.ts` | OnPush ✓ | No | OK |
| Access | `pages/auth/access.ts` | **OnPush REQUIRED** | No | HIGH |
| Error | `pages/auth/error.ts` | **OnPush REQUIRED** | No | HIGH |

### 3.5 UIKit Demo (Dev Only — Still Must Fix)

| Component | File | Change Detection | Lazy | Priority |
|-----------|------|-----------------|------|----------|
| All uikit/* | `pages/uikit/*.ts` | **OnPush REQUIRED** | Yes | LOW |

### 3.6 Landing Page Widgets

| Component | File | Change Detection | Lazy | Priority |
|-----------|------|-----------------|------|----------|
| TopbarWidget | `pages/landing/components/topbarwidget.component.ts` | **OnPush REQUIRED** | No | MEDIUM |
| HeroWidget | `pages/landing/components/herowidget.ts` | **OnPush REQUIRED** | No | MEDIUM |
| FeaturesWidget | `pages/landing/components/featureswidget.ts` | **OnPush REQUIRED** | No | MEDIUM |
| HighlightsWidget | `pages/landing/components/highlightswidget.ts` | **OnPush REQUIRED** | No | MEDIUM |
| PricingWidget | `pages/landing/components/pricingwidget.ts` | **OnPush REQUIRED** | No | MEDIUM |
| FooterWidget | `pages/landing/components/footerwidget.ts` | **OnPush REQUIRED** | No | MEDIUM |

---

## 4. Dynamic UI Implementation Plan

### 4.1 FormEngine — Metadata-Driven Forms

```typescript
// src/app/core/dynamic-ui/form-engine.ts

export interface FormField {
  id: string;
  type: 'text' | 'number' | 'select' | 'date' | 'currency' | 'textarea' | 'checkbox' | 'radio';
  label: string;
  placeholder?: string;
  defaultValue?: unknown;
  required?: boolean;
  disabled?: boolean;
  visible?: boolean; // Signal<boolean> for dynamic visibility
  validators?: ValidatorFn[];
  options?: { label: string; value: unknown }[]; // for select/radio
  currency?: string; // for currency type
  precision?: number; // decimal places
  cssClass?: string;
  onChange?: (value: unknown, form: FormGroup) => void;
}

export interface FormDefinition {
  id: string;
  title: string;
  fields: FormField[];
  layout?: 'single' | 'grid' | 'tabs';
  gridColumns?: number; // for grid layout (default 2)
}

export interface FormEngineConfig {
  definition: FormDefinition;
  initialValues?: Record<string, unknown>;
  parentForm?: FormGroup; // embed into existing form
}

@Injectable({ providedIn: 'root' })
export class FormEngine {
  buildForm(config: FormEngineConfig): FormGroup {
    const group: Record<string, FormControl> = {};
    
    for (const field of config.definition.fields) {
      const validators = this.buildValidators(field);
      group[field.id] = new FormControl(
        config.initialValues?.[field.id] ?? field.defaultValue ?? null,
        validators
      );
    }
    
    return new FormGroup(group);
  }
  
  private buildValidators(field: FormField): ValidatorFn[] {
    const validators: ValidatorFn[] = [];
    if (field.required) validators.push(Validators.required);
    // Add more validators based on type
    return validators;
  }
}
```

**Usage Example:**
```typescript
// In a component
const formDef: FormDefinition = {
  id: 'product-form',
  title: 'Product Details',
  fields: [
    { id: 'name', type: 'text', label: 'Product Name', required: true },
    { id: 'price', type: 'currency', label: 'Price', currency: 'BOB', precision: 2, required: true },
    { id: 'category', type: 'select', label: 'Category', options: categories, required: true },
    { id: 'isActive', type: 'checkbox', label: 'Active', defaultValue: true }
  ],
  layout: 'grid',
  gridColumns: 2
};

form = inject(FormEngine).buildForm({ definition: formDef });
```

### 4.2 TableEngine — Metadata-Driven Tables

```typescript
// src/app/core/dynamic-ui/table-engine.ts

export interface ColumnPermission {
  read?: boolean;
  write?: boolean;
  filter?: boolean;
  sort?: boolean;
  export?: boolean;
}

export interface TableColumn {
  id: string;
  field: string; // path to data (e.g., 'customer.name')
  header: string;
  type?: 'text' | 'currency' | 'date' | 'boolean' | 'image' | 'custom';
  
  // Display options
  sortable?: boolean;
  filterable?: boolean;
  filterType?: 'text' | 'select' | 'date' | 'range';
  filterOptions?: { label: string; value: unknown }[];
  
  // Column permissions (from backend)
  permission?: ColumnPermission;
  
  // Formatting
  format?: (value: unknown, row: unknown) => string;
  currency?: string;
  precision?: number;
  
  // Styling
  width?: string;
  minWidth?: string;
  align?: 'left' | 'center' | 'right';
  
  // Actions column
  isAction?: boolean;
  actions?: { icon: string; label: string; callback: (row: unknown) => void }[];
}

export interface TableConfig {
  id: string;
  entity: string; // 'product' | 'invoice' | etc for API routing
  columns: TableColumn[];
  
  // Pagination
  paginate?: boolean;
  pageSize?: number;
  pageSizeOptions?: number[];
  
  // Features
  sortable?: boolean;
  filterable?: boolean;
  selectable?: boolean;
  exportable?: boolean;
  
  // API
  loadUrl?: string;
  defaultSort?: { field: string; order: 'asc' | 'desc' };
  defaultFilters?: Record<string, unknown>;
}

export interface TableState {
  data: unknown[];
  loading: boolean;
  totalRecords: number;
  page: number;
  pageSize: number;
  sortField?: string;
  sortOrder?: 'asc' | 'desc';
  filters: Record<string, unknown>;
}

@Injectable({ providedIn: 'root' })
export class TableEngine {
  buildTableState(config: TableConfig): WritableSignal<TableState> {
    return signal<TableState>({
      data: [],
      loading: false,
      totalRecords: 0,
      page: 0,
      pageSize: config.pageSize ?? 20,
      filters: {},
      sortField: config.defaultSort?.field,
      sortOrder: config.defaultSort?.order
    });
  }
  
  applyColumnPermissions(columns: TableColumn[], userPermissions: PermissionMatrix): TableColumn[] {
    return columns.map(col => ({
      ...col,
      sortable: col.sortable && col.permission?.sort !== false,
      filterable: col.filterable && col.permission?.filter !== false,
      visible: col.permission?.read !== false
    }));
  }
}
```

**Usage Example:**
```typescript
// In component
columns: TableColumn[] = [
  { id: 'code', field: 'code', header: 'Code', sortable: true, filterable: true },
  { id: 'name', field: 'name', header: 'Name', sortable: true, filterable: true },
  { id: 'price', field: 'price', header: 'Price', type: 'currency', currency: 'BOB', sortable: true, align: 'right' },
  { 
    id: 'actions', 
    field: 'id', 
    header: 'Actions', 
    isAction: true,
    actions: [
      { icon: 'pi pi-pencil', label: 'Edit', callback: (row) => this.edit(row) },
      { icon: 'pi pi-trash', label: 'Delete', callback: (row) => this.delete(row) }
    ]
  }
];

tableConfig: TableConfig = {
  id: 'products-table',
  entity: 'product',
  columns: this.columns,
  paginate: true,
  pageSize: 20,
  pageSizeOptions: [10, 20, 50],
  selectable: true,
  exportable: true
};
```

### 4.3 WorkflowEngine — Approval Workflows

```typescript
// src/app/core/dynamic-ui/workflow-engine.ts

export interface WorkflowStep {
  id: string;
  name: string;
  description?: string;
  status: 'pending' | 'active' | 'completed' | 'rejected' | 'skipped';
  
  // Who can approve/reject
  allowedRoles?: string[];
  allowedUsers?: string[];
  
  // Step configuration
  requiresComment?: boolean;
  canSkip?: boolean;
  skipCondition?: (instance: WorkflowInstance) => boolean;
  
  // UI hints
  icon?: string;
  color?: string;
}

export interface WorkflowInstance {
  id: string;
  workflowId: string;
  entityType: string; // 'invoice' | 'purchase_order' | etc
  entityId: string;
  currentStepId: string;
  steps: WorkflowStep[];
  
  // Audit
  createdAt: Date;
  createdBy: string;
  completedAt?: Date;
  status: 'active' | 'completed' | 'rejected' | 'cancelled';
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  entityType: string;
  steps: WorkflowStep[];
  config: {
    allowParallelApproval?: boolean;
    requireAllApprovers?: boolean;
    sendNotifications?: boolean;
  };
}
```

---

## 5. Performance Optimization Strategy

### 5.1 Bundle Optimization (< 200KB gzipped target)

```
Initial Bundle Strategy:
├── Critical Path (must load)
│   ├── @angular/core ~15KB
│   ├── @angular/common ~40KB
│   ├── @angular/router ~20KB
│   ├── PrimeNG core ~25KB
│   └── App shell ~30KB
│   = ~130KB gzipped
│
├── Lazy-Loaded Modules
│   ├── /dashboard ~40KB (after lazy)
│   ├── /ventas ~60KB
│   ├── /inventario ~50KB
│   ├── /contabilidad ~45KB
│   └── /admin ~35KB
│
└── Vendor Chunks
    ├── primeng full bundle NOT used
    └── Use only imported modules
```

**Implementation:**
```typescript
// angular.json optimization
{
  "buildOptions": {
    "optimization": {
      "scripts": true,
      "styles": { "minify": true, "inlineCritical": true },
      "fonts": { "inline": true }
    },
    "budgets": [
      { "type": "initial", "maximumWarning": "150KB", "maximumError": "200KB" },
      { "type": "anyComponentStyle", "maximumWarning": "2KB", "maximumError": "4KB" }
    ]
  }
}
```

### 5.2 Change Detection < 16ms per Cycle

**Rule: Every component MUST use OnPush**

```typescript
// WRONG — default change detection
@Component({ selector: 'app-dashboard' })
export class Dashboard {} // BAD: Uses default CheckAlways

// CORRECT — OnPush
@Component({ 
  selector: 'app-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush 
})
export class Dashboard {} // GOOD: Only checks when inputs change or events fire
```

**When OnPush triggers re-render:**
1. `@Input()` reference changes
2. Event handler fires in component
3. `AsyncPipe` receives new value
4. `markForCheck()` explicitly called
5. `signal.set()` or `signal.update()` called

### 5.3 API Response Handling (Non-Blocking)

```typescript
// CORRECT: Handle API without blocking UI
async loadDashboard(): Promise<void> {
  // Show loading state immediately
  this.loading.set(true);
  
  // Fetch in parallel, don't block
  const [stats, recentSales, notifications] = await Promise.all([
    this.statsService.getStats(),
    this.salesService.getRecentSales(),
    this.notifService.getNotifications()
  ]);
  
  // Update signals (triggers OnPush only for components that read these signals)
  this.stats.set(stats);
  this.recentSales.set(recentSales);
  this.notifications.set(notifications);
  
  this.loading.set(false);
}
```

### 5.4 Signal Update Best Practices

```typescript
// DON'T: Mutate objects in signals
this.user().name = 'new name'; // WRONG — won't trigger change detection

// DO: Replace entire signal value
this.user.set({ ...this.user(), name: 'new name' }); // CORRECT

// DO: Use update for immutable patterns
this.products.update(products => [...products, newProduct]); // CORRECT
```

---

## 6. Migration Checklist

### Phase 1: Critical (Before Next Sprint)
- [ ] Add `ChangeDetectionStrategy.OnPush` to ALL components (use script)
- [ ] Create `AuthStore` from existing `AuthService`
- [ ] Create `TenantStore` for multi-tenant context
- [ ] Create `UiStore` for layout state
- [ ] Add `ChangeDetectionStrategy.OnPush` to dashboard components
- [ ] Add `ChangeDetectionStrategy.OnPush` to layout components

### Phase 2: Signal Store Migration
- [ ] Migrate `LayoutService` signals to `UiStore`
- [ ] Migrate `AuthService` signals to `AuthStore`
- [ ] Create entity stores for Products, Invoices, etc.
- [ ] Update all components to use stores instead of services directly

### Phase 3: Dynamic UI Engines
- [ ] Implement `FormEngine` service
- [ ] Implement `TableEngine` service
- [ ] Create `WorkflowEngine` for approvals
- [ ] Migrate Crud component to use `TableEngine`
- [ ] Create dynamic form for product management

### Phase 4: Performance Validation
- [ ] Run Lighthouse audit (< 200KB target)
- [ ] Profile change detection cycles
- [ ] Add `trackBy` functions to all `@for` loops
- [ ] Validate lazy loading with bundle analyzer

---

## 7. Required Changes per File

### CRITICAL — Must Fix Immediately

| File | Current | Required |
|------|---------|----------|
| `dashboard.ts` | NO OnPush | `changeDetection: ChangeDetectionStrategy.OnPush` |
| `statswidget.ts` | NO OnPush | `changeDetection: ChangeDetectionStrategy.OnPush` |
| `recentsaleswidget.ts` | NO OnPush | `changeDetection: ChangeDetectionStrategy.OnPush` |
| `bestsellingwidget.ts` | NO OnPush | `changeDetection: ChangeDetectionStrategy.OnPush` |
| `revenuestreamwidget.ts` | NO OnPush | `changeDetection: ChangeDetectionStrategy.OnPush` |
| `notificationswidget.ts` | NO OnPush | `changeDetection: ChangeDetectionStrategy.OnPush` |
| `app.layout.ts` | NO OnPush | `changeDetection: ChangeDetectionStrategy.OnPush` |
| `app.sidebar.ts` | NO OnPush | `changeDetection: ChangeDetectionStrategy.OnPush` |
| `crud.ts` | NO OnPush | `changeDetection: ChangeDetectionStrategy.OnPush` |

### HIGH Priority

| File | Current | Required |
|------|---------|----------|
| `landing.ts` | NO OnPush | `changeDetection: ChangeDetectionStrategy.OnPush` |
| Landing widgets (6) | NO OnPush | `changeDetection: ChangeDetectionStrategy.OnPush` |
| `app.configurator.ts` | NO OnPush | `changeDetection: ChangeDetectionStrategy.OnPush` |

### New Files Required

```
src/app/core/state/
├── app.state.ts              # AppState interface
├── auth.store.ts             # AuthStore (replace AuthService)
├── tenant.store.ts           # TenantStore
├── ui.store.ts               # UiStore
└── entity/
    ├── product.store.ts
    ├── invoice.store.ts
    └── notification.store.ts

src/app/core/dynamic-ui/
├── form-engine.ts             # FormEngine
├── table-engine.ts           # TableEngine
└── workflow-engine.ts       # WorkflowEngine
```

---

## 8. Summary of Critical Issues

### Issue 1: Missing OnPush (CRITICAL)
**Impact**: At 500 users, default change detection will cause re-render storms
**Fix**: Add `ChangeDetectionStrategy.OnPush` to ALL 50+ components
**Effort**: ~2 hours with script, ~1 day manual

### Issue 2: No Global Signal Store Architecture
**Impact**: State scattered across services, inconsistent patterns
**Fix**: Create stores following the pattern in Section 2
**Effort**: ~3 days

### Issue 3: No Dynamic UI System
**Impact**: Cannot handle metadata-driven forms/tables from backend
**Fix**: Implement FormEngine, TableEngine, WorkflowEngine
**Effort**: ~1 week

### Issue 4: Bundle Size Not Validated
**Impact**: May exceed 200KB target
**Fix**: Run bundle analyzer, implement tree shaking
**Effort**: ~1 day

---

*Document generated from Review Cycle 2 findings — 2026-05-10*