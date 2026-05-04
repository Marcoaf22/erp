import { Injectable } from '@nestjs/common';
import { AsyncLocalStorage } from 'node:async_hooks';

@Injectable()
export class ClsService {
  private readonly als = new AsyncLocalStorage<Map<string, any>>();

  run(context: Map<string, any>, callback: () => void) {
    return this.als.run(context, callback);
  }

  get(key: string): any {
    const store = this.als.getStore();
    return store?.get(key) as unknown;
  }

  set(key: string, value: any) {
    const store = this.als.getStore();
    store?.set(key, value);
  }

  getTenantId(): string | undefined {
    return this.get('tenantId');
  }

  setTenantId(tenantId: string) {
    this.set('tenantId', tenantId);
  }
}
