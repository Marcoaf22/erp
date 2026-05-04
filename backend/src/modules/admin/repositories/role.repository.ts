import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  IRoleRepository,
  CreateRoleDto,
  UpdateRoleDto,
} from './admin.repository.interface';

@Injectable()
export class RoleRepository implements IRoleRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateRoleDto): Promise<any> {
    return this.prisma.role.create({
      data: {
        name: dto.name,
        description: dto.description,
        permissions: dto.permissions ?? {},
        tenantId: dto.tenantId,
      },
    });
  }

  async findById(id: string, tenantId: string): Promise<any> {
    return this.prisma.role.findFirst({
      where: { id, tenantId },
    });
  }

  async findByName(name: string, tenantId: string): Promise<any> {
    return this.prisma.role.findFirst({
      where: { name, tenantId },
    });
  }

  async findByTenant(tenantId: string): Promise<any[]> {
    return this.prisma.role.findMany({
      where: { tenantId },
      orderBy: { name: 'asc' },
    });
  }

  async update(id: string, tenantId: string, dto: UpdateRoleDto): Promise<any> {
    return this.prisma.role.update({
      where: { id },
      data: {
        name: dto.name,
        description: dto.description,
        permissions: dto.permissions,
      },
    });
  }

  async softDelete(id: string, tenantId: string): Promise<any> {
    return this.prisma.role.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
