import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { TenantService } from '../services/tenant.service';

export const tenantInterceptor: HttpInterceptorFn = (req, next) => {
  const tenant = inject(TenantService);
  const tenantId = tenant.currentTenantId();

  if (tenantId) {
    const cloned = req.clone({
      setHeaders: { 'X-Tenant-Id': tenantId },
    });
    return next(cloned);
  }

  return next(req);
};
