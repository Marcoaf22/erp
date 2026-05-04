import { Injectable, signal, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService } from './api.service';
import { TenantService } from './tenant.service';
import { User, LoginResponse } from '../models/user.model';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly tenant = inject(TenantService);

  private _user = signal<User | null>(null);
  private _token = signal<string | null>(null);

  user = this._user.asReadonly();
  token = this._token.asReadonly();
  isAuthenticated = computed(() => !!this._token());

  async login(email: string, password: string): Promise<void> {
    const response = await this.api.post<LoginResponse>('/auth/login', { email, password });
    this._token.set(response.accessToken);
    this._user.set(response.user);
  }

  logout(): void {
    this._token.set(null);
    this._user.set(null);
    this.tenant.clearTenant();
    this.router.navigate(['/login']);
  }

  setToken(token: string): void {
    this._token.set(token);
  }

  setUser(user: User): void {
    this._user.set(user);
  }
}
