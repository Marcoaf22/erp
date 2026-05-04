import { Injectable, signal, computed } from '@angular/core';
import { Tenant } from '../models/tenant.model';

@Injectable({ providedIn: 'root' })
export class TenantService {
  private _currentTenant = signal<Tenant | null>(null);

  currentTenant = this._currentTenant.asReadonly();
  currentTenantId = computed(() => this._currentTenant()?.id ?? null);

  setTenant(tenant: Tenant): void {
    this._currentTenant.set(tenant);
    localStorage.setItem('tenantId', tenant.id);
  }

  clearTenant(): void {
    this._currentTenant.set(null);
    localStorage.removeItem('tenantId');
  }

  initFromStorage(): void {
    const id = localStorage.getItem('tenantId');
    if (id) {
      // TODO: Fetch tenant from API if needed
    }
  }
}
