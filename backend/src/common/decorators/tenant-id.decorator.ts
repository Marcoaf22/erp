import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { ClsService } from '../cls/cls.service';

export const TenantId = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): string | undefined => {
    const request = ctx.switchToHttp().getRequest();
    // First check if user is set from JWT
    if (request.user?.tenantId) {
      return request.user.tenantId;
    }
    // Fallback to ClsService
    const cls = new ClsService();
    return cls.getTenantId();
  },
);
