import {
  Injectable,
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { UserRepository } from '../repositories/user.repository';
import { CreateUserDto, UpdateUserDto } from '../repositories/admin.repository.interface';
import { ClsService } from '../../../common/cls/cls.service';

@Injectable()
export class UserService {
  constructor(
    private readonly userRepo: UserRepository,
    private readonly cls: ClsService,
  ) {}

  async create(dto: CreateUserDto) {
    const existing = await this.userRepo.findByEmail(dto.email, dto.tenantId);
    if (existing) {
      throw new ConflictException('Email already in use');
    }
    if (dto.password) {
      dto.password = await bcrypt.hash(dto.password, 10);
    }
    return this.userRepo.create(dto);
  }

  async findById(id: string) {
    const tenantId = this.cls.getTenantId();
    if (!tenantId) {
      throw new UnauthorizedException('No tenant context');
    }
    const user = await this.userRepo.findById(id, tenantId);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async findByEmail(email: string) {
    return this.userRepo.findByEmail(email);
  }

  async findAll(page = 1, limit = 20) {
    const tenantId = this.cls.getTenantId();
    if (!tenantId) {
      throw new UnauthorizedException('No tenant context');
    }
    const [users, total] = await Promise.all([
      this.userRepo.findByTenant(tenantId, page, limit),
      this.userRepo.countByTenant(tenantId),
    ]);
    return {
      data: users,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async update(id: string, dto: UpdateUserDto) {
    const tenantId = this.cls.getTenantId();
    if (!tenantId) {
      throw new UnauthorizedException('No tenant context');
    }
    await this.findById(id);
    if (dto.password) {
      dto.password = await bcrypt.hash(dto.password, 10);
    }
    return this.userRepo.update(id, tenantId, dto);
  }

  async softDelete(id: string) {
    const tenantId = this.cls.getTenantId();
    if (!tenantId) {
      throw new UnauthorizedException('No tenant context');
    }
    await this.findById(id);
    return this.userRepo.softDelete(id, tenantId);
  }

  async validateLogin(email: string, password: string) {
    const user = await this.userRepo.findByEmail(email);
    if (!user) {
      return null;
    }

    if (!user.isActive) {
      throw new UnauthorizedException('User is inactive');
    }

    if (user.lockoutUntil && user.lockoutUntil > new Date()) {
      throw new UnauthorizedException('User is locked out');
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      await this.userRepo.incrementFailedAttempts(user.id, user.tenantId);
      const updated = await this.userRepo.findById(user.id, user.tenantId);
      if (updated.failedLoginAttempts >= 5) {
        throw new UnauthorizedException('Too many attempts');
      }
      return null;
    }

    await this.userRepo.resetFailedAttempts(user.id, user.tenantId);
    return user;
  }
}