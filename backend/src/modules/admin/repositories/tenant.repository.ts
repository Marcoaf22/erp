import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  ITenantRepository,
  CreateTenantDto,
  UpdateTenantDto,
} from './admin.repository.interface';

@Injectable()
export class TenantRepository implements ITenantRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateTenantDto): Promise<any> {
    return this.prisma.tenant.create({
      data: {
        name: dto.name,
        subdomain: dto.subdomain,
        taxId: dto.taxId,
        baseCurrency: dto.baseCurrency ?? 'BOB',
        secondaryCurrency: dto.secondaryCurrency ?? 'USD',
      },
    });
  }

  async findById(id: string): Promise<any> {
    return this.prisma.tenant.findUnique({ where: { id } });
  }

  async findBySubdomain(subdomain: string): Promise<any> {
    return this.prisma.tenant.findUnique({ where: { subdomain } });
  }

  async findAll(page: number, limit: number): Promise<any[]> {
    return this.prisma.tenant.findMany({
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
    });
  }

  async count(): Promise<number> {
    return this.prisma.tenant.count();
  }

  async update(id: string, dto: UpdateTenantDto): Promise<any> {
    return this.prisma.tenant.update({
      where: { id },
      data: {
        name: dto.name,
        taxId: dto.taxId,
        logoUrl: dto.logoUrl,
        isActive: dto.isActive,
        baseCurrency: dto.baseCurrency,
        secondaryCurrency: dto.secondaryCurrency,
        configuration: dto.configuration,
      },
    });
  }

  async softDelete(id: string): Promise<any> {
    return this.prisma.tenant.update({
      where: { id },
      data: { updatedAt: new Date() },
    });
  }
}
