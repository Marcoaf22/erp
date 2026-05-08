// Prisma model types - camelCase in code, snake_case in DB via @map()
import { tenant, user, role } from '@prisma/client';

export interface CreateTenantDto {
  name: string;
  subdomain: string;
  taxId?: string;
  baseCurrency?: string;
  secondaryCurrency?: string;
}

export interface UpdateTenantDto {
  name?: string;
  taxId?: string;
  logoUrl?: string;
  isActive?: boolean;
  baseCurrency?: string;
  secondaryCurrency?: string;
  configuration?: Record<string, any>;
}

export interface ITenantRepository {
  create(dto: CreateTenantDto): Promise<tenant>;
  findById(id: string): Promise<tenant | null>;
  findBySubdomain(subdomain: string): Promise<tenant | null>;
  findAll(page: number, limit: number): Promise<tenant[]>;
  count(): Promise<number>;
  update(id: string, dto: UpdateTenantDto): Promise<tenant>;
  softDelete(id: string): Promise<tenant>;
}

export interface CreateUserDto {
  email: string;
  password?: string;
  name?: string;
  tenantId: string;
  branchId?: string;
  roleId: string;
}

export interface UpdateUserDto {
  email?: string;
  password?: string;
  name?: string;
  isActive?: boolean;
  twoFactorEnabled?: boolean;
  branchId?: string;
  roleId?: string;
  failedLoginAttempts?: number;
  lockoutUntil?: Date | null;
}

export interface IUserRepository {
  create(dto: CreateUserDto): Promise<user>;
  findById(id: string, tenantId: string): Promise<user | null>;
  findByEmail(email: string, tenantId?: string): Promise<user | null>;
  findByTenant(tenantId: string, page: number, limit: number): Promise<user[]>;
  countByTenant(tenantId: string): Promise<number>;
  update(id: string, tenantId: string, dto: UpdateUserDto): Promise<user>;
  softDelete(id: string, tenantId: string): Promise<user>;
  incrementFailedAttempts(id: string, tenantId: string): Promise<user>;
  resetFailedAttempts(id: string, tenantId: string): Promise<user>;
}

export interface CreateRoleDto {
  name: string;
  description?: string;
  permissions?: Record<string, any>;
  tenantId: string;
}

export interface UpdateRoleDto {
  name?: string;
  description?: string;
  permissions?: Record<string, any>;
}

export interface IRoleRepository {
  create(dto: CreateRoleDto): Promise<role>;
  findById(id: string, tenantId: string): Promise<role | null>;
  findByName(name: string, tenantId: string): Promise<role | null>;
  findByTenant(tenantId: string): Promise<role[]>;
  update(id: string, tenantId: string, dto: UpdateRoleDto): Promise<role>;
  softDelete(id: string, tenantId: string): Promise<role>;
}