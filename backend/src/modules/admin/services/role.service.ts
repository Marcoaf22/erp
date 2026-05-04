import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { RoleRepository } from '../repositories/role.repository';
import { CreateRoleDto, UpdateRoleDto } from '../repositories/admin.repository.interface';
import { ClsService } from '../../../common/cls/cls.service';

@Injectable()
export class RoleService {
  constructor(
    private readonly roleRepo: RoleRepository,
    private readonly cls: ClsService,
  ) {}

  async create(dto: CreateRoleDto) {
    const existing = await this.roleRepo.findByName(dto.name, dto.tenantId);
    if (existing) {
      throw new ConflictException('Role name already exists in tenant');
    }
    return this.roleRepo.create(dto);
  }

  async findById(id: string) {
    const tenantId = this.cls.getTenantId();
    if (!tenantId) {
      throw new ConflictException('No tenant context');
    }
    const role = await this.roleRepo.findById(id, tenantId);
    if (!role) {
      throw new NotFoundException('Role not found');
    }
    return role;
  }

  async findAll() {
    const tenantId = this.cls.getTenantId();
    if (!tenantId) {
      throw new ConflictException('No tenant context');
    }
    return this.roleRepo.findByTenant(tenantId);
  }

  async update(id: string, dto: UpdateRoleDto) {
    const tenantId = this.cls.getTenantId();
    if (!tenantId) {
      throw new ConflictException('No tenant context');
    }
    await this.findById(id);
    return this.roleRepo.update(id, tenantId, dto);
  }

  async softDelete(id: string) {
    const tenantId = this.cls.getTenantId();
    if (!tenantId) {
      throw new ConflictException('No tenant context');
    }
    await this.findById(id);
    return this.roleRepo.softDelete(id, tenantId);
  }
}