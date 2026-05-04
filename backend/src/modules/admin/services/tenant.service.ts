import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { TenantRepository } from '../repositories/tenant.repository';
import { CreateTenantDto, UpdateTenantDto } from '../repositories/admin.repository.interface';

@Injectable()
export class TenantService {
  constructor(private readonly tenantRepo: TenantRepository) {}

  async create(dto: CreateTenantDto) {
    const existing = await this.tenantRepo.findBySubdomain(dto.subdomain);
    if (existing) {
      throw new ConflictException('Subdomain already in use');
    }
    return this.tenantRepo.create(dto);
  }

  async findById(id: string) {
    const tenant = await this.tenantRepo.findById(id);
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }
    return tenant;
  }

  async findBySubdomain(subdomain: string) {
    return this.tenantRepo.findBySubdomain(subdomain);
  }

  async findAll(page = 1, limit = 20) {
    const [tenants, total] = await Promise.all([
      this.tenantRepo.findAll(page, limit),
      this.tenantRepo.count(),
    ]);
    return {
      data: tenants,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async update(id: string, dto: UpdateTenantDto) {
    await this.findById(id);
    return this.tenantRepo.update(id, dto);
  }

  async softDelete(id: string) {
    await this.findById(id);
    return this.tenantRepo.softDelete(id);
  }
}