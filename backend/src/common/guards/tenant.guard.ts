import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { ClsService } from '../cls/cls.service';

@Injectable()
export class TenantGuard implements CanActivate {
  constructor(private readonly cls: ClsService) {}

  canActivate(context: ExecutionContext): boolean {
    const tenantId = this.cls.getTenantId();

    if (!tenantId) {
      throw new ForbiddenException('No tenant context available');
    }

    return true;
  }
}
