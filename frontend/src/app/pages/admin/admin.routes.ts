import { Routes } from '@angular/router';

export const adminRoutes: Routes = [
    { path: '', redirectTo: 'users', pathMatch: 'full' },
    { path: 'users', loadComponent: () => import('../empty/empty').then(m => m.Empty) },
    { path: 'users/new', loadComponent: () => import('../empty/empty').then(m => m.Empty) },
    { path: 'users/:id', loadComponent: () => import('../empty/empty').then(m => m.Empty) },
    { path: 'roles', loadComponent: () => import('../empty/empty').then(m => m.Empty) },
    { path: 'roles/new', loadComponent: () => import('../empty/empty').then(m => m.Empty) },
    { path: 'roles/:id', loadComponent: () => import('../empty/empty').then(m => m.Empty) },
];