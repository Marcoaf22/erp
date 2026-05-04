import { Routes } from '@angular/router';

export const adminRoutes: Routes = [
  { path: '', redirectTo: 'users', pathMatch: 'full' },
  {
    path: 'users',
    loadComponent: () => import('./users/user-list.component').then(m => m.UserListComponent),
  },
  {
    path: 'users/new',
    loadComponent: () => import('./users/user-form.component').then(m => m.UserFormComponent),
  },
  {
    path: 'users/:id',
    loadComponent: () => import('./users/user-form.component').then(m => m.UserFormComponent),
  },
  {
    path: 'roles',
    loadComponent: () => import('./roles/role-list.component').then(m => m.RoleListComponent),
  },
  {
    path: 'roles/new',
    loadComponent: () => import('./roles/role-form.component').then(m => m.RoleFormComponent),
  },
  {
    path: 'roles/:id',
    loadComponent: () => import('./roles/role-form.component').then(m => m.RoleFormComponent),
  },
];
