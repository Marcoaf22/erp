import { Tenant, User, Role } from '@prisma/client';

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
  create(dto: CreateTenantDto): Promise<Tenant>;
  findById(id: string): Promise<Tenant | null>;
  findBySubdomain(subdomain: string): Promise<Tenant | null>;
  findAll(page: number, limit: number): Promise<Tenant[]>;
  count(): Promise<number>;
  update(id: string, dto: UpdateTenantDto): Promise<Tenant>;
  softDelete(id: string): Promise<Tenant>;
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
  create(dto: CreateUserDto): Promise<User>;
  findById(id: string, tenantId: string): Promise<User | null>;
  findByEmail(email: string, tenantId?: string): Promise<User | null>;
  findByTenant(tenantId: string, page: number, limit: number): Promise<User[]>;
  countByTenant(tenantId: string): Promise<number>;
  update(id: string, tenantId: string, dto: UpdateUserDto): Promise<User>;
  softDelete(id: string, tenantId: string): Promise<User>;
  incrementFailedAttempts(id: string, tenantId: string): Promise<User>;
  resetFailedAttempts(id: string, tenantId: string): Promise<User>;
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
  create(dto: CreateRoleDto): Promise<Role>;
  findById(id: string, tenantId: string): Promise<Role | null>;
  findByName(name: string, tenantId: string): Promise<Role | null>;
  findByTenant(tenantId: string): Promise<Role[]>;
  update(id: string, tenantId: string, dto: UpdateRoleDto): Promise<Role>;
  softDelete(id: string, tenantId: string): Promise<Role>;
}