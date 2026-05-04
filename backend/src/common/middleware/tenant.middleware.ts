import { Injectable, NestMiddleware } from '@nestjs/common';
import { ClsService } from '../cls/cls.service';

@Injectable()
export class TenantMiddleware implements NestMiddleware {
  constructor(private readonly clsService: ClsService) {}

  use(req: any, res: any, next: () => void) {
    const tenantId = req.headers['x-tenant-id'] as string;
    const authHeader = req.headers['authorization'] as string;

    const store = new Map<string, any>();

    if (tenantId) {
      store.set('tenantId', tenantId);
    }

    this.clsService.run(store, () => {
      next();
    });
  }
}
