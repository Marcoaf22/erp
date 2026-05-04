import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  IUserRepository,
  CreateUserDto,
  UpdateUserDto,
} from './admin.repository.interface';

@Injectable()
export class UserRepository implements IUserRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateUserDto): Promise<any> {
    const data: any = {
      email: dto.email,
      name: dto.name,
      tenantId: dto.tenantId,
      branchId: dto.branchId,
      roleId: dto.roleId,
    };
    if (dto.password) {
      data.password = dto.password;
    }
    return this.prisma.user.create({
      data,
    });
  }

  async findById(id: string, tenantId: string): Promise<any> {
    return this.prisma.user.findFirst({
      where: { id, tenantId },
      include: { role: true },
    });
  }

  async findByEmail(email: string, tenantId?: string): Promise<any> {
    return this.prisma.user.findUnique({
      where: { email },
      include: { tenant: true, role: true },
    });
  }

  async findByTenant(tenantId: string, page: number, limit: number): Promise<any[]> {
    return this.prisma.user.findMany({
      where: { tenantId },
      include: { role: true },
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
    });
  }

  async countByTenant(tenantId: string): Promise<number> {
    return this.prisma.user.count({ where: { tenantId } });
  }

  async update(id: string, tenantId: string, dto: UpdateUserDto): Promise<any> {
    return this.prisma.user.update({
      where: { id },
      data: {
        email: dto.email,
        password: dto.password,
        name: dto.name,
        isActive: dto.isActive,
        branchId: dto.branchId,
        roleId: dto.roleId,
      },
    });
  }

  async softDelete(id: string, tenantId: string): Promise<any> {
    return this.prisma.user.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async incrementFailedAttempts(id: string, tenantId: string): Promise<any> {
    return this.prisma.user.update({
      where: { id },
      data: { failedLoginAttempts: { increment: 1 } },
    });
  }

  async resetFailedAttempts(id: string, tenantId: string): Promise<any> {
    return this.prisma.user.update({
      where: { id },
      data: { failedLoginAttempts: 0, lockoutUntil: null },
    });
  }
}
